// اختبارات ٧٫١: تلاوة آيات متتابعة في «قلّد القارئ» — على الفاتحة ١–٧ من ملفات audio/ الحقيقية في المستودع.
// التشغيل: node test/v71_tests.js (والخادم على 8123 يخدم dist)؛ يستغرق نحو ثلاث دقائق لأن الآيات تُتلى بزمنها الحقيقي.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path'), AUD = path.join(__dirname, '..', '..', 'audio');
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.grantPermissions(['microphone'], { origin: 'http://localhost:8123' });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.route('**/audio/**', r => { const u = new URL(r.request().url()), f = path.join(AUD, u.pathname.replace(/^.*\/audio\//, '')); return fs.existsSync(f) ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'Content-Type': f.endsWith('.json') ? 'application/json' : 'audio/mpeg' } }) : r.fulfill({ status: 404, body: '' }); });
  await p.addInitScript(() => localStorage.setItem('maqam-trainer-v1', JSON.stringify({ healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, earHinted: true, disclaimerAck: true, followQ: false })));
  await p.goto('http://localhost:8123/#train'); await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelectorAll('.sheet.on,#sheet').forEach(x => x.classList.remove('on')); });
  // الواجهة
  await p.evaluate(() => { const $ = q => document.querySelector(q); __T.api.setSrc('qari'); $('#qReciter').value = 'basit'; $('#qSurah').value = '88'; $('#qSurah').dispatchEvent(new Event('change', { bubbles: true })); });
  const ui88 = await p.evaluate(() => ({ to: document.querySelectorAll('#qTo option').length, rep: [...document.querySelectorAll('#qRep option')].map(o => o.textContent) }));
  rec('حد عشر آيات', ui88.to === 10, JSON.stringify(ui88));
  rec('خيارات التكرار', ui88.rep.join('|') === 'مرة|٣ مرات|بلا توقف', ui88.rep.join('|'));
  await p.evaluate(() => { const $ = q => document.querySelector(q); $('#qSurah').value = '1'; $('#qSurah').dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => __T.qari && __T.qari.ref, null, { timeout: 60000 });
  const ui1 = await p.evaluate(() => { const $ = q => document.querySelector(q); const o = { to: $('#qTo').options.length, one: $('#qSeqRow').classList.contains('one') }; $('#qTo').value = '7'; $('#qTo').dispatchEvent(new Event('change', { bubbles: true })); o.many = !$('#qSeqRow').classList.contains('one'); return o; });
  rec('اختيار من آية إلى آية', ui1.to === 7 && ui1.one && ui1.many, JSON.stringify(ui1));
  // منطق الدورات
  const rl = await p.evaluate(() => { const A = __T.api.seqAfter, w = (q, k) => { const out = []; let x = { ...q }; for (let j = 0; j < k; j++) { const n = A(x); if (!n) { out.push('end'); break; } out.push(n.round + ':' + n.i); x = { ...x, ...n }; } return out.join(' '); };
    return { one: w({ from: 2, to: 3, i: 2, round: 1, rep: 1 }, 5), three: w({ from: 2, to: 3, i: 2, round: 1, rep: 3 }, 8), inf: w({ from: 2, to: 3, i: 2, round: 1, rep: 0 }, 7) }; });
  rec('التكرار: مرة، ٣، بلا توقف', rl.one === '1:3 end' && rl.three === '1:3 2:2 2:3 3:2 3:3 end' && rl.inf === '1:3 2:2 2:3 3:2 3:3 4:2 4:3', JSON.stringify(rl));
  // التقليد المتتابع ١–٧ مع وضع الحفظ: يُرصد خط الزمن كل ١٥٠ م ث
  await p.evaluate(() => { const AE = __AE, o = AE.ping; window.__pings = 0; AE.ping = (...a) => { window.__pings++; return o.apply(AE, a); }; document.querySelector('[data-memo="2"]').click();
    window.__tl = []; window.__tlh = setInterval(() => { const T = __T, s = T.sess, q = T.seq; window.__tl.push({ at: performance.now(), key: T.qari && T.qari.key, mode: s ? s.mode : null, t: s && s.lastT, end: s && s.end, gap: !!(q && q.gap), seq: !!q, prep: [...T.api.PREP.keys()], memo: document.querySelector('#ayahText').classList.contains('memo') }); }, 150);
    document.querySelector('#bLive').click(); });
  await p.waitForSelector('[data-seqres]', { timeout: 300000 }).catch(() => {});
  const L = await p.evaluate(() => { clearInterval(window.__tlh); return { tl: window.__tl, pings: window.__pings, li: [...document.querySelectorAll('[data-seqay]')].map(x => [+x.dataset.seqay, +x.dataset.acc]), txt: (document.querySelector('[data-seqres]') || {}).textContent || '', unm: !!document.querySelector('[data-seqres] .unm') }; });
  const order = []; for (const x of L.tl) if (x.mode === 'live' && order[order.length - 1] !== x.key) order.push(x.key);
  rec('تنتقل اللوحة من آية إلى التالية', order.join(',') === [1, 2, 3, 4, 5, 6, 7].map(a => 'basit:1:' + a).join(','), order.join(','));
  rec('نتيجة كل آية على حدة', L.li.length === 7 && L.li.every(([a, c], i) => a === i + 1 && c >= 0 && c <= 100) && L.unm && !/تجويد ٪|درجة التجويد/.test(L.txt), JSON.stringify(L.li));
  rec('نغمة القرار مرة واحدة للمقطع', L.pings === 1, String(L.pings));
  // التحميل المسبق: قبل أن تنتهي الآية الحالية تكون التالية في الذاكرة
  const pre = []; for (let a = 1; a < 7; a++) { const fr = L.tl.filter(x => x.mode === 'live' && x.key === 'basit:1:' + a && x.t > x.end - 1.5); pre.push(fr.length > 0 && fr.some(x => x.prep.some(k => k.startsWith('basit:1:' + (a + 1) + ':')))); }
  rec('الآية التالية محمّلة قبل انتهاء الحالية', pre.every(Boolean), JSON.stringify(pre));
  // الفاصل بين الآيات قصير (لا انتظار تحليل): من انتهاء جلسة إلى بدء التالية
  const gaps = []; let lastLive = null; for (const x of L.tl) { if (x.mode === 'live') { if (lastLive && lastLive.key !== x.key) gaps.push(Math.round(x.at - lastLive.at)); lastLive = x; } }
  rec('لا انقطاع بين الآيات', gaps.length === 6 && Math.max(...gaps) < 1500, JSON.stringify(gaps));
  rec('وضع الحفظ يعمل في المقطع', L.tl.filter(x => x.mode === 'live').every(x => x.memo), String(L.tl.filter(x => x.mode === 'live' && !x.memo).length));
  // الإيقاف أثناء المقطع: يُعرض ما قُرئ فقط، ولا تبدأ آية جديدة
  await p.evaluate(() => { document.querySelector('[data-memo="0"]').click(); document.querySelector('[data-seqagain]').click(); });
  await p.waitForFunction(() => __T.sess && __T.sess.mode === 'live' && __T.qari.key === 'basit:1:2', null, { timeout: 90000 });
  await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('#bLive').click()); await p.waitForTimeout(3000);
  const st = await p.evaluate(() => ({ seq: !!__T.seq, sess: __T.sess && __T.sess.mode, li: [...document.querySelectorAll('[data-seqay]')].map(x => +x.dataset.seqay), un: [...document.querySelectorAll('[data-seqres] li.mute')].length }));
  rec('الإيقاف ينهي المقطع', !st.seq && !st.sess && st.li.join() === '1' && st.un === 6, JSON.stringify(st));
  // الاستماع المتتابع ١–٢
  await p.evaluate(() => { const $ = q => document.querySelector(q); $('#qAyah').value = '1'; $('#qAyah').dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => __T.qari && __T.qari.ref && __T.qari.key === 'basit:1:1', null, { timeout: 60000 });
  await p.evaluate(() => { const $ = q => document.querySelector(q); $('#qTo').value = '2'; $('#qTo').dispatchEvent(new Event('change', { bubbles: true })); window.__ls = []; window.__lh = setInterval(() => { const s = __T.sess; if (s && s.mode === 'listen') window.__ls.push(__T.qari.key); }, 200); $('#bListen').click(); });
  await p.waitForFunction(() => !__T.seq && !__T.sess, null, { timeout: 90000 }).catch(() => {});
  const ls = await p.evaluate(() => { clearInterval(window.__lh); return [...new Set(window.__ls)]; });
  rec('الاستماع يتتابع ثم يتوقف', ls.join() === 'basit:1:1,basit:1:2', ls.join());
  rec('بلا أخطاء', !errs.length, errs.join(' | ') || 'لا');
  await b.close(); console.log(fails ? `\n${fails} FAIL` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
