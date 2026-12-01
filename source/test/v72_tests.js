// اختبارات ٧٫٢: نص الآية ملوّناً بأحكام التجويد (بيانات Quran-Lab/quran-g2p المثبّتة على إيداع بعينه).
// التشغيل: node test/v72_tests.js (والخادم على 8123 يخدم dist).
// يحتاج نسخة محلية من quran-g2p على الإيداع المثبّت في TJ_SRC (لا تُرفع إلى هذا المستودع):
//   git clone https://github.com/Quran-Lab/quran-g2p /tmp/g2p && git -C /tmp/g2p checkout 61d88584bfae933c788bd26de4494421933a6c07
//   TJ_DIR=/tmp/g2p node test/v72_tests.js
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path'), AUD = path.join(__dirname, '..', '..', 'audio');
const DIR = process.env.TJ_DIR || '/home/claude/ext/g2p';
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
// نص تنزيل كما تعيده الواجهة البرمجية (البسملة في أول السورة)، مفهرساً برقم الآية في المصحف كله
const TXT = fs.readFileSync(path.join(DIR, 'data/tanzil-uthmani.txt')), LINES = TXT.toString('utf8').split('\n').filter(l => l && l[0] !== '#'), BY = {};
LINES.forEach((l, i) => { const [s, a, t] = l.split('|'); BY[i + 1] = { s: +s, a: +a, t }; });
const gid = (s, a) => +Object.keys(BY).find(k => BY[k].s === s && BY[k].a === a);
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  let raw = 0; const ALT = {}; // نصوص مغيَّرة عمداً لاختبار المطابقة
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await ctx.route(/raw\.githubusercontent\.com\/Quran-Lab\/quran-g2p\/61d88584bfae933c788bd26de4494421933a6c07\//, r => { raw++; const f = path.join(DIR, new URL(r.request().url()).pathname.split('/').slice(4).join('/')); return r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'text/plain; charset=utf-8' } }); });
  await ctx.route(/api\.alquran\.cloud\/v1\/ayah\/(\d+)/, r => { const n = +r.request().url().match(/ayah\/(\d+)/)[1]; return r.fulfill({ status: 200, body: JSON.stringify({ data: { text: ALT[n] || BY[n].t } }), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' } }); });
  await ctx.route('**/audio/**', r => { const u = new URL(r.request().url()), f = path.join(AUD, u.pathname.replace(/^.*\/audio\//, '')); return fs.existsSync(f) ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'Content-Type': f.endsWith('.json') ? 'application/json' : 'audio/mpeg' } }) : r.fulfill({ status: 404 }); });
  await ctx.addInitScript(() => { if (!localStorage.getItem('maqam-trainer-v1')) localStorage.setItem('maqam-trainer-v1', JSON.stringify({ healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, earHinted: true, disclaimerAck: true })); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8123/#train'); await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelectorAll('.sheet.on,#sheet').forEach(x => x.classList.remove('on')); });
  rec('الإصدار', await p.evaluate(() => document.body.innerHTML.includes('٧٫٢')) && fs.readFileSync(path.join(__dirname, '..', 'dist', 'sw.js'), 'utf8').includes("'maqam-v7.2'"), '٧٫٢ و maqam-v7.2');
  const ui = await p.evaluate(() => { const $ = q => document.querySelector(q), A = __T.api; A.setSrc('ex'); const o = { exKey: $('#tjKey').hidden, exOpt: $('#oTjL').hidden }; A.setSrc('qari'); o.qKey = !$('#tjKey').hidden; o.qOpt = !$('#oTjL').hidden; o.closed = !$('#tjKey').open; o.def = __S.tj === true && $('#oTj').checked; return o; });
  rec('المفتاح والخيار في «قلّد القارئ» فقط، والمفتاح مطويّ، والتلوين مفعّل افتراضياً', ui.exKey && ui.exOpt && ui.qKey && ui.qOpt && ui.closed && ui.def, JSON.stringify(ui));
  // الفاتحة ١: يُحمَّل النص وتُنزَّل البيانات وتُلوَّن
  await p.evaluate(() => { const $ = q => document.querySelector(q); $('#qReciter').value = 'basit'; $('#qSurah').value = '1'; $('#qSurah').dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => __T.qari && __T.qari.ref && __T.api.TJ.ok(), null, { timeout: 60000 });
  await p.waitForTimeout(500);
  // المطابقة مع المصدر على آيات معروفة (فئات بالاسم)
  const M = await p.evaluate(([t21, t210, t17, t951, t23]) => {
    const { TJ, noBasmala } = __T.api, nm = c => c < 0 ? '' : ['mj', 'mw', 'qa', 'gh', 'id', 'ik', 'iq', 'ml'][c];
    const tz = x => x.replace(/([\u064B-\u0650])\u0651/g, '\u0651$1'); // ترتيب الحركات في نص تنزيل: الشدة أولاً
    const at = (s, a, t, sub, k = 0) => { const m = TJ.map(s, a, t); if (!m) return 'null'; const i = t.indexOf(tz(sub)); if (i < 0) return 'nosub'; return nm(m[i + k]); };
    const a21 = noBasmala(t21), a951 = noBasmala(t951), a210 = t210, a17 = t17;
    return {
      basm: a21 === 'الٓمٓ', basm95: a951.startsWith(tz('وَٱلتِّينِ')),
      lazim21: at(2, 1, a21, 'مٓ'), lazim17: at(1, 7, a17, '\u0627\u0653', 0), lam21: at(2, 1, a21, 'لٓ'), iqlab: at(2, 10, a210, 'أَلِيمٌۢ', 5), qalq: at(2, 3, t23, 'زَقْ', 2),
      htm: /tj-iq/.test(TJ.html(2, 10, a210)) && /tj-ml/.test(TJ.html(1, 7, a17)),
      // نص يختلف حرفاً واحداً: تُنقل المواضع؛ ونص مختلف كثيراً: لا يُلوَّن
      near: (() => { const t = a17.replace(tz('ٱلْمَغْضُوبِ'), tz('ٱلمَغْضُوبِ')), m = TJ.map(1, 7, t); return t !== a17 && !!m && nm(m[t.indexOf('\u0627\u0653')]) === 'ml'; })(),
      far: TJ.map(1, 7, 'نص مختلف تماماً عن الآية') === null,
      words: (TJ.words(__T.qari) || []).length === __T.api.CT.words(__T.qari.text).length,
    };
  }, [BY[gid(2, 1)].t, BY[gid(2, 10)].t, BY[gid(1, 7)].t, BY[gid(95, 1)].t, BY[gid(2, 3)].t]);
  rec('حذف البسملة كالمصدر (ومنها ٩٥:١)', M.basm && M.basm95, JSON.stringify({ b: M.basm, b95: M.basm95 }));
  rec('مواضع الأحكام تطابق المصدر', M.lazim21 === 'ml' && M.lam21 === 'ml' && M.lazim17 === 'ml' && M.iqlab === 'iq' && M.qalq === 'qa' && M.htm, JSON.stringify(M));
  rec('اختلاف يسير يُنقل واختلاف كبير لا يُلوَّن', M.near && M.far, JSON.stringify({ near: M.near, far: M.far }));
  rec('مقاطع لكل كلمة على اللوحة', M.words, String(M.words));
  // الرسم على اللوحة: ألوان الأحكام ظاهرة في سطر الكلمات
  const pix = async () => p.evaluate(() => {
    const C = __C, cv = C.cv, g = cv.getContext('2d'), cols = __T.api.TJ.cols().map(s => s.match(/\d+/g).map(Number)), r = cv.width / C.W, y0 = Math.floor((C.H - C.FS() * 2.4) * r), d = g.getImageData(0, y0, cv.width, cv.height - y0).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && cols.some(c => Math.abs(c[0] - d[i]) + Math.abs(c[1] - d[i + 1]) + Math.abs(c[2] - d[i + 2]) < 40)) n++;
    return n;
  });
  await p.evaluate(() => { __T.qari && (__T.api.TJ._c = null); __C.draw(); });
  const on1 = await pix();
  rec('الألوان على اللوحة', on1 > 30, String(on1));
  const dom = await p.evaluate(() => { const e = document.querySelector('#ayahText'); return { n: e.querySelectorAll('.tj').length, txt: e.textContent }; });
  rec('نص الآية المكتوب ملوّن ونصّه لم يتغيّر', dom.n > 0 && dom.txt.startsWith(BY[1].t), JSON.stringify(dom));
  // وضع الحفظ: الكلمة المخفية لا تُلوَّن
  const memo = await p.evaluate(() => {
    const T = __T, TJ = T.api.TJ, o0 = TJ.paint; let calls = 0; TJ.paint = function () { calls++; return o0.apply(this, arguments); };
    document.querySelector('[data-memo="3"]').click(); __C.draw(); const hid = calls; calls = 0;
    const e = document.querySelector('#ayahText'), sp = e.querySelector('.tj'), blurInherit = sp ? getComputedStyle(sp).color === getComputedStyle(e).color : false;
    e.classList.add('peek'); const peekCol = sp ? getComputedStyle(sp).color !== getComputedStyle(e).color : false; e.classList.remove('peek');
    document.querySelector('[data-memo="2"]').click(); __C.draw(); const half = calls; calls = 0;
    document.querySelector('[data-memo="0"]').click(); __C.draw(); const all = calls; TJ.paint = o0; return { hid, half, all, blurInherit, peekCol };
  });
  rec('وضع الحفظ: لا تلوين للمخفي', memo.hid === 0 && memo.half > 0 && memo.half < memo.all && memo.blurInherit && memo.peekCol, JSON.stringify(memo));
  // الإطفاء
  const off = await p.evaluate(() => { const o = document.querySelector('#oTj'); o.checked = false; o.dispatchEvent(new Event('change', { bubbles: true })); return { spans: document.querySelectorAll('#ayahText .tj').length, key: document.querySelector('#tjKey').hidden, s: __S.tj }; });
  const off1 = await pix();
  rec('يمكن إطفاء التلوين', off.spans === 0 && off.key && off.s === false && off1 < on1 / 10, JSON.stringify({ ...off, pix: off1 }));
  await p.evaluate(() => { const o = document.querySelector('#oTj'); o.checked = true; o.dispatchEvent(new Event('change', { bubbles: true })); });
  const back = await p.evaluate(() => document.querySelectorAll('#ayahText .tj').length);
  const keyTxt = await p.evaluate(() => { const k = document.querySelector('#tjKey'); k.open = true; return k.textContent; });
  rec('المفتاح: الفئات الست والمصدر وزر الإطفاء', back > 0 && ['الغنة', 'الإخفاء', 'الإدغام', 'الإقلاب', 'القلقلة', 'المد اللازم', 'المد المتصل'].every(w => keyTxt.includes(w)) && keyTxt.includes('حفص') && keyTxt.includes('أطفئ التلوين'), keyTxt.slice(0, 160));
  const about = await p.evaluate(() => document.body.innerHTML.includes('quran-g2p') && document.body.innerHTML.includes('NPL-1.3'));
  rec('النسبة في «عن الأداة»', about, String(about));
  // آية نصّها مختلف كثيراً: رسالة في المفتاح ولا تلوين
  await p.evaluate(() => { const $ = q => document.querySelector(q); $('#qAyah').value = '3'; });
  ALT[3] = 'نص مختلف تماماً عن الآية الثالثة';
  await p.evaluate(() => { try { localStorage.removeItem('ayah:3'); } catch (e) { } const $ = q => document.querySelector(q); $('#qAyah').dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => __T.qari && __T.qari.key === 'basit:1:3' && __T.qari.text, null, { timeout: 60000 });
  await p.waitForTimeout(300);
  const miss = await p.evaluate(() => ({ spans: document.querySelectorAll('#ayahText .tj').length, msg: document.querySelector('#tjKeyB').textContent.includes('يختلف') }));
  rec('آية لا تطابق: لا تلوين ورسالة', miss.spans === 0 && miss.msg, JSON.stringify(miss));
  // بعد إعادة الفتح: من ذاكرة الجهاز بلا تنزيل
  const before = raw; await p.reload(); await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelectorAll('.sheet.on,#sheet').forEach(x => x.classList.remove('on')); __T.api.setSrc('qari'); const $ = q => document.querySelector(q); $('#qSurah').value = '1'; $('#qSurah').dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => __T.api.TJ.ok(), null, { timeout: 30000 });
  rec('يُنزَّل مرة واحدة ثم من ذاكرة الجهاز', before === 2 && raw === 2, `${before} ثم ${raw}`);
  rec('بلا أخطاء', !errs.length, errs.join(' | ') || 'لا');
  await b.close(); console.log(fails ? `\n${fails} FAIL` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
