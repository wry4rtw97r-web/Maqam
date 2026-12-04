// مقطعا المالك (١٦ مقطعاً موسوماً على الشاشة): تقييم واحد بالمقدِّر المجمَّد. لا تُنسخ المقاطع إلى المستودع ولا تُعاد توزيعها.
process.env.APP_SRC = '/home/claude/maqam/source/src';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const { C, CT, Pitch } = require('../lib/app.js'), T = require('../lib/track.js'), { readCSV } = require('../lib/csv.js');
const D = '/home/claude/work/data/user_clips', rows = readCSV(path.join(D, 'segments.csv')).filter(r => r.file.startsWith('clip3')), out = [], N = 12000, trk = fs.openSync(path.join(__dirname, 'user3_out_c.f32'), 'w');
rows.forEach((r, i) => {
  const d = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-ss', r.start_s, '-t', String(+r.end_s - +r.start_s), '-i', path.join(D, r.file), '-vn', '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  const x = Pitch.decimate(new Float32Array(d.stdout.buffer, d.stdout.byteOffset, d.stdout.length >> 2), 3), tr = T.trackFrom(T.yinCache(x)), A = CT.analyse(tr, { mode: 'last' }), e = A && A.est;
  const c = new Float32Array(N).fill(NaN); if (A) for (let k = 0; k < Math.min(N, A.vo.length); k++) if (A.vo[k].cAbs != null) c[k] = A.vo[k].cAbs; fs.writeSync(trk, Buffer.from(c.buffer));
  const win = []; for (let o = 0; o + 480000 <= x.length; o += 480000) { const B = CT.analyse(T.trackFrom(T.yinCache(x.subarray(o, o + 480000))), { mode: 'last' }), w = B && B.est; win.push(w ? { top: w.top.map(t => t.id), p: +w.p.toFixed(3), voiced: +w.voiced.toFixed(1), sure: w.sure, low: B.conf.low } : null); }
  out.push({ win, item: 'N' + (i + 1), k: 0, clip: 3, maqam: r.maqam, reciter: r.reciter, sec: +(x.length / 16000).toFixed(1), low: A ? A.conf.low : true, why: A ? A.conf.why : 'null',
    one: e ? { top: e.top.map(t => t.id), p: +e.p.toFixed(3), margin: +e.margin.toFixed(3), voiced: +e.voiced.toFixed(1), sure: e.sure } : null });
});
fs.writeFileSync(path.join(__dirname, 'user3_out.jsonl'), out.map(o => JSON.stringify(o)).join('\n') + '\n'); console.log(out.length);
