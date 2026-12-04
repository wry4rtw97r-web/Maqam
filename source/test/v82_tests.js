// اختبارات ٨٫٢: حارس انجراف القرار في تقدير الآيات المضمومة (estRun في contour.js، ويستدعيه runEst في app.js وحده).
// ١) فحوص وحدة بلا متصفح: بصمة الثوابت كما في ٨٫١، وثوابت الحارس خارج EST.GATE، وتقدير الآية الواحدة لم يتغيّر (مقارنةً بـ contour.js في ٨٫١ نفسه)،
//    والضمّ بلا انجراف = ٨٫١ بتّاً، وقفزة ±١٠٠ مصطنعة لا تعرض مقاماً خاطئاً، والكلفة وذاكرة السطوح؛ ٢) الواجهة: المسار نفسه في التطبيق.
// التشغيل: node test/v82_tests.js (والخادم على 8123 يخدم dist).
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), cr = require('crypto');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'src'), AUD = path.join(ROOT, '..', 'audio'), V81 = 'e2302b1'; // التزام ٨٫١
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
const sha = s => cr.createHash('sha256').update(s).digest('hex');
// لحن مصطنع قوي (كما في v81_tests.js): أربع عبارات على سلّم المقام، ٠٫٦ ث لكل درجة، بقرار عند hz
function strongPts(m, hz, add = 0) { const T0 = 1200 * Math.log2(hz / 55) + add, pts = []; let t = 0;
  for (const degs of [[1, 2, 3, 4, 3, 2, 1], [3, 4, 5, 5, 4, 3, 2, 1], [5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1], [1, 2, 3, 2, 3]]) { for (const d of degs) for (let k = 0; k < 30; k++) { pts.push({ t, c: T0 + m.asc[d - 1] + 4 * Math.sin(2 * Math.PI * 5.5 * t), e: 1 }); t += 0.02; } for (let k = 0; k < 25; k++) { pts.push({ t, c: null, e: 0 }); t += 0.02; } }
  return pts; }
function synthPts(m, hz, endDeg, add = 0) { const T0 = 1200 * Math.log2(hz / 55) + add, out = [], pts = []; let t = 0;
  const ph = (degs, down) => { degs.forEach((d, i) => out.push([(down ? (m.desc || m.asc) : m.asc)[d - 1], i === degs.length - 1 ? 1.0 : 0.4])); out.push([null, 0.5]); };
  ph([1, 2, 3, 4, 3, 2, 1], true); ph([3, 4, 5, 5, 4, 3, 2, 1], true); ph([5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1], true); ph(endDeg === 5 ? [1, 2, 3, 4, 5] : [1, 2, 3, 2, 3], false);
  for (const [c, d] of out) for (let k = 0; k < Math.round(d / 0.02); k++) { pts.push({ t, c: c == null ? null : T0 + c + 8 * Math.sin(2 * Math.PI * 5.5 * t), e: c == null ? 0 : 1 }); t += 0.02; }
  return pts; }
