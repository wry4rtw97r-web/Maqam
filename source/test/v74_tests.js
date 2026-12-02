// اختبارات ٧٫٤: أصوات المقامات بصوت بشري افتراضياً (النغمات، والقرار، والانزلاق) دون أي تدخل من المستخدم
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const URL0 = 'http://localhost:8123/', fs = require('fs'), path = require('path');
// ملف التلاوة من مجلد audio في جذر المستودع (لا يُنسخ إلى dist)
const MP3 = path.join(__dirname, '../../audio/basit/001001.mp3');
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
async function launch(seed) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(s => { if (!localStorage.getItem('seeded')) { localStorage.setItem('maqam-trainer-v1', s); localStorage.setItem('seeded', '1'); } }, JSON.stringify(seed));
  await ctx.addInitScript(() => { window.__n = { osc: 0, buf: 0 }; const P = AudioContext.prototype; const o = P.createOscillator, bs = P.createBufferSource; P.createOscillator = function () { window.__n.osc++; return o.apply(this, arguments); }; P.createBufferSource = function () { window.__n.buf++; return bs.apply(this, arguments); }; });
  await ctx.route(/\/audio\/basit\/001001\.mp3$/, r => r.fulfill({ status: 200, body: fs.readFileSync(MP3), headers: { 'Content-Type': 'audio/mpeg' } }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); return { b, p, errs };
}
const pitchOf = `(x, sr, a, b) => { const d = []; for (let p = Math.round(a * sr); p + 1024 <= Math.min(x.length, Math.round(b * sr)); p += 256) { const y = Pitch.yin(x.subarray(p, p + 1024), sr, 60, 1000, 0.15); if (y && y.conf > 0.7) d.push(y.f); } d.sort((u, v) => u - v); return d[d.length >> 1]; }`;
(async () => {
  // ١) أول فتح بحالة قديمة (المركّب افتراضي): ينتقل إلى صوت القارئ ويُجهَّز وحده من ملفات الموقع
  let L = await launch({ healthAck: true, qarar: 147, inst: 'voice' });
  await L.p.goto(URL0 + '#lib'); await L.p.waitForFunction(() => window.__T.api.RV.ready, null, { timeout: 30000 });
  const a = await L.p.evaluate(() => ({ inst: __S.inst, meta: __T.api.RV.meta, f0: __T.api.RV.f0, dur: __T.api.RV.x.length / __T.api.RV.sr, card: !!document.querySelector('#rvTrain [data-rvload]') }));
  rec('تجهيز تلقائي', a.inst === 'reciter' && a.meta.auto && /عبد الباسط/.test(a.meta.name) && a.dur >= 0.6 && !a.card, `النغمة «${a.inst}» · ${a.meta.name} (${a.meta.label}) · ${a.dur.toFixed(2)} ث، طبقته ${a.f0.toFixed(0)} هرتز · بطاقة التحميل مخفية ${!a.card}`);
  // ٢) نقرة درجة والسلّم: عيّنات بشرية، ولا مذبذبات للدرجات ولا للقرار
  await L.p.click('#libList [data-open="bayati"]'); await L.p.evaluate(() => { window.__n = { osc: 0, buf: 0 }; });
  await L.p.click('#pane .deg >> nth=2'); await L.p.waitForTimeout(400); const n1 = await L.p.evaluate(() => window.__n);
  await L.p.click('#pane [data-playx$=":scale"]'); await L.p.waitForTimeout(1500); const n2 = await L.p.evaluate(() => window.__n); await L.p.click('[data-close]');
  rec('الدرجات والقرار بصوت بشري', n1.buf >= 1 && n1.osc === 0 && n2.buf > n1.buf && n2.osc === 0, `نقرة: عيّنات ${n1.buf}، مذبذبات ${n1.osc} · السلّم مع القرار: عيّنات ${n2.buf}، مذبذبات ${n2.osc}`);
  // ٣) دقة طبقة القرار الممتد واتصال حلقته
  const d = await L.p.evaluate(`(() => { const rv = __T.api.RV, x = rv.render(147, 4, true), pf = ${pitchOf}; const f = pf(x, rv.sr, 0.2, 3.8); const j = Math.abs(x[x.length - 1] - x[0]); let mx = 0; for (let i = 1; i < x.length; i++) mx = Math.max(mx, Math.abs(x[i] - x[i - 1])); return { err: 1200 * Math.log2(f / 147), seam: j, step: mx, len: x.length / rv.sr }; })()`);
  rec('القرار الممتد', Math.abs(d.err) <= 8 && d.seam <= d.step * 1.5, `خطأ الطبقة ${d.err.toFixed(1)} سنت · طول الحلقة ${d.len.toFixed(2)} ث · قفزة الوصل ${d.seam.toFixed(3)} (أكبر خطوة داخلها ${d.step.toFixed(3)})`);
  // ٤) الانزلاق: يبدأ من الطبقة الدنيا ويبلغ العليا ثم يعود
  const g = await L.p.evaluate(`(() => { const rv = __T.api.RV, pf = ${pitchOf}; __AE.init(); const b = rv.glideBuf(130, 260, 4, true), x = b.getChannelData(0), sr = b.sampleRate; return { s: pf(x, sr, 0.05, 0.3), m: pf(x, sr, 1.85, 2.15), e: pf(x, sr, 3.6, 3.9) }; })()`);
  const ce = (f, r) => 1200 * Math.log2(f / r);
  rec('الانزلاق بصوت بشري', Math.abs(ce(g.s, 130 * Math.pow(2, 0.175 / 2))) < 50 && Math.abs(ce(g.m, 260)) < 50 && Math.abs(ce(g.e, 130 * Math.pow(2, 0.25 / 2))) < 50, `البداية ${g.s.toFixed(0)} · القمة ${g.m.toFixed(0)} · النهاية ${g.e.toFixed(0)} هرتز (المتوقع في منتصف نوافذ القياس ١٣٨ ← ٢٦٠ ← ١٤٢)`);
  await L.p.evaluate(() => { window.__n = { osc: 0, buf: 0 }; __T.glides = []; __AE.glide(130, 260, 1, true); }); const n3 = await L.p.evaluate(() => ({ ...window.__n, h: __T.glides[0].human }));
  rec('الإحماء يستعمل الصوت البشري', n3.h && n3.osc === 0 && n3.buf === 1, `مذبذبات ${n3.osc}، عيّنات ${n3.buf}`);
  rec('أخطاء ١', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();
  // ٥) من اختار غير صوت القارئ بعد الترحيل يبقى اختياره (لا يُفرض عليه)
  L = await launch({ healthAck: true, qarar: 147, inst: 'pure', instV: 74 }); await L.p.goto(URL0 + '#lib'); await L.p.waitForTimeout(600);
  const k = await L.p.evaluate(() => __S.inst); rec('احترام الاختيار', k === 'pure', `النغمة «${k}»`); await L.b.close();
  console.log(fails ? `\n${fails} FAIL` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
