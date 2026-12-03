// مقطع استماع للمستخدم قبل النشر: سلالم (بياتي، راست، حجاز) صعوداً ونزولاً مع القرار، ثم انزلاق الإحماء — بالصوت البشري كما يخرجه التطبيق نفسه (RV.render)
// الاستعمال: node test/preview_voice.js /مسار/الناتج.wav   (والخادم المحلي يعمل على 8123)
const { chromium } = require('/opt/npm-tools/node_modules/playwright'); const fs = require('fs');
const OUT = process.argv[2] || '/tmp/preview_voice.wav';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext()).newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8123/#lib'); await p.waitForFunction(() => window.__T.api.RV.ready, null, { timeout: 30000 });
  const r = await p.evaluate(() => {
    const rv = __T.api.RV, sr = rv.sr, Q = 147, hz = c => Q * Math.pow(2, c / 1200), step = 0.65, gap = 0.7, parts = [];
    const lp = x => { const a = 1 - Math.exp(-2 * Math.PI * 1600 / sr), y = new Float32Array(x.length); let s = 0; for (let i = 0; i < x.length; i++) { s += a * (x[i] - s); y[i] = s; } return y; };
    const drone = dur => { const L = lp(rv.render(Q, 4, true)), n = Math.round(dur * sr), y = new Float32Array(n), f = Math.round(0.6 * sr); for (let i = 0; i < n; i++) y[i] = L[i % L.length] * 0.25 * Math.min(1, i / f, (n - i) / f); return y; };
    for (const id of ['bayati', 'rast', 'hijaz']) {
      const m = MAQAM_DATA.maqamat.find(x => x.id === id), seq = [...m.asc, ...m.asc.slice(0, -1).reverse()], total = 0.8 + seq.length * step + 0.5, y = drone(total);
      seq.forEach((c, i) => { const x = rv.render(hz(c), step - 0.03), o = Math.round((0.8 + i * step) * sr); for (let j = 0; j < x.length && o + j < y.length; j++) y[o + j] += x[j]; });
      parts.push(y, new Float32Array(Math.round(gap * sr)));
    }
    parts.push(rv.render(t => 130 * Math.pow(2, t <= 2 ? t / 2 : Math.max(0, 2 - t / 2)), 4)); // انزلاق الإحماء: ١٣٠ ← ٢٦٠ ← ١٣٠ هرتز
    const n = parts.reduce((s, x) => s + x.length, 0), all = new Float32Array(n); let o = 0, pk = 1e-6; for (const x of parts) { all.set(x, o); o += x.length; } for (const v of all) pk = Math.max(pk, Math.abs(v));
    const pcm = new Int16Array(n); for (let i = 0; i < n; i++) pcm[i] = Math.round(all[i] / pk * 0.85 * 32767);
    const u = new Uint8Array(pcm.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return { sr, b64: btoa(s), sec: n / sr };
  });
  const pcm = Buffer.from(r.b64, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(r.sr, 24); h.writeUInt32LE(r.sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(OUT, Buffer.concat([h, pcm])); console.log('wrote', OUT, r.sec.toFixed(1) + 's'); await b.close();
})();
