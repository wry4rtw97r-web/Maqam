// مقاطع الصوت المصوَّت لكل ملف مقطوع بمسار التطبيق نفسه (كما في prep.js): Pitch.track ثم CT.analyse، و runs مطلقة (+shift)
const fs = require('fs'), cp = require('child_process');
const REPO = '/home/claude/maqam', SRC = REPO + '/source/src';
global.performance = require('perf_hooks').performance; global.Pitch = require(SRC + '/pitch.js');
global.window = {}; eval(fs.readFileSync(SRC + '/data.js', 'utf8')); global.MAQAM_DATA = window.MAQAM_DATA; delete global.window;
const { CT } = require(SRC + '/contour.js');
const plan = JSON.parse(fs.readFileSync('plan.json'));
(async () => {
  const out = {};
  for (const p of plan) {
    const f = `wav48/${p.rid}/${p.key}.wav`;
    const b = cp.execSync(`ffmpeg -v quiet -i ${f} -ac 1 -ar 48000 -f f32le -`, { maxBuffer: 2e9 }), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
    const tr = await Pitch.track(Pitch.decimate(x, 3), 16000), A = CT.analyse(tr, { mode: 'last', maqamat: MAQAM_DATA.maqamat });
    out[p.rid + '_' + p.key] = { dur: x.length / 48000, shift: A.shift, t0: A.ct.t0 + A.shift, t1: A.ct.dur + A.shift, runs: A.ct.runs.map(r => [+(r.t0 + A.shift).toFixed(3), +(r.t1 + A.shift).toFixed(3)]) };
    console.log(p.rid, p.key, 'dur', (x.length / 48000).toFixed(2), 'shift', A.shift.toFixed(2), 'runs', A.ct.runs.length);
  }
  fs.writeFileSync('runs.json', JSON.stringify(out));
})();
