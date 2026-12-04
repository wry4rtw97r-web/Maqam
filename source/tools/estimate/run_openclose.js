// بند ٦: مقارنة «افتتاح التسجيل بختامه» — الحالي (guessMaqam لأول ٢٠ ث وآخر ١٥ ث بقرار آخر مقطع) مقابل المقترح
// (المقدِّر الجديد على نصفَي التسجيل، ولا يتكلم إلا إن بلغ النصفان البوابة). وحدات من ٤ مقاطع ٣٠ ث للقارئ نفسه:
// same = أربعة متتالية من مقام واحد (أي تحذير = إنذار كاذب)؛ change = مقطعان من مقام ثم مقطعان من مقام آخر (المطلوب أن يُكشف).
process.env.APP_SRC = '/home/claude/maqam/source/src';
const fs = require('fs'), path = require('path'), E = path.join(__dirname, '..');
const { C, CT } = require('../lib/app.js'), T = require('../lib/track.js'), { readCSV } = require('../lib/csv.js');
const TPL = JSON.parse(fs.readFileSync(path.join(E, 'p2/templates.json'))), split = JSON.parse(fs.readFileSync(path.join(E, 'p2/split.json')));
const rows = readCSV(path.join(E, 'manifest.csv')).filter(r => split[r.id].set === 'dev' && ['ghamdi', 'omari', 'afasy', 'dosari', 'nufais'].includes(split[r.id].group));
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const by = {}; for (const r of rows) { const k = split[r.id].group + '|' + r.maqam; (by[k] = by[k] || []).push({ id: r.id, n: +(r.file.match(/_(\d+)\.wav$/) || [0, 0])[1] }); }
for (const k in by) by[k].sort((a, b) => a.n - b.n);
const units = [];
for (const k in by) { const [g, m] = k.split('|'), L = by[k]; for (let i = 0; i + 3 < L.length; i += 4) units.push({ g, kind: 'same', a: m, b: m, ids: L.slice(i, i + 4).map(x => x.id) }); }
const groups = [...new Set(Object.keys(by).map(k => k.split('|')[0]))];
for (const g of groups) { const ms = Object.keys(by).filter(k => k.startsWith(g + '|')); const n = g === 'ghamdi' ? 300 : 40;
  for (let q = 0; q < n; q++) { const ka = ms[Math.floor(rnd() * ms.length)], kb = ms[Math.floor(rnd() * ms.length)]; if (ka === kb) continue; const A = by[ka], B = by[kb]; if (A.length < 2 || B.length < 2) continue; const i = Math.floor(rnd() * (A.length - 1)), j = Math.floor(rnd() * (B.length - 1));
    units.push({ g, kind: 'change', a: ka.split('|')[1], b: kb.split('|')[1], ids: [A[i].id, A[i + 1].id, B[j].id, B[j + 1].id] }); } }
const cache = new Map(), pts = id => { if (!cache.has(id)) { const A = CT.analyse(T.trackFrom(T.load(path.join(E, 'cache/yin', id + '.f64'))), { mode: 'last', est: null }); cache.set(id, A ? A.vo.map(p => ({ t: p.t, c: p.cAbs, e: p.e })) : null); if (cache.size > 3000) cache.delete(cache.keys().next().value); } return cache.get(id); };
const out = fs.createWriteStream(path.join(__dirname, 'openclose.jsonl')); let nS = 0;
for (const u of units) {
  if (u.kind === 'same' && u.g === 'ghamdi' && nS++ >= 300) continue;
  const P = u.ids.map(pts); if (P.some(x => !x)) continue; const all = C.estJoin(P), tpl = TPL[u.g];
  // الحالي: كما في renderUpload('last') ثم AN.openClose
  const segs = C.segments(all.map(p => ({ t: p.t, c: p.c }))); if (!segs.length) continue; const tonicAbs = segs[segs.length - 1].c, tonicHz = 55 * Math.pow(2, tonicAbs / 1200);
  const v = all.filter(p => p.c != null).map(p => ({ t: p.t, c: p.c - tonicAbs, cAbs: p.c })), ta = v[0].t, tb = v[v.length - 1].t;
  const g1 = C.guessMaqam(v.filter(p => p.t <= ta + 20), tonicHz)[0], g2 = C.guessMaqam(v.filter(p => p.t >= tb - 15), tonicHz)[0];
  // المقترح: المقدِّر الجديد على النصفين، بالبوابة
  const e1 = C.maqamEst(C.estJoin(P.slice(0, 2)), { tpl }), e2 = C.maqamEst(C.estJoin(P.slice(2)), { tpl });
  out.write(JSON.stringify({ g: u.g, kind: u.kind, a: u.a, b: u.b, cur: g1 && g2 ? [g1.m.id, g2.m.id] : null, neu: [e1 && { id: e1.best.id, sure: e1.sure }, e2 && { id: e2.best.id, sure: e2.sure }] }) + '\n');
}
out.end();
