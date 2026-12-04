// يصدّر مسار الطبقة المنظَّف (كما يراه maqamFit داخل CT.analyse) لكل ملف، للتجارب في بايثون
// node p2/export_tracks.js <manifest.csv> <out_prefix>
const fs = require('fs'), path = require('path');
const { CT } = require('../lib/app.js'), T = require('../lib/track.js'), { readCSV } = require('../lib/csv.js');
const [man, pre] = process.argv.slice(2), rows = readCSV(man), idx = []; let off = 0;
const fc = fs.openSync(pre + '_c.f32', 'w'), fe = fs.openSync(pre + '_e.f32', 'w');
for (const r of rows) {
  const cp = path.join(__dirname, '../cache/yin', r.id + '.f64'); if (!fs.existsSync(cp)) continue;
  const tr = T.trackFrom(T.load(cp)), A = CT.analyse(tr, { mode: 'last' });
  const c = new Float32Array(tr.length), e = new Float32Array(tr.length);
  for (let i = 0; i < tr.length; i++) { const v = A ? A.vo[i].cAbs : (tr[i].f ? 1200 * Math.log2(tr[i].f / 55) : null); c[i] = v == null ? NaN : v; e[i] = tr[i].e; }
  fs.writeSync(fc, Buffer.from(c.buffer)); fs.writeSync(fe, Buffer.from(e.buffer));
  idx.push({ id: r.id, off, n: tr.length, low: A ? A.conf.low : true, why: A ? A.conf.why : 'null' }); off += tr.length;
}
fs.writeFileSync(pre + '_idx.json', JSON.stringify(idx)); console.log(idx.length, off);
