// يشغّل مسار التطبيق الفعلي على كل ملف ولكل طول مقطع، من ذاكرة YIN، ويكتب نتيجة خام لكل ملف (JSONL)
// node analyse.js <shard> <nshards> [out_prefix]
const fs = require('fs'), path = require('path');
const { Pitch, C, CT, MAQAMAT, IDS } = require('./lib/app.js'), T = require('./lib/track.js'), R = require('./lib/ref.js'), { readCSV } = require('./lib/csv.js');
const [shard, nsh] = process.argv.slice(2, 4).map(Number), pre = process.argv[4] || 'results/baseline';
const LENS = [15, 30, 60, 120, 180, 240], r3 = v => v == null ? null : Math.round(v * 1000) / 1000, r1 = v => v == null ? null : Math.round(v * 10) / 10;
const TPL = Object.fromEntries(MAQAMAT.map(m => [m.id, m.asc.slice(0, 7)]));
const fold = c => ((c % 1200) + 1200) % 1200;
function all8fit(pts, tonic) { // درجات maqamFit للمقامات الثمانية (كلٌّ مستقل عن غيره)؛ null إن لم يُجب
  const f = C.maqamFit(pts, tonic, MAQAMAT); if (!f) return null;
  const s = {}; for (const m of MAQAMAT) { const g = C.maqamFit(pts, tonic, [m]); s[m.id] = g ? r3(g.best.s) : null; }
  return { best: f.best.m.id, second: f.second && f.second.m.id, margin: f.margin, clear: f.clear, s, nPeaks: f.peaks.length };
}
function qari(tr, mode) { // «قلّد القارئ»: useVo -> setQariTonic(mode) -> CT.analyse(q.tr, {mode}) ؛ والاقتراح يظهر إن fit.clear
  const A = CT.analyse(tr, { mode }); if (!A) return { fail: 'null' };
  const pts = A.vo.map(p => ({ t: p.t, c: p.cAbs, e: p.e }));
  const forced = all8fit(pts, A.tonicAbs);
  const o = { hasCt: !!A.ct, tonic: r1(A.tonicAbs), how: A.tonicInfo.how, conf: A.conf, app: A.maqam ? { id: A.maqam.id, s: A.maqam.s, second: A.maqam.second, margin: A.maqam.margin, clear: A.maqam.clear } : null, forced };
  if (A.fit && forced && (A.fit.best.m.id !== forced.best || A.fit.clear !== forced.clear)) o.mismatch = true;
  o.sug = A.ct && A.fit && A.fit.clear ? A.fit.best.m.id : null; // ما يعرضه التطبيق فعلاً
  return { o, pts };
}
function fileGuess(tr) { // «حلّل تلاوة من ملف» (purpose='recit'): segments -> القرار آخر مقطع -> guessMaqam (أعلى ثلاثة)
  const vo = tr.map(p => ({ t: p.t, cAbs: p.f ? 1200 * Math.log2(p.f / 55) : null }));
  const segs = C.segments(vo.map(p => ({ t: p.t, c: p.cAbs }))); if (!segs.length) return { fail: 'nosegs' };
  const tonicAbs = segs[segs.length - 1].c, tonicHz = 55 * Math.pow(2, tonicAbs / 1200);
  const voice = vo.map(p => ({ t: p.t, c: p.cAbs == null ? null : p.cAbs - tonicAbs, cAbs: p.cAbs }));
  const g = C.guessMaqam(voice, tonicHz); if (!g.length) return { fail: 'few', tonic: r1(tonicAbs) };
  const s = {}; for (const m of MAQAMAT) { const q = C.guessMaqam(voice, tonicHz, [m]); s[m.id] = q.length ? r3(q[0].s) : null; }
  return { tonic: r1(tonicAbs), top: g.map(z => z.m.id), s };
}
(async () => {
  const rows = readCSV(process.env.MANIFEST || path.join(__dirname, 'manifest.csv')).filter((r, i) => i % nsh === shard);
  fs.mkdirSync(path.dirname(path.join(__dirname, pre)), { recursive: true });
  const out = fs.createWriteStream(path.join(__dirname, `${pre}_${shard}.jsonl`)); let done = 0;
  for (const r of rows) {
    const cp = path.join(__dirname, 'cache/yin', r.id + '.f64'); if (!fs.existsSync(cp)) { out.write(JSON.stringify({ id: r.id, error: 'nocache' }) + '\n'); continue; }
    const c = T.load(cp), sec = (c.n - 1) * T.HOP / T.SR + T.FRAME / T.SR, res = { id: r.id, maqam: r.maqam, sec: r1(sec), runs: {} };
    const todo = LENS.filter(L => sec >= L - 0.25).map(L => [String(L), T.framesFor(L)]); todo.push(['whole', c.n]);
    let whole = null;
    for (const [key, nF] of todo) {
      const tr = T.trackFrom(c, nF), run = {};
      const voicedN = tr.reduce((a, p) => a + (p.f != null), 0); run.frames = tr.length; run.voiced = voicedN;
      const q = qari(tr, 'last'); run.q = q.o || q;
      const ql = qari(tr, 'low'); run.qlow = ql.o ? { tonic: ql.o.tonic, conf: ql.o.conf.low, sug: ql.o.sug, forced: ql.o.forced && { best: ql.o.forced.best, second: ql.o.forced.second, clear: ql.o.forced.clear } } : ql;
      if (key !== '240' && !(key === 'whole' && sec > 180.5)) run.f = fileGuess(tr); // مسار الملف يحلّل أول ١٨٠ ث فقط
      if (key === 'whole') whole = { tr, pts: q.pts };
      res.runs[key] = run;
    }
    // القرار المرجعي: أفضل مطابقة لقالب المقام الموسوم على المقطع الكامل (بعد تنظيف CT.analyse إن توفّر)
    const cents = (whole.pts || whole.tr.map(p => ({ c: p.f ? 1200 * Math.log2(p.f / 55) : null }))).map(p => p.c);
    const ref = TPL[r.maqam] ? R.refTonic(cents, TPL[r.maqam]) : null; res.ref = ref;
    if (ref && whole.pts) { // تشخيص: maqamFit بالقرار المرجعي (يعتمد على الوسم: حدّ أعلى لا تقدير حرّ)
      const med = C.median(cents.filter(v => v != null)), tonicAbs = ref.c + 1200 * Math.round((med - 300 - ref.c) / 1200);
      res.oracle = all8fit(whole.pts, tonicAbs);
    }
    out.write(JSON.stringify(res) + '\n'); if (++done % 300 === 0) console.log(shard, done, '/', rows.length);
  }
  out.end(); console.log(shard, 'done', done);
})();
