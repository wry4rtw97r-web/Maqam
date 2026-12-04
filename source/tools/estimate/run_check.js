// بند ٩: مجموعة الفحص الجديدة — كل مادة تُقطَّع إلى قطع ٣٠ ث غير متداخلة (حتى ٦٠ دقيقة)، تُتتبَّع كل قطعة مستقلةً، ويُشغَّل المقدِّر المجمَّد.
// (أ) كل قطعة وحدها؛ (ب) كل زوج متتالٍ مضموماً بـ estJoin (مسار الضمّ في التطبيق). node p3/run_check.js <out.jsonl>
process.env.APP_SRC = '/home/claude/maqam/source/src';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), E = path.join(__dirname, '..');
const { C, CT, Pitch } = require('../lib/app.js'), T = require('../lib/track.js'), { readCSV } = require('../lib/csv.js');
const rows = readCSV(path.join(__dirname, 'manifest_check.csv')), out = fs.createWriteStream(process.argv[2]), trk = fs.openSync(process.argv[2].replace('.jsonl', '_c.f32'), 'w');
const summ = e => e ? { id: e.best.id, id2: e.second.id, id3: e.top[2] ? e.top[2].id : null, p: +e.p.toFixed(4), margin: +e.margin.toFixed(3), voiced: +e.voiced.toFixed(1), sure: e.sure } : null;
for (const r of rows) {
  const f = path.join('/home/claude/work/data', r.file); let prev = null, k = 0;
  for (let S = 0; S < 3600; S += 600) {
    const d = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-ss', String(S), '-t', '600', '-i', f, '-vn', '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
    if (!d.stdout || d.stdout.length < 4) break; const x = Pitch.decimate(new Float32Array(d.stdout.buffer, d.stdout.byteOffset, d.stdout.length >> 2), 3);
    for (let o = 0; o + 480000 <= x.length; o += 480000, k++) {
      const tr = T.trackFrom(T.yinCache(x.subarray(o, o + 480000))), A = CT.analyse(tr, { mode: 'last' });
      const pts = A ? A.vo.map(p => ({ t: p.t, c: p.cAbs, e: p.e })) : null, low = A ? A.conf.low : true;
      const c = new Float32Array(1500).fill(NaN); if (pts) for (let i = 0; i < Math.min(1500, pts.length); i++) if (pts[i].c != null) c[i] = pts[i].c; fs.writeSync(trk, Buffer.from(c.buffer));
      const rec = { item: r.item, k, maqam: r.maqam, low, one: summ(A && A.est) };
      if (k % 2 === 1) { rec.pair = prev && pts && !prev.low && !low ? summ(C.maqamEst(C.estJoin([prev.pts, pts]))) : null; rec.pairLow = !(prev && pts && !prev.low && !low); }
      prev = { pts, low }; out.write(JSON.stringify(rec) + '\n');
    }
    if (x.length < 600 * 16000 - 16000) break;
  }
  console.error(r.item, k);
}
out.end();
