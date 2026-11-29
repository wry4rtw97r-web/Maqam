// «قارئ» صناعي: نبضات حنجرية عبر مرشّحات صيغ /a/ (F1 730، F2 1090، F3 2440) مع اهتزاز ٥٫٥ هرتز، وينتهي بمدّ ثابت طويل
const fs = require('fs'), SR = 44100;
function res(x, f, bw) { const r = Math.exp(-Math.PI * bw / SR), th = 2 * Math.PI * f / SR, a1 = -2 * r * Math.cos(th), a2 = r * r, g = 1 - r; const y = new Float64Array(x.length); for (let i = 0; i < x.length; i++) y[i] = g * x[i] - a1 * (y[i - 1] || 0) - a2 * (y[i - 2] || 0); return y; }
function voice(notes, f0) { // notes [[cents|null, dur, vibC]]
  const src = []; let ph = 0;
  for (const [c, d, vc = 0] of notes) { const n = Math.round(d * SR); for (let i = 0; i < n; i++) { if (c == null) { src.push(0); continue; } const f = f0 * Math.pow(2, (c + vc * Math.sin(2 * Math.PI * 5.5 * i / SR)) / 1200); const p0 = ph; ph = (ph + f / SR) % 1; const env = Math.min(1, i / (0.03 * SR), (n - i) / (0.05 * SR)); src.push(ph < p0 ? env : 0); } }
  let x = Float64Array.from(src); const lf = new Float64Array(x.length); for (let i = 0; i < x.length; i++) lf[i] = x[i] + 0.97 * (lf[i - 1] || 0); x = lf; // نبضة حنجرية ممالة
  const y = res(x, 730, 90).map((v, i, a) => v); const y2 = res(x, 1090, 110), y3 = res(x, 2440, 170); const out = new Float64Array(x.length); let pk = 0; for (let i = 0; i < x.length; i++) { out[i] = y[i] + 0.6 * y2[i] + 0.25 * y3[i]; }
  // إزالة الانحراف المستمر
  let m = 0; for (let i = 0; i < out.length; i++) { m = 0.999 * m + 0.001 * out[i]; out[i] -= m; pk = Math.max(pk, Math.abs(out[i])); }
  return Array.from(out, v => v / pk * 0.6 + (Math.random() - 0.5) * 0.001);
}
function wav(path, x) { const n = x.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32000), 44 + i * 2); fs.writeFileSync(path, b); }
wav(__dirname + '/plan_wav/reciter_syn.wav', [...voice([[null, 2.6], [0, 0.4], [300, 0.3], [150, 0.3], [500, 0.35], [null, 0.15], [200, 0.3], [0, 2.2, 40], [null, 0.6]], 140)]);
console.log('ok');
