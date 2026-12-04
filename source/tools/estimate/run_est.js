// يشغّل المقدِّر الجديد (من APP_SRC) على مجموعة: node p2/run_est.js <dev|test|app> <out.jsonl> [shard nshards]
// dev: قوالب طيّة ترك-القارئ-خارجاً لكل مجموعة؛ test: قوالب ALL (ولـH1 أيضاً noH1)؛ app: ALL
process.env.APP_SRC = process.env.APP_SRC || __dirname + '/src';
const fs = require('fs'), path = require('path');
const { C, CT } = require('../lib/app.js'), T = require('../lib/track.js'), { readCSV } = require('../lib/csv.js');
const [set, outp, sh = '0', nsh = '1'] = process.argv.slice(2), E = path.join(__dirname, '..');
const TPL = JSON.parse(fs.readFileSync(path.join(__dirname, 'templates.json'))), split = JSON.parse(fs.readFileSync(path.join(__dirname, 'split.json')));
const rows = readCSV(path.join(E, set === 'app' ? 'manifest_app.csv' : 'manifest.csv')).filter(r => set === 'app' || split[r.id].set === set).filter((r, i) => i % +nsh === +sh);
const LENS = [4, 8, 15, 30, 60], out = fs.createWriteStream(outp), r3 = v => Math.round(v * 1000) / 1000;
function one(tr, tpl) {
  const A = CT.analyse(tr, { mode: 'last' }); if (!A) return { fail: 1 };
  const pts = A.vo.map(p => ({ t: p.t, c: p.cAbs, e: p.e })), e = C.maqamEst(pts, { tpl });
  if (!e) return { fail: 2, low: A.conf.low };
  return { low: A.conf.low, voiced: r3(e.voiced), margin: r3(e.margin), span: Math.round(e.span), notes: e.notes, order: e.all.map(r => r.id), sc: e.all.map(r => r3(r.s)), tonic: Math.round(e.best.tonicC * 10) / 10, last: Math.round(A.tonicAbs * 10) / 10 };
}
for (const r of rows) {
  const c = T.load(path.join(E, 'cache/yin', r.id + '.f64')), sec = (c.n - 1) * T.HOP / T.SR + T.FRAME / T.SR, g = set === 'app' ? 'app' : split[r.id].group;
  const tpl = set === 'dev' ? TPL[g] : TPL.ALL, res = { id: r.id, group: g, maqam: r.maqam, sec: r3(sec), runs: {} };
  for (const [k, nF] of [...LENS.filter(L => sec >= L - 0.25).map(L => [String(L), T.framesFor(L)]), ['whole', c.n]]) {
    const tr = T.trackFrom(c, nF); res.runs[k] = one(tr, tpl);
    if (set === 'test' && g === 'H1') res.runs[k + '_noH1'] = one(tr, TPL.noH1);
  }
  out.write(JSON.stringify(res) + '\n');
}
out.end();
