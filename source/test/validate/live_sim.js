// محاكاة الميكروفون الحيّ خارج المتصفح: السلسلة القديمة (٦٫٦) والجديدة (٦٫٧) على صوت مُضعَف
// node live_sim.js <jobs.json> <out.json>; jobs: [{id, f32, sr, variant: 'old'|'new'|'newlow', fft}]
const fs = require('fs'), path = require('path');
global.performance = require('perf_hooks').performance;
const P = require(path.join(__dirname, '../../src/pitch.js'));
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
function run(job) {
  const b = fs.readFileSync(job.f32), x0 = new Float32Array(b.buffer, b.byteOffset, b.length / 4), sr = job.sr || 48000, fac = Math.round(sr / 16000), dsr = sr / fac;
  const v = job.variant, isNew = v !== 'old', N = job.fft || 2048, step = Math.round(sr / 60);
  let x = x0;
  if (isNew) { x = Float32Array.from(x0); const hp = P.biquad('highpass', 65, sr), lp = P.biquad('lowpass', 1400, sr); P.biquadRun(hp, x); P.biquadRun(lp, x); }
  const st = P.liveState({ low: v === 'newlow' }), out = []; let nf = 0.002, hist = [], gain = 1, lastG = 1;
  const g = new Float32Array(x.length).fill(1);
  const win = new Float32Array(N); let dec = null;
  for (let T = N; T <= x.length; T += step) {
    // الكسب يُطبَّق على العيّنات منذ آخر إطار (مثل GainNode يتغيّر مع كل إطار رسم)
    for (let i = T - step; i < T; i++) if (i >= 0) g[i] = lastG;
    for (let i = 0; i < N; i++) win[i] = x[T - N + i] * g[T - N + i];
    dec = P.decimate(win, fac, dec); const t = (T - N / 2) / sr; let f = null;
    if (!isNew) {
      const r = P.rms(dec);
      if (r > Math.max(0.004, nf * 2)) { const y = P.yin(dec, dsr, 65, 1000, 0.15); if (y && y.conf > 0.72) f = y.f; }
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
const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); fs.writeFileSync(process.argv[3], JSON.stringify(jobs.map(run)));
