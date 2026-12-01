/* ===== كشف طبقة الصوت (YIN) ===== */
const Pitch = (() => {
  // buf: Float32Array (mono), sr: sample rate
  // ٦٫٧: إن لم ينزل منحنى الفرق تحت العتبة يُؤخذ أدنى قاع (fb) فيقرّر المستدعي بالثقة؛
  // ويُعاد معه قيمة المنحنى عند ضعف الدور ونصفه (lo/hi) ليختار مسار الأوكتاف الأرجح
  function yin(buf, sr, minF = 70, maxF = 1000, thresh = 0.15, W0 = 0) {
    const W = W0 || buf.length >> 1;
    const tauMin = Math.max(2, Math.floor(sr / maxF));
    const tauMax = Math.min(buf.length - W - 2, Math.ceil(sr / minF));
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
    let tau = -1, fb = false;
    for (let t = tauMin; t <= tauMax; t++) {
      if (d[t] < thresh) { while (t + 1 <= tauMax && d[t + 1] < d[t]) t++; tau = t; break; }
    }
    // بلا قاع تحت العتبة: أوّل قاع لا يزيد عن أدنى قاع بأكثر من ٠٫٠٨ (لا أدنى قاع نفسه، فهو كثيراً ما يكون عند ضعف الدور)
    if (tau < 0) { let b = 1e9; for (let t = tauMin + 1; t < tauMax; t++) if (d[t] < b && d[t] <= d[t - 1] && d[t] <= d[t + 1]) b = d[t];
      for (let t = tauMin + 1; t < tauMax; t++) if (d[t] <= b + 0.08 && d[t] <= d[t - 1] && d[t] <= d[t + 1]) { tau = t; break; } fb = true; if (tau < 0) return null; }
    const x0 = d[tau - 1], x1 = d[tau], x2 = d[tau + 1];
    const den = x0 + x2 - 2 * x1;
    const t = den !== 0 ? tau + (x0 - x2) / (2 * den) : tau;
    // أدنى قيمة قرب ضعف الدور ونصفه (±٣ عيّنات)
    const near = c => { const a = Math.round(c); if (a - 3 < tauMin - 1 || a + 3 > tauMax) return 1; let m = 1; for (let k = a - 3; k <= a + 3; k++) if (d[k] < m) m = d[k]; return m; };
    return { f: sr / t, conf: 1 - x1, fb, lo: near(2 * t), hi: near(t / 2) };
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
  // ٦٫٧: اختيار الأوكتاف لكل مقطع مصوَّت بالبرمجة الديناميكية: لكل إطار ثلاثة احتمالات (الطبقة، نصفها، ضعفها)،
  // كلفة البديل بحسب عمق قاع YIN عنده، وكلفة الانتقال بقدر القفزة. (٦٫٦ كان يصحّح على الإطار السابق، فينقل خطأً واحداً إلى المقطع كله)
  function octaveFix(c, info) {
    const n = c.length; let i = 0, fixed = 0;
    while (i < n) {
      if (c[i] == null) { i++; continue; }
      let j = i; while (j < n && c[j] != null) j++;
      const L = j - i, K = [0, -1200, 1200], cost = [], back = [];
      for (let k = 0; k < L; k++) {
        // كلفة البديل: ١٥٠ + ٩٠٠ × (عمق قاعه − عمق القاع المختار)؛ تصير سالبة إن كان قاع البديل أعمق بوضوح (دليل على أن الدور الحقيقي هو البديل)
        const y = info[i + k] || {}, d0 = 1 - (y.conf ?? 1), alt = v => Math.max(-150, Math.min(1050, 150 + 900 * ((v ?? 1) - d0))), em = [0, alt(y.lo), alt(y.hi)];
        const cc = [0, 0, 0], bb = [0, 0, 0];
        for (let s = 0; s < 3; s++) {
          if (!k) { cc[s] = em[s]; continue; }
          let best = 1e18, bi = 0;
          for (let p = 0; p < 3; p++) { const v = cost[k - 1][p] + Math.min(1500, Math.abs((c[i + k] + K[s]) - (c[i + k - 1] + K[p]))); if (v < best) { best = v; bi = p; } }
          cc[s] = best + em[s]; bb[s] = bi;
        }
        cost.push(cc); back.push(bb);
      }
      let s = 0; for (let q = 1; q < 3; q++) if (cost[L - 1][q] < cost[L - 1][s]) s = q;
      for (let k = L - 1; k >= 0; k--) { if (K[s]) { c[i + k] += K[s]; fixed++; } s = back[k][s]; }
      i = j;
    }
    return fixed;
  }
  // analyse whole recording (16 kHz mono Float32Array). returns [{t, f}] with f=null when unvoiced
  // ٦٫٧: opts.thr عتبة YIN، opts.conf أدنى ثقة، opts.hyst ثقة أدنى تُقبل بجوار إطار مصوَّت (تخلّف يمنع تقطّع الخط)
  async function track(data, sr, onProgress, opts = {}) {
    const frame = 1024, hop = Math.round(sr * 0.02), CONF = opts.conf ?? 0.75, HY = opts.hyst ?? 0.6;
    // loudness gate relative to the recording
    let peak = 0; const rmsList = [];
    for (let p = 0; p + frame <= data.length; p += hop) { const r = rms(data.subarray(p, p + frame)); rmsList.push(r); if (r > peak) peak = r; }
    const sorted = rmsList.slice().sort((a, b) => a - b);
    const noise = sorted[Math.floor(sorted.length * 0.1)] || 0;
    const gate = Math.max(opts.abs ?? 0.003, peak * (opts.rel ?? 0.04), Math.min(noise * 2.5, peak * 0.15));
    const out = [], info = []; let idx = 0, last = performance.now();
    for (let p = 0; p + frame <= data.length; p += hop, idx++) {
      let y = null;
      if (rmsList[idx] >= gate) { y = yin(data.subarray(p, p + frame), sr, opts.minF || 70, opts.maxF || 1000, opts.thr || 0.1); if (y && y.conf < HY) y = null; }
      out.push({ t: (p + frame / 2) / sr, f: y && y.conf >= CONF ? y.f : null, y }); info.push(y);
      if (onProgress && performance.now() - last > (opts.slice || 30)) { last = performance.now(); onProgress(p / data.length); await new Promise(r => setTimeout(r, 0)); }
      else if (!onProgress && idx % 400 === 0) await null;
    }
    // تخلّف: إطار ثقته بين HY و CONF يُقبل إن جاور إطاراً مقبولاً وقاربه (≤ ٨٠ سنتاً)، ذهاباً وإياباً
    for (let pass = 0; pass < 2; pass++) for (let q = 0; q < out.length; q++) {
      const i = pass ? out.length - 1 - q : q, o = out[i], nb = out[i + (pass ? 1 : -1)];
      if (o.f == null && o.y && nb && nb.f != null && Math.abs(1200 * Math.log2(o.y.f / nb.f)) <= 80) o.f = o.y.f;
    }
    const c = out.map(o => o.f ? 1200 * Math.log2(o.f / 55) : null);
    const fixed = octaveFix(c, info);
    // drop isolated blips (voiced runs shorter than 3 frames)
    for (let i = 0; i < c.length; i++) {
      if (c[i] == null) continue; let j = i; while (j < c.length && c[j] != null) j++;
      if (j - i < 3) for (let k = i; k < j; k++) c[k] = null; i = j;
    }
    const m = median(c, 5);
    // r: الطبقة الخام قبل تصحيح الأوكتاف والوسيط الخماسي (لقياس الاهتزاز)
    const res = out.map((o, i) => ({ t: o.t, f: m[i] == null ? null : 55 * Math.pow(2, m[i] / 1200), r: o.f, e: peak ? rmsList[i] / peak : 0 }));
    res.octFixed = fixed; res.gate = gate; res.peak = peak;
    return res;
  }

  // ===== ٦٫٧: سلسلة الميكروفون الحيّ (مشتركة بين التطبيق ومحاكاة test/validate) =====
  // مرشّحات RBJ كما تحسبها BiquadFilterNode في Web Audio (للمحاكاة خارج المتصفح؛ في التطبيق تُستعمل العُقد نفسها)
  function biquad(type, fc, fs, Q = Math.SQRT1_2) {
    const w = 2 * Math.PI * fc / fs, cs = Math.cos(w), al = Math.sin(w) / (2 * Q), a0 = 1 + al;
    const b = type === 'highpass' ? [(1 + cs) / 2, -(1 + cs), (1 + cs) / 2] : [(1 - cs) / 2, 1 - cs, (1 - cs) / 2];
    return { b0: b[0] / a0, b1: b[1] / a0, b2: b[2] / a0, a1: -2 * cs / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
  }
  function biquadRun(f, x) { for (let i = 0; i < x.length; i++) { const v = x[i], y = f.b0 * v + f.b1 * f.x1 + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = v; f.y2 = f.y1; f.y1 = y; x[i] = y; } return x; }
  // تسطّح الطيف (٠ نغمي ← ١ ضجيج) في نطاق ١٠٠–١٥٠٠ هرتز: FFT صغير
  function flatness(x, sr) {
    let N = 512; while (N < x.length && N < 2048) N <<= 1; const re = new Float64Array(N), im = new Float64Array(N), L = Math.min(N, x.length), o = x.length - L;
    for (let i = 0; i < L; i++) re[i] = x[o + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (L - 1)));
    for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (let len = 2; len <= N; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
      for (let i = 0; i < N; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
    const k0 = Math.max(1, Math.round(100 * N / sr)), k1 = Math.min(N / 2 - 1, Math.round(1500 * N / sr)); let lg = 0, ar = 0, n = 0;
    for (let k = k0; k <= k1; k++) { const p = re[k] * re[k] + im[k] * im[k] + 1e-20; lg += Math.log(p); ar += p; n++; }
    return Math.exp(lg / n) / (ar / n);
  }
  // حالة الكشف الحيّ: low = «ميكروفون ضعيف»
  function liveState(o = {}) { return { low: !!o.low, longW: !!(o.low || o.lowVoice), nf: o.nf || 0.002, learnR: [], learned: false, gain: 1, gmax: o.low ? 32 : 1, vr: [], vMed: 0, blocked: 0, on: false, prevF: 0, snr: null, n: 0, nv: 0 }; }
  // إطار واحد: dec عيّنات بعد المرشّحات والكسب (١٦ ك هرتز تقريباً)، rawR مستوى الإطار الخام قبل الكسب؛ learning: في الثانية الصامتة قبل البدء
  function liveStep(st, dec, sr, learning, minF = 65, maxF = 1000) {
    const r = rms(dec); st.n++;
    // ثانية التعلّم: إطار فيه نغمة واضحة صوتٌ لا ضجيج (قد يدندن المستخدم قبل البدء)، فلا يدخل في تقدير الضجيج
    if (learning && r > 1e-4) { const y0 = yin(dec, sr, minF, maxF, 0.15); if (y0 && !y0.fb && y0.conf > 0.8) return { f: null, r, conf: 0 }; }
    if (learning) { st.learnR.push(r); if (st.learnR.length > 120) st.learnR.shift(); if (st.learnR.length >= 10) { const q = st.learnR.slice().sort((a, b) => a - b); st.nf = Math.max(1e-5, q[Math.floor(q.length * 0.2)]); st.learned = true; } return { f: null, r, conf: 0 }; }
    const snr = 20 * Math.log10(Math.max(r, 1e-9) / Math.max(st.nf, 1e-6));
    // البوابة: حدّ مطلق، وضعف ضجيج الخلفية، و(في «ميكروفون ضعيف») −٢٢ ديسيبل تحت مستوى صوتك المصوَّت المعتاد (يُسقط الصدى والأنفاس)
    const vMed = st.vr.length > 20 ? st.vMed : 0, absGate = st.low ? 0.0006 : 0.004, gate = Math.max(absGate, st.nf * (st.low ? 2.2 : 2), st.low ? vMed * 0.08 : 0);
    let f = null, conf = 0, y = null;
    // أمان: نغمة واضحة جداً تحجبها البوابة أكثر من ثانية ⇒ تقدير الضجيج خاطئ (صوتٌ عُدّ ضجيجاً): يُخفض
    if (r <= gate && r > absGate) { const y1 = yin(dec, sr, minF, maxF, 0.15); if (y1 && !y1.fb && y1.conf > 0.9) { if (++st.blocked > 60) { st.nf = Math.min(st.nf, r / 4); st.blocked = 0; } } else st.blocked = 0; } else st.blocked = 0;
    if (r > gate) {
      // عتبة YIN بحسب نسبة الإشارة إلى الضجيج: أعلى قليلاً في الضجيج (الصوت أقل دورية فيه)
      const th = !st.low ? 0.15 : snr > 25 ? 0.12 : snr > 15 ? 0.15 : 0.2;
      // نافذة تكامل أطول (كل ما يتّسع له الإطار بعد أطول دور) للصوت المنخفض أو الميكروفون الضعيف، بلا تأخير إضافي
      y = (st.est || yin)(dec, sr, minF, maxF, th, st.longW ? dec.length - Math.ceil(sr / minF) - 3 : 0); // st.est: مقدّر بديل للتجربة (٦٫٩: إسنشيا في test/validate)
      if (y && !y.fb) {
        conf = y.conf; const cOn = st.low ? (snr > 15 ? 0.74 : 0.7) : 0.72, cOff = st.low ? 0.64 : 0.72;
        const near = st.on && st.prevF && Math.abs(1200 * Math.log2(y.f / st.prevF)) < 80;
        let ok = conf > cOn || (near && conf > cOff);
        // ضجيج لا نغمة: طيف مسطّح مع ثقة غير عالية
        if (ok && st.low && conf < 0.9 && flatness(dec, sr) > 0.35) ok = false;
        if (ok) f = y.f;
      }
    }
    // ضجيج الخلفية بتتبّع الحدّ الأدنى: ينزل سريعاً إلى الإطارات الأهدأ، ويصعد ببطء (٠٫٣٪ للإطار) في الإطارات غير المصوّتة،
    // فلا «يعلق» فوق مستوى الصوت إن تكلّم المستخدم أثناء ثانية التعلّم
    if (r < st.nf) st.nf = st.nf * 0.9 + r * 0.1; else if (f == null) st.nf = Math.min(r, st.nf * 1.003);
    if (f == null) st.on = false;
    else { st.on = true; st.prevF = f; st.nv++; st.vr.push(r); if (st.vr.length > 200) st.vr.shift(); }
    if (st.vr.length > 10 && (st.n % 10 === 0 || st.vr.length < 30)) { const q = st.vr.slice().sort((a, b) => a - b); st.vMed = q[q.length >> 1]; st.snr = 20 * Math.log10(st.vMed / Math.max(st.nf, 1e-6)); }
    return { f, r, conf, snr };
  }
  // الكسب التلقائي البرمجي: يستهدف مستوى ثابتاً للإطارات المصوّتة (−٢٦ ديسيبل)، ببطء، وبسقف gmax؛ rawR مستوى الإطار قبل الكسب
  function agc(st, rawR, voiced) {
    if (st.gmax <= 1) return st.gain;
    // الهدف من وسيط آخر الإطارات المصوّتة الخام (لا من إطار واحد خافت)
    if (voiced && rawR > 0) { const a = st.raw || (st.raw = []); a.push(rawR); if (a.length > 120) a.shift(); if (a.length >= 8) { const q = a.slice().sort((x, y) => x - y), want = Math.min(st.gmax, Math.max(1, 0.05 / q[q.length >> 1])); st.gain = st.gain * Math.pow(want / st.gain, 0.05); } }
    return st.gain;
  }
  return { yin, rms, decimate, median, track, octaveFix, biquad, biquadRun, flatness, liveState, liveStep, agc };
})();
if (typeof module !== 'undefined') module.exports = Pitch;
