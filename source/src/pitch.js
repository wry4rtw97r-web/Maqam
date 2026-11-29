/* ===== كشف طبقة الصوت (YIN) ===== */
const Pitch = (() => {
  // buf: Float32Array (mono), sr: sample rate
  function yin(buf, sr, minF = 70, maxF = 1000, thresh = 0.15) {
    const W = buf.length >> 1;
    const tauMin = Math.max(2, Math.floor(sr / maxF));
    const tauMax = Math.min(W - 1, Math.ceil(sr / minF));
    if (tauMax <= tauMin + 2) return null;
    const d = new Float32Array(tauMax + 2);
    for (let tau = 1; tau <= tauMax + 1; tau++) {
      let s = 0;
      for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + tau]; s += x * x; }
      d[tau] = s;
    }
    d[0] = 1;
    let run = 0;
    for (let tau = 1; tau <= tauMax + 1; tau++) { run += d[tau]; d[tau] = run ? d[tau] * tau / run : 1; }
    let tau = -1;
    for (let t = tauMin; t <= tauMax; t++) {
      if (d[t] < thresh) { while (t + 1 <= tauMax && d[t + 1] < d[t]) t++; tau = t; break; }
    }
    if (tau < 0) return null;
    const x0 = d[tau - 1], x1 = d[tau], x2 = d[tau + 1];
    const den = x0 + x2 - 2 * x1;
    const t = den !== 0 ? tau + (x0 - x2) / (2 * den) : tau;
    return { f: sr / t, conf: 1 - x1 };
  }
  function rms(buf) { let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; return Math.sqrt(s / buf.length); }
  // decimate by integer factor with simple averaging (cheap low-pass)
  function decimate(src, factor, out) {
    const n = Math.floor(src.length / factor);
    out = out && out.length === n ? out : new Float32Array(n);
    for (let i = 0, j = 0; i < n; i++) { let s = 0; for (let k = 0; k < factor; k++) s += src[j++]; out[i] = s / factor; }
    return out;
  }
  // median filter on an array of numbers|null
  function median(arr, k = 5) {
    const h = k >> 1, out = arr.slice();
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] == null) continue;
      const w = [];
      for (let j = i - h; j <= i + h; j++) if (j >= 0 && j < arr.length && arr[j] != null) w.push(arr[j]);
      w.sort((a, b) => a - b); out[i] = w[w.length >> 1];
    }
    return out;
  }
  // analyse whole recording (16 kHz mono Float32Array). returns [{t, f}] with f=null when unvoiced
  async function track(data, sr, onProgress) {
    const frame = 1024, hop = Math.round(sr * 0.02);
    // loudness gate relative to the recording
    let peak = 0; const rmsList = [];
    for (let p = 0; p + frame <= data.length; p += hop) { const r = rms(data.subarray(p, p + frame)); rmsList.push(r); if (r > peak) peak = r; }
    const sorted = rmsList.slice().sort((a, b) => a - b);
    const noise = sorted[Math.floor(sorted.length * 0.1)] || 0;
    const gate = Math.max(0.003, peak * 0.04, Math.min(noise * 2.5, peak * 0.15));
    const out = []; let idx = 0, last = performance.now();
    for (let p = 0; p + frame <= data.length; p += hop, idx++) {
      let f = null;
      if (rmsList[idx] >= gate) { const r = yin(data.subarray(p, p + frame), sr); if (r && r.conf > 0.75) f = r.f; }
      out.push({ t: (p + frame / 2) / sr, f });
      if (performance.now() - last > 30) { last = performance.now(); onProgress && onProgress(p / data.length); await new Promise(r => setTimeout(r, 0)); }
    }
    // octave-jump repair then median smoothing in cents domain
    const c = out.map(o => o.f ? 1200 * Math.log2(o.f / 55) : null);
    for (let i = 1; i < c.length; i++) {
      if (c[i] == null || c[i - 1] == null) continue;
      const dlt = c[i] - c[i - 1];
      if (Math.abs(dlt - 1200) < 150) c[i] -= 1200; else if (Math.abs(dlt + 1200) < 150) c[i] += 1200;
    }
    // drop isolated blips (voiced runs shorter than 3 frames)
    for (let i = 0; i < c.length; i++) {
      if (c[i] == null) continue; let j = i; while (j < c.length && c[j] != null) j++;
      if (j - i < 3) for (let k = i; k < j; k++) c[k] = null; i = j;
    }
    const m = median(c, 5);
    // r: الطبقة الخام قبل تصحيح الأوكتاف والوسيط الخماسي (لقياس الاهتزاز)
    return out.map((o, i) => ({ t: o.t, f: m[i] == null ? null : 55 * Math.pow(2, m[i] / 1200), r: o.f }));
  }
  return { yin, rms, decimate, median, track };
})();
if (typeof module !== 'undefined') module.exports = Pitch;
