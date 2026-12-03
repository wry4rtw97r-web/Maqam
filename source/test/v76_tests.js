// اختبارات ٧٫٦: الصوت البشري الحقيقي للنغمات — تسجيل إنسان يمدّ «آ» من مصدر مرخّص (voice/)، وليس من تلاوة — للدرجات والقرار والانزلاق
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const URL0 = 'http://localhost:8123/';
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
async function launch(seed, block) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(s => { if (!localStorage.getItem('seeded')) { localStorage.setItem('maqam-trainer-v1', s); localStorage.setItem('seeded', '1'); } }, JSON.stringify(seed));
  await ctx.addInitScript(() => { window.__n = { osc: 0, buf: 0 }; const P = AudioContext.prototype; const o = P.createOscillator, bs = P.createBufferSource; P.createOscillator = function () { window.__n.osc++; return o.apply(this, arguments); }; P.createBufferSource = function () { window.__n.buf++; return bs.apply(this, arguments); }; });
  const reqs = []; ctx.on('request', r => reqs.push(r.url()));
  if (block) await ctx.route(/\/voice\//, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); return { b, p, errs, reqs };
}
const QURAN_AUDIO = /\/audio\/(?!test\.txt)|everyayah|islamic\.network|quran\.com|qurancdn/;
const HELPERS = `
  const pf = (x, sr, a, b) => { const d = []; for (let p = Math.round(a * sr); p + 1024 <= Math.min(x.length, Math.round(b * sr)); p += 256) { const y = Pitch.yin(x.subarray(p, p + 1024), sr, 60, 1000, 0.15); if (y && y.conf > 0.7) d.push(y.f); } return d; };
  const med = d => { const s = [...d].sort((u, v) => u - v); return s[s.length >> 1]; };
  // غلاف طيفي منعَّم (لوغاريتمي) بين ٣٠٠ و٣٥٠٠ هرتز: متوسط طيف القدرة ثم تنعيم غاوسي بعرض الطبقة، فيبقى الغلاف لا التوافقيات
  const env = (x, sr, f0) => { const G = []; for (let f = 100; f <= 4000; f += 25) G.push(f); const P = new Float64Array(G.length), N = 2048; let nf = 0;
    for (let p = 0; p + N <= x.length; p += N) { nf++; G.forEach((f, gi) => { const w = 2 * Math.PI * f / sr; let re = 0, im = 0; for (let i = 0; i < N; i++) { const v = x[p + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1))); re += v * Math.cos(w * i); im += v * Math.sin(w * i); } P[gi] += re * re + im * im; }); }
    const E = []; G.forEach((f, k) => { if (f < 300 || f > 3500) return; let s = 0, ws = 0; G.forEach((g, j) => { const w = Math.exp(-0.5 * ((g - f) / f0) ** 2); s += w * P[j]; ws += w; }); E.push(Math.log(s / ws + 1e-12)); }); return E; };
  const corr = (a, b) => { const n = a.length, ma = a.reduce((u, v) => u + v, 0) / n, mb = b.reduce((u, v) => u + v, 0) / n; let sab = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return sab / Math.sqrt(sa * sb); };
`;
(async () => {
  // ١) حالة قديمة (المركّب افتراضي): تنتقل إلى الصوت البشري، ويُجهَّز وحده من ملف voice/ على الموقع نفسه
  let L = await launch({ healthAck: true, qarar: 147, inst: 'voice' });
  await L.p.goto(URL0 + '#lib'); await L.p.waitForFunction(() => window.__T.api.RV.ready, null, { timeout: 30000 });
  const a = await L.p.evaluate(() => { const r = __T.api.RV; return { inst: __S.inst, v: __S.instV, f0: r.f0, sr: r.sr, dur: r.x.length / r.sr, sd: r.sd, name: __T.api.HV.name, note: __T.api.HV.note, marks: r.marks.length, bank: r.bank.map(v => Math.round(v.f0)) }; });
  const vreq = L.reqs.filter(u => /\/voice\//.test(u));
  rec('ترحيل وتجهيز تلقائي', a.inst === 'singer' && a.v === 76 && a.dur >= 1.0 && a.f0 > 90 && a.f0 < 230 && a.bank.length >= 1 && a.bank.every((f, i) => !i || f > a.bank[i - 1]) && vreq.length === 1 && /singer_m_a\.wav$/.test(vreq[0]), `النغمة «${a.inst}» · العيّنة ${a.dur.toFixed(2)} ث على ${a.f0.toFixed(1)} هرتز (${a.sr} هرتز، ${a.marks} علامة، تفاوت طبقتها ${a.sd.toFixed(1)} سنت) · طلبات voice/: ${vreq.length} · نغمات البنك (هرتز): ${a.bank.join('، ')}`);
  rec('بيان المصدر', a.name && !/__HV/.test(a.name + a.note) && /ليس من تلاوة/.test(a.note) && /CC BY 3\.0/.test(a.note) && /بيركلي/.test(a.note) && /عُدّلت/.test(a.note), `«${a.name}» · ${a.note.slice(0, 90)}…`);
  // ٢) الدرجة والسلّم مع القرار: عيّنات بشرية بلا مذبذبات
  await L.p.click('#libList [data-open="bayati"]'); await L.p.evaluate(() => { window.__n = { osc: 0, buf: 0 }; });
  await L.p.click('#pane .deg >> nth=2'); await L.p.waitForTimeout(400); const n1 = await L.p.evaluate(() => window.__n);
  await L.p.click('#pane [data-playx$=":scale"]'); await L.p.waitForTimeout(1500); const n2 = await L.p.evaluate(() => window.__n); await L.p.click('[data-close]');
  rec('الدرجات والقرار بصوت بشري', n1.buf >= 1 && n1.osc === 0 && n2.buf > n1.buf && n2.osc === 0, `نقرة: عيّنات ${n1.buf}، مذبذبات ${n1.osc} · السلّم مع القرار: عيّنات ${n2.buf}، مذبذبات ${n2.osc}`);
  // ٣) دقة الطبقة على درجات المقام (ومنها ربع التون) وثباتها
  const P = await L.p.evaluate(`(() => { ${HELPERS} const rv = __T.api.RV; return [-700, -350, 0, 150, 350, 700, 1200, 1500].map(c => { const hz = 147 * Math.pow(2, c / 1200), x = rv.render(hz, 1.5), d = pf(x, rv.sr, 0.1, 1.4).map(f => 1200 * Math.log2(f / hz)), m = med(d), mu = d.reduce((u, v) => u + v, 0) / d.length; return { c, err: m, sd: Math.sqrt(d.reduce((u, v) => u + (v - mu) ** 2, 0) / d.length), n: d.length }; }); })()`);
  rec('دقة الطبقة', P.every(x => x.n > 20 && Math.abs(x.err) <= 5 && x.sd <= 6), P.map(x => `${x.c}¢: خطأ ${x.err.toFixed(1)}، تذبذب ${x.sd.toFixed(1)}`).join(' · '));
  // ٣ب) مسح كامل للمدى (كل ٥٠ سنتاً من ٩٠ إلى ٣٦٠ هرتز): لا درجة تخرج عن طبقتها
  const W = await L.p.evaluate(`(() => { ${HELPERS} const rv = __T.api.RV, out = []; for (let c = -850; c <= 1550; c += 50) { const hz = 147 * Math.pow(2, c / 1200), x = rv.render(hz, 1.0), d = pf(x, rv.sr, 0.1, 0.9).map(f => 1200 * Math.log2(f / hz)); out.push({ c, n: d.length, err: d.length ? med(d) : 99, from: Math.round(1200 * Math.log2(hz / rv.pick(hz).f0)) }); } return out; })()`);
  const wb = W.reduce((a, b) => Math.abs(b.err) > Math.abs(a.err) ? b : a), ws = W.reduce((a, b) => Math.abs(b.from) > Math.abs(a.from) ? b : a);
  rec('مسح المدى', W.every(x => x.n > 10 && Math.abs(x.err) <= 6), `${W.length} درجة · أسوأ خطأ ${wb.err.toFixed(1)} سنت عند ${wb.c}¢ · أبعد نقل عن نغمة مسجّلة ${ws.from} سنت عند ${ws.c}¢`);
  // ٤) طابع الصوت محفوظ عند النقل (الغلاف الطيفي يشبه المصدر، بخلاف تسريع العيّنة)
  const F = await L.p.evaluate(`(() => { ${HELPERS} const rv = __T.api.RV, sr = rv.sr, e0 = env(rv.x, sr, rv.f0); const up = c => { const hz = rv.f0 * Math.pow(2, c / 1200); return corr(e0, env(rv.render(hz, 1.5, false, rv.main), sr, hz)); }; const rs = Float32Array.from({ length: rv.x.length >> 1 }, (_, i) => rv.x[2 * i]); return { p700: up(700), p1200: up(1200), m700: up(-700), res: corr(e0, env(rs, sr, 2 * rv.f0)) }; })()`);
  rec('طابع الصوت محفوظ', F.p700 >= 0.85 && F.p1200 >= 0.8 && F.m700 >= 0.85 && F.res < F.p1200 - 0.1, `تشابه الغلاف مع المصدر: +٧٠٠ ${F.p700.toFixed(2)} · +١٢٠٠ ${F.p1200.toFixed(2)} · −٧٠٠ ${F.m700.toFixed(2)} · وبتسريع العيّنة (+١٢٠٠) ${F.res.toFixed(2)}`);
  // ٥) القرار الممتد: طبقته واتصال حلقته
  const d = await L.p.evaluate(`(() => { ${HELPERS} const rv = __T.api.RV, x = rv.render(147, 4, true); const f = med(pf(x, rv.sr, 0.2, 3.8)); const j = Math.abs(x[x.length - 1] - x[0]); let mx = 0; for (let i = 1; i < x.length; i++) mx = Math.max(mx, Math.abs(x[i] - x[i - 1])); return { err: 1200 * Math.log2(f / 147), seam: j, step: mx, len: x.length / rv.sr }; })()`);
  rec('القرار الممتد', Math.abs(d.err) <= 5 && d.seam <= d.step * 1.5 && Math.abs(d.len - 4) < 0.01, `خطأ الطبقة ${d.err.toFixed(1)} سنت · طول الحلقة ${d.len.toFixed(2)} ث · قفزة الوصل ${d.seam.toFixed(3)} (أكبر خطوة داخلها ${d.step.toFixed(3)})`);
  // ٦) الانزلاق: من الدنيا إلى العليا ثم يعود (القياس في منتصف نوافذ، فالمتوقع ١٣٨ ← ٢٦٠ ← ١٤٢)
  const g = await L.p.evaluate(`(() => { ${HELPERS} const rv = __T.api.RV; __AE.init(); const b = rv.glideBuf(130, 260, 4, true), x = b.getChannelData(0), sr = b.sampleRate; return { s: med(pf(x, sr, 0.05, 0.3)), m: med(pf(x, sr, 1.85, 2.15)), e: med(pf(x, sr, 3.6, 3.9)) }; })()`);
  const ce = (f, r) => 1200 * Math.log2(f / r);
  rec('الانزلاق بصوت بشري', Math.abs(ce(g.s, 130 * Math.pow(2, 0.175 / 2))) < 40 && Math.abs(ce(g.m, 260)) < 40 && Math.abs(ce(g.e, 130 * Math.pow(2, 0.25 / 2))) < 40, `البداية ${g.s.toFixed(0)} · القمة ${g.m.toFixed(0)} · النهاية ${g.e.toFixed(0)} هرتز`);
  await L.p.evaluate(() => { window.__n = { osc: 0, buf: 0 }; __T.glides = []; __AE.glide(130, 260, 1, true); }); const n3 = await L.p.evaluate(() => ({ ...window.__n, h: __T.glides[0].human }));
  rec('الإحماء يستعمل الصوت البشري', n3.h && n3.osc === 0 && n3.buf === 1, `مذبذبات ${n3.osc}، عيّنات ${n3.buf}`);
  // ٧) الإعدادات: الخيار ظاهر ومفعّل، والرجوع إلى المركّب ممكن ثم العودة
  await L.p.evaluate(() => openSettings()); await L.p.waitForTimeout(200);
  const s1 = await L.p.evaluate(() => ({ on: !!document.querySelector('[data-inst="singer"].on'), note: [...document.querySelectorAll('p.small')].some(e => /ليس من تلاوة/.test(e.textContent)), old: /حمّل صوت القارئ|صوت القارئ \(حقيقي\)/.test(document.body.innerHTML), fn: typeof window.rvLoad + '/' + typeof window.rvCapture + '/' + typeof window.rvExtract }));
  await L.p.evaluate(() => { window.__n = { osc: 0, buf: 0 }; }); await L.p.click('[data-inst="voice"]'); await L.p.waitForTimeout(300); const s2 = await L.p.evaluate(() => ({ inst: __S.inst, ...window.__n }));
  await L.p.evaluate(() => { window.__n = { osc: 0, buf: 0 }; }); await L.p.click('[data-inst="singer"]'); await L.p.waitForTimeout(300); const s3 = await L.p.evaluate(() => ({ inst: __S.inst, ...window.__n }));
  rec('الإعدادات', s1.on && s1.note && !s1.old && s1.fn === 'undefined/undefined/undefined' && s2.inst === 'voice' && s2.osc > 0 && s2.buf === 0 && s3.inst === 'singer' && s3.buf >= 1 && s3.osc === 0, `«صوت بشري حقيقي» مفعّل ${s1.on} · بيان «ليس من تلاوة» ${s1.note} · بقايا «صوت القارئ» ${s1.old} (دواله: ${s1.fn}) · المركّب: مذبذبات ${s2.osc} · العودة: عيّنات ${s3.buf}`);
  // ٨) لا شيء من ملفات التلاوة يُطلب للنغمات، وأي مقطع قديم محفوظ من تلاوة يُمسح عند الفتح
  const q1 = L.reqs.filter(u => QURAN_AUDIO.test(u));
  await L.p.evaluate(() => new Promise((res, rej) => { const r = indexedDB.open('maqam-trainer', 1); r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put({ pcm: new Int16Array(100), sr: 22050 }, 'rv'); tx.oncomplete = res; tx.onerror = rej; }; r.onerror = rej; }));
  await L.p.reload(); await L.p.waitForFunction(() => window.__T.api.RV.ready, null, { timeout: 30000 }); await L.p.waitForTimeout(500);
  const old = await L.p.evaluate(() => new Promise(res => { const r = indexedDB.open('maqam-trainer', 1); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('rv'); q.onsuccess = () => res(q.result == null ? 'ممسوح' : 'باقٍ'); }; }));
  rec('لا شيء من تلاوة', q1.length === 0 && old === 'ممسوح', `طلبات ملفات التلاوة أثناء عزف النغمات: ${q1.length} · المقطع القديم المحفوظ: ${old}`);
  rec('أخطاء ١', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();
  // ٩) من اختار غير الصوت البشري بعد الترحيل يبقى اختياره، ولا يُحمَّل الملف
  L = await launch({ healthAck: true, qarar: 147, inst: 'pure', instV: 76 }); await L.p.goto(URL0 + '#lib'); await L.p.waitForTimeout(800);
  const k = await L.p.evaluate(() => __S.inst); const kv = L.reqs.filter(u => /\/voice\//.test(u)).length; rec('احترام الاختيار', k === 'pure' && kv === 0, `النغمة «${k}» · طلبات voice/: ${kv}`); await L.b.close();
  // ٩ب) العود حُذف: لا خيار له، ومن كان عليه ينتقل إلى الصوت البشري
  L = await launch({ healthAck: true, qarar: 147, inst: 'oud', instV: 76 }); await L.p.goto(URL0 + '#lib'); await L.p.waitForTimeout(800); await L.p.evaluate(() => openSettings()); await L.p.waitForTimeout(200);
  const od = await L.p.evaluate(() => ({ inst: __S.inst, chip: !!document.querySelector('[data-inst="oud"]'), chips: [...document.querySelectorAll('[data-inst]')].map(e => e.dataset.inst).join('،') }));
  rec('حذف العود', od.inst === 'singer' && !od.chip && od.chips === 'singer،voice،pure' && !L.errs.length, `من كان على العود صار «${od.inst}» · الخيارات: ${od.chips}`); await L.b.close();
  // ١٠) إن تعذّر الملف (بلا إنترنت أول مرة): يُعزف بالمركّب بلا أخطاء
  L = await launch({ healthAck: true, qarar: 147 }, true); await L.p.goto(URL0 + '#lib'); await L.p.waitForTimeout(800);
  await L.p.click('#libList [data-open="bayati"]'); await L.p.evaluate(() => { window.__n = { osc: 0, buf: 0 }; }); await L.p.click('#pane .deg >> nth=2'); await L.p.waitForTimeout(400);
  const fb = await L.p.evaluate(() => ({ inst: __S.inst, ready: __T.api.RV.ready, ...window.__n, log: (window.__errs || []).some(e => /human voice/.test(e)) }));
  rec('الاحتياط عند تعذّر الملف', fb.inst === 'singer' && !fb.ready && fb.osc > 0 && fb.log && !L.errs.length, `النغمة «${fb.inst}»، العيّنة جاهزة ${fb.ready} · عُزفت بالمركّب (مذبذبات ${fb.osc}) · سُجّل السبب ${fb.log} · أخطاء الصفحة: ${L.errs.join(' | ') || 'لا'}`); await L.b.close();
  console.log(fails ? `\n${fails} FAIL` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
