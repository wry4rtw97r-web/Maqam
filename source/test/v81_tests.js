// اختبارات ٨٫١: مقدِّر المقام الجديد (القرار والمقام معاً) في «قلّد القارئ»، بعد المراجعة المستقلة (وميزة تحليل تلاوة من ملف حُذفت بقرار المالك):
// بوابة العرض (ثقة ≥ ٠٫٩ وصوت ≥ ٢٥ ث)، ضمّ مسارات الآيات بدل جمع الدرجات، ثبات الرسم بين الدورات، إصلاح القفلة، النصوص، وبصمة الثوابت، وبقاء تحليل تسجيل المستخدم كما كان.
// ١) فحوص وحدة على ألحان مصطنعة لكل مقام من الثمانية، والقرار ليس آخر نغمة؛ ٢) نصوص الواجهة وسلوك القرار.
// التشغيل: node test/v81_tests.js (والخادم على 8123 يخدم dist).
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path'), os = require('os'), SRC = path.join(__dirname, '..', 'src'), AUD = path.join(__dirname, '..', '..', 'audio');
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
// لحن مصطنع: أربع عبارات على سلّم المقام، الثلاث الأولى تُختم بالقرار والأخيرة على الدرجة endDeg (ليست القرار)
function synthNotes(m, endDeg) { const out = [], ph = (degs, down) => { degs.forEach((d, i) => out.push([(down ? (m.desc || m.asc) : m.asc)[d - 1], i === degs.length - 1 ? 1.0 : 0.4])); out.push([null, 0.5]); };
  ph([1, 2, 3, 4, 3, 2, 1], true); ph([3, 4, 5, 5, 4, 3, 2, 1], true); ph([5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1], true); ph(endDeg === 5 ? [1, 2, 3, 4, 5] : [1, 2, 3, 2, 3], false); return out; }
function synthPts(m, hz, endDeg) { const T0 = 1200 * Math.log2(hz / 55), pts = []; let t = 0;
  for (const [c, d] of synthNotes(m, endDeg)) for (let k = 0; k < Math.round(d / 0.02); k++) { pts.push({ t, c: c == null ? null : T0 + c + 8 * Math.sin(2 * Math.PI * 5.5 * t), e: c == null ? 0 : 1 }); t += 0.02; }
  return pts; }
function strongPts(m, hz) { const T0 = 1200 * Math.log2(hz / 55), pts = []; let t = 0;
  for (const degs of [[1, 2, 3, 4, 3, 2, 1], [3, 4, 5, 5, 4, 3, 2, 1], [5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1], [1, 2, 3, 2, 3]]) { for (const d of degs) for (let k = 0; k < 30; k++) { pts.push({ t, c: T0 + m.asc[d - 1] + 4 * Math.sin(2 * Math.PI * 5.5 * t), e: 1 }); t += 0.02; } for (let k = 0; k < 25; k++) { pts.push({ t, c: null, e: 0 }); t += 0.02; } }
  return pts; }
function wav(m, hz, endDeg, SR = 22050) { const notes = synthNotes(m, endDeg), N = Math.round(notes.reduce((a, s) => a + s[1], 0) * SR), b = Buffer.alloc(44 + N * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + N * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 2, 40);
  let i = 0, phs = 0; for (const [c, d] of notes) for (let j = 0; j < Math.round(d * SR) && i < N; j++, i++) { if (c == null) { b.writeInt16LE(0, 44 + i * 2); continue; } phs += 2 * Math.PI * hz * Math.pow(2, c / 1200) / SR; b.writeInt16LE(Math.round(11000 * (Math.sin(phs) + 0.4 * Math.sin(2 * phs))), 44 + i * 2); }
  return b; }
