// يشغّل مسار التطبيق الفعلي (src/pitch.js + src/contour.js) أو نسخة ٦٫٦ المحفوظة (baseline/) على ملفات f32 أحادية
// node app_track.js <baseline|new> <jobs.json> <out.json>
// jobs: [{id, f32, sr}]  — f32: عيّنات Float32 خام بمعدّل sr (٤٨ ك هرتز كسياق صوت iPhone)
const fs = require('fs'), path = require('path');
const [variant, jobsF, outF] = process.argv.slice(2);
const dir = variant === 'baseline' ? path.join(__dirname, 'baseline') : path.join(__dirname, '../../src');
global.performance = global.performance || require('perf_hooks').performance;
global.Pitch = require(path.join(dir, 'pitch.js'));
global.MAQAM_DATA = (() => { global.window = {}; eval(fs.readFileSync(path.join(__dirname, '../../src/data.js'), 'utf8')); const d = window.MAQAM_DATA; delete global.window; return d; })();
const C = require(path.join(dir, 'contour.js'));
// ٦٫٩: متغيّرات إسنشيا: ess-melodia | ess-pyin (+ خيارات بعد النقطتين، مثل ess-melodia:frame=1024)
let ESS = null;
async function essInit() {
  if (ESS) return ESS; const vm = require('vm'), V = path.join(__dirname, '../../vendor/essentia'), t0 = Date.now();
  global.Ess = require(path.join(__dirname, '../../src/ess.js'));
  ESS = await new Promise(res => { const ctx = { console, setTimeout, clearTimeout, WebAssembly, TextDecoder, performance, Module: { wasmBinary: fs.readFileSync(path.join(V, 'essentia-wasm.wasm')) } };
    ctx.Module.onRuntimeInitialized = () => res({ M: ctx.Module, e: new ctx.Module.EssentiaJS(false), loadMs: Date.now() - t0 });
    vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(V, 'essentia-wasm.web.js'), 'utf8'), ctx); });
  return ESS;
}
const { CT, segments } = C;
const r1 = v => v == null ? null : Math.round(v * 10) / 10;
async function run(job) {
  const b = fs.readFileSync(job.f32), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4), sr = job.sr || 48000;
  const fac = Math.max(1, Math.round(sr / 16000));
  const t0 = Date.now();
  let tr, an;
  if (variant === 'baseline') {
    tr = await Pitch.track(Pitch.decimate(x, fac), sr / fac);
    // مثل loadAyah/useVo/setQariTonic('last') في ٦٫٦
    const vo = tr.map(p => ({ t: p.t, cAbs: p.f ? 1200 * Math.log2(p.f / 55) : null }));
    const segs = segments(vo.map(p => ({ t: p.t, c: p.cAbs })), 0.25);
    if (!segs.length) return { id: job.id, fail: 'no segs' };
    const tonicAbs = segs[segs.length - 1].c, first = vo.find(p => p.cAbs != null), shift = Math.max(0, (first ? first.t : 0) - 0.4);
    const ref = vo.map(p => ({ t: p.t - shift, c: p.cAbs == null ? null : p.cAbs - tonicAbs }));
    const g = C.guessMaqam(vo, 55 * Math.pow(2, tonicAbs / 1200));
    an = { tonicAbs, shift, ref, ct: CT.build(ref), guess: g.map(z => ({ id: z.m.id, s: z.s })), conf: null };
  } else if (variant.startsWith('ess')) {
    const { M, e } = await essInit(), [nm, q] = variant.split(':'), o = Object.fromEntries((q || '').split(',').filter(Boolean).map(z => { const [k, v] = z.split('='); return [k, +v]; }));
    const full = o.full, x16 = full ? x : Pitch.decimate(x, fac), raw = Ess.analyse(M, e, x16, full ? sr : sr / fac, nm === 'ess-pyin' ? 'pyin' : 'melodia', o);
    tr = Ess.toTrack(x16, full ? sr : sr / fac, raw, o); tr.essMs = raw.ms;
    if (o.blend) { const ty = await Pitch.track(x16, sr / fac); tr = Ess.blend(ty, tr, o.blend); tr.essMs = raw.ms; }
    an = CT.analyse(tr, { mode: 'last', maqamat: MAQAM_DATA.maqamat });
    if (!an) return { id: job.id, fail: 'no segs', essMs: raw.ms, dur: x.length / sr, f: tr.map(p => r1(p.f)), t: tr.map(p => r1(p.t * 1000) / 1000), tonicAbs: null };
    an.guess = (an.guess || []).map(z => ({ id: z.m.id, s: z.s }));
  } else {
    tr = await Pitch.track(Pitch.decimate(x, fac), sr / fac, null, job.opts || {});
    an = CT.analyse(tr, { mode: 'last', maqamat: MAQAM_DATA.maqamat });
    if (!an) return { id: job.id, fail: 'no segs' };
    an.guess = (an.guess || []).map(z => ({ id: z.m.id, s: z.s }));
  }
  const ct = an.ct, sh = an.shift;
  return { id: job.id, ms: Date.now() - t0, essMs: tr.essMs, dur: x.length / sr, hop: tr.length > 1 ? tr[1].t - tr[0].t : 0.02,
    t: tr.map(p => r1(p.t * 1000) / 1000), f: tr.map(p => r1(p.f)), raw: tr.map(p => r1(p.r)),
    tonicAbs: an.tonicAbs, shift: sh, guess: an.guess, conf: an.conf || null, maqam: an.maqam || null, tonicInfo: an.tonicInfo || null,
    ct: ct && { moves: ct.moves.map(m => ({ dir: m.dir, a: m.a.t + sh, b: m.b.t + sh, at: m.at + sh, ca: m.a.c, cb: m.b.c })), orns: ct.orns.map(o => [o.t0 + sh, o.t1 + sh]),
      peak: { t: ct.peak.t + sh, c: ct.peak.c }, runs: ct.runs.map(r => [r.t0 + sh, r.t1 + sh]),
      // قيمة الخط المرسوم كل ٢٠ م ث (بالسنت من قرار القارئ) لفحص النقل والقرار
      drawn: (() => { const o = []; for (let t = 0; t <= ct.dur; t += 0.02) { const c = CT.at(ct, t); o.push(c == null ? null : r1(c)); } return o; })() } };
}
(async () => { const jobs = JSON.parse(fs.readFileSync(jobsF, 'utf8')), out = []; for (const j of jobs) out.push(await run(j)); fs.writeFileSync(outF, JSON.stringify(out)); })();
