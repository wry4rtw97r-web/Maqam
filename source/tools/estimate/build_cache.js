// يبني ذاكرة YIN لكل ملف في manifest.csv (يتخطى الموجود): node build_cache.js <shard> <nshards>
// ويتحقق على كل ملف أن trackFrom(الذاكرة) يطابق Pitch.track الفعلي حرفياً على المقطع الكامل (حتى ٢٤٠ ث).
const fs = require('fs'), path = require('path');
const { Pitch } = require('./lib/app.js'), T = require('./lib/track.js'), { readCSV } = require('./lib/csv.js');
const D = process.env.DATA_ROOT || '/home/claude/work/data', MAN = process.env.MANIFEST || path.join(__dirname, 'manifest.csv'), CD = path.join(__dirname, 'cache/yin'), MAXS = 240;
const [shard, nsh] = process.argv.slice(2).map(Number);
fs.mkdirSync(CD, { recursive: true });
(async () => {
  const rows = readCSV(MAN).filter((r, i) => i % nsh === shard);
  const idx = fs.createWriteStream(path.join(__dirname, `cache/index_${shard}.jsonl`), { flags: 'a' }); let done = 0;
  for (const r of rows) {
    const cp = path.join(CD, r.id + '.f64'); if (fs.existsSync(cp)) continue;
    try {
      const x = T.decode(path.join(D, r.file), MAXS), c = T.yinCache(x);
      const tr = await Pitch.track(x, T.SR), same = T.sameTrack(tr, T.trackFrom(c));
      T.save(cp + '.tmp', c); fs.renameSync(cp + '.tmp', cp);
      idx.write(JSON.stringify({ id: r.id, n: c.n, sec: +(x.length / T.SR).toFixed(3), same }) + '\n');
    } catch (e) { idx.write(JSON.stringify({ id: r.id, error: String(e.message).slice(0, 200) }) + '\n'); }
    if (++done % 200 === 0) console.log(shard, done, '/', rows.length);
  }
  idx.end(); console.log(shard, 'done', done);
})();