(async () => {
  // ---------- ١) فحوص الوحدة (بلا متصفح) ----------
  global.performance = global.performance || require('perf_hooks').performance; global.Pitch = require(path.join(SRC, 'pitch.js'));
  global.window = {}; eval(fs.readFileSync(path.join(SRC, 'data.js'), 'utf8')); global.MAQAM_DATA = window.MAQAM_DATA; delete global.window;
  const C = require(path.join(SRC, 'contour.js')), MQ = MAQAM_DATA.maqamat, cr = require('crypto');
  const H = cr.createHash('sha256').update(JSON.stringify([C.EST.TPL, C.EST.CAL, C.EST.GATE, C.EST.W])).digest('hex');
  rec('بصمة القوالب المتعلَّمة والمعايرة والبوابة والأوزان (تغييرها يوجب إعادة القياس)', H === '91983f9c28a343e481cb89220851cda05bac5eac0023a355c3bebd10f56bef35', H.slice(0, 16));
  rec('ثوابت المعايرة والبوابة', JSON.stringify(C.EST.CAL) === '{"b0":-3.071,"bm":4.453,"bv":0.925,"cap":25}' && JSON.stringify(C.EST.GATE) === '{"p":0.9,"voiced":25,"run":0.96}' && JSON.stringify(C.EST.W) === '{"theo":1,"learn":1.5,"last":0.05,"fin":0.3,"below":2}', JSON.stringify(C.EST.GATE));
  rec('القوالب المتعلَّمة: ٨ × ١٢٠ بترتيب المقامات', C.EST.TPL.length === 8 && C.EST.TPL.every(r => r.length === 120 && r.every(v => Number.isInteger(v) && v >= 0)) && C.EST.IDS.join() === MQ.map(m => m.id).join(), C.EST.IDS.join());
  rec('القالب النظري من درجات التطبيق (لا قيم مستقلة)', MQ.every(m => { const t = C.estTheo([m])[m.id]; return m.asc.every(c => t[Math.round(((c % 1200) + 1200) % 1200 / 10) % 120] > 0.5 * Math.max(...t)); }), '');
  for (const end of [5, 3]) { const bad = [];
    for (const hz of [110, 147, 196]) for (const m of MQ) { const pts = synthPts(m, hz, end), e = C.maqamEst(pts), T0 = 1200 * Math.log2(hz / 55), last = C.tonicOf(pts, 'last');
      if (!e || e.best.id !== m.id || Math.abs(e.best.tonicC - T0) > 50 || Math.abs(last.c - T0) < 100) bad.push(m.id + '@' + hz + (e ? '→' + e.best.id + ' ' + Math.round(e.best.tonicC - T0) : ' null')); }
    rec(`المقامات الثمانية بلحن مصطنع يُختم على الدرجة ${end} (القرار ليس آخر نغمة)، ثلاث طبقات`, !bad.length, bad.join(' ') || '٢٤ من ٢٤، والقرار المقدَّر ضمن ٥٠ سنتاً'); }
  const HJ = MQ.find(x => x.id === 'hijaz'), one = synthPts(HJ, 147, 3), two = C.estJoin([synthPts(HJ, 147, 3), synthPts(HJ, 147, 5)]), e1 = C.maqamEst(one), e2 = C.maqamEst(two);
  rec('البوابة: ثقة ≥ ٠٫٩ بلا ٢٥ ث من الصوت لا تكفي', e1.p >= 0.9 && e1.voiced < 25 && e1.sure === false && e1.level === 0, `p ${e1.p.toFixed(2)}، ${e1.voiced.toFixed(1)} ث`);
  rec('البوابة: ثقة ≥ ٠٫٩ و٢٥ ث فأكثر ⇒ يُعرض', e2.p >= 0.9 && e2.voiced >= 25 && e2.sure === true && e2.best.id === 'hijaz', `p ${e2.p.toFixed(2)}، ${e2.voiced.toFixed(1)} ث`);
  { const all = []; for (const m of MQ) for (const end of [5, 3]) { const a = C.maqamEst(synthPts(m, 147, end)), b = C.maqamEst(C.estJoin([synthPts(m, 147, 5), synthPts(m, 147, 3)])); all.push(a, b); }
    rec('البوابة معرَّفة بالشرطين معاً دائماً', all.every(e => e.sure === (e.p >= 0.9 && e.voiced >= 25)) && all.some(e => e.sure) && all.some(e => !e.sure), all.filter(e => e.sure).length + ' من ' + all.length); }
  { const J = C.estJoin([one, one]), g = J.filter(p => p.c == null).length - 2 * one.filter(p => p.c == null).length, mono = J.every((p, i) => !i || Math.abs(p.t - J[i - 1].t - 0.02) < 1e-6);
    rec('الضمّ: مسار واحد متصل الزمن بسكتة ٠٫٤ ث بين الآيتين', J.length === 2 * (one.length + 20) && g === 40 && mono && Math.abs(J[0].t) < 1e-9, `${J.length} إطاراً`);
    const d2 = C.maqamEst(C.estJoin([two, two])), d3 = C.maqamEst(C.estJoin([two, two, two])), s2 = C.maqamEst(J);
    rec('تكرار الآية نفسها لا يرفع الثقة: الفارق كما هو، والثقة = معايرة المقطع الواحد', Math.abs(d2.margin - e2.margin) < 0.02 && Math.abs(d3.margin - e2.margin) < 0.02 && Math.abs(d2.p - e2.p) < 0.01 && Math.abs(d3.p - e2.p) < 0.01 && Math.abs(s2.margin - e1.margin) < 0.02 && Math.abs(s2.p - C.estProb(s2.margin, s2.voiced)) < 1e-12, `الفارق ${e2.margin.toFixed(3)} / ${d2.margin.toFixed(3)} / ${d3.margin.toFixed(3)}، p ${e2.p.toFixed(3)} / ${d3.p.toFixed(3)}`);
    rec('حُذف جمع الدرجات القديم (estCombine) وأسّ العدد', C.estCombine === undefined && C.EST.CAL.gamma === undefined && typeof C.estJoin === 'function', ''); }
  { const pts = synthPts(HJ, 147, 5), tr = pts.map(p => ({ t: p.t, f: p.c == null ? null : 55 * Math.pow(2, p.c / 1200), e: p.e })), A = C.CT.analyse(tr, { mode: 'last' }), T0 = 1200 * Math.log2(147 / 55);
    rec('CT.analyse يعيد est و fit بالشكل القديم، و clear = البوابة', !!(A && A.est && A.fit && A.fit.best.m.id === 'hijaz' && A.fit.second && A.fit.clear === A.est.sure && A.maqam.id === 'hijaz' && A.maqam.p > 0 && A.maqam.p < 1), JSON.stringify(A && A.maqam));
    rec('الأصل: الرسم على قفلة الآية (آخر نغمة)', Math.abs(A.tonicAbs - (T0 + 700)) < 40 && A.tonicInfo.how === 'hold', Math.round(A.tonicAbs - T0) + ' ' + A.tonicInfo.how);
    const B = C.CT.analyse(tr, { mode: 'last', est: A.est, forceTonic: A.est.best.tonicC });
    rec('forceTonic: الرسم على القرار المقدَّر', Math.abs(B.tonicAbs - T0) < 40 && B.tonicInfo.how === 'est' && B.est === A.est, Math.round(B.tonicAbs - T0) + ' ' + B.tonicInfo.how);
    const L = C.CT.analyse(tr, { mode: 'low' }); rec('اختيار «أخفض نغمة» ما زال يعمل', !!L && L.tonicInfo.how === 'low' && Math.abs(L.tonicAbs - T0) < 40, L && L.tonicInfo.how);
    rec('صوت قليل ⇒ لا تقدير', C.maqamEst(pts.slice(0, 40)) === null && C.maqamEst([]) === null, '');
    rec('الثقة تزيد بالفارق وبالمدة (بسقف ٢٥ ث)', C.estProb(0.5, 20) > C.estProb(0.2, 20) && C.estProb(0.3, 20) > C.estProb(0.3, 5) && C.estProb(0.3, 200) === C.estProb(0.3, 25) && Math.abs(C.estProb(0.3, 20) - 0.738) < 0.002, C.estProb(0.3, 20).toFixed(3));
    rec('المقدِّر القديم باقٍ (maqamFit، guessMaqam)', typeof C.maqamFit === 'function' && typeof C.guessMaqam === 'function', ''); }
  const d0 = JSON.stringify(MQ.map(m => [m.id, m.asc, m.desc || null]));
  rec('درجات المقامات لم تتغيّر', d0 === '[["bayati",[0,150,300,500,700,800,1000,1200],null],["rast",[0,200,350,500,700,900,1050,1200],[0,200,350,500,700,900,1000,1200]],["sikah",[0,150,350,550,700,850,1050,1200],null],["saba",[0,150,300,380,700,800,1000,1100],null],["ajam",[0,200,400,500,700,900,1100,1200],null],["nahawand",[0,200,300,500,700,800,1100,1200],[0,200,300,500,700,800,1000,1200]],["hijaz",[0,100,400,500,700,800,1000,1200],null],["kurd",[0,100,300,500,700,800,1000,1200],null]]', '');
  // ---------- ٢) الواجهة ----------
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.route('**/audio/**', r => { const u = new URL(r.request().url()), f = path.join(AUD, u.pathname.replace(/^.*\/audio\//, '')); return fs.existsSync(f) ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'Content-Type': f.endsWith('.json') ? 'application/json' : 'audio/mpeg' } }) : r.fulfill({ status: 404, body: '' }); });
  await p.addInitScript(() => localStorage.setItem('maqam-trainer-v1', JSON.stringify({ healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, earHinted: true, disclaimerAck: true, followQ: false })));
  await p.goto('http://localhost:8123/#train'); await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelectorAll('.sheet.on,#sheet').forEach(x => x.classList.remove('on')); document.querySelectorAll('#notice').forEach(x => x.hidden = true); });
  const html = fs.readFileSync(path.join(__dirname, '..', 'dist', 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(__dirname, '..', 'dist', 'sw.js'), 'utf8');
  { const v = (html.match(/VERSION = '([٠-٩]+٫[٠-٩]+) — [^']+'/) || [])[1], n = v ? +v.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫', '.') : 0, s = (sw.match(/const C='maqam-v(\d+\.\d+)'/) || [])[1];
    rec('الإصدار ٨٫١ فما بعده واسم ذاكرة الخدمة معاً', n >= 8.1 && s === String(n), v + ' / ' + s); } // ٨٫٢: يُقبل ٨٫١ فما بعده بشرط تطابق الرقمين (كان يشترط ٨٫١ بعينه)
  const REL = 'يصيب مثل هذا التقدير في نحو ٩ من كل ١٠ مرات على تسجيلات قرّاء لم تُبنَ عليهم الأداة، ويندر أن يتبيّن له المقام في التجويد المصري.';
  const NOT = 'مقام هذه التلاوة: لم يتبيّن للأداة. الخط المرسوم هو لحن القارئ نفسه مأخوذاً من تسجيله، لا لحن مؤلَّف.', YES = (name, many = '') => `مقام هذه التلاوة — تقدير آلي غير مؤكد: الأقرب ${name}${many}. ${REL} خذ اسم المقام من معلّم.`;
  rec('نص الموثوقية في التطبيق كما قُرّر، ولا يقول «لم تُختبر عليهم»', (await p.evaluate(() => __T.api.EST_REL)) === REL && !/لم تُختبر عليهم/.test(html) && !/من كل ١٠ مرات على قرّاء لم/.test(html), '');
  // آية حقيقية قصيرة من ملفات المستودع: لا يُعرض مقام (أقل من ٢٥ ث)
  await p.evaluate(() => { const $ = q => document.querySelector(q); __T.api.setSrc('qari'); $('#qReciter').value = 'husarym'; $('#qSurah').value = '1'; $('#qSurah').dispatchEvent(new Event('change', { bubbles: true })); $('#qAyah').value = '2'; $('#qAyah').dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => __T.qari && __T.qari.ref && document.querySelector('#ctMaqam') && !document.querySelector('#ctMaqam').hidden, null, { timeout: 60000 }).catch(() => {});
  const st = () => p.evaluate(() => { const c = document.querySelector('#ctMaqam'), q = __T.qari, h = document.querySelector('[data-qhow]'); return { txt: c.textContent, sug: c.dataset.sug, own: +c.dataset.own, n: +c.dataset.n, hz: q.tonicHz, how: h && h.dataset.qhow, btn: [...document.querySelectorAll('[data-qtonic]')].map(x => x.dataset.qtonic).join(), tm: __T.m.id, card: (document.querySelector('#result [data-sug]') || {}).textContent || '', anchored: q.anchored, mode: q.mode, runN: q.runN, runP: q.runEst && q.runEst.p, runV: q.runEst && q.runEst.voiced, runId: q.runEst && q.runEst.best.id, voiced: q.est && q.est.voiced, p: q.est && q.est.p }; });
  const r1 = await st();
  rec('آية حقيقية قصيرة: «لم يتبيّن» بنصّه السابق، والرسم على قفلة الآية', r1.txt === NOT && r1.sug === '' && r1.how === 'last' && r1.btn === 'low' && r1.voiced < 25 && !r1.card, JSON.stringify(r1));
  const mk = (m, hz, ends) => C.estJoin(ends.map(e => synthPts(m, hz, e))).map(p => ({ t: p.t, f: p.c == null ? null : 55 * Math.pow(2, p.c / 1200), e: p.e }));
  const trLong = mk(HJ, 147, [3, 5]), trShort = mk(HJ, 147, [3]).slice(0, -20), cents = hz => 1200 * Math.log2(hz / 147);
  const setTr = tr => p.evaluate(tr => { const q = __T.qari; q.tr = tr; q.dur0 = tr[tr.length - 1].t; __T.api.RUN.clear(); __T.api.setQariTonic('auto'); }, tr);
  // مقطع ١٦ ث ثقته ≥ ٠٫٩: لا يُعرض (لا مستوى وسطاً)
  await setTr(trShort); const s0 = await st();
  rec('ثقة عالية بلا ٢٥ ث من الصوت: «لم يتبيّن»، ولا يتغيّر الرسم ولا مقام اللوحة', s0.txt === NOT && s0.sug === '' && s0.own === 0 && s0.how === 'last' && !s0.anchored && s0.voiced < 25, `${s0.voiced.toFixed(1)} ث`);
  // مقطع واثق (≥ ٢٥ ث): يظهر المقام بالعبارة المقرَّرة ويُرسم على القرار المقدَّر
  await p.evaluate(() => { __T.api.setTrain('bayati'); }); await setTr(trLong); const a1 = await st();
  rec('تقدير متأهّل: الاسم والعبارة المقرَّرة حرفياً، وبلا حروف لاتينية', a1.txt === YES('الحجاز') && a1.sug === 'hijaz' && a1.own === 1 && a1.tm === 'hijaz' && a1.card.includes(REL) && !/[A-Za-z]/.test(a1.txt + a1.card), a1.txt.slice(0, 70));
  rec('الرسم على القرار المقدَّر (لا على آخر نغمة) حين يتأهّل تقدير الآية', a1.how === 'est' && a1.anchored && a1.mode === 'est' && Math.abs(cents(a1.hz)) < 40 && a1.btn === 'last,low', `${Math.round(cents(a1.hz))} سنت، ${a1.btn}`);
  // القفلة عند القرار المقدَّر (م١): من قلّد القارئ تماماً لا يُقال له إن قفلته تبعد ٧٠٠ سنت
  const qf = () => p.evaluate(() => { const q = __T.qari, voice = q.ref.filter(x => x.t >= 0).map(x => ({ t: x.t, c: x.c, ok: true })); qariResult({ voice, ref: q.ref, followQ: false, rawTr: [], longs: [], targets: [], natural: true }); const el = document.querySelector('[data-qafla]'); return { q: __T.lastQafla, txt: el ? el.textContent : '', kind: el && el.dataset.qafla }; });
  const q1 = await qf();
  rec('القفلة على القرار المقدَّر: الفرق صفر تقريباً، والنص لا يقول «آخر نغمة القارئ»', q1.q && Math.abs(q1.q.diff) < 30 && Math.abs(q1.q.r - 700) < 40 && q1.q.mode === 'est' && q1.kind === 'est' && !/آخر نغمة القارئ/.test(q1.txt) && /القرار المقدَّر لتلاوته/.test(q1.txt), q1.q ? `الفرق ${Math.round(q1.q.diff)} سنت، قفلة القارئ ${Math.round(q1.q.r)}` : 'لا تقرير');
  await p.evaluate(() => __T.api.setQariTonic('last')); const a2 = await st(), q2 = await qf();
  rec('اختيار «قفلة الآية» يدوياً: القرار آخر نغمة، والمقام باقٍ، وتقرير القفلة بنصّه القديم', a2.how === 'last' && a2.mode === 'last' && Math.abs(cents(a2.hz) - 700) < 40 && a2.sug === 'hijaz' && /auto/.test(a2.btn) && /low/.test(a2.btn) && q2.kind === 'last' && /آخر نغمة القارئ/.test(q2.txt) && Math.abs(q2.q.diff) < 30, `${Math.round(cents(a2.hz))} سنت، ${a2.btn}`);
  await p.evaluate(() => __T.api.setQariTonic('low')); const a3 = await st();
  rec('اختيار «أخفض نغمة» يدوياً', a3.how === 'low' && Math.abs(cents(a3.hz)) < 40 && /last/.test(a3.btn) && /auto/.test(a3.btn), `${Math.round(cents(a3.hz))} سنت`);
  await p.evaluate(() => __T.api.setQariTonic('auto')); const a4 = await st();
  rec('العودة إلى القرار التلقائي', a4.how === 'est' && Math.abs(cents(a4.hz)) < 40, a4.how);
  // المقطع المحمَّل (عدة آيات): تُضمّ المسارات ويُقدَّر مرة واحدة؛ حدّ العرض ثقة ≥ ٠٫٩٦ وصوت ≥ ٢٥ ث؛ يغيّر سطر النص فقط؛ والرسم ثابت بين الدورات
  const toTr = pts => pts.map(p => ({ t: p.t, f: p.c == null ? null : 55 * Math.pow(2, p.c / 1200), e: p.e })), trS3 = toTr(synthPts(HJ, 147, 3)), trS5 = toTr(synthPts(HJ, 147, 5)), trStrong = toTr(strongPts(HJ, 147));
  // runSet(to, cur, extras, src): الآية الحالية بمسار cur، والآيات التالية بمسارات extras (من المصدر نفسه إلا إن أُعطي src)
  const runSet = (to, cur, extras, src) => p.evaluate(([to, cur, extras, src]) => { const $ = q => document.querySelector(q), q = __T.qari, k = q.key.split(':'), A = __T.api, R = A.RUN; $('#qTo').value = String(+k[2] + to); $('#qTo').dispatchEvent(new Event('change', { bubbles: true }));
    A.setTrain('bayati'); q.tr = cur; q.dur0 = cur[cur.length - 1].t; R.clear(); extras.forEach((tr, i) => R.set(k[0] + ':' + k[1] + ':' + (+k[2] + i + 1) + ':y', { src: src || A.runSrc(q.url), pts: tr.map(p => ({ t: p.t, c: p.f ? 1200 * Math.log2(p.f / 55) : null, e: p.e })) })); A.setQariTonic('auto');
    // المنتظَر: تقدير واحد على ضمّ الآيات الفريدة من المصدر نفسه بترتيبها (لا ضمّ مكرراً ولا زيادة بعدد الآيات)
    const L = []; for (let i = +k[2]; i <= +k[2] + to; i++) { const r = R.get(k[0] + ':' + k[1] + ':' + i + ':y'); if (r && r.src === A.runSrc(q.url)) L.push(r.pts); } const e = L.length >= 2 ? A.maqamEst(A.estJoin(L)) : null;
    return e ? { p: e.p, voiced: e.voiced, id: e.best.id, n: L.length } : null; }, [to, cur, extras, src || null]);
  await runSet(2, trS3, []); const g0 = await st();
  rec('الدورة الأولى (آية واحدة حُلّلت): «لم يتبيّن»، ولا تقدير مضموم', g0.txt === NOT && g0.n === 1 && g0.runN === 1 && g0.runP == null && g0.how === 'last' && g0.tm === 'bayati', g0.txt.slice(0, 40));
  const x1 = await runSet(1, trS3.slice(0, 420), [trS5.slice(0, 420)]), g1 = await st();
  rec('ضمّ دون ٢٥ ث من الصوت: لا يُعرض', g1.txt === NOT && g1.runN === 2 && g1.runV < 25 && x1.voiced < 25 && Math.abs(g1.runV - x1.voiced) < 1e-9, `${g1.runV.toFixed(1)} ث، p ${g1.runP.toFixed(3)}`);
  const xm = await runSet(1, trS3, [trS5]), gm = await st();
  rec('ضمّ بثقة بين ٠٫٩٠ و٠٫٩٦ (وصوت ≥ ٢٥ ث): لا يُعرض للمقطع المضموم، ومثله لآية واحدة يُعرض', gm.txt === NOT && gm.sug === '' && gm.runN === 2 && gm.runP >= 0.9 && gm.runP < 0.96 && gm.runV >= 25 && a1.txt === YES('الحجاز') && a1.p >= 0.9 && a1.p < 0.96 && a1.voiced >= 25, `المضموم p ${gm.runP.toFixed(3)} لا يُعرض؛ الآية الواحدة p ${a1.p.toFixed(3)} تُعرض`);
  rec('التقدير المضموم = maqamEst(estJoin(الآيات الفريدة)) بثقته ومدته', xm.n === 2 && Math.abs(gm.runP - xm.p) < 1e-12 && Math.abs(gm.runV - xm.voiced) < 1e-9 && gm.runId === xm.id, `p ${gm.runP.toFixed(4)} = ${xm.p.toFixed(4)}، ${gm.runV.toFixed(1)} ث`);
  const x2 = await runSet(1, trStrong, [trStrong]), g2 = await st();
  rec('آيتان مضمومتان بثقة ≥ ٠٫٩٦: «من آيتين»، والنص وحده يتغيّر', g2.txt === YES('الحجاز', ' (من آيتين من هذا المقطع معاً)') && g2.n === 2 && g2.own === 0 && g2.runP >= 0.96 && g2.how === 'last' && !g2.anchored && g2.tm === 'bayati' && !g2.card && Math.abs(g2.runP - x2.p) < 1e-12 && Math.abs(g2.runV - x2.voiced) < 1e-9, `p ${g2.runP.toFixed(3)} | ${g2.txt.slice(0, 60)}`);
  const x3 = await runSet(2, trStrong, [trStrong, trStrong]), g3 = await st();
  rec('ثلاث آيات: «من ٣ آيات»، والرسم ومقام اللوحة كما للآية وحدها، والثقة لا تزيد بعدد الآيات', g3.txt === YES('الحجاز', ' (من ٣ آيات من هذا المقطع معاً)') && g3.n === 3 && g3.how === 'last' && g3.tm === 'bayati' && Math.abs(g3.hz - g2.hz) < 0.01 && g3.btn === g2.btn && Math.abs(g3.runP - x3.p) < 1e-12 && Math.abs(g3.runV - x3.voiced) < 1e-9 && Math.abs(g3.runP - g2.runP) < 0.005, `p ${g3.runP.toFixed(4)} (آيتان ${g2.runP.toFixed(4)})، ${g3.runV.toFixed(1)} ث`);
  await p.evaluate(() => { __T.api.setQariTonic('auto'); __T.api.setQariTonic('auto'); }); const g4 = await st();
  rec('إعادة تحليل الآية نفسها (دورات المقطع) لا تزيد المادة ولا الثقة ولا تغيّر الرسم', g4.runN === 3 && Math.abs(g4.runP - g3.runP) < 1e-12 && Math.abs(g4.runV - g3.runV) < 1e-9 && g4.txt === g3.txt && Math.abs(g4.hz - g3.hz) < 0.01 && g4.tm === 'bayati', `n=${g4.runN}، p ${g4.runP.toFixed(4)}، ${g4.runV.toFixed(1)} ث`);
  await runSet(2, trStrong, [trStrong, trStrong], 'https://example.invalid/other/'); const g5 = await st();
  rec('آيات من مصدر صوت آخر لا تُضمّ', g5.txt === NOT && g5.runN === 1 && g5.runP == null, `n=${g5.runN}`);
  // «حلّل تلاوة من ملف» حُذفت بقرار المالك (٤ ديسمبر ٢٠٢٦): لا زر ولا مدخل ولا نص باقٍ
  const gone = await p.evaluate(() => ({ b: !!document.querySelector('#bRecit'), f: !!document.querySelector('#fRecit'), inputs: [...document.querySelectorAll('input[type=file]')].map(x => x.id).join() }));
  rec('«حلّل تلاوة من ملف»: لا زر ولا مدخل ملف', !gone.b && !gone.f && /fUp/.test(gone.inputs), gone.inputs);
  rec('لا نص باقٍ يذكر الميزة المحذوفة ولا شيفرتها', !/حلّل تلاوة من ملف|تحليل تلاوة من ملف|يقترح أقرب مقام|fRecit|bRecit|data-recit|'recit'/.test(html), '');
  // تحليل تسجيل المستخدم نفسه (رفع ملف في التمرين الحر) ما زال يعمل كما كان، بلا رقم موثوقية وبلا خيار «القرار المقدَّر»
  const wf = path.join(os.tmpdir(), 'own81.wav'); fs.writeFileSync(wf, wav(HJ, 150, 3));
  await p.evaluate(() => { __T.api.RUN.clear(); document.querySelector('#result').innerHTML = ''; document.querySelector('[data-v="train"]').click(); __T.api.setSrc('ex'); __T.api.setTrain('hijaz', 'free'); });
  await p.setInputFiles('#fUp', wf); await p.waitForSelector('#result [data-est]', { timeout: 90000 }).catch(() => {});
  const own = await p.evaluate(() => { const r = document.querySelector('#result'), rel = r.querySelector('[data-est-rel]'); return { chips: [...r.querySelectorAll('[data-est] [data-open]')].map(x => x.dataset.open), rel: rel ? rel.textContent : '', pick: [...r.querySelectorAll('[data-tonic]')].map(x => x.dataset.tonic + (x.classList.contains('on') ? '*' : '')).join(), score: !!r.querySelector('.score b'), replay: !!r.querySelector('#bReplay'), oc: !!r.querySelector('[data-oc]'), kind: __T.kind, up: !!(__T.upload && __T.upload.voice), upKeys: Object.keys(__T.upload || {}).sort().join() }; });
  rec('تسجيل المستخدم المرفوع: النتيجة كاملة (النسبة، إعادة التشغيل، افتتاح/ختام، ثلاثة مرشّحين)', own.kind === 'free' && own.score && own.replay && own.oc && own.up && own.chips.length === 3 && own.chips[0] === 'hijaz', JSON.stringify({ chips: own.chips, oc: own.oc }));
  rec('تسجيل المستخدم المرفوع: بلا رقم موثوقية، وخيارات القرار كما كانت (أول/آخر/محفوظ)', !/[٠-٩]/.test(own.rel) && /لم تُقَس الأداة على صوتك/.test(own.rel) && own.pick === 'first,last*,saved' && !/est|recit|long/.test(own.upKeys), own.pick + ' | ' + own.upKeys);
  // الأداء الحر بصوت المستخدم: لا رقم مطلقاً
  const lv = await p.evaluate(tr => { const voice = tr.map(p => ({ t: p.t, c: p.f ? 1200 * Math.log2(p.f / 147) : null })); showFreeResult(voice, 147, null, {}); const r = document.querySelector('#result'), rel = r.querySelector('[data-est-rel]'); return { chips: r.querySelectorAll('[data-est] [data-open]').length, rel: rel ? rel.textContent : '', sure: __T.lastEst && __T.lastEst.sure }; }, trLong);
  rec('الأداء الحر (صوت المستخدم): ثلاثة مرشّحين بلا رقم ولو تأهّل التقدير', lv.chips === 3 && lv.sure === true && !/[٠-٩]/.test(lv.rel) && /لم تُقَس الأداة على صوتك/.test(lv.rel), lv.rel.slice(0, 60));
  rec('لا أخطاء في الصفحة', !errs.length, errs.join(' | ') || 'لا');
  await b.close(); console.log(`\n${fails} FAIL`); process.exit(fails ? 1 : 0);
})();
