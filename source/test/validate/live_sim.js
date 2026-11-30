// محاكاة الميكروفون الحيّ خارج المتصفح: السلسلة القديمة (٦٫٦) والجديدة (٦٫٧) على صوت مُضعَف
// node live_sim.js <jobs.json> <out.json>; jobs: [{id, f32, sr, variant: 'old'|'new'|'newlow', fft}]
const fs = require('fs'), path = require('path');
global.performance = require('perf_hooks').performance;
const P = require(path.join(__dirname, '../../src/pitch.js'));
// ٦٫٩: مقدّرات إسنشيا لكل إطار (PitchYinFFT / PitchYin) بدل YIN في السلسلة نفسها؛ يُقاس زمن كل استدعاء
let EM = null, EE = null; const TIME = {};
function essInit() { if (EM) return; const vm = require('vm'), V = path.join(__dirname, '../../vendor/essentia'); const ctx = { console, setTimeout, clearTimeout, WebAssembly, TextDecoder, performance, Module: { wasmBinary: fs.readFileSync(path.join(V, 'essentia-wasm.wasm')) } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(V, 'essentia-wasm.web.js'), 'utf8'), ctx); EM = ctx.Module; EE = new EM.EssentiaJS(false); }
function essEst(kind) {
  return (buf, sr, minF, maxF, th) => {
    const t0 = performance.now(), v = EM.arrayToVector(buf); let r;
    if (kind === 'yinfft') { const w = EE.Windowing(v, true, buf.length, 'hann', 1024 - buf.length, false).frame, sp = EE.Spectrum(w, 1024).spectrum; r = EE.PitchYinFFT(sp, 1024, true, maxF, minF, sr, 1); w.delete(); sp.delete(); }
    else r = EE.PitchYin(v, buf.length, true, maxF, minF, sr, th);
    v.delete(); const dt = performance.now() - t0; (TIME[kind] = TIME[kind] || []).push(dt);
    return r.pitch > 0 && r.pitchConfidence > 0 ? { f: r.pitch, conf: r.pitchConfidence, fb: false } : null;
  };
}
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
function run(job) {
  const b = fs.readFileSync(job.f32), x0 = new Float32Array(b.buffer, b.byteOffset, b.length / 4), sr = job.sr || 48000, fac = Math.round(sr / 16000), dsr = sr / fac;
  const [v, est] = job.variant.split('+'), isNew = v !== 'old', N = job.fft || 2048, step = Math.round(sr / 60);
  let x = x0;
  if (isNew) { x = Float32Array.from(x0); const hp = P.biquad('highpass', 65, sr), lp = P.biquad('lowpass', 1400, sr); P.biquadRun(hp, x); P.biquadRun(lp, x); }
  const st = P.liveState({ low: v === 'newlow' }); if (est) { essInit(); st.est = essEst(est); } const out = []; let nf = 0.002, hist = [], gain = 1, lastG = 1;
  const g = new Float32Array(x.length).fill(1);
  const win = new Float32Array(N); let dec = null;
  for (let T = N; T <= x.length; T += step) {
    // الكسب يُطبَّق على العيّنات منذ آخر إطار (مثل GainNode يتغيّر مع كل إطار رسم)
    for (let i = T - step; i < T; i++) if (i >= 0) g[i] = lastG;
    for (let i = 0; i < N; i++) win[i] = x[T - N + i] * g[T - N + i];
    dec = P.decimate(win, fac, dec); const t = (T - N / 2) / sr; let f = null;
    if (!isNew) {
      const r = P.rms(dec);
      if (r > Math.max(0.004, nf * 2)) { const t0 = performance.now(), y = P.yin(dec, dsr, 65, 1000, 0.15); (TIME.jsyin = TIME.jsyin || []).push(performance.now() - t0); if (y && y.conf > 0.72) f = y.f; }
      if (f == null) nf = nf * 0.95 + Math.min(r, 0.05) * 0.05;
    } else {
      const learning = T / sr < (job.learn || 0.95);
      const rawR = P.rms(dec) / lastG, o = P.liveStep(st, dec, dsr, learning); f = o.f;
      lastG = P.agc(st, rawR, f != null);
    }
    // تصحيح الأوكتاف على الإطار السابق ووسيط خماسي (كما في liveFrame)
    let c = f ? 1200 * Math.log2(f / 55) : null;
    if (c != null) { const prev = hist.length ? hist[hist.length - 1] : null; if (prev != null) { if (Math.abs(c - prev - 1200) < 150) c -= 1200; else if (Math.abs(c - prev + 1200) < 150) c += 1200; } hist.push(c); if (hist.length > 5) hist.shift(); c = med(hist); } else hist.length = 0;
    out.push([Math.round(t * 1000) / 1000, c == null ? null : Math.round(c * 10) / 10]);
  }
  return { id: job.id, frames: out, gain: st.gain, snr: st.snr, nf: st.learned ? st.nf : nf };
}
const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), res = jobs.map(run);
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length * p)]; };
// زمن YIN بلغة JS على الإطار نفسه للمقارنة
{ const x = new Float32Array(682); for (let i = 0; i < x.length; i++) x[i] = Math.sin(i * 0.05) + 0.3 * Math.sin(i * 0.1); const a = []; for (let k = 0; k < 2000; k++) { const t0 = performance.now(); P.yin(x, 16000, 65, 1000, 0.15, 682 - Math.ceil(16000 / 65) - 3); a.push(performance.now() - t0); } TIME.jsyin_long = a; }
fs.writeFileSync(process.argv[3], JSON.stringify(res)); fs.writeFileSync(process.argv[3] + '.time.json', JSON.stringify(Object.fromEntries(Object.entries(TIME).map(([k, a]) => [k, { n: a.length, med: q(a, 0.5), p95: q(a, 0.95) }]))));
