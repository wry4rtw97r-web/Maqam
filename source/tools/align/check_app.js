// يمرّ على الآيات الـ١٨٠ بمسار التطبيق (contour.js المعدَّل): هل يقبل التطبيق التوقيت؟ وكم من الصوت المصوَّت بلا كلمة؟ وهل تتأخر أول كلمة عن الصوت؟
const fs = require('fs'), cp = require('child_process');
const REPO = require('path').resolve(__dirname, '../../..'), SRC = REPO + '/source/src', AUD = process.argv[2] || REPO + '/audio', MP3 = REPO + '/audio';
global.performance = require('perf_hooks').performance; global.Pitch = require(SRC + '/pitch.js');
global.window = {}; eval(fs.readFileSync(SRC + '/data.js', 'utf8')); global.MAQAM_DATA = window.MAQAM_DATA; delete global.window;
const { CT } = require(SRC + '/contour.js'); const texts = JSON.parse(fs.readFileSync('texts.json')); const BASM = texts['001001'];
(async () => {
  const cache = fs.existsSync('tr_cache.json') ? JSON.parse(fs.readFileSync('tr_cache.json')) : {}; const out = {};
  for (const rc of ['basit', 'minshawi', 'husarym']) {
    let n = 0, ex = 0, bad = 0, v2 = 0, late = 0, unc = 0, rep = 0; const fails = [];
    for (const k of Object.keys(texts)) {
      const ck = rc + k; let tr = cache[ck];
      if (!tr) { const b = cp.execSync(`ffmpeg -v quiet -i ${MP3}/${rc}/${k}.mp3 -ac 1 -ar 48000 -f f32le -`, { maxBuffer: 2e9 }), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4); tr = await Pitch.track(Pitch.decimate(x, 3), 16000); cache[ck] = tr; }
      const TR = tr;
      const A = CT.analyse(TR, { mode: 'last', maqamat: MAQAM_DATA.maqamat }), su = k.slice(0, 3), ay = +k.slice(3);
      const rd = f => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : {}; const J = { ...rd(`${REPO}/audio/${rc}/segments_${su}.json`), ...rd(`${AUD}/${rc}/words_${su}.json`) };
      const wseg = J[k] ? CT.segNorm(J[k]) : null, ctx = {}; if (wseg && wseg.v2) for (const e of wseg) if (e[0] >= 0 && e[0] !== ay) ctx[e[0]] = CT.words(e[0] === 0 ? BASM : texts[su + String(e[0]).padStart(3, '0')]);
      const q = { text: texts[k], wseg, shift: A.shift, ay, ctx }, W = CT.wordsFor(q, A.ct), u = CT.segUncov(W, A.ct);
      n++; if (q.exact) ex++; else fails.push(k + (q.segBad ? ':bad' : ':null')); if (q.segBad) bad++; if (wseg && wseg.v2) v2++; if (q.rep) rep++;
      if (W.length && W[0].a - A.ct.t0 > 0.3) late++; if (u.un > 0.5) unc++;
      out[rc + ':' + k] = { exact: q.exact, bad: q.segBad, v2: !!(wseg && wseg.v2), un: +u.un.toFixed(2), lead: W.length ? +(W[0].a - A.ct.t0).toFixed(2) : null, mono: W.every((w, i) => !i || w.a >= W[i - 1].b - 1e-6) };
    }
    console.log(rc, 'آيات', n, 'دقيقة', ex, 'مرفوضة', bad, 'v2', v2, 'فيها إعادة', rep, 'أول كلمة تتأخر>٠٫٣', late, 'صوت بلا كلمة>٠٫٥', unc, fails.join(' '));
  }
  if (!fs.existsSync('tr_cache.json')) fs.writeFileSync('tr_cache.json', JSON.stringify(cache));
  fs.writeFileSync('out/check_app.json', JSON.stringify(out));
  const nm = Object.entries(out).filter(([k, v]) => !v.mono).map(x => x[0]); console.log('غير مرتّبة:', nm.join(' ') || 'لا شيء');
})();
