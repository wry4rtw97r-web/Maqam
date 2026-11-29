// يولّد ملفات WAV لاختبارات خطة الإصدار ٦ في test/plan_wav/
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, 'plan_wav'); fs.mkdirSync(DIR, { recursive: true });
const SR = 44100;
function wav(name, x) {
  const n = x.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32000), 44 + i * 2);
  fs.writeFileSync(path.join(DIR, name), b);
}
// notes: [cents|null, dur, {vibHz, vibC, ramp, gain(tl)}]
function sing(notes, tonic, def = {}) {
  const out = []; let ph = 0;
  for (const [c, d, o0] of notes) {
    const o = { ramp: 0.04, vibHz: 0, vibC: 0, ...def, ...(o0 || {}) }, n = Math.round(d * SR);
    for (let i = 0; i < n; i++) {
      if (c == null) { out.push((Math.random() - 0.5) * 0.002); continue; }
      const tl = i / SR, cc = c + o.vibC * Math.sin(2 * Math.PI * o.vibHz * tl), f = tonic * Math.pow(2, cc / 1200); ph += 2 * Math.PI * f / SR;
      const env = Math.min(1, i / (o.ramp * SR), (n - i) / (o.ramp * SR)), g = o.gain ? o.gain(tl) : 1;
      out.push(g * env * 0.55 * (0.4 * Math.sin(ph) + 0.25 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph) + 0.08 * Math.sin(4 * ph)) + (Math.random() - 0.5) * 0.002);
    }
  }
  return out;
}
const sil = d => [null, d];
const Q = 147;
// أ١: فحص الميكروفون — سعة ثابتة، وسعة تهبط ٦ dB بين الثانية ١ والثانية ٨
wav('mc_const.wav', sing([sil(0.3), [0, 10], sil(1)], Q));
wav('mc_drop.wav', sing([sil(0.3), [0, 10, { gain: t => Math.pow(10, -6 * Math.min(1, Math.max(0, (t - 1) / 7)) / 20) }], sil(1)], Q));
// خ٩: ٢٠ ث بانقطاع ٠٫٥ ث عند العاشرة
wav('breath.wav', sing([sil(2.5), [0, 10], sil(0.5), [0, 10], sil(2)], Q));
// أ٥: ٦٠ ث فيها ٣٠ ث صوت
wav('vt60.wav', sing([sil(3), ...Array.from({ length: 6 }, () => [[0, 5], sil(5)]).flat(), sil(3)], Q));
wav('cool.wav', sing([sil(2.6), [0, 4], sil(3)], Q));
// أ٤: ختام على القرار / على الأوكتاف (تلاوة حرّة مباشرة)
wav('fin_ok.wav', sing([sil(2.6), [0, 1], [150, .5], [300, .5], [500, 1], [300, .5], [150, .5], [0, 1.5], sil(2)], Q));
wav('fin_oct.wav', sing([sil(2.6), [0, 1], [150, .5], [300, .5], [500, .5], [700, .5], [1000, .5], [1200, 1.5], sil(2)], Q));
// أ٣: تثبيت الدرجات (رفع)
const holds = (asc, sub) => [sil(0.4), ...asc.flatMap(c => [[sub[c] ?? c, 1.5], sil(0.3)]), [sub[0] ?? 0, 1.5], sil(0.5)];
const BAY = [0, 150, 300, 500, 700, 800, 1000, 1200], SIK = [0, 150, 350, 550, 700, 850, 1050, 1200];
wav('holds_b120.wav', sing(holds(BAY, { 150: 120 }), Q));
wav('holds_b140.wav', sing(holds(BAY, { 150: 140 }), Q));
wav('holds_b0p30.wav', sing(holds(BAY, { 0: 30 }), Q));
wav('holds_s180.wav', sing(holds(SIK, { 150: 180 }), Q));
// أ٣: اهتزاز ٦ هرتز ±٤٠ حول كل هدف، على توقيت تمرين «تثبيت الدرجات» (٢ ث لكل درجة وراحة ٠٫٦)
wav('holds_vib6.wav', sing([sil(2.2), ...BAY.flatMap(c => [[c, 2, { vibHz: 6, vibC: 40 }], sil(0.6)]), [0, 2, { vibHz: 6, vibC: 40 }], sil(1.5)], Q));
// أ٧: +٦٠ سنتاً ٥٠٠ م ث، و+٢٠
wav('off60.wav', sing([sil(0.4), [0, 1.5], [60, 0.5], [0, 1], [150, 1], [0, 1.5], sil(0.4)], Q));
wav('off20.wav', sing([sil(0.4), [0, 1.5], [20, 0.5], [0, 1], [150, 1], [0, 1.5], sil(0.4)], Q));
// ب١: المدى: تثبيت، ثم انزلاق، ثم تثبيت
function rangeWav(name, f0, f1) {
  const x = sing([sil(0.5), [0, 1.5]], f0); let ph = 0; const n = 2 * SR;
  for (let i = 0; i < n; i++) { const f = f0 * Math.pow(f1 / f0, i / n); ph += 2 * Math.PI * f / SR; x.push(0.55 * (0.4 * Math.sin(ph) + 0.25 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph))); }
  x.push(...sing([[0, 1.5, { ramp: 0.005 }], sil(1)], f1)); wav(name, x);
}
rangeWav('range_8.wav', 110, 220); rangeWav('range_15.wav', 110, 440);
// ب٢: الطبقات
wav('tabaqat3.wav', sing([sil(0.4), [0, 2], sil(.3), [500, 2], sil(.3), [1200, 2], sil(.3), [500, 1], sil(.3), [0, 2], sil(.4)], Q));
wav('tabaqat2.wav', sing([sil(0.4), [0, 2], sil(.3), [500, 2], sil(.3), [500, 1], sil(.3), [0, 2], sil(.4)], Q));
wav('my.wav', sing([sil(0.4), [0, 2], sil(.3), [500, 2], sil(.3), [1200, 2], sil(.3), [2400, 2], sil(.3), [1200, 1.5], sil(.3), [0, 2], sil(.4)], 110));
// ب٣: مقاطع صناعية ٠٫٥–٣ ث (حوافّ حادّة)
const RUNS = [0.5, 1.0, 2.0, 3.0];
wav('runs.wav', sing([sil(2.6), ...RUNS.flatMap(d => [[0, d, { ramp: 0.005 }], sil(0.5)]), sil(1)], Q));
// ب٤: «قَا» ٠٫٤ و٠٫٨ و١٫٢ ث
wav('madd246.wav', sing([sil(2.6), [0, 0.4, { ramp: 0.005 }], sil(0.6), [0, 0.8, { ramp: 0.005 }], sil(0.6), [0, 1.2, { ramp: 0.005 }], sil(2)], Q));
// ب٤: مقطع ١٫٥×d٦ ثم ١٫٠×d٦ (d٦ = ١٫٢ ث)
wav('long.wav', sing([sil(2.6), [0, 1.8, { ramp: 0.005 }], sil(0.6), [0, 1.2, { ramp: 0.005 }], sil(2)], Q));
// ب٥: اهتزاز ٥٫٥ هرتز ±٥٠، و٣٫٥ هرتز، وثابت
wav('vib55.wav', sing([sil(0.5), [0, 4, { vibHz: 5.5, vibC: 50 }], sil(0.5)], Q));
wav('vib35.wav', sing([sil(0.5), [0, 4, { vibHz: 3.5, vibC: 50 }], sil(0.5)], Q));
wav('vib0.wav', sing([sil(0.5), [0, 4], sil(0.5)], Q));
// ب٧: بياتي ثم صبا، وبياتي إلى آخره على القرار
const BS = [[0, 1], [150, .5], [300, 1], [500, 1.5], [700, .5], [800, .5], [700, .5], [500, 1], [300, .5], [150, .5], [0, 2]]; // ٩٫٥ ث
const SB = [[0, 1], [150, .5], [300, 1.5], [400, 1], [300, .5], [150, .5], [300, 1], [400, .5], [700, 1], [800, .5], [700, .5], [400, .5], [300, 1], [150, .5], [0, 2]]; // ١٢ ث
wav('oc_bs.wav', sing([sil(0.4), ...BS, ...BS, ...BS, ...SB, ...SB.slice(0, 7), [0, 2], sil(0.4)], Q));
wav('oc_bb.wav', sing([sil(0.4), ...BS, ...BS, ...BS, ...BS, sil(0.4)], Q));
// ب٩: ٤٠٪ و١٠٪ في أعلى ٢٠٠ سنت من المدى (المدى الأقصى ١٠٠–٣٠٠ هرتز، والجواب ٢٩٤)
wav('strain40.wav', sing([sil(0.4), [0, 3], [500, 1.5], [1200, 6], [500, 1.5], [0, 3], sil(0.4)], Q, { ramp: 0.03 }));
wav('strain10.wav', sing([sil(0.4), [0, 4], [500, 3], [1200, 1.5], [500, 2], [0, 4.5], sil(0.4)], Q, { ramp: 0.03 }));
// قلّد القارئ: القارئ لحن متصل بلا وقفة (١٢٠ هرتز)، والمستخدم على قراره ١٤٧
const MEL = [[0, 1], [150, .5], [300, .5], [500, 1], [300, .5], [150, .5], [0, 1.5]];
wav('rec_cont.wav', sing([sil(0.5), ...MEL, sil(1.2)], 120));
wav('user_cont.wav', sing([sil(2.6), ...MEL, sil(2.5)], Q));
wav('user_pause.wav', sing([sil(2.6), [0, 1], [150, .5], [300, .5], sil(0.5), [500, 1], [300, .5], [150, .5], [0, 1.5], sil(2.5)], Q));
wav('user_fin100.wav', sing([sil(2.6), ...MEL.slice(0, -1), [100, 1.5], sil(2.5)], Q));
console.log('ok', fs.readdirSync(DIR).length, 'files');
// مراجعة ٦٫١: تنبيه التمطيط في رأس الآية (قلّد القارئ)، وتسرّب صوت المكبّر
wav('rec_head.wav', sing([sil(0.5), [0, 1], [150, .5], [300, .5], [500, 1], sil(0.5), [300, .5], [0, 0.5], sil(1.2)], 120));
wav('user_head_long.wav', sing([sil(2.6), [0, 1], [150, .5], [300, .5], [500, 1], sil(0.5), [300, .5], [0, 1.5], sil(2.5)], Q));
wav('user_head_ok.wav', sing([sil(2.6), [0, 1], [150, .5], [300, .5], [500, 1], sil(0.5), [300, .5], [0, 0.7], sil(2.5)], Q));
wav('leak.wav', sing([sil(0.2), [0, 25, { gain: () => 0.08 }]], Q));
wav('leak_user.wav', sing([sil(0.2), [0, 2.4, { gain: () => 0.08 }], [0, 10]], Q));
