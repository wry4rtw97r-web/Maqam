// اختبارات ٧٫٨: حُذفت المقامات الفرعية كلها وبقيت الأصول الثمانية.
// ثمانية مقامات بلا parent؛ «المقامات» تعرض ثمانية؛ لا «فروعه» في بطاقة أو درس؛ أرقام الخطوات الباقية وأنواعها كما كانت؛
// حالة محفوظة قديمة فيها فروع تُحمَّل بلا أخطاء؛ اختبار الأذن بلا نوع الفرع؛ تقدير المقام لا يرجع فرعاً.
// التشغيل: node test/v78_tests.js (والخادم على 8123 يخدم dist). BEFORE=ملف data.js قديم (وإلا فمن git show HEAD:source/src/data.js).
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
const MAIN = ['bayati', 'rast', 'sikah', 'saba', 'ajam', 'nahawand', 'hijaz', 'kurd'];
const GONE = ['husayni', 'shuri', 'muhayyar', 'suznak', 'nairuz', 'mahur', 'kirdan', 'nikriz', 'huzam', 'iraq', 'bastanikar', 'zamzam', 'jiharkah', 'shawq', 'ajam_ush', 'murassa', 'ushaq', 'hijazkar', 'shahnaz', 'zanjaran', 'hkkurd'];
const load = src => { const w = {}; new Function('window', src)(w); return w.MAQAM_DATA; };
// آخر إصدار منشور قبل الحذف (٧٫٧): المرجع الثابت لأرقام الخطوات المحفوظة عند المستخدم
const BASE = '892493d';
(async () => {
  // ---------- ١) البيانات ----------
  cp.execSync('node src/data_build.js', { cwd: ROOT, stdio: 'pipe' });
  const A = load(fs.readFileSync(path.join(ROOT, 'src/data.js'), 'utf8'));
  let B = null, bsrc = '';
  try { B = load(process.env.BEFORE ? fs.readFileSync(process.env.BEFORE, 'utf8') : cp.execSync(`git show ${BASE}:source/src/data.js`, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 }).toString()); bsrc = process.env.BEFORE || BASE; } catch (e) { bsrc = 'تعذّر: ' + String(e.message).slice(0, 80); }
  rec('ثمانية مقامات أصول فقط', A.maqamat.map(m => m.id).join() === MAIN.join(), A.maqamat.map(m => m.id).join());
  rec('لا حقول فروع (parent، fam، diff، rare) ولا عائلات', A.maqamat.every(m => !('parent' in m) && !('fam' in m) && !('diff' in m) && !('rare' in m)) && !A.families, JSON.stringify(Object.keys(A.maqamat[0])));
  const js = JSON.stringify(A);
  rec('لا معرّف فرع في البيانات', GONE.every(id => !js.includes('"' + id + '"')), GONE.filter(id => js.includes('"' + id + '"')).join() || 'لا شيء');
  rec('بيانات المرجع القديمة متاحة للمقارنة', !!B && B.maqamat.length === 29, bsrc + (B ? ' (' + B.maqamat.length + ' مقاماً، ' + B.lessons.length + ' درساً)' : ''));
  if (B) {
    // القيد ٣: درجات الأصول ومصادرها وما أُضيف في ٧٫٧ كما هي
    const KEEP = ['name', 'tonicAbs', 'asc', 'desc', 'ext', 'ghammaz', 'j1', 'ajnas', 'sayr', 'char', 'sayrText', 'note', 'qafla', 'cite', 'teach', 'vid', 'sol', 'dist'], bad = [];
    for (const m of A.maqamat) { const o = B.maqamat.find(x => x.id === m.id); for (const k of KEEP) if (JSON.stringify(o[k]) !== JSON.stringify(m[k])) bad.push(m.id + '.' + k); }
    // ٨٫٠: تغيير مقصود بالقياس (رابعة الصبا ٣٨٠) ويفحصه test/v80_tests.js
    const V80 = ['saba.asc', 'saba.sayr']; for (let i = bad.length - 1; i >= 0; i--) if (V80.includes(bad[i])) bad.splice(i, 1);
    rec('الأصول الثمانية لم تتغيّر (الدرجات والمصادر والصولفيج والروابط)', !bad.length, bad.join() || 'مطابقة في ' + KEEP.length + ' حقلاً');
    rec('السلسلة والمدود والأجناس والنغمات كما هي', ['series', 'madd', 'ajnas', 'notes', 'about'].every(k => JSON.stringify(A[k]) === JSON.stringify(B[k])), '');
    // القيد ١: كل درس باقٍ، كل خطوة باقية تحتفظ برقمها ونوعها
    const out = [], cut = [], swap = [];
    const lost = B.lessons.filter(l => !A.lessons.some(x => x.id === l.id)).map(l => l.id), added = A.lessons.filter(l => !B.lessons.some(x => x.id === l.id)).map(l => l.id);
    for (const l of A.lessons) { const o = B.lessons.find(x => x.id === l.id); if (!o) continue;
      if (l.steps.length > o.steps.length) out.push(l.id + ': زادت خطواته');
      l.steps.forEach((s, i) => { const t = o.steps[i]; if (!t) return;
        if (s.a !== t.a) out.push(`${l.id}:${i} النوع ${t.a} ← ${s.a}`);
        if (!!s.optional !== !!t.optional) out.push(`${l.id}:${i} تغيّر كونها اختيارية`);
        if (JSON.stringify(s) !== JSON.stringify(t)) { swap.push(`${l.id}:${i}`); if (!GONE.includes(t.m)) out.push(`${l.id}:${i} تغيّرت وليست عن فرع`); } });
      o.steps.slice(l.steps.length).forEach((t, k) => { cut.push(`${l.id}:${l.steps.length + k}`); if (!(t.a === 'branches' || t.qt === 'branch')) out.push(`${l.id}:${l.steps.length + k} حُذفت وليست عن الفروع`); }); }
    rec('لا درس حُذف ولا أُضيف', !lost.length && !added.length && A.lessons.map(l => l.id).join() === B.lessons.map(l => l.id).join(), A.lessons.length + ' درساً' + (lost.length ? '، حُذف: ' + lost : ''));
    rec('كل خطوة باقية تحتفظ برقمها ونوعها', !out.length, out.join(' | ') || `فُحصت ${A.lessons.reduce((a, l) => a + l.steps.length, 0)} خطوة`);
    rec('المحذوف خطوات أخيرة عن الفروع فقط (٩)', cut.join() === 'm-bayati:10,m-rast:9,m-sikah:9,m-saba:9,m-ajam:9,m-nahawand:9,m-hijaz:9,m-kurd:9,mix:2', cut.join());
    rec('المستبدَل خطوة واحدة في موضعها (الطبقات:١)', swap.join() === 'tabaqat:1', swap.join());
  }
  const allSteps = A.lessons.flatMap(l => l.steps.map(s => ({ l: l.id, ...s })));
  rec('لا خطوة تذكر فرعاً أو نوع «فروعه»', allSteps.every(s => s.a !== 'branches' && s.qt !== 'branch' && (!s.m || MAIN.includes(s.m)) && !/فرع|فروع|المحيّر/.test((s.t || '') + (s.d || ''))) && A.lessons.every(l => !/فرع|فروع/.test(l.title + ' ' + l.sub)), '');
  const sw = fs.readFileSync(path.join(ROOT, 'dist/sw.js'), 'utf8'), html = fs.readFileSync(path.join(ROOT, 'dist/index.html'), 'utf8');
  rec('الإصدار ٧٫٨ واسم الذاكرة', (m => !!m && +m[1] >= 7.8)(sw.match(/const C='maqam-v(\d+\.\d+)'/)) && (m => !!m && +m[1].replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫', '.') >= 7.8)(html.match(/VERSION = '([٠-٩]+٫[٠-٩]+) — [^']+'/)), (sw.match(/maqam-v[\d.]+/) || [''])[0]);
  rec('لا معرّف فرع في الصفحة المبنية', GONE.every(id => !new RegExp(`['"]${id}['"]|\\b${id}:`).test(html)) && !/branch|\.parent\b|FAMILY/.test(html.replace(/parentNode|parentElement/g, '')), GONE.filter(id => new RegExp(`['"]${id}['"]|\\b${id}:`).test(html)).join() || 'لا شيء');

  // ---------- ٢) الواجهة بحالة جديدة ----------
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const mk = async seed => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.grantPermissions(['microphone'], { origin: 'http://localhost:8123' });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await p.addInitScript(seed => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); const d = new Date(), today = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      localStorage.setItem('maqam-trainer-v1', JSON.stringify(Object.assign({ healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, earHinted: true, disclaimerAck: true }, JSON.parse(JSON.stringify(seed).replace(/TODAY/g, today))))); } }, seed || {});
    await p.goto('http://localhost:8123/#lessons'); await p.waitForTimeout(800); await p.evaluate(() => { document.querySelectorAll('#notice').forEach(x => x.hidden = true); });
    return { p, errs, ctx }; };
  const syn = (p, k, v) => p.evaluate(([k, v]) => { const x = document.createElement('button'); x.dataset[k] = v; x.hidden = true; document.body.appendChild(x); x.click(); x.remove(); }, [k, v]);
  const close = p => p.evaluate(() => { const c = document.querySelector('#sheet.on [data-close]'); if (c) c.click(); });
  let { p, errs } = await mk();
  await p.click('#tabs button[data-v=lib]'); await p.waitForTimeout(150);
  const lib = await p.evaluate(() => ({ ids: [...document.querySelectorAll('#libList [data-open]')].map(x => x.dataset.open), txt: document.querySelector('#v-lib').textContent, fam: document.querySelectorAll('#libList .fam, #libList h3, #libList .tag').length }));
  rec('«المقامات» تعرض ثمانية بلا وسوم عائلات', lib.ids.join() === MAIN.join() && !lib.fam && !/فرع|فروع|عائلة|قليل في التلاوة/.test(lib.txt), lib.ids.length + ' | ' + lib.txt.replace(/\s+/g, ' ').slice(0, 60));
  const cards = [];
  for (const id of MAIN) { await p.click(`#libList [data-open="${id}"]`); await p.waitForTimeout(100);
    cards.push(await p.evaluate(id => { const s = document.querySelector('#pane'); return { id, on: document.querySelector('#sheet').classList.contains('on'), h3: [...s.querySelectorAll('h3')].map(x => x.textContent), txt: s.textContent, chips: [...s.querySelectorAll('[data-open]')].length, sol: !!s.querySelector('[data-sol]'), teach: !!s.querySelector('[data-teach]'), vid: s.querySelectorAll('[data-vid] a[data-yt]').length }; }, id)); await close(p); }
  const badCard = cards.filter(c => !c.on || c.h3.includes('فروعه') || c.chips || /فرع من|الفرق عن|مقام أصل/.test(c.txt));
  rec('لا «فروعه» ولا «فرع من» ولا «الفرق عن» في أي بطاقة', !badCard.length, badCard.map(c => c.id).join() || cards.map(c => c.h3.length).join());
  rec('ميزات ٧٫٧ باقية في البطاقات (صولفيج، قول الشيخ، روابط)', cards.every(c => c.sol && c.teach && c.vid >= 2), cards.map(c => c.vid).join());
  for (const id of GONE.slice(0, 4).concat('huzam')) await syn(p, 'open', id);
  rec('فتح معرّف فرع لا يفتح بطاقة', !(await p.evaluate(() => document.querySelector('#sheet').classList.contains('on'))), '');
  // الدروس: كل درس يُفتح، ولا خطوة «فروعه»
  await p.click('#tabs button[data-v=lessons]'); await p.waitForTimeout(150);
  const les = await p.evaluate(async () => { const A = __T.api, L = A.lessonList(), out = []; const items = document.querySelectorAll('#lessonList .item');
    for (let i = 0; i < L.length; i++) { __S.done = {}; L.slice(0, i).forEach(l => l.steps.forEach((s, k) => __S.done[l.id + ':' + k] = true)); items[i].click(); await new Promise(r => setTimeout(r, 40)); const s = document.querySelector('#pane');
      out.push({ id: L[i].id, on: document.querySelector('#sheet').classList.contains('on'), n: L[i].steps.length, heads: [...s.querySelectorAll('b, h3')].map(x => x.textContent).filter(t => /^فروعه$|الأصل أم الفرع/.test(t.trim())).length, br: s.querySelectorAll('[data-open]').length, sub: document.querySelectorAll('#lessonList .item')[i].textContent }); const c = document.querySelector('#sheet.on [data-close]'); if (c) c.click(); }
    __S.done = {}; return out; });
  const badL = les.filter(l => !l.on || l.heads || /فرع|فروع/.test(l.sub) || (/^m-/.test(l.id) ? l.br !== 1 : l.br !== 0));
  rec('لا «فروعه» في أي درس وكل الدروس تُفتح', les.length === A.lessons.length && !badL.length, badL.map(l => l.id).join() || les.length + ' درساً');
  // التدريب: قائمة المقامات ثمانية، وتمرين النزول الذي حلّ محلّ المحيّر
  const tr = await p.evaluate(() => { const A = __T.api, o = [...document.querySelectorAll('#tMaqam option')].map(x => x.value), og = document.querySelectorAll('#tMaqam optgroup').length;
    const L = A.lessonList(), i = L.findIndex(l => l.id === 'tabaqat'); __S.done = {}; L.slice(0, i).forEach(l => l.steps.forEach((s, k) => __S.done[l.id + ':' + k] = true));
    const x = document.createElement('button'); x.dataset.ltrain = i + ':1'; x.hidden = true; document.body.appendChild(x); x.click(); x.remove();
    const nz = A.exNotes(A.MQ.bayati, 'nuzul'), r = { o, og, m: __T.m.id, kind: __T.kind, nz: nz.map(x => x[0]), note: document.querySelector('#trainNote').textContent, sel: document.querySelector('#tEx').value, mod: Object.keys(A.MQ).map(id => { const n = A.exNotes(A.MQ[id], 'modul'); return n.length > 20 && n.every(x => x[0] === null || Number.isFinite(x[0])); }) }; __S.done = {}; return r; });
  rec('قائمة التدريب ثمانية بلا مجموعات', tr.o.join() === MAIN.join() && tr.og === 0, tr.o.length + '');
  rec('خطوة الطبقات ١: نزول البياتي من الجواب إلى القرار', tr.m === 'bayati' && tr.kind === 'nuzul' && tr.sel === 'nuzul' && tr.nz.join() === '1200,1000,800,700,500,300,150,0' && /الجواب/.test(tr.note), JSON.stringify([tr.m, tr.kind, tr.nz.join(' '), tr.note.slice(0, 50)]));
  rec('«الانتقال والمقارنة» يعمل لكل الأصول (السيكاه لم يعد ينتقل إلى الهزام)', tr.mod.length === 8 && tr.mod.every(Boolean), tr.mod.join());
  // الأذن
  await p.click('#tabs button[data-v=ear]'); await p.waitForTimeout(150);
  const ear = await p.evaluate(() => ({ qt: [...document.querySelectorAll('#quizTypes [data-qt]')].map(x => x.dataset.qt), pool: !!document.querySelector('#quizTypes [data-pool]'), txt: document.querySelector('#v-ear').textContent }));
  rec('اختبار الأذن: ثلاثة أنواع بلا «الأصل أم الفرع؟» ولا «مع الفروع»', ear.qt.join() === 'maqam,jins,pitch' && !ear.pool && !/فرع|فروع/.test(ear.txt), ear.qt.join());
  const names = A.maqamat.map(m => m.name); let optsOk = true, seen = new Set();
  for (let i = 0; i < 25; i++) { await p.click('[data-qt=maqam]'); await p.click('[data-q=new]'); await p.waitForTimeout(30); const o = await p.$$eval('#quiz .opt', e => e.map(x => [x.dataset.ans, x.textContent])); if (o.length !== 4 || !o.every(([k, l]) => MAIN.includes(k) && names.includes(l))) optsOk = false; o.forEach(x => seen.add(x[0])); }
  rec('«ما المقام؟» خياراته من الأصول الثمانية فقط', optsOk && seen.size === 8, [...seen].join());
  // نوع محذوف يصل من زر قديم أو درس قديم: يُردّ إلى «ما المقام؟» بلا خطأ
  await syn(p, 'qt', 'branch'); await p.click('[data-q=new]'); await p.waitForTimeout(150);
  const ob = await p.evaluate(() => ({ ask: document.querySelector('#quiz b').textContent, o: [...document.querySelectorAll('#quiz .opt')].map(x => x.dataset.ans), on: [...document.querySelectorAll('#quizTypes .on')].map(x => x.dataset.qt) }));
  rec('نوع الفرع المحذوف يُردّ إلى «ما المقام؟»', /اختر المقام/.test(ob.ask) && ob.o.length === 4 && ob.o.every(k => MAIN.includes(k)) && ob.on.join() === 'maqam', JSON.stringify(ob));
  await p.evaluate(() => { try { __AE.stopAll(); } catch (e) { } });
  // تقدير المقام: تلاوة مصنوعة على سلالم الفروع المحذوفة لا ترجع إلا أصلاً
  const OLD = B ? B.maqamat.filter(m => m.parent).map(m => ({ id: m.id, parent: m.parent, sc: [...new Set([...m.asc, ...(m.desc || [])])] })) : [{ id: 'huzam', parent: 'sikah', sc: [0, 150, 350, 450, 750, 850, 1050, 1200] }, { id: 'shuri', parent: 'bayati', sc: [0, 150, 300, 500, 600, 900, 1000, 1200] }];
  const gm = await p.evaluate(OLD => { const A = __T.api, ids = Object.keys(A.MQ), out = [], T0 = 1200 * Math.log2(147 / 55);
    const mk = sc => { const pts = []; let t = 0; for (let rep = 0; rep < 3; rep++) for (const c of [...sc, ...sc.slice(0, -1).reverse()]) for (let i = 0; i < 12; i++) { pts.push({ t, c: T0 + c, cAbs: T0 + c, e: 0.1 }); t += 0.02; } return pts; };
    for (const m of OLD) { const pts = mk(m.sc), g = guessMaqam(pts, 147), f = maqamFit(pts, T0); out.push({ id: m.id, g: g.map(x => x.m.id), f: f ? [f.best.m.id, f.second && f.second.m.id, ...f.top.map(x => x.m.id), f.best.fam] : null }); }
    const own = ids.map(id => { const pts = mk([...new Set([...A.MQ[id].asc, ...(A.MQ[id].desc || [])])].sort((a, b) => a - b)), f = maqamFit(pts, T0); return [id, guessMaqam(pts, 147)[0].m.id, f && f.best.m.id]; });
    return { ids, out, own, n: MAQAMAT().length }; }, OLD);
  const badG = gm.out.filter(o => !o.g.length || !o.g.every(id => MAIN.includes(id)) || !o.f || !o.f.every(id => id == null || MAIN.includes(id)));
  rec('تقدير المقام (guessMaqam و maqamFit) لا يرجع فرعاً', gm.n === 8 && gm.out.length === OLD.length && !badG.length, `${gm.out.length} سلّماً قديماً؛ مثال الهزام ← ${JSON.stringify((gm.out.find(o => o.id === 'huzam') || {}).f)}` + (badG.length ? ' | ' + JSON.stringify(badG) : ''));
  rec('سلّم كل أصل يُقدَّر بنفسه', gm.own.every(([id, g, f]) => g === id && f === id), gm.own.map(x => x.join('>')).join(' '));
  rec('لا أخطاء في الصفحة (حالة جديدة)', errs.length === 0, errs.join(' | ').slice(0, 300));
  await p.context().close();

  // ---------- ٣) حالة محفوظة قديمة فيها فروع ----------
  const OLDSTATE = { best: { 'shuri:scale': 70, 'huzam:sayr': 55, 'muhayyar:sayr': 61, 'bayati:scale': 80, 'rast:scale': 40, breath: 12, 'qari:basit:19:2': 66 },
    done: { 'm-bayati:0': true, 'm-bayati:1': true, 'm-bayati:10': true, 'm-rast:9': true, 'm-kurd:9': true, 'mix:2': true, 'mix:0': true, 'tabaqat:1': true, 'tabaqat:3': true, 'voice:1': true },
    vis: { 'shuri:scale': { w: 50, wo: 40 }, 'bayati:scale': { w: 70 } }, quiz: { r: 7, n: 12 }, lv: 2, instV: 76, inst: 'singer', pathOrder: 'sanaa',
    ds: { day: 'TODAY', m: 'huzam', rev: true }, dsLog: { '2026-11-30': { m: 'muhayyar', rev: false, scale: 50, ayah: null }, '2026-12-1': { m: 'bayati', rev: false, scale: 60, ayah: null } }, days: ['2026-11-30', '2026-12-1'] };
  ({ p, errs } = await mk(OLDSTATE));
  const st = await p.evaluate(() => { const S = __S, A = __T.api, t = A.dsToday(); return { best: Object.keys(S.best).sort(), done: Object.keys(S.done).sort(), vis: Object.keys(S.vis), quiz: S.quiz, ds: t.m, dsLog: Object.keys(S.dsLog), order: S.pathOrder, tm: __T.m.id, sub: (document.querySelector('#dsSub') || {}).textContent || '', items: document.querySelectorAll('#lessonList .item').length, sum: document.querySelector('#pathSum').textContent }; });
  rec('الحالة القديمة: أُسقطت مفاتيح الفروع وبقي غيرها', st.best.join() === 'bayati:scale,breath,qari:basit:19:2,rast:scale' && st.vis.join() === 'bayati:scale' && st.quiz.r === 7 && st.quiz.n === 12 && st.order === 'sanaa', JSON.stringify([st.best, st.vis, st.quiz]));
  rec('الحالة القديمة: تقدّم الخطوات الباقية محفوظ والمحذوفة أُزيلت', st.done.join() === 'm-bayati:0,m-bayati:1,mix:0,tabaqat:1,tabaqat:3,voice:1', st.done.join());
  rec('الحالة القديمة: مقام اليوم أصل وسجلّ الجلسات سليم', MAIN.includes(st.ds) && st.dsLog.join() === '2026-11-30,2026-12-1' && st.items === A.lessons.length && !!st.sum, JSON.stringify([st.ds, st.dsLog, st.sub.slice(0, 40)]));
  // جولة في كل التبويبات والبطاقات والدروس بهذه الحالة
  for (const v of ['lib', 'train', 'ear', 'lessons']) { await p.click(`#tabs button[data-v=${v}]`); await p.waitForTimeout(200); }
  await p.evaluate(async () => { const n = document.querySelectorAll('#lessonList .item').length; for (let i = 0; i < n; i++) { document.querySelectorAll('#lessonList .item')[i].click(); await new Promise(r => setTimeout(r, 30)); const c = document.querySelector('#sheet.on [data-close]'); if (c) c.click(); } });
  for (const id of ['huzam', 'shuri', 'bayati']) { await syn(p, 'open', id); await p.waitForTimeout(60); await close(p); }
  await syn(p, 'train', 'huzam'); await p.waitForTimeout(100); await syn(p, 'playx', 'huzam:scale'); await p.waitForTimeout(100); await syn(p, 'trainx', 'shuri:qafla'); await p.waitForTimeout(100);
  await p.click('#tabs button[data-v=train]'); await p.selectOption('#tEx', 'modul'); await p.selectOption('#tMaqam', 'sikah'); const note = await p.textContent('#trainNote');
  rec('الحالة القديمة: أزرار قديمة بمعرّف فرع لا تُسقط شيئاً', (await p.evaluate(() => !!__T.m && !!__T.api.MQ[__T.m.id])) && /السيكاه/.test(note) && /البياتي/.test(note) && !/الهزام/.test(note), note.slice(0, 70));
  await p.evaluate(() => { try { __AE.stopAll(); } catch (e) { } }); await p.waitForTimeout(1500); // الحفظ المؤجَّل
  await p.reload(); await p.waitForTimeout(700);
  const st2 = await p.evaluate(() => ({ raw: localStorage.getItem('maqam-trainer-v1'), items: document.querySelectorAll('#lessonList .item').length }));
  rec('الحالة القديمة: بعد الحفظ وإعادة الفتح لا مفتاح لفرع', st2.items === A.lessons.length && GONE.every(id => !new RegExp('"' + id + ':').test(st2.raw)) && !/"ds":\{[^}]*huzam/.test(st2.raw), GONE.filter(id => new RegExp('"' + id + ':').test(st2.raw)).join() || 'نظيفة (سجلّ الأيام السابقة يبقى كما هو)');
  rec('لا أخطاء في الصفحة (حالة قديمة)', errs.length === 0, errs.join(' | ').slice(0, 300));
  await b.close(); console.log(fails ? `\n${fails} FAIL` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
