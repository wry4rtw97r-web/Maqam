global.performance = require('perf_hooks').performance;
const P = require('../src/pitch.js');
const sr = 16000;
function tone(f, dur, harm = true) { const n = Math.round(sr * dur), a = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / sr; a[i] = 0.5 * Math.sin(2 * Math.PI * f * t) + (harm ? 0.35 * Math.sin(2 * Math.PI * 2 * f * t) + 0.25 * Math.sin(2 * Math.PI * 3 * f * t) + 0.1*Math.sin(2*Math.PI*4*f*t) : 0) + 0.01 * (Math.random() - 0.5); } return a; }
let worst = 0;
for (const f of [82, 98, 110, 146.83, 155.56, 196, 220, 293.66, 330, 440, 587, 784]) {
  const buf = tone(f, 0.064).subarray(0, 1024);
  const r = P.yin(buf, sr);
  const cents = r ? 1200 * Math.log2(r.f / f) : NaN;
  worst = Math.max(worst, Math.abs(cents));
  console.log(f, r && r.f.toFixed(2), cents.toFixed(2) + 'c', r && r.conf.toFixed(3));
}
console.log('worst cents error', worst.toFixed(2));
// quarter-tone discrimination: 146.83 vs 146.83*2^(50/1200)
(async () => {
  const seq = [0, 150, 300, 500, 700, 500, 300, 150, 0];
  const parts = seq.map(c => tone(146.83 * Math.pow(2, c / 1200), 0.6));
  const sil = new Float32Array(sr * 0.2);
  const all = new Float32Array(parts.reduce((s, p) => s + p.length + sil.length, 0)); let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length + sil.length; }
  const t0 = performance.now();
  const tr = await P.track(all, sr);
  console.log('track ms', (performance.now() - t0).toFixed(0), 'frames', tr.length);
  // mean cents per segment
  seq.forEach((c, i) => { const st = i * 0.8 + 0.1, en = st + 0.4; const v = tr.filter(x => x.t > st && x.t < en && x.f).map(x => 1200 * Math.log2(x.f / 146.83)); const m = v.reduce((a, b) => a + b, 0) / v.length; console.log('target', c, 'got', m.toFixed(1), 'n', v.length); });
  const voicedInSilence = tr.filter(x => x.f && ((x.t % 0.8) > 0.63 && (x.t % 0.8) < 0.77)).length;
  console.log('voiced frames in silence', voicedInSilence);
  // speed for 120 s
  const long = new Float32Array(sr * 120); for (let i = 0; i < long.length; i++) long[i] = all[i % all.length];
  const t1 = performance.now(); await P.track(long, sr); console.log('120s track ms', (performance.now() - t1).toFixed(0));
})();
