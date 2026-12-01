// اختبارات ٧٫٠: وضع الحفظ — يظهر الخيار في «قلّد القارئ» فقط، يُطمس نص الآية ويُكشف باللمس، وتُرسم الكلمات خطوطاً حتى ينطقها القارئ.
// التشغيل: node test/v70_tests.js (والخادم على 8123 يخدم dist)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('maqam-trainer-v1', JSON.stringify({ healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, earHinted: true, disclaimerAck: true })));
  await p.goto('http://localhost:8123/'); await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelectorAll('.sheet.on,#sheet').forEach(x => x.classList.remove('on')); });
  const r = await p.evaluate(() => {
    const $ = q => document.querySelector(q), T = __T, S = __S, Chart = __C, setSrc = T.api.setSrc; const o = {}; setSrc('ex'); o.hiddenEx = $('#oMemoL').hidden; setSrc('qari'); o.shownQ = !$('#oMemoL').hidden;
    $('[data-memo="3"]').click();
    o.saved = S.memo === 3; const a = $('#ayahText'); a.textContent = 'بسم الله الرحمن الرحيم'; o.memo = a.classList.contains('memo');
    a.click(); o.peek = a.classList.contains('peek'); a.click(); o.unpeek = !a.classList.contains('peek');
    // رسم الكلمات بسياق وهمي
    const calls = { text: [], line: 0 }; const g = new Proxy({}, { get: (t, k) => k === 'fillText' ? (w) => calls.text.push(w) : k === 'stroke' ? () => calls.line++ : k === 'measureText' ? (w) => ({ width: 40 }) : (k in t ? t[k] : () => {}), set: (t, k, v) => (t[k] = v, true) });
    const labels = [{ w: 'بسم', x: 1, a: 0, b: 1, fit: true }, { w: 'الله', x: 2, a: 1, b: 2, fit: true }, { w: 'الرحمن', x: 3, a: 2, b: 3, fit: true }];
    const G = { st: { labels, font: '20px serif', ov: false }, X: v => 100 + v * 60, L: 0, R: 390, md: 'qari', an: 1.5 };
    const C = { lap: '#f00', ink: '#000', mute: '#999' }; const sv = T.sess, ov = Chart.overview, sw = Chart.W; Chart.W = 390;
    Chart.overview = false; T.sess = {}; Chart.drawLabels(g, C, G); o.playWords = calls.text.slice(); o.playLines = calls.line;
    calls.text = []; calls.line = 0; T.sess = null; Chart.drawLabels(g, C, G); o.idleWords = calls.text.slice(); o.idleLines = calls.line;
    S.memo = 1; calls.text = []; T.sess = null; Chart.drawLabels(g, C, G); o.lv1 = calls.text.slice();
    S.memo = 2; calls.text = []; calls.line = 0; Chart.drawLabels(g, C, G); o.lv2 = calls.text.slice(); o.lv2l = calls.line;
    o.heads = ['بِسْمِ', 'ٱلرَّحْمَٰنِ', 'دِينِ', 'لِلَّهِ'].map(T.api.memoHead);
    S.memo = 0; calls.text = []; T.sess = {}; Chart.drawLabels(g, C, G); o.offWords = calls.text.slice();
    T.sess = sv; Chart.overview = ov; Chart.W = sw; return o;
  });
  rec('الخيار في القارئ فقط', r.hiddenEx && r.shownQ, JSON.stringify([r.hiddenEx, r.shownQ]));
  rec('الحفظ والطمس', r.saved && r.memo, JSON.stringify([r.saved, r.memo]));
  rec('الكشف باللمس', r.peek && r.unpeek, JSON.stringify([r.peek, r.unpeek]));
  rec('أثناء التشغيل: المنطوق ظاهر والباقي خط', r.playWords.join(' ') === 'بسم الله' && r.playLines === 1, r.playWords.join(' ') + ' / ' + r.playLines);
  rec('قبل التشغيل: كل الكلمات مخفية', r.idleWords.length === 0 && r.idleLines === 3, r.idleWords.join(' ') + ' / ' + r.idleLines);
  rec('بلا وضع الحفظ: كل الكلمات', r.offWords.length === 3, r.offWords.join(' '));
  rec('المستوى ١: أول حرف', r.lv1.join(' ') === 'بـ اللـ الر', r.lv1.join(' '));
  rec('المستوى ٢: كلمة وكلمة', r.lv2.join(' ') === 'بسم الرحمن' && r.lv2l === 1, r.lv2.join(' ') + ' / ' + r.lv2l);
  rec('رأس الكلمة بتشكيله', JSON.stringify(r.heads) === JSON.stringify(['بِـ', 'ٱلرَّ', 'دِ', 'لِـ']), JSON.stringify(r.heads));
  // تقويم الأيام
  const c = await p.evaluate(() => { const S = __S; const k = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); const t = new Date(), y = new Date(); y.setDate(y.getDate() - 1);
    S.days = [k(t), k(y)]; S.dayMin = { [k(t)]: 600, [k(y)]: 90 }; __T.api.renderCal(); const b = document.querySelector('#calBox');
    return { cells: b.querySelectorAll('.cal i').length, on: b.querySelectorAll('.cal i.on').length, today: b.querySelector('.cal i.today').textContent, sum: b.querySelector('summary').textContent }; });
  rec('التقويم', c.cells === 30 && c.on === 2 && c.today === '١٠' && /٢ أيام، ١٢ دقيقة/.test(c.sum), JSON.stringify(c));
  // حلّل تلاوة من ملف
  const fs = require('fs'), path = require('path'), SR = 22050, f0 = 150, segs = [[0, 0.8], [150, 0.8], [300, 0.8], [500, 0.8], [300, 0.8], [150, 0.8], [0, 1.2]];
  const N = segs.reduce((a, s) => a + s[1], 0) * SR, b2 = Buffer.alloc(44 + N * 2); b2.write('RIFF', 0); b2.writeUInt32LE(36 + N * 2, 4); b2.write('WAVEfmt ', 8); b2.writeUInt32LE(16, 16); b2.writeUInt16LE(1, 20); b2.writeUInt16LE(1, 22); b2.writeUInt32LE(SR, 24); b2.writeUInt32LE(SR * 2, 28); b2.writeUInt16LE(2, 32); b2.writeUInt16LE(16, 34); b2.write('data', 36); b2.writeUInt32LE(N * 2, 40);
  let i = 0, ph = 0; for (const [c, d] of segs) for (let j = 0; j < d * SR; j++, i++) { ph += 2 * Math.PI * f0 * Math.pow(2, c / 1200) / SR; b2.writeInt16LE(Math.round(12000 * (Math.sin(ph) + 0.4 * Math.sin(2 * ph))), 44 + i * 2); }
  const wf = path.join(require('os').tmpdir(), 'recit.wav'); fs.writeFileSync(wf, b2);
  await p.evaluate(() => document.querySelector('[data-v="train"]').click());
  const vis = await p.isVisible('#bRecit'); await p.setInputFiles('#fRecit', wf); await p.waitForSelector('[data-recit]', { timeout: 60000 }).catch(() => {});
  const rr = await p.evaluate(() => ({ note: !!document.querySelector('[data-recit]'), chips: [...document.querySelectorAll('#result [data-open]')].map(x => x.textContent).slice(0, 3) }));
  rec('حلّل تلاوة', vis && rr.note && rr.chips.length > 0, JSON.stringify({ vis, ...rr }));
  rec('بلا أخطاء', !errs.length, errs.join(' | ') || 'لا');
  await b.close(); console.log(fails ? `\n${fails} FAIL` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
