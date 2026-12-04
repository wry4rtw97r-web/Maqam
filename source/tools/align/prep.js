// يجهّز: نصوص الآيات (بتقسيم التطبيق)، وحالة توقيت المصدر لكل آية بمسار التطبيق نفسه
const fs = require('fs'), path = require('path'), cp = require('child_process');
const REPO = require('path').resolve(__dirname, '../../..'), SRC = REPO + '/source/src', AUD = REPO + '/audio';
global.performance = require('perf_hooks').performance; global.Pitch = require(SRC + '/pitch.js');
global.window = {}; eval(fs.readFileSync(SRC + '/data.js', 'utf8')); global.MAQAM_DATA = window.MAQAM_DATA; delete global.window;
const { CT } = require(SRC + '/contour.js');
const app = fs.readFileSync(SRC + '/app.js', 'utf8');
const BASM = eval(app.match(/const BASM = ('[^']+')/)[1]); const skel = w => w.replace(/[ً-ْ]/g, '');
function noBasmala(t) { const i = t.indexOf(' '), rest = BASM.slice(BASM.indexOf(' ') + 1); return i > 0 && skel(t.slice(0, i)) === skel(BASM.slice(0, BASM.indexOf(' '))) && t.startsWith(rest + ' ', i + 1) ? t.slice(i + 1 + rest.length + 1) : t; }
const QURAN = [[1, 7], [19, 3], [56, 3], [88, 26], [103, 3], [108, 3], [112, 4], [113, 5], [114, 6]];
const pad3 = n => String(n).padStart(3, '0');
(async () => {
  let texts = {}; if (fs.existsSync('texts.json')) texts = JSON.parse(fs.readFileSync('texts.json'));
  else { for (const [s, c] of QURAN) { const j = JSON.parse(cp.execSync(`curl -fsSL https://api.alquran.cloud/v1/surah/${s}/quran-uthmani`, { maxBuffer: 1e8 }));
      for (const a of j.data.ayahs) { if (a.numberInSurah > c) continue; let t = a.text.replace(/﻿/g, ''); if (a.numberInSurah === 1 && s !== 1 && s !== 9) t = noBasmala(t); texts[pad3(s) + pad3(a.numberInSurah)] = t; } }
    fs.writeFileSync('texts.json', JSON.stringify(texts, null, 0)); }
  const ref = {};
  for (const rc of ['basit', 'minshawi', 'husarym']) {
    ref[rc] = {};
    for (const k of Object.keys(texts)) {
      const f = `${AUD}/${rc}/${k}.mp3`; if (!fs.existsSync(f)) { console.log('missing', f); continue; }
      const b = cp.execSync(`ffmpeg -v quiet -i ${f} -ac 1 -ar 48000 -f f32le -`, { maxBuffer: 2e9 }), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
      const tr = await Pitch.track(Pitch.decimate(x, 3), 16000), A = CT.analyse(tr, { mode: 'last', maqamat: MAQAM_DATA.maqamat });
      const sf = `${AUD}/${rc}/segments_${k.slice(0, 3)}.json`; const J = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf)) : {};
      const W = CT.words(texts[k]); const wseg = J[k] ? CT.segNorm(J[k]) : null;
      const q = { text: texts[k], wseg, shift: A.shift }; const Wd = CT.wordsFor(q, A.ct);
      const raw = wseg ? CT.exact(W, wseg, 0) : null;
      ref[rc][k] = { dur: x.length / 48000, shift: A.shift, t0: A.ct.t0 + A.shift, t1: A.ct.dur + A.shift, runs: A.ct.runs.map(r => [+(r.t0 + A.shift).toFixed(3), +(r.t1 + A.shift).toFixed(3)]),
        nw: W.length, has: !!wseg, exact: !!q.exact, bad: !!q.segBad, src: raw ? raw.map(w => [+w.a.toFixed(3), +w.b.toFixed(3), w.exact ? 1 : 0]) : null,
        app: Wd.map(w => [+(w.a + A.shift).toFixed(3), +(w.b + A.shift).toFixed(3)]) };
    }
    const v = Object.values(ref[rc]); console.log(rc, 'ayat', v.length, 'has', v.filter(x => x.has).length, 'exact', v.filter(x => x.exact).length, 'bad', v.filter(x => x.bad).length, 'sec', v.reduce((s, x) => s + x.dur, 0).toFixed(0));
  }
  fs.writeFileSync('ref.json', JSON.stringify(ref));
})();
