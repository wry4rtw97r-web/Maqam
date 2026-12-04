// اختبارات ٧٫٧: ما أُدخل من سلسلة «تعليم المقامات الموسيقية» (أحمد شفيق): سطر الصولفيج، مجموع الأبعاد، قول الشيخ في الطابع،
// روابط الشرح المرئي والأمثلة المسموعة، بطاقة السلسلة في «الدروس»، وترتيب «صنع بسحرك» الاختياري.
// التشغيل: node test/v77_tests.js (والخادم على 8123 يخدم dist). SHOTS=مجلد لحفظ لقطات الشاشة (اختياري).
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path'), cp = require('child_process');
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
const SHOTS = process.env.SHOTS;
const SOLFEGE = {
  saba: 'ري ← مي نصف بيمول ← فا ← صول بيمول ← لا ← سي بيمول ← دو ← ري بيمول',
  nahawand: 'دو ← ري ← مي بيمول ← فا ← صول ← لا بيمول ← سي ← دو',
  ajam: 'دو ← ري ← مي ← فا ← صول ← لا ← سي ← دو',
  bayati: 'ري ← مي نصف بيمول ← فا ← صول ← لا ← سي بيمول ← دو ← ري',
  sikah: 'مي نصف بيمول ← فا ← صول ← لا ← سي نصف بيمول ← دو ← ري ← مي نصف بيمول',
  hijaz: 'ري ← مي بيمول ← فا دييز ← صول ← لا ← سي بيمول ← دو ← ري',
  rast: 'دو ← ري ← مي نصف بيمول ← فا ← صول ← لا ← سي نصف بيمول ← دو',
  kurd: 'ري ← مي بيمول ← فا ← صول ← لا ← سي بيمول ← دو ← ري' };