const shiftPts = (pts, d) => pts.map(p => ({ t: p.t, c: p.c == null ? null : p.c + d, e: p.e }));
const shown = (e, C) => !!(e && e.p >= C.EST.GATE.run && e.voiced >= C.EST.GATE.voiced);
(async () => {
  // ---------- ١) فحوص الوحدة ----------
  global.performance = global.performance || require('perf_hooks').performance; global.Pitch = require(path.join(SRC, 'pitch.js'));
  global.window = {}; eval(fs.readFileSync(path.join(SRC, 'data.js'), 'utf8')); global.MAQAM_DATA = window.MAQAM_DATA; delete global.window;
  const C = require(path.join(SRC, 'contour.js')), MQ = MAQAM_DATA.maqamat;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'v82_')), oldF = path.join(tmp, 'contour81.js'); fs.writeFileSync(oldF, cp.execSync(`git show ${V81}:source/src/contour.js`, { cwd: ROOT }));
  const C0 = require(oldF), src = fs.readFileSync(path.join(SRC, 'contour.js'), 'utf8'), src0 = fs.readFileSync(oldF, 'utf8').split('\n');
  // بصمة الثوابت كما في v81_tests.js، والحارس خارج EST
  const H = sha(JSON.stringify([C.EST.TPL, C.EST.CAL, C.EST.GATE, C.EST.W]));
  rec('بصمة القوالب والمعايرة والبوابة والأوزان كما في ٨٫١', H === '91983f9c28a343e481cb89220851cda05bac5eac0023a355c3bebd10f56bef35', H.slice(0, 16));
  rec('EST.GATE حرفياً كما في ٨٫١، ولا ثوابت للحارس داخل EST', JSON.stringify(C.EST.GATE) === '{"p":0.9,"voiced":25,"run":0.96}' && Object.keys(C.EST).join() === Object.keys(C0.EST).join() && C.EST.DRIFT === undefined, Object.keys(C.EST).join());
  rec('ثوابت الحارس EST_DRIFT (تغييرها يوجب إعادة القياس على dev)', JSON.stringify(C.EST_DRIFT) === '{"T":25,"SIG":70,"DMAX":150}', JSON.stringify(C.EST_DRIFT));
  { const blk = (a, b) => src0.slice(a - 1, b).join('\n') + '\n', b1 = blk(226, 334), b2 = blk(336, 360);
    rec('كتلتا maqamEst/EST حتى estJoin (226–334) وCT.analyse (336–360) من ٨٫١ باقيتان حرفاً', sha(b1).startsWith('c5178a80eb62e239') && sha(b2).startsWith('c0c6adf5aae76d31') && src.includes(b1) && src.includes(b2), sha(b1).slice(0, 12) + ' ' + sha(b2).slice(0, 12)); }
  // الآية الواحدة: maqamEst و CT.analyse بالنسختين متطابقان بتّاً
  { let n = 0, bad = []; for (const m of MQ) for (const hz of [110, 147, 196]) for (const end of [3, 5]) { const pts = synthPts(m, hz, end), a = C.maqamEst(pts), b = C0.maqamEst(pts); n++;
      const tr = pts.map(p => ({ t: p.t, f: p.c == null ? null : 55 * Math.pow(2, p.c / 1200), e: p.e })), A = C.CT.analyse(tr, { mode: 'last' }), B = C0.CT.analyse(tr, { mode: 'last' });
      if (JSON.stringify([a.p, a.margin, a.voiced, a.all.map(x => [x.id, x.s, x.tonicC])]) !== JSON.stringify([b.p, b.margin, b.voiced, b.all.map(x => [x.id, x.s, x.tonicC])]) || JSON.stringify(A.maqam) !== JSON.stringify(B.maqam) || A.tonicAbs !== B.tonicAbs) bad.push(m.id + '@' + hz); }
    rec('تقدير الآية الواحدة لم يتغيّر (maqamEst و CT.analyse = ٨٫١ بتّاً، ٤٨ لحناً)', !bad.length, bad.join(' ') || n + ' من ' + n); }
  // الضمّ بلا انجراف = ٨٫١ بتّاً (مسار 'join')
  { let n = 0, bad = []; for (const m of MQ) for (const L of [[strongPts(m, 147), strongPts(m, 147)], [synthPts(m, 147, 3), synthPts(m, 147, 5), strongPts(m, 147)], [strongPts(m, 196), strongPts(m, 196), strongPts(m, 196)]]) {
      const r = C.estRun(L), e = C0.maqamEst(C0.estJoin(L)); n++;
      if (!r || r.how !== 'join' || r.est.p !== e.p || r.est.voiced !== e.voiced || r.est.best.id !== e.best.id || r.est.best.tonicC !== e.best.tonicC || r.dmax > C.EST_DRIFT.T) bad.push(m.id + (r ? ' ' + r.how + ' ' + r.dmax : ' null')); }
    rec('الضمّ بلا انجراف: مسار الضمّ نفسه، والنتيجة = maqamEst(estJoin) في ٨٫١ بتّاً', !bad.length, bad.join(' ') || n + ' من ' + n); }
  rec('أقل من آيتين أو لا صوت: كما في ٨٫١', C.estRun([strongPts(MQ[0], 147)]).how === 'join' && C.estRun([]) === null && C.estRun([[], null]) === null, '');
  // قفزة ±١٠٠ مصطنعة: لا يُعرض مقام خاطئ (والضمّ الخام في ٨٫١ يُعرض خاطئاً في بعضها)
  { let n = 0, wrong = [], det = 0, right = 0, base = 0; for (const m of MQ) for (const d of [100, -100]) for (const hz of [130, 165]) {
      const L = [strongPts(m, hz), strongPts(m, hz), strongPts(m, hz, d), strongPts(m, hz, d)], r = C.estRun(L), e0 = C0.maqamEst(C0.estJoin(L)); n++;
      if (r.how === 'drift') det++; if (shown(r.est, C) && r.est.best.id !== m.id) wrong.push(m.id + (d > 0 ? '+' : '') + d + '→' + r.est.best.id); if (shown(r.est, C) && r.est.best.id === m.id) right++; if (shown(e0, C) && e0.best.id !== m.id) base++; }
    rec('قفزة ±١٠٠ سنت في نصف الآيات: لا يُعرض مقام خاطئ', !wrong.length && det === n, `${n} حالة؛ كُشف الانجراف في ${det}؛ عُرض الصحيح في ${right}؛ خطأ ${wrong.length} (ضمّ ٨٫١ الخام: ${base} خطأ معروض) ${wrong.join(' ')}`); }
  { let n = 0, wrong = 0; for (const m of MQ) for (const d of [60, -60, 150]) { const L = [synthPts(m, 147, 3), strongPts(m, 147), synthPts(m, 147, 5, d), strongPts(m, 147, d)], r = C.estRun(L); n++; if (shown(r.est, C) && r.est.best.id !== m.id) wrong++; }
    rec('قفزة ±٦٠ و+١٥٠: لا يُعرض مقام خاطئ', !wrong, `${n} حالة، خطأ ${wrong}`); }
  { const m = MQ.find(x => x.id === 'hijaz'), L = [strongPts(m, 147), strongPts(m, 147), strongPts(m, 147, 100), strongPts(m, 147, 100)], r = C.estRun(L), T0 = 1200 * Math.log2(147 / 55) + 100;
    rec('في الانجراف: القرار المقدَّر من آخر آية، والإزاحات تُبلَّغ', r.how === 'drift' && Math.abs(r.est.best.tonicC - T0) < 40 && r.drift.length === 4 && Math.abs((r.drift[3] - r.drift[0]) - 100) <= 10, `${Math.round(r.est.best.tonicC - T0)} سنت؛ drift ${r.drift.join(',')}`); }
  // الكلفة وذاكرة السطوح
  { const m = MQ.find(x => x.id === 'bayati'), L = Array.from({ length: 6 }, (_, i) => strongPts(m, 147, i >= 3 ? 80 : 0)), W = new WeakMap();
    const t = f => { const a = process.hrtime.bigint(); const r = f(); return [r, Number(process.hrtime.bigint() - a) / 1e6]; };
    for (let i = 0; i < 3; i++) C.estRun(L); // إحماء
    const [r1, ms1] = t(() => C.estRun(L)), [, msJ] = t(() => C.maqamEst(C.estJoin(L))), [r2] = t(() => C.estRun(L, { cache: W })), [r3, ms3] = t(() => C.estRun(L, { cache: W }));
    const same = JSON.stringify([r1.est.p, r1.est.best.id, r1.drift]) === JSON.stringify([r2.est.p, r2.est.best.id, r2.drift]) && JSON.stringify([r2.est.p, r2.drift]) === JSON.stringify([r3.est.p, r3.drift]);
    rec('الكلفة: ست آيات (≈ ١٤٠ ث صوتاً) في أقل من ٢٠٠ م ث على الحاسوب، والسطوح المحفوظة تعطي النتيجة نفسها بتّاً وأسرع', ms1 < 200 && same && ms3 < ms1, `${ms1.toFixed(1)} م ث (ضمّ ٨٫١ ${msJ.toFixed(1)} م ث)، بالذاكرة ${ms3.toFixed(1)} م ث`);
    rec('ذاكرة السطوح لا تُستعمل مع قوالب أو مقامات ممرَّرة', (() => { const W2 = new WeakMap(); C.estRun(L, { cache: W2, tpl: C.EST.TPL }); return !W2.has(L[0]); })(), ''); }
  // البناء
  const html = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(ROOT, 'dist', 'sw.js'), 'utf8');
  rec('الإصدار ٨٫٢ فما بعده واسم ذاكرة الخدمة معاً', /VERSION = '٨٫[2-9٢-٩]/.test(html) && /const C='maqam-v8\.[2-9]'/.test(sw), (sw.match(/maqam-v[\d.]+/) || [''])[0]);
  rec('البناء: estRun في الحزمة وسطر التصدير محذوف منها', /function estRun\(/.test(html) && !/module\.exports = \{ CT,/.test(html), '');
  { const app = fs.readFileSync(path.join(SRC, 'app.js'), 'utf8'); rec('الحارس يُستدعى في runEst وحده', (app.match(/estRun\(/g) || []).length === 1 && /function runEst\(q\) \{[\s\S]{0,1500}estRun\(L, \{ cache: RUN_SURF \}\)/.test(app) && !/maqamEst\(estJoin\(L\)\)/.test(app), ''); }
  // ---------- ٢) الواجهة ----------
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.route('**/audio/**', r => { const u = new URL(r.request().url()), f = path.join(AUD, u.pathname.replace(/^.*\/audio\//, '')); return fs.existsSync(f) ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'Content-Type': f.endsWith('.json') ? 'application/json' : 'audio/mpeg' } }) : r.fulfill({ status: 404, body: '' }); });
  await p.addInitScript(() => localStorage.setItem('maqam-trainer-v1', JSON.stringify({ healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, earHinted: true, disclaimerAck: true, followQ: false })));
  await p.goto('http://localhost:8123/#train'); await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelectorAll('.sheet.on,#sheet').forEach(x => x.classList.remove('on')); document.querySelectorAll('#notice').forEach(x => x.hidden = true); });
  await p.evaluate(() => { const $ = q => document.querySelector(q); __T.api.setSrc('qari'); $('#qReciter').value = 'husarym'; $('#qSurah').value = '1'; $('#qSurah').dispatchEvent(new Event('change', { bubbles: true })); $('#qAyah').value = '2'; $('#qAyah').dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => __T.qari && __T.qari.ref && document.querySelector('#ctMaqam') && !document.querySelector('#ctMaqam').hidden, null, { timeout: 60000 }).catch(() => {});
  const NOT = 'مقام هذه التلاوة: لم يتبيّن للأداة.';
  // الآية الحالية cur والتالية extras (مسارات {t,c,e})؛ يعيد حال السطر وما يحسبه estRun مستقلاً و maqamEst(estJoin) لـ ٨٫١
  const runSet = (cur, extras) => p.evaluate(([cur, extras]) => { const $ = q => document.querySelector(q), q = __T.qari, k = q.key.split(':'), A = __T.api, R = A.RUN;
    $('#qTo').value = String(+k[2] + extras.length); $('#qTo').dispatchEvent(new Event('change', { bubbles: true })); A.setTrain('bayati');
    q.tr = cur.map(p => ({ t: p.t, f: p.c == null ? null : 55 * Math.pow(2, p.c / 1200), e: p.e })); q.dur0 = cur[cur.length - 1].t; R.clear();
    extras.forEach((pts, i) => R.set(k[0] + ':' + k[1] + ':' + (+k[2] + i + 1) + ':y', { src: A.runSrc(q.url), pts }));
    A.setQariTonic('auto'); const t0 = performance.now(); A.setQariTonic('auto'); const ms = performance.now() - t0;
    const L = []; for (let i = +k[2]; i <= +k[2] + extras.length; i++) { const r = R.get(k[0] + ':' + k[1] + ':' + i + ':y'); if (r) L.push(r.pts); }
    const r = A.estRun(L), e = A.maqamEst(A.estJoin(L)), c = $('#ctMaqam');
    return { txt: c.textContent, sug: c.dataset.sug, n: +c.dataset.n, own: +c.dataset.own, runN: q.runN, runP: q.runEst && q.runEst.p, runId: q.runEst && q.runEst.best.id, drift: q.runDrift, r: r && { p: r.est.p, id: r.est.best.id, how: r.how }, e81: e && { p: e.p, id: e.best.id, v: e.voiced }, tm: __T.m.id, ms }; }, [cur, extras]);
  const HJ = MQ.find(x => x.id === 'hijaz'), SB = MQ.find(x => x.id === 'saba');
  const u0 = await runSet(strongPts(HJ, 147), [strongPts(HJ, 147), strongPts(HJ, 147)]);
  rec('التطبيق، بلا انجراف: سطر «من ٣ آيات» كما في ٨٫١، والتقدير = maqamEst(estJoin) بتّاً، ومسار الضمّ', u0.runN === 3 && u0.drift && u0.drift.how === 'join' && u0.runP === u0.e81.p && u0.runId === 'hijaz' && /الأقرب الحجاز \(من ٣ آيات من هذا المقطع معاً\)/.test(u0.txt) && u0.tm === 'bayati', `p ${u0.runP && u0.runP.toFixed(4)}؛ ${u0.txt.slice(0, 60)}`);
  let uiWrong = [], uiDet = 0, uiN = 0, base = 0;
  for (const m of [HJ, SB, MQ.find(x => x.id === 'rast'), MQ.find(x => x.id === 'bayati')]) for (const d of [100, -100]) {
    const u = await runSet(strongPts(m, 147), [strongPts(m, 147), strongPts(m, 147, d), strongPts(m, 147, d)]); uiN++;
    if (u.drift && u.drift.how === 'drift') uiDet++; if (u.sug && u.sug !== m.id) uiWrong.push(m.id + d + '→' + u.sug); if (u.e81 && u.e81.p >= 0.96 && u.e81.v >= 25 && u.e81.id !== m.id) base++;
    if (u.runP !== (u.r && u.r.p)) uiWrong.push('runEst≠estRun ' + m.id); }
  rec('التطبيق، قفزة ±١٠٠ مصطنعة في الآيتين الأخيرتين: لا يُعرض مقام خاطئ في سطر المقام', !uiWrong.length && uiDet === uiN, `${uiN} حالة، كُشف ${uiDet}، خطأ ${uiWrong.length} (ضمّ ٨٫١: ${base}) ${uiWrong.join(' ')}`);
  const u2 = await runSet(strongPts(HJ, 147), [strongPts(HJ, 147, 100), strongPts(HJ, 147, 100)]);
  rec('التطبيق، انجراف: الرسم ومقام اللوحة كما للآية وحدها (يتغيّر النص فقط)، والكلفة', u2.tm === 'bayati' && u2.own === 0 && u2.ms < 400, `${u2.ms.toFixed(0)} م ث لكل تحليل آية (مع الضمّ)؛ ${u2.txt.slice(0, 50)}`);
  rec('لا أخطاء في الصفحة', !errs.length, errs.join(' | ') || 'لا');
  await b.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log(`\n${fails} FAIL`); process.exit(fails ? 1 : 0);
})();
