// اختبارات ٨٫٤: محاذاة آلية لكل كلمة (audio/{قارئ}/words_{سورة}.json) مع إعادات القارئ، وتعويض مهلة مخرج الصوت.
// ١) وحدة بلا متصفح على ملفات audio/ الحقيقية (الآيات الـ١٨٠ كلها بمسار التطبيق)؛ ٢) الواجهة. التشغيل: node test/v84_tests.js (والخادم على 8123 يخدم dist).
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'src'), AUD = path.join(ROOT, '..', 'audio');
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info ?? ''}`); };
const pad3 = n => String(n).padStart(3, '0'), QURAN = [[1, 7, 0], [19, 3, 2250], [56, 3, 4979], [88, 26, 5967], [103, 3, 6176], [108, 3, 6204], [112, 4, 6221], [113, 5, 6225], [114, 6, 6230]];
(async () => {
  global.performance = global.performance || require('perf_hooks').performance; global.Pitch = require(path.join(SRC, 'pitch.js'));
  global.window = {}; eval(fs.readFileSync(path.join(SRC, 'data.js'), 'utf8')); global.MAQAM_DATA = window.MAQAM_DATA; delete global.window;
  const { CT } = require(path.join(SRC, 'contour.js'));
  // ---------- الشكل الثاني ----------
  const v2 = CT.segNorm({ v: 2, w: [[4, 2, 3000, 4000], [3, 1, 0, 900], [4, 1, 1000, 3000], [4, 1, 5000, 6000], [4, 2, 6000, 7000], [-1, 0, 8000, 9000], [4, 9, 5, 5], ['x', 1, 2, 3]] });
  rec('الشكل الثاني يُقرأ مرتّباً بالزمن ويُسقط الفاسد', v2 && v2.v2 && v2.length === 6 && v2.map(e => e[2]).join() === '0,1000,3000,5000,6000,8000', JSON.stringify(v2));
  rec('الشكلان القديمان كما كانا', JSON.stringify(CT.segNorm([[1, 0, 960], [2, 970, 1420]])) === '[[1,0,960],[2,970,1420]]' && JSON.stringify(CT.segNorm([[0, 1, 5820, 7400], [1, 2, 7410, 8010]])) === '[[1,5820,7400],[2,7410,8010]]' && CT.segNorm({ v: 1 }) === null && CT.segNorm({ v: 2, w: [] }) === null, '');
  const W2 = [{ w: 'أ', n: 1 }, { w: 'ب', n: 1 }], q2 = { ay: 4, ctx: { 3: [{ w: 'سابقة', n: 5 }] } }, L2 = CT.exact(W2, v2, 0.5, q2);
  rec('التتابع: كلمة آية سابقة ثم الآية ثم إعادتها ثم كلام خارجها', L2 && L2.length === 6 && L2[0].pre && L2[0].w === 'سابقة' && L2[1].i === 0 && L2[3].i === 0 && L2[3].a0 === L2[1].a && L2[4].a0 === L2[2].a && L2[5].pre && L2[5].w === '⋯' && Math.abs(L2[1].a - 0.5) < 1e-9 && q2.rep === true, JSON.stringify(L2 && L2.map(l => [l.w, l.i, l.a, l.pre ? 1 : 0])));
  rec('كلمة ناقصة من الآية أو رقم آية مجهول ← لا محاذاة دقيقة', CT.exact(W2, CT.segNorm({ v: 2, w: [[4, 1, 0, 1000]] }), 0, { ay: 4 }) === null && CT.exact(W2, v2, 0, {}) === null && CT.exact(W2, CT.segNorm({ v: 2, w: [[4, 1, 0, 1000], [4, 3, 1000, 2000]] }), 0, { ay: 4 }) === null, '');
  const qo = { ay: 4 }; CT.exact(W2, CT.segNorm({ v: 2, w: [[0, 1, 0, 500], [4, 1, 1000, 2000], [4, 2, 2000, 3000], [-1, 0, 4000, 5000]] }), 0, qo);
  rec('البسملة وما ليس من الآية لا يُعدّان إعادة', qo.rep === false, '');
  rec('ملف فاسد (آية لاحقة، أو تداخل كامل) ← لا محاذاة دقيقة', CT.exact(W2, CT.segNorm({ v: 2, w: [[9, 1, 0, 500], [4, 1, 1000, 2000], [4, 2, 2000, 3000]] }), 0, { ay: 4 }) === null && CT.exact(W2, CT.segNorm({ v: 2, w: [[4, 1, 1000, 5000], [4, 2, 1001, 1002], [4, 1, 1003, 1004]] }), 0, { ay: 4 }) === null, '');
  const bw = CT.segNorm({ v: 2, w: [[4, 1, 0, 1000]] }); bw.alt = CT.segNorm([[1, 0, 900], [2, 910, 2000]]); const qa = { text: 'أ ب', wseg: bw, shift: 0, ay: 4 }, Wa = CT.wordsFor(qa, null);
  rec('محاذاة آلية لا تصلح لآية ← يُرجع إلى توقيت المصدر لتلك الآية', qa.exact && Wa.length === 2 && Math.abs(Wa[1].a - 0.91) < 1e-9, JSON.stringify(Wa.map(w => w.a)));
  const noCtx = CT.exact(W2, v2, 0, { ay: 4 }); rec('نص الآية السابقة لم يصل بعد ← علامة «⋯» مكان كلمتها', noCtx && noCtx[0].w === '⋯' && noCtx[0].pre, '');
  // ---------- ملفات words_ نفسها ----------
  const texts = JSON.parse(fs.readFileSync(path.join(__dirname, 'v84_texts.json'), 'utf8')), BASM = texts['001001'];
  const rd = f => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : {}, dur = f => +cp.execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 ${f}`).toString();
  let nv2 = 0, badFile = [];
  for (const rc of ['basit', 'minshawi', 'husarym']) for (const [s, c] of QURAN) { const J = rd(path.join(AUD, rc, `words_${pad3(s)}.json`));
    for (const k of Object.keys(J)) { if (k[0] === '_') continue; const e = J[k], a = +k.slice(3), nw = CT.words(texts[k]).length; nv2++;
      const ok = e.v === 2 && Array.isArray(e.w) && e.w.every((x, i) => x.length === 4 && x.every(Number.isInteger) && x[2] >= 0 && x[3] > x[2] && (!i || x[2] >= e.w[i - 1][3] - 1) && (x[0] === a ? x[1] >= 1 && x[1] <= nw : x[0] === -1 || (x[0] >= 0 && x[0] < a)))
        && new Set(e.w.filter(x => x[0] === a).map(x => x[1])).size === nw && e.w[e.w.length - 1][3] / 1000 <= dur(path.join(AUD, rc, k + '.mp3')) + 0.05 && +k.slice(3) <= c;
      if (!ok) badFile.push(rc + ':' + k); } }
  rec('ملفات words_: أرقام صحيحة مرتّبة غير متداخلة داخل مدة الملف، وكل كلمات الآية حاضرة', nv2 >= 90 && !badFile.length, `${nv2} آية` + (badFile.length ? ' — ' + badFile.join(' ') : ''));
  // ---------- الآيات الـ١٨٠ بمسار التطبيق ----------
  const all = {}; let n = 0, ex = 0, late = 0, unc = 0; const bad = [];
  for (const rc of ['basit', 'minshawi', 'husarym']) for (const k of Object.keys(texts)) {
    const b = cp.execSync(`ffmpeg -v quiet -i ${path.join(AUD, rc, k + '.mp3')} -ac 1 -ar 48000 -f f32le -`, { maxBuffer: 2e9 }), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
    const tr = await Pitch.track(Pitch.decimate(x, 3), 16000), A = CT.analyse(tr, { mode: 'last', maqamat: MAQAM_DATA.maqamat }), su = k.slice(0, 3), ay = +k.slice(3);
    const J = { ...rd(path.join(AUD, rc, `segments_${su}.json`)), ...rd(path.join(AUD, rc, `words_${su}.json`)) }, wseg = J[k] ? CT.segNorm(J[k]) : null, ctx = {};
    if (wseg && wseg.v2) for (const e of wseg) if (e[0] >= 0 && e[0] !== ay) ctx[e[0]] = CT.words(e[0] === 0 ? BASM : texts[su + pad3(e[0])]);
    const q = { text: texts[k], wseg, shift: A.shift, ay, ctx }, Wd = CT.wordsFor(q, A.ct), u = CT.segUncov(Wd, A.ct);
    n++; if (q.exact && !q.segBad) ex++; else bad.push(rc + ':' + k); if (Wd.length && Wd[0].a - A.ct.t0 > 0.3) late++; if (u.un > 0.5) unc++;
    all[rc + ':' + k] = { q, Wd, ct: A.ct, shift: A.shift };
  }
  rec('الآيات الـ١٨٠ للقرّاء الثلاثة: محاذاة دقيقة مقبولة بمسار التطبيق (قبل ٨٫٤: ١٠٦)', n === 180 && ex === 180, `${ex}/${n} ${bad.join(' ')}`);
  rec('لا آية تتأخر أول كلمة فيها عن الصوت أكثر من ٠٫٣ ث، ولا آية فيها أكثر من نصف ثانية صوتاً بلا كلمة', late === 0 && unc === 0, `تأخر ${late}، بلا كلمة ${unc}`);
  const m4 = all['minshawi:001004'], abs = w => w.a + m4.shift, mal = m4.Wd.find(w => !w.pre);
  rec('المنشاوي ١:٤: يعيد الآيتين ٢ و٣ (ست كلمات باهتة) ثم «مالك» عند الثانية ١٨ تقريباً (كان التطبيق يضعها عند أول الصوت)', m4.q.rep && m4.Wd.length === 9 && m4.Wd.slice(0, 6).every(w => w.pre) && m4.Wd[0].w === CT.words(texts['001002'])[0].w && mal.i === 0 && abs(mal) > 17.5 && abs(mal) < 18.6, `مالك عند ${abs(mal).toFixed(2)} ث`);
  const m7 = all['minshawi:001007'].Wd.map(w => w.i + 1).join(''), h3 = all['husarym:103003'].Wd.map(w => w.i + 1).join(''), h6 = all['husarym:114006'].Wd;
  rec('إعادات داخل الآية: المنشاوي ١:٧ يعيد «غير المغضوب عليهم»، والحصري ١٠٣:٣ يعيد «وتواصوا»', m7 === '123456756789' && h3 === '1234566789', `${m7} / ${h3}`);
  rec('الحصري ١١٤:٦: ما بعد الآية («صدق الله العظيم») معلَّم خارج الآية، ولا يُقال إنه يعيد', h6.length === 4 && h6[3].pre && h6[3].w === '⋯' && h6.slice(0, 3).every((w, i) => w.i === i) && all['husarym:114006'].q.rep === false, h6.map(w => w.w).join(' | '));
  const b1 = all['basit:112001']; rec('عبد الباسط ١١٢:١ (لم يكن له توقيت): محاذاة دقيقة بأربع كلمات', b1.q.exact && b1.Wd.length === 4 && b1.Wd.every(w => w.exact), '');
  const hk = all['husarym:001002']; rec('الحصري ١:٢: توقيت المصدر باقٍ كما هو (لا ملف آلي لهذه الآية)', hk.q.exact && !hk.q.wseg.v2, '');
  // ---------- الواجهة ----------
  const html = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(ROOT, 'dist', 'sw.js'), 'utf8');
  rec('الإصدار ٨٫٤ واسم ذاكرة الخدمة معاً', /VERSION = '٨٫٤ — /.test(html) && /const C='maqam-v8\.4'/.test(sw), (sw.match(/maqam-v[\d.]+/) || [''])[0]);
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.route('**/audio/**', r => { const u = new URL(r.request().url()), f = path.join(AUD, u.pathname.replace(/^.*\/audio\//, '')); return fs.existsSync(f) ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'Content-Type': f.endsWith('.json') ? 'application/json' : 'audio/mpeg' } }) : r.fulfill({ status: 404, body: '' }); });
  await p.addInitScript(t => { for (const [k, off] of [['001002', 2], ['001003', 3], ['001004', 4], ['112001', 6222]]) localStorage.setItem('ayah:' + off, t[k]); }, texts);
  await p.addInitScript(() => localStorage.setItem('maqam-trainer-v1', JSON.stringify({ healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, earHinted: true, disclaimerAck: true, followQ: false })));
  await p.goto('http://localhost:8123/#train'); await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelectorAll('.sheet.on,#sheet').forEach(x => x.classList.remove('on')); });
  const load = async (rc, su, ay) => { await p.evaluate(([rc, su, ay]) => { const $ = q => document.querySelector(q), ev = e => e.dispatchEvent(new Event('change', { bubbles: true })); __T.api.setSrc('qari'); $('#qReciter').value = rc; ev($('#qReciter')); $('#qSurah').value = String(su); ev($('#qSurah')); $('#qAyah').value = String(ay); ev($('#qAyah')); }, [rc, su, ay]);
    await p.waitForFunction(k => __T.qari && __T.qari.ref && __T.qari.key === k && __T.qari.text, `${rc}:${su}:${ay}`, { timeout: 90000 }); await p.waitForTimeout(900);
    return p.evaluate(() => { const q = __T.qari, ap = document.querySelector('#ctCard [data-approx]'); __C.draw(); const L = (__C.strip && __C.strip.labels) || []; return { exact: q.exact, bad: q.segBad, rep: q.rep, ctx: !!q.ctx, hint: ap && ap.textContent, labs: L.map(l => [l.w, l.pre ? 1 : 0, l.i, +(l.a + (q.shift || 0)).toFixed(2)]) }; }); };
  const u = await load('minshawi', 1, 4);
  rec('الواجهة — المنشاوي ١:٤: تسع تسميات، الست الأولى من الآيتين السابقتين بنصّهما، والتنبيه يذكر الإعادة', u.exact && !u.bad && u.rep && u.ctx && u.labs.length === 9 && u.labs.slice(0, 6).every(l => l[1] === 1 && l[0] !== '⋯') && u.labs[0][0] === CT.words(texts['001002'])[0].w && u.labs[6][2] === 0 && u.labs[6][3] > 17.5 && /دقيقة/.test(u.hint) && /يعيد/.test(u.hint), JSON.stringify({ hint: u.hint, n: u.labs.length, malik: u.labs[6] }));
  const v = await load('basit', 112, 1);
  rec('الواجهة — عبد الباسط ١١٢:١: محاذاة دقيقة بلا ذكر إعادة', v.exact && !v.bad && !v.rep && v.labs.length === 4 && /دقيقة/.test(v.hint) && !/يعيد/.test(v.hint), JSON.stringify({ hint: v.hint, labs: v.labs }));
  // ---------- مهلة مخرج الصوت ----------
  const lat = await p.evaluate(() => { const f = v => __AE.lat.call({ ctx: v === 'none' ? null : { outputLatency: v } }); return [f(0.204), f(5), f(undefined), f(NaN), f(-1), f('none')]; });
  rec('مهلة المخرج: تُقرأ وتُقيَّد بين ٠ و٠٫٦ ث، وغيابها صفر', JSON.stringify(lat) === '[0.204,0.6,0,0,0,0]', JSON.stringify(lat));
  const run = async L => { await p.evaluate(L => { const c = __AE.init(); Object.defineProperty(c, 'outputLatency', { configurable: true, get: () => L }); document.querySelector('#bListen').click(); window.__t0 = c.currentTime; }, L);
    await p.waitForTimeout(1500); const r = await p.evaluate(() => { const c = __AE.ctx, q = __T.qari; const o = { sess: !!__T.sess, d: c.currentTime - window.__t0 - (__C.now + (q.shift || 0)) }; return o; }); await p.evaluate(() => { if (__T.sess) document.querySelector('#bListen').click(); }); await p.waitForTimeout(400); return r; };
  const r0 = await run(0), r5 = await run(0.5);
  rec('«اسمع»: زمن الرسم يتأخر عن ساعة السياق بمقدار مهلة المخرج (فيوافق ما يُسمع)', r0.sess && r5.sess && Math.abs((r5.d - r0.d) - 0.5) < 0.08, `بلا مهلة ${r0.d.toFixed(3)}، بمهلة ٠٫٥: ${r5.d.toFixed(3)}`);
  rec('لا أخطاء في الصفحة', errs.length === 0, errs.join(' | ').slice(0, 200));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