const NVID = { saba: [3, 1], nahawand: [3, 2], ajam: [4, 2], bayati: [3, 3], sikah: [3, 3], hijaz: [3, 2], rast: [4, 3], kurd: [2, 2] };
(async () => {
  // البناء يفشل إن حُذف مصدر قول الشيخ
  let guard = false; try { cp.execSync('node src/data_build.js', { cwd: path.join(__dirname, '..'), env: { ...process.env, DROP_CITE: 'saba.teach.src' }, stdio: 'pipe' }); } catch (e) { guard = /saba\.teach/.test(String(e.stderr)); }
  cp.execSync('node src/data_build.js', { cwd: path.join(__dirname, '..'), stdio: 'pipe' });
  rec('البناء يفشل بلا مصدر لقول الشيخ', guard, String(guard));

  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.grantPermissions(['microphone'], { origin: 'http://localhost:8123' });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('maqam-trainer-v1', JSON.stringify({ healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, earHinted: true, disclaimerAck: true })); } });
  await p.goto('http://localhost:8123/#lessons'); await p.waitForTimeout(800);
  const hide = () => p.evaluate(() => { document.querySelectorAll('#notice').forEach(x => x.hidden = true); });
  await hide();
  const open = id => p.evaluate(id => { const x = document.createElement('button'); x.dataset.open = id; x.hidden = true; document.body.appendChild(x); x.click(); x.remove(); }, id);
  const card = () => p.evaluate(() => { const s = document.querySelector('#sheet'), q = x => s.querySelector(x), t = x => (q(x) || {}).textContent || '';
    return { h: t('h2'), sol: t('[data-sol]'), sum: (q('[data-sum]') || { dataset: {} }).dataset.sum, sumTxt: t('[data-sum]'), teach: t('[data-teach]'), two: !!q('[data-two]'), acc: !!q('[data-acc] a[data-yt]'),
      les: [...s.querySelectorAll('[data-vid] a.btn[data-yt]')].map(a => a.href), ex: [...s.querySelectorAll('[data-vid] a.chip[data-yt]')].map(a => a.href),
      safe: [...s.querySelectorAll('a[data-yt]')].every(a => a.target === '_blank' && /noopener/.test(a.rel) && /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/.test(a.href)), search: !!s.querySelector('a[href*="results?search_query"]') }; });

  // ١) بطاقات المقامات الثمانية
  for (const id of Object.keys(SOLFEGE)) {
    await open(id); await p.waitForTimeout(120); const c = await card();
    rec('صولفيج ' + id, c.sol.includes(SOLFEGE[id]) && (id !== 'ajam' || /مصوَّراً على دو/.test(c.sol)), c.sol.slice(0, 110));
    rec('مجموع الأبعاد ' + id, id === 'saba' ? c.sum === '1100' && /٥½ لا ٦/.test(c.sumTxt) : c.sum === '1200' && /إلى الجواب ٦،/.test(c.sumTxt), c.sum + ' ' + c.sumTxt.slice(0, 60));
    rec('قول الشيخ ومصدره ' + id, /عند المبتهل أحمد شفيق/.test(c.teach) && /المصدر: أحمد شفيق/.test(c.teach) && /ظن/.test(c.teach), c.teach.slice(0, 70));
    rec('روابط الشرح والأمثلة ' + id, c.les.length === NVID[id][0] && c.ex.length === NVID[id][1] && c.safe && c.search && c.acc && c.two, JSON.stringify([c.les.length, c.ex.length, c.safe, c.search, c.acc, c.two]));
    if (SHOTS && id === 'saba') { await p.screenshot({ path: path.join(SHOTS, 'card-top.png') }); await p.evaluate(() => document.querySelector('#sheet [data-teach]').scrollIntoView({ block: 'start' })); await p.screenshot({ path: path.join(SHOTS, 'card-teach.png') }); await p.evaluate(() => document.querySelector('#sheet [data-vid]').scrollIntoView({ block: 'center' })); await p.screenshot({ path: path.join(SHOTS, 'card-vid.png') }); }
  }
  await p.evaluate(() => document.querySelector('#sheet [data-close]').click());
  // ٧٫٨: الفروع حُذفت: لا بطاقة للهزام، والبيانات ثمانية أصول فقط
  await open('huzam'); await p.waitForTimeout(120);
  const nb = await p.evaluate(() => ({ on: document.querySelector('#sheet').classList.contains('on'), n: window.MAQAM_DATA.maqamat.length, par: window.MAQAM_DATA.maqamat.some(m => m.parent), hz: !!__T.api.MQ.huzam }));
  rec('الفروع غير موجودة (لا بطاقة للهزام)', !nb.on && nb.n === 8 && !nb.par && !nb.hz, JSON.stringify(nb));

  // ٢) بطاقة السلسلة في «الدروس»
  const ser = await p.evaluate(() => { const d = document.querySelector('#seriesBox details[data-series]'); return { n: d ? d.querySelectorAll('.list a[data-yt]').length : -1, open: d && d.open, list: !!(d && d.querySelector('a[href*="playlist?list=PLyAFZQwkpYao0Xr5fOUwMKGN53ya-bQjc"]')), first: d && d.querySelector('.list a b').textContent, src: d && /لم تُسمع/.test(d.textContent) }; });
  rec('بطاقة السلسلة: ١٦ حلقة مطوية', ser.n === 16 && !ser.open && ser.list && /الحلقة ١/.test(ser.first) && ser.src, JSON.stringify(ser));

  // ٣) الترتيب الاختياري
  const titles = () => p.evaluate(() => [...document.querySelectorAll('#lessonList .item b')].map(x => x.textContent));
  const t0 = await titles();
  const mq = t => t.filter(x => /^مقام |الغاشية/.test(x)).map(x => x.replace(/^مقام /, '').replace(/^النهاوند على آيات الغاشية$/, 'غاشية'));
  rec('الترتيب الأصلي لم يتغيّر', mq(t0).join(',') === 'بياتي,رست,سيكاه,صبا,عجم,نهاوند,غاشية,حجاز,كرد', mq(t0).join(','));
  // إنجاز البياتي ثم التبديل
  await p.evaluate(() => { const A = __T.api, l = A.lessonList().find(x => x.id === 'm-bayati'); l.steps.forEach((s, i) => { if (!s.optional) __S.done[l.id + ':' + i] = true; }); });
  await p.evaluate(() => document.querySelector('[data-porder="sanaa"]').click()); await p.waitForTimeout(1500); // الحفظ مؤجَّل ١٫٢ ث
  const t1 = await titles();
  rec('ترتيب «صنع بسحرك»', mq(t1).join(',') === 'صبا,نهاوند,غاشية,عجم,بياتي,سيكاه,حجاز,رست,كرد', mq(t1).join(','));
  rec('الدروس غير المقامية في مواضعها', t0.length === t1.length && t0.every((x, i) => /^مقام |الغاشية/.test(x) ? /^مقام |الغاشية/.test(t1[i]) : x === t1[i]), t1.length + '');
  const st = await p.evaluate(() => { const A = __T.api, L = A.lessonList(), i = L.findIndex(l => l.id === 'm-bayati'), el = document.querySelectorAll('#lessonList .item')[i]; return { on: document.querySelector('[data-porder="sanaa"]').classList.contains('on'), done: el.classList.contains('done'), lock: el.classList.contains('lock'), ds: A.dsPath().map(l => l.focus).join(','), saved: JSON.parse(localStorage.getItem('maqam-trainer-v1')).pathOrder, txt: document.querySelector('[data-porder-box]').textContent }; });
  rec('التقدّم محفوظ والدرس المنجز مفتوح', st.on && st.done && !st.lock, JSON.stringify([st.on, st.done, st.lock]));
  rec('جلسة اليوم تتبع الترتيب والاختيار محفوظ', st.ds === 'saba,nahawand,ajam,bayati,sikah,hijaz,rast,kurd' && st.saved === 'sanaa' && /صنع بسحرك/.test(st.txt) && /يقين/.test(st.txt), st.ds + ' ' + st.saved);
  if (SHOTS) { await p.evaluate(() => { document.querySelector('#seriesBox details').open = true; document.querySelector('#seriesBox').scrollIntoView({ block: 'start' }); }); await p.screenshot({ path: path.join(SHOTS, 'lessons-series.png') }); await p.evaluate(() => { document.querySelector('#seriesBox details').open = false; document.querySelector('[data-porder-box]').scrollIntoView({ block: 'start' }); }); await p.screenshot({ path: path.join(SHOTS, 'lessons-order.png') }); }
  // بعد إعادة التحميل يبقى الترتيب
  await p.reload(); await p.waitForTimeout(700); await hide();
  rec('الترتيب يبقى بعد إعادة الفتح', mq(await titles()).join(',') === 'صبا,نهاوند,غاشية,عجم,بياتي,سيكاه,حجاز,رست,كرد', '');

  // ٤) رابط الشرح داخل درس المقام
  const lv = await p.evaluate(() => { const A = __T.api, L = A.lessonList(), i = L.findIndex(l => l.id === 'm-bayati'); document.querySelectorAll('#lessonList .item')[i].click(); const s = document.querySelector('#sheet'); return { h: s.querySelector('h2').textContent, a: [...s.querySelectorAll('[data-lvid] a[data-yt]')].map(x => x.dataset.yt), steps: s.querySelectorAll('.step').length }; });
  rec('رابط الشرح في درس البياتي', lv.a.join() === 'KU7Dwi4XwOA,ZiElHi7aRXs,ya1EkPAR9po' && /بياتي/.test(lv.h) && lv.steps >= 9, JSON.stringify(lv));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'lesson-bayati.png') });
  await p.evaluate(() => document.querySelector('#sheet [data-close]').click());
  // العودة إلى الأصل
  await p.evaluate(() => document.querySelector('[data-porder="tilawa"]').click()); await p.waitForTimeout(150);
  rec('العودة إلى الترتيب الأصلي', mq(await titles()).join(',') === 'بياتي,رست,سيكاه,صبا,عجم,نهاوند,غاشية,حجاز,كرد', '');

  // ٥) «عن الأداة» والإصدار
  const ab = await p.evaluate(() => ({ about: /أحمد شفيق/.test(window.MAQAM_DATA.about) && /لم تُسمع/.test(window.MAQAM_DATA.about), kurd: window.MAQAM_DATA.maqamat.find(m => m.id === 'kurd').note }));
  rec('النسبة في «عن الأداة» وملاحظة الكرد', ab.about && /صنع بسحرك/.test(ab.kurd), ab.kurd.slice(0, 60));
  rec('لا أخطاء في الصفحة', errs.length === 0, errs.join(' | ').slice(0, 300));
  await b.close(); console.log(fails ? `\n${fails} FAIL` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
