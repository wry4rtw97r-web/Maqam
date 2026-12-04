// فكّ الملف، ذاكرة YIN لكل إطار، وإعادة بناء مسار Pitch.track لأي مقطع أوّلي من الذاكرة.
// المسار الفعلي للتطبيق: decodeAudioData (سياق ٤٨ ك هرتز) -> أحادي -> Pitch.decimate(÷3) -> Pitch.track(16000).
// الذاكرة تحفظ لكل إطار (١٠٢٤ عيّنة، قفزة ٢٠ م ث): rms وناتج Pitch.yin (f, conf, lo, hi, fb) للإطارات التي rms ≥ ٠٫٠٠٣
// (بوابة Pitch.track لا تنزل تحت ٠٫٠٠٣ أبداً بالخيارات الافتراضية)، فيُعاد بناء المسار لأي طول بلا إعادة حساب.
// trackFrom يطابق Pitch.track حرفياً (يُتحقَّق منه في build_cache.js على كل ملف وفي verify_prefix.js على المقاطع).
const fs = require('fs'), { spawnSync } = require('child_process');
const { Pitch } = require('./app.js');
const FRAME = 1024, SR = 16000, HOP = Math.round(SR * 0.02), ABS = 0.003, NARR = 6;

function decode(file, maxSec = 240) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-i', file, '-vn', '-t', String(maxSec), '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0 || !r.stdout || r.stdout.length < 4) throw new Error('ffmpeg: ' + String(r.stderr).slice(0, 200));
  const b = r.stdout, x48 = new Float32Array(b.buffer, b.byteOffset, b.length >> 2);
  return Pitch.decimate(x48, 3); // كما في التطبيق: fac = round(48000/16000)
}
function yinCache(x) {
  const n = Math.max(0, Math.floor((x.length - FRAME) / HOP) + 1), a = new Float64Array(NARR * n).fill(NaN);
  for (let i = 0, p = 0; i < n; i++, p += HOP) {
    const fr = x.subarray(p, p + FRAME), r = Pitch.rms(fr); a[i] = r;
    if (r >= ABS) { const y = Pitch.yin(fr, SR, 70, 1000, 0.1); if (y) { a[n + i] = y.f; a[2 * n + i] = y.conf; a[3 * n + i] = y.lo; a[4 * n + i] = y.hi; a[5 * n + i] = y.fb ? 1 : 0; } }
  }
  return { n, a };
}
function save(path, c) { fs.writeFileSync(path, Buffer.from(c.a.buffer, c.a.byteOffset, c.a.byteLength)); }
function load(path) { const b = fs.readFileSync(path), a = new Float64Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); return { n: a.length / NARR, a }; }
const framesFor = sec => Math.max(0, Math.floor((Math.floor(sec * SR) - FRAME) / HOP) + 1);
// نسخة مطابقة لـ Pitch.track (pitch.js) تقرأ YIN من الذاكرة؛ nF: عدد الإطارات (مقطع أوّلي)
function trackFrom(c, nF, opts = {}) {
  const n = Math.min(c.n, nF ?? c.n), a = c.a, N = c.n, CONF = opts.conf ?? 0.75, HY = opts.hyst ?? 0.6;
  let peak = 0; const rmsList = new Array(n);
  for (let i = 0; i < n; i++) { const r = a[i]; rmsList[i] = r; if (r > peak) peak = r; }
  const sorted = rmsList.slice().sort((p, q) => p - q), noise = sorted[Math.floor(sorted.length * 0.1)] || 0;
  const gate = Math.max(opts.abs ?? 0.003, peak * (opts.rel ?? 0.04), Math.min(noise * 2.5, peak * 0.15));
  const out = [], info = [];
  for (let i = 0; i < n; i++) {
    let y = null;
    if (rmsList[i] >= gate && !Number.isNaN(a[N + i])) { y = { f: a[N + i], conf: a[2 * N + i], lo: a[3 * N + i], hi: a[4 * N + i], fb: a[5 * N + i] === 1 }; if (y.conf < HY) y = null; }
    out.push({ t: (i * HOP + FRAME / 2) / SR, f: y && y.conf >= CONF ? y.f : null, y }); info.push(y);
  }
  for (let pass = 0; pass < 2; pass++) for (let q = 0; q < out.length; q++) {
    const i = pass ? out.length - 1 - q : q, o = out[i], nb = out[i + (pass ? 1 : -1)];
    if (o.f == null && o.y && nb && nb.f != null && Math.abs(1200 * Math.log2(o.y.f / nb.f)) <= 80) o.f = o.y.f;
  }
  const cc = out.map(o => o.f ? 1200 * Math.log2(o.f / 55) : null);
  const fixed = Pitch.octaveFix(cc, info);
  for (let i = 0; i < cc.length; i++) { if (cc[i] == null) continue; let j = i; while (j < cc.length && cc[j] != null) j++; if (j - i < 3) for (let k = i; k < j; k++) cc[k] = null; i = j; }
  const m = Pitch.median(cc, 5);
  const res = out.map((o, i) => ({ t: o.t, f: m[i] == null ? null : 55 * Math.pow(2, m[i] / 1200), r: o.f, e: peak ? rmsList[i] / peak : 0 }));
  res.octFixed = fixed; res.gate = gate; res.peak = peak;
  return res;
}
function sameTrack(A, B) {
  if (A.length !== B.length || A.octFixed !== B.octFixed) return false;
  for (let i = 0; i < A.length; i++) if (A[i].f !== B[i].f || A[i].r !== B[i].r || A[i].e !== B[i].e || A[i].t !== B[i].t) return false;
  return true;
}
module.exports = { FRAME, SR, HOP, decode, yinCache, save, load, trackFrom, framesFor, sameTrack };
