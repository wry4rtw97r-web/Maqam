/* ===== ٦٫٩: محرّك «إسنشيا» الاختياري لتحليل تلاوة القارئ =====
 * Essentia.js (MTG، جامعة بومبيو فابرا) — رخصة AGPL-3.0، ملفاتها في vendor/essentia/ مع رخصتها.
 * هذا الملف لنا: (١) تشغيل خوارزمية الطبقة على عيّنات ١٦ ك هرتز داخل عامل (Worker) أو في node للتحقق،
 * (٢) تحويل الناتج إلى مسار الطبقة نفسه الذي يُخرجه Pitch.track ({t, f, r, e})، فيمرّ في CT.analyse كما هو.
 * الشبكة الزمنية مطابقة لـ Pitch.track: إطار ١٠٢٤ عيّنة، خطوة ٢٠ م ث، الزمن = مركز الإطار. */
const Ess = (() => {
  const HOP_S = 0.02, FRAME_S = 0.064; // إطار ١٠٢٤ عيّنة عند ١٦ ك هرتز
  const frameN = sr => Math.round(sr * FRAME_S);
  // يُشغَّل حيث الوحدة محمّلة (العامل أو node). M: وحدة إسنشيا، e: new M.EssentiaJS(false)، x: Float32Array أحادي، sr ≈ ١٦٠٠٠
  // تُقصّ أول ٥١٢ عيّنة لأن إطار إسنشيا i مركزه i×الخطوة (FrameCutter)، فيصير مركزه ٠٫٠٣٢ + ٠٫٠٢i كإطارات Pitch.track
  function analyse(M, e, x, sr, algo = 'melodia', o = {}) {
    const hop = Math.round(sr * HOP_S), y = x.subarray(frameN(sr) >> 1), t0 = performance.now();
    const v = M.arrayToVector(y); let f, p;
    try {
      if (algo === 'pyin') {
        const r = e.PitchYinProbabilistic(v, o.frame || frameN(sr), hop, 0.1, 'zero', false, sr);
        f = M.vectorToArray(r.pitch); p = M.vectorToArray(r.voicedProbabilities); r.pitch.delete && r.pitch.delete(); r.voicedProbabilities.delete && r.voicedProbabilities.delete();
      } else {
        // PredominantPitchMelodia بعد مرشّح تساوي الجهارة (كما توصي إسنشيا)، بمجال الصوت البشري ٦٠–١٠٠٠ هرتز
        const el = [8000, 32000, 44100, 48000].includes(sr) && o.el !== 0 ? e.EqualLoudness(v, sr).signal : v; // EqualLoudness يقبل هذه المعدّلات وحدها
        const r = e.PredominantPitchMelodia(el, o.br || 10, 3, o.frame || 2048, false, 0.8, hop, 1, 40, 1000, o.minDur || 100, 60, 20, 0.9, 0.9, 27.5625, 55, sr, 100, false, o.vt ?? 0.2);
        f = M.vectorToArray(r.pitch); p = M.vectorToArray(r.pitchConfidence); el !== v && el.delete && el.delete(); r.pitch.delete && r.pitch.delete(); r.pitchConfidence.delete && r.pitchConfidence.delete();
      }
    } finally { v.delete && v.delete(); }
    return { f, p, hop, sr, ms: performance.now() - t0, algo };
  }
  // raw من analyse ⇒ مسار الطبقة. x هي العيّنات نفسها (لحساب المستوى e كما في Pitch.track)
  function toTrack(x, sr, raw, opts = {}) {
    const hop = Math.round(sr * HOP_S), FRAME = frameN(sr), n = Math.max(0, Math.floor((x.length - FRAME) / hop) + 1), rmsL = new Float32Array(n);
    let peak = 0; for (let i = 0; i < n; i++) { const r = Pitch.rms(x.subarray(i * hop, i * hop + FRAME)); rmsL[i] = r; if (r > peak) peak = r; }
    const srt = Array.from(rmsL).sort((a, b) => a - b), noise = srt[Math.floor(n * 0.1)] || 0;
    const gate = Math.max(opts.abs ?? 0.003, peak * (opts.rel ?? 0.04), Math.min(noise * 2.5, peak * 0.15));
    const c = new Array(n).fill(null), rf = new Array(n).fill(null);
    for (let i = 0; i < n; i++) {
      const f = raw.f[i] || 0;
      if (f > 0 && f >= 60 && f <= 1000 && rmsL[i] >= gate) { rf[i] = f; c[i] = 1200 * Math.log2(f / 55); }
    }
    // مقاطع أقصر من ٣ إطارات تُسقط، ثم وسيط خماسي (كما في Pitch.track)
    for (let i = 0; i < n; i++) { if (c[i] == null) continue; let j = i; while (j < n && c[j] != null) j++; if (j - i < 3) for (let k = i; k < j; k++) c[k] = null; i = j; }
    const m = Pitch.median(c, 5);
    const res = []; for (let i = 0; i < n; i++) res.push({ t: (i * hop + FRAME / 2) / sr, f: m[i] == null ? null : 55 * Math.pow(2, m[i] / 1200), r: rf[i], e: peak ? rmsL[i] / peak : 0 });
    res.octFixed = 0; res.gate = gate; res.peak = peak; res.engine = 'essentia-' + raw.algo;
    return res;
  }
  // مزيج: مسار YIN (Pitch.track) يقرّر التصويت والأوكتاف، وتُؤخذ قيمة إسنشيا حيث تتّفق معه ضمن tol سنتاً
  function blend(trY, trE, tol = 80) {
    let used = 0; const out = trY.map((p, i) => { const q = trE[i]; if (p.f && q && q.f && Math.abs(1200 * Math.log2(q.f / p.f)) <= tol) { used++; return { ...p, f: q.f }; } return p; });
    out.octFixed = trY.octFixed; out.gate = trY.gate; out.peak = trY.peak; out.used = used; out.engine = (trE.engine || 'essentia') + '+yin'; return out;
  }
  return { analyse, toTrack, blend, HOP_S, FRAME_S };
})();


