// تحقق: مسار المقطع الأوّلي المبني من الذاكرة = Pitch.track الفعلي على العيّنات المقتطعة. node verify_prefix.js [n=160]
const fs = require('fs'), path = require('path');
const { Pitch } = require('./lib/app.js'), T = require('./lib/track.js'), { readCSV } = require('./lib/csv.js');
(async () => {
  const rows = readCSV(path.join(__dirname, 'manifest.csv')), N = +(process.argv[2] || 160); let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const by = {}; for (const r of rows) (by[r.source] = by[r.source] || []).push(r);
  const pick = []; const srcs = Object.keys(by); while (pick.length < N) { const s = by[srcs[pick.length % srcs.length]]; pick.push(s[Math.floor(rnd() * s.length)]); }
  let ok = 0, bad = 0, n = 0;
  for (const r of pick) {
    const x = T.decode(path.join('/home/claude/work/data', r.file), 240), c = T.load(path.join(__dirname, 'cache/yin', r.id + '.f64'));
    for (const L of [15, 30, 60, 120, 180]) { if (x.length / T.SR < L - 0.25) continue; n++;
      const tr = await Pitch.track(x.subarray(0, L * T.SR), T.SR), tr2 = T.trackFrom(c, T.framesFor(L));
      if (T.sameTrack(tr, tr2)) ok++; else { bad++; console.log('DIFF', r.id, L, tr.length, tr2.length); } }
  }
  console.log(JSON.stringify({ files: pick.length, prefixes: n, identical: ok, different: bad }));
})();
