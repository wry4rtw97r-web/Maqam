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