/* ===== ٦٫٩: عامل إسنشيا (يُبنى في dist/ess-worker.js بعد src/ess.js) =====
 * يُنشأ عند أول تحليل بمحرّك «إسنشيا» فقط. يجلب vendor/essentia/essentia-wasm.wasm ويمرّره Module.wasmBinary
 * ثم يحمّل الغلاف (essentia-wasm.web.js، رخصة AGPL-3.0)؛ الترجمة المتزامنة مسموحة في العامل ولا تُجمّد الواجهة. */
let READY = null;
function essInit(base) {
  if (!READY) READY = (async () => {
    const t0 = performance.now(), r = await fetch(base + 'essentia-wasm.wasm');
    if (!r.ok) throw new Error('wasm http ' + r.status);
    const bin = await r.arrayBuffer();
    await new Promise((ok, no) => {
      self.Module = { wasmBinary: bin, onRuntimeInitialized: () => setTimeout(ok, 0), onAbort: e => no(new Error('abort ' + e)), print: () => { }, printErr: () => { } };
      try { importScripts(base + 'essentia-wasm.web.js'); } catch (e) { no(e); }
    });
    const M = self.Module, e = new M.EssentiaJS(false);
    return { M, e, version: String(e.version), loadMs: Math.round(performance.now() - t0) };
  })();
  READY.catch(() => { READY = null; });
  return READY;
}
self.onmessage = async ev => {
  const d = ev.data || {};
  try {
    const { M, e, version, loadMs } = await essInit(d.base || 'vendor/essentia/');
    if (d.cmd === 'init') return self.postMessage({ id: d.id, ok: true, version, loadMs });
    const raw = Ess.analyse(M, e, d.x, d.sr, d.algo || 'melodia', d.o || {});
    self.postMessage({ id: d.id, ok: true, version, loadMs, f: raw.f, ms: Math.round(raw.ms), algo: raw.algo }, [raw.f.buffer]);
  } catch (err) { self.postMessage({ id: d.id, ok: false, err: String((err && (err.message || err.name)) || err) }); }
};
