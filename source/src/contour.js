/* ===== تحليل اللحن (٦٫٧): دوال صِرفة بلا واجهة، يستعملها التطبيق وأداة التحقق خارج المتصفح (test/validate) =====
   تُحمَّل بعد pitch.js وقبل app.js في الملف نفسه؛ وفي Node: global.Pitch = require('./pitch.js') ثم require('./contour.js') */
const MAQAMAT = () => (typeof window !== 'undefined' && window.MAQAM_DATA ? window.MAQAM_DATA.maqamat : (typeof global !== 'undefined' && global.MAQAM_DATA ? global.MAQAM_DATA.maqamat : []));
function median(a) { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; }
// مقاطع النغمات الثابتة من التسجيل
function segments(voice, minDur = 0.14) {
  const out = []; let cur = null;
  const flush = () => { if (cur && cur.t1 - cur.t0 >= minDur) { cur.c = median(cur.v); out.push(cur); } cur = null; };
  for (const p of voice) {
    if (p.c == null) { if (cur && p.t - cur.t1 > 0.09) flush(); continue; }
    if (cur && Math.abs(p.c - median(cur.v.slice(-6))) < 70) { cur.v.push(p.c); cur.t1 = p.t; }
    else { flush(); cur = { t0: p.t, t1: p.t, v: [p.c] }; }
  }
  flush(); return out;
}
// تقدير المقام من تسجيل حرّ (مخطط توزيع الدرجات)
function guessMaqam(voice, tonicHz, maqamat) {
  const bins = new Float64Array(120); let tot = 0;
  for (const p of voice) if (p.c != null) { const c = ((p.cAbs - 1200 * Math.log2(tonicHz / 55)) % 1200 + 1200) % 1200; bins[Math.round(c / 10) % 120] += 1; tot++; }
  if (tot < 40) return [];
  const sm = new Float64Array(120); for (let i = 0; i < 120; i++) for (let k = -4; k <= 4; k++) sm[i] += bins[(i + k + 120) % 120] * Math.exp(-k * k / 8);
  const res = [];
  for (const m of maqamat || MAQAMAT()) {
    const tp = new Float64Array(120); const ds = new Set([...m.asc, ...(m.desc || [])].map(c => ((c % 1200) + 1200) % 1200));
    ds.forEach(c => { for (let k = -5; k <= 5; k++) tp[(Math.round(c / 10) + k + 120) % 120] += Math.exp(-k * k / 10); });
    let ab = 0, aa = 0, bb = 0; for (let i = 0; i < 120; i++) { ab += sm[i] * tp[i]; aa += sm[i] * sm[i]; bb += tp[i] * tp[i]; }
    res.push({ m, s: ab / Math.sqrt(aa * bb) });
  }
  return res.sort((a, b) => b.s - a.s).slice(0, 3);
}

function peakdet(y, a, b, delta) { const out = []; let mx = -Infinity, mn = Infinity, mxi = a, mni = a, lookMax = true; for (let i = a; i < b; i++) { const v = y[i]; if (v > mx) { mx = v; mxi = i; } if (v < mn) { mn = v; mni = i; } if (lookMax) { if (v < mx - delta) { out.push({ i: mxi, v: mx, max: true }); mn = v; mni = i; lookMax = false; } } else if (v > mn + delta) { out.push({ i: mni, v: mn, max: false }); mx = v; mxi = i; lookMax = true; } } return out; }
const CT = {
  EPS: 14, // ٦٫٧: سماحية تبسيط الخط (كانت ٢٨ سنتاً فتنحرف القفلة عن خط القرار حتى ٢٠ سنتاً)
  GAP: 0.15, // الصمت الحقيقي: أطول من ١٥٠ م ث
  UGAP: 0.18, // في خط صوتك المباشر: ١٥٠ م ث صمتاً + نحو ٣٠ م ث يضيع من الكشف عند حافتي المقطع
  mem: new Map(),
  // مقاطع مصوَّتة متصلة: تنقطع عند صمت أطول من gap
  runs(pts, gap = 0.15, minDur = 0.1) {
    const out = []; let cur = null, lt = -9;
    const push = () => { if (cur && cur.length > 1 && cur[cur.length - 1].t - cur[0].t >= minDur) out.push(cur); };
    for (const p of pts) { if (p.c == null) continue; if (!cur || p.t - lt > gap) { push(); cur = []; } cur.push({ t: p.t, c: p.c }); lt = p.t; }
    push(); return out;
  },
  // وسيط ثم متوسط متحرك
  smooth(run, k1 = 7, k2 = 5) {
    const m = Pitch.median(run.map(p => p.c), k1), h = k2 >> 1;
    return run.map((p, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - h); j <= Math.min(run.length - 1, i + h); j++) { s += m[j]; n++; } return { t: p.t, c: s / n }; });
  },
  // Ramer–Douglas–Peucker بالبعد الرأسي (سنت) عن الوتر
  rdp(P, eps) {
    if (P.length < 3) return P.slice(); const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const st = [[0, P.length - 1]];
    while (st.length) { const [a, b] = st.pop(), A = P[a], B = P[b], dt = (B.t - A.t) || 1e-9; let mi = -1, md = eps;
      for (let i = a + 1; i < b; i++) { const d = Math.abs(P[i].c - (A.c + (B.c - A.c) * (P[i].t - A.t) / dt)); if (d > md) { md = d; mi = i; } }
      if (mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
    return P.filter((_, i) => keep[i]);
  },
  // حركات الصعود والنزول بعتبة (تخلّف): لا يُحسب اتجاه جديد حتى يبتعد الصوت H سنتاً عن آخر قمة أو قاع
  turns(P, H = 70) {
    const mv = []; if (P.length < 2) return mv; let lo = P[0], hi = P[0], st = null, ex = null, dir = 0;
    for (const p of P) {
      if (!dir) { if (p.c < lo.c) lo = p; if (p.c > hi.c) hi = p; if (p.c - lo.c > H) { dir = 1; st = lo; ex = p; } else if (hi.c - p.c > H) { dir = -1; st = hi; ex = p; } continue; }
      if (dir * (p.c - ex.c) >= 0) ex = p;
      else if (dir * (ex.c - p.c) > H) { mv.push({ a: st, b: ex, dir }); st = ex; ex = p; dir = -dir; }
    }
    if (dir && Math.abs(ex.c - st.c) > H) mv.push({ a: st, b: ex, dir, open: true });
    return mv;
  },
  // موضع السهم: أشدّ نقطة انحداراً في الحركة (على المنحدر لا على الثبات بعده)
  steep(P, m, h = 0.06) {
    let best = null, bs = -Infinity;
    for (let i = 0, j0 = 0, j1 = 0; i < P.length; i++) { const p = P[i]; if (p.t < m.a.t || p.t > m.b.t) continue;
      while (P[j0].t < p.t - h) j0++; j1 = Math.max(j1, i); while (j1 + 1 < P.length && P[j1 + 1].t <= p.t + h) j1++;
      const sl = m.dir * (P[j1].c - P[j0].c) / ((P[j1].t - P[j0].t) || 1); if (sl > bs) { bs = sl; best = p; } }
    return best || m.b;
  },
  // التحلية: تذبذب سريع (٣ قمم وقيعان فأكثر، بينها ٣٠٠ م ث أو أقل، وسعتها ٣٠–٣٠٠ سنت)
  orns(P) {
    const y = P.map(p => p.c), ex = peakdet(y, 0, y.length, 30), out = []; let g = [];
    const flush = () => { if (g.length >= 4) { const amp = Math.max(...g.map(e => e.v)) - Math.min(...g.map(e => e.v)); if (amp <= 300) out.push({ t0: P[g[0].i].t, t1: P[g[g.length - 1].i].t }); } g = []; };
    for (const e of ex) { if (g.length && P[e.i].t - P[g[g.length - 1].i].t > 0.3) flush(); g.push(e); }
    flush(); return out;
  },
  // ref: [{t, c}] بالسنت من قرار القارئ (منقولاً إلى قرارك)
  build(ref) {
    const rs = CT.runs(ref, CT.GAP, 0.12); if (!rs.length) return null;
    const runs = [], moves = [], orns = []; let peak = null, lo = Infinity, hi = -Infinity;
    for (const r of rs) {
      const sm = CT.smooth(r), pts = CT.rdp(sm, CT.EPS), on = CT.orns(r);
      const mv = CT.turns(sm, 70).filter(m => !on.some(o => m.a.t >= o.t0 - 0.06 && m.b.t <= o.t1 + 0.06) && m.b.t - m.a.t >= 0.06);
      mv.forEach(m => { m.at = CT.steep(sm, m).t; });
      runs.push({ t0: r[0].t, t1: r[r.length - 1].t, pts }); moves.push(...mv); orns.push(...on);
      for (const p of sm) { if (!peak || p.c > peak.c) peak = p; if (p.c < lo) lo = p.c; if (p.c > hi) hi = p.c; }
    }
    return { runs, moves, orns, peak: { t: peak.t, c: peak.c }, lo, hi, t0: runs[0].t0, dur: runs[runs.length - 1].t1 };
  },
  // قيمة اللحن عند الزمن t (null في صمت القارئ)
  at(ct, t) {
    if (!ct) return null;
    for (const r of ct.runs) { if (t < r.t0 - 0.04) return null; if (t > r.t1 + 0.04) continue; const P = r.pts; if (t <= P[0].t) return P[0].c; for (let i = 1; i < P.length; i++) if (t <= P[i].t) { const a = P[i - 1], b = P[i]; return a.c + (b.c - a.c) * (t - a.t) / ((b.t - a.t) || 1e-9); } return P[P.length - 1].c; }
    return null;
  },
  // كلمات الآية؛ علامات الوقف المنفصلة تلحق بالكلمة قبلها
  words(text) {
    const L = /[ء-يٱ-ۓ]/g, out = [];
    for (const w of String(text || '').replace(/﴿[^﴾]*﴾/g, ' ').replace(/[۝][٠-٩]*/g, ' ').trim().split(/\s+/)) {
      if (!w) continue; const n = (w.match(L) || []).length;
      if (!n) { if (out.length) out[out.length - 1].w += ' ' + w; continue; } out.push({ w, n });
    }
    return out;
  },
  // محاذاة تقريبية: توزَّع الكلمات على الزمن المصوَّت بنسبة عدد حروفها، وتُلصق الحدود بالوقفات القريبة
  align(ct, words) {
    if (!ct || !words.length) return [];
    const ph = []; for (const r of ct.runs) { const l = ph[ph.length - 1]; if (l && r.t0 - l.t1 < 0.3) l.t1 = r.t1; else ph.push({ t0: r.t0, t1: r.t1 }); }
    const D = ph.reduce((a, p) => a + p.t1 - p.t0, 0), C = words.reduce((a, w) => a + w.n, 0);
    const vt = v => { for (const p of ph) { const d = p.t1 - p.t0; if (v <= d + 1e-9) return p.t0 + v; v -= d; } return ph[ph.length - 1].t1; };
    let acc = 0; const B = [0]; for (const w of words) { acc += w.n; B.push(acc / C * D); }
    const snapped = new Set(), avg = D / words.length; let cum = 0, bT = B.map(v => ({ a: vt(v), b: vt(v) }));
    for (let i = 0; i < ph.length - 1; i++) {
      cum += ph[i].t1 - ph[i].t0; let k = -1, bd = Infinity;
      for (let j = 1; j < words.length; j++) if (!snapped.has(j) && Math.abs(B[j] - cum) < bd) { bd = Math.abs(B[j] - cum); k = j; }
      if (k > 0 && bd < 0.6 * avg) { snapped.add(k); bT[k] = { a: ph[i].t1, b: ph[i + 1].t0 }; }
    }
    bT[0] = { a: ph[0].t0, b: ph[0].t0 }; bT[words.length] = { a: ct.dur, b: ct.dur };
    return words.map((w, i) => ({ ...w, a: bT[i].b, b: Math.max(bT[i].b + 0.01, bT[i + 1].a) }));
  },
  // ٦٫٦: توقيتات الكلمات من Quran.com: [[رقم الكلمة، بداية م ث، نهاية م ث], ...] — تُقبل أشكال أخرى ويُكتشف بدء العدّ (٠ أو ١)
  // ٨٫٣: الشكل الرباعي [ترتيب المقطع، رقم الكلمة، بداية، نهاية]: رقم الكلمة هو الثالث من الآخر لا الأول
  segNorm(raw) {
    // ٨٫٤: الشكل الثاني {v:2, w:[[رقم الآية، رقم الكلمة، بداية م ث، نهاية م ث], ...]} بترتيب الزمن: محاذاة آلية لكل كلمة على ملف القارئ نفسه.
    // رقم الكلمة قد يتكرر (القارئ يعيد)، ورقم الآية قد يكون آية سابقة من السورة (يعيد ما قبلها)، و٠ البسملة، و−١ كلام ليس من الآية
    if (raw && !Array.isArray(raw) && raw.v === 2 && Array.isArray(raw.w)) {
      const seq = []; for (const e of raw.w) { if (!Array.isArray(e) || e.length < 4) continue; const n = e.slice(0, 4).map(Number); if (n.some(v => !isFinite(v)) || n[2] < 0 || n[3] <= n[2]) continue; seq.push(n); }
      if (!seq.length) return null; seq.sort((a, b) => a[2] - b[2]); seq.v2 = true; return seq;
    }
    if (!Array.isArray(raw)) return null; const out = [];
    for (const e of raw) { if (!Array.isArray(e) || e.length < 3) continue; const n = e.map(Number); if (n.some(v => !isFinite(v))) continue;
      const w = n[Math.max(0, n.length - 3)], s = n[n.length - 2], t = n[n.length - 1]; if (w < 0 || s < 0 || t <= s) continue; out.push([w, s, t]); }
    if (!out.length) return null; if (out.some(e => e[0] === 0)) out.forEach(e => e[0]++);
    return out.sort((a, b) => a[1] - b[1]);
  },
  // محاذاة دقيقة: كل كلمة في زمنها المسجّل (منقولاً بإزاحة بداية التحليل)؛ وما فات من الكلمات يُوزَّع بين جاريه بعدد الحروف
  exact(words, seg, shift = 0, q = null) {
    const N = words.length; if (!N || !seg || !seg.length) return null;
    if (seg.v2) return CT.exact2(words, seg, shift, q);
    if (Math.max(...seg.map(e => e[0])) > N) return null; // عدد الكلمات لا يطابق النص: المحاذاة التقريبية أسلم
    const by = new Array(N).fill(null);
    for (const [w, s, e] of seg) { const i = w - 1, a = s / 1000 - shift, b = e / 1000 - shift; by[i] = by[i] ? { a: Math.min(by[i].a, a), b: Math.max(by[i].b, b) } : { a, b }; }
    if (by.filter(Boolean).length < Math.max(1, Math.ceil(N * 0.6))) return null;
    for (let i = 0; i < N; i++) {
      if (by[i]) continue; let j = i; while (j < N && !by[j]) j++;
      const L = words.slice(i, j).reduce((x, w) => x + w.n, 0) || 1, ta = i ? by[i - 1].b : by[j].a - 0.08 * L, tb = j < N ? by[j].a : by[i - 1].b + 0.08 * L;
      let acc = 0; for (let k = i; k < j; k++) { const a = ta + (tb - ta) * acc / L; acc += words[k].n; by[k] = { a, b: ta + (tb - ta) * acc / L, fill: true }; }
      i = j - 1;
    }
    for (let i = 1; i < N; i++) if (by[i].a < by[i - 1].b) { const m = (by[i].a + by[i - 1].b) / 2; by[i - 1].b = Math.max(by[i - 1].a + 0.01, m); by[i].a = by[i - 1].b; }
    return words.map((w, i) => ({ ...w, a: by[i].a, b: Math.max(by[i].a + 0.01, by[i].b), exact: !by[i].fill }));
  },
  // ٨٫٤: تتابع الكلمات كما نطقها القارئ: كلمة الآية قد تتكرر (i رقمها، a0 أول نطق لها)، وكلمات آية سابقة أو كلام خارج الآية تُعلَّم pre
  exact2(words, seg, shift, q) {
    const N = words.length, ay = q ? q.ay : null, ctx = (q && q.ctx) || {}, out = [], first = {}; if (ay == null) return null;
    for (const [ya, w, s, e] of seg) {
      const a = s / 1000 - shift, b = e / 1000 - shift;
      if (ya !== ay && !(Number.isInteger(ya) && ya >= -1 && ya < ay)) return null; // رقم آية ليس هذه الآية ولا آية قبلها: ملف فاسد
      if (ya === ay) { const W = words[w - 1]; if (!W) return null; if (first[w] == null) first[w] = a; out.push({ ...W, a, b, exact: true, i: w - 1, a0: first[w] }); }
      else { const C = ya >= 0 && ctx[ya] ? ctx[ya][w - 1] : null; out.push({ w: C ? C.w : '⋯', n: C ? C.n : 1, a, b, exact: true, i: -1, pre: true }); }
    }
    if (Object.keys(first).length < N) return null; // كل كلمة من الآية تُنطق مرة على الأقل
    for (let i = 1; i < out.length; i++) if (out[i].a < out[i - 1].b) { const m = (out[i].a + out[i - 1].b) / 2; out[i - 1].b = Math.max(out[i - 1].a + 0.01, m); out[i].a = out[i - 1].b; }
    out.forEach(o => { o.b = Math.max(o.a + 0.01, o.b); }); for (let i = 1; i < out.length; i++) if (out[i].a < out[i - 1].a) return null; // تداخل كامل: ملف فاسد
    if (q) q.rep = seg.some(e => e[0] >= 1 && e[0] !== ay) || out.filter(o => !o.pre).length > N; // إعادة: كلمة من الآية تكررت أو آية سابقة أُعيدت (لا البسملة ولا كلام خارج الآية)
    return out;
  },
  wordsFor(q, ct) {
    const W = q && q.text ? CT.words(q.text) : []; if (q) q.exact = false; if (!W.length) return [];
    q.rep = false; let ex = q.wseg ? CT.exact(W, q.wseg, q.shift || 0, q) : null; q.segBad = false;
    if (!ex && q.wseg && q.wseg.alt) { q.rep = false; ex = CT.exact(W, q.wseg.alt, q.shift || 0, q); } // ٨٫٤: محاذاة آلية لا تصلح لهذه الآية ← توقيت المصدر إن وُجد
    if (ex && ct && !CT.segOk(ex, ct)) { ex = null; q.segBad = true; } // ٨٫٣: توقيتات لا توافق صوت القارئ نفسه ← المحاذاة بالصوت
    if (ex && ct) CT.segSnap(ex, ct);
    q.exact = !!ex; return ex || CT.align(ct, W);
  },
  // ٨٫٣: الصوت المصوَّت الذي لا تغطّيه كلمة (ث). توقيتات بعض التلاوات المجوَّدة في المصدر تبدأ بعد صوت القارئ بثوانٍ، فتتأخر الكلمات عن الصوت
  segUncov(words, ct) {
    let V = 0, un = 0;
    for (const r of ct.runs) { const d = r.t1 - r.t0; V += d; let cov = 0; for (const w of words) cov += Math.max(0, Math.min(w.b, r.t1) - Math.max(w.a, r.t0)); un += Math.max(0, d - cov); }
    return { V, un };
  },
  SEG_TOL: { abs: 0.5, rel: 0.1 },
  segOk(words, ct) { if (!ct.runs || !ct.runs.length || !words.length) return true; const u = CT.segUncov(words, ct); return u.un <= Math.max(CT.SEG_TOL.abs, CT.SEG_TOL.rel * u.V); },
  // ٨٫٣: حافتا التوقيت تُمدّان إلى أول صوت القارئ وآخره (الفرق هنا دون نصف ثانية): لا يبدأ الصوت قبل أول كلمة ولا ينتهي بعد آخرها
  segSnap(words, ct) { const f = words[0], l = words[words.length - 1]; if (ct.t0 < f.a) f.a = ct.t0; if (ct.dur > l.b) l.b = ct.dur; return words; },
};

// ===== ٦٫٧: قرار القارئ، وثقة الرسم، وأقرب مقام — مقيسة على تلاوات حقيقية (test/validate/REPORT.md) =====
// ثباتات: إطارات متتالية (فجوة ≤ ٧٠ م ث) مداها ≤ span سنتاً ومدتها ≥ dur
function holdsOf(pts, dur = 0.2, span = 60) {
  const v = pts.filter(p => p.c != null), out = []; let i = 0;
  while (i < v.length) {
    let j = i, lo = v[i].c, hi = v[i].c;
    while (j + 1 < v.length && v[j + 1].t - v[j].t <= 0.07 && Math.max(hi, v[j + 1].c) - Math.min(lo, v[j + 1].c) <= span) { j++; lo = Math.min(lo, v[j].c); hi = Math.max(hi, v[j].c); }
    if (v[j].t - v[i].t >= dur) { const w = v.slice(i, j + 1); out.push({ t0: v[i].t, t1: v[j].t, c: median(w.map(p => p.c)), e: median(w.map(p => p.e ?? 1)) }); i = j + 1; } else i++;
  }
  return out;
}
// مخطط توزيع الطبقات (١٠ سنتات، منعَّم) — مطلق، لا مطويّ
function pitchHist(pts) {
  const v = pts.filter(p => p.c != null).map(p => p.c); if (!v.length) return null;
  const lo = Math.floor(Math.min(...v) / 10) - 6, n = Math.ceil(Math.max(...v) / 10) - lo + 7, b = new Float64Array(n), sm = new Float64Array(n);
  for (const c of v) b[Math.round(c / 10) - lo]++;
  for (let i = 0; i < n; i++) for (let k = -3; k <= 3; k++) if (i + k >= 0 && i + k < n) sm[i] += b[i + k] * Math.exp(-k * k / 4);
  return { lo, sm, tot: v.length, at: c => (c / 10) - lo };
}
// القرار: «last» = قفلة الآية: آخر ثبات ≥ ٠٫٢٥ ث (وسيطه)؛ «low» = أخفض قمّة واضحة في التوزيع (≥ ٨٪)
// (٦٫٦ كان يأخذ وسيط آخر «مقطع» بتسامح ٧٠ سنتاً متسلسل، فقد يشمل الانزلاق والصدى بعد القفلة، أو قفزة أوكتاف — فينزاح الخط حتى ٣٠٠ سنت فأكثر)
function tonicOf(pts, mode = 'last') {
  const v = pts.filter(p => p.c != null); if (v.length < 10) return null;
  if (mode === 'low') {
    const H = pitchHist(pts); if (!H) return null; const { sm, lo } = H, tot = sm.reduce((a, b) => a + b, 0);
    for (let i = 2; i < sm.length - 2; i++) {
      if (!(sm[i] >= sm[i - 1] && sm[i] > sm[i + 1])) continue; let m = 0; for (let k = -4; k <= 4; k++) m += sm[i + k] || 0;
      if (m / tot >= 0.08) { const c0 = (i + lo) * 10, near = v.filter(p => Math.abs(p.c - c0) <= 40).map(p => p.c); return { c: median(near), how: 'low', hold: null }; }
    }
    return null;
  }
  // ذيل الصدى أو نَفَس النهاية الخافت (أضعف من ثلث المستوى المعتاد، نحو −١٠ ديسيبل) ليس قفلة
  const eMed = median(v.map(p => p.e ?? 1)), loud = h => (h.e ?? 1) >= 0.33 * eMed;
  let h = holdsOf(pts, 0.25).filter(loud); if (!h.length) h = holdsOf(pts, 0.15).filter(loud); if (!h.length) h = holdsOf(pts, 0.15);
  if (h.length) { const L = h[h.length - 1]; return { c: L.c, how: 'hold', hold: L }; }
  const sg = segments(pts, 0.25); if (!sg.length) return null;
  return { c: sg[sg.length - 1].c, how: 'seg', hold: null };
}
// ثقة الرسم: نسبة الإطارات المصوّتة، وعدم ثبات الأوكتاف (قفزات ≥ ٦٠٠ سنت أو تصحيحات)، ووجود قفلة ثابتة
function confOf(tr, pts, tonic) {
  const idx = pts.map((p, i) => p.c != null ? i : -1).filter(i => i >= 0); if (idx.length < 10) return { low: true, voiced: 0, oct: 1, why: 'few' };
  const span = idx[idx.length - 1] - idx[0] + 1, voiced = idx.length / span;
  let jumps = 0, pairs = 0; for (let k = 1; k < idx.length; k++) if (idx[k] === idx[k - 1] + 1) { pairs++; if (Math.abs(pts[idx[k]].c - pts[idx[k - 1]].c) >= 600) jumps++; }
  const oct = ((tr && tr.octFixed) || 0) / idx.length, jr = pairs ? jumps / pairs : 0;
  // معايَرة على ٣٣ آية حقيقية (REPORT.md): التصحيحات الناجحة لا تدلّ على خطأ، أما القفزات الباقية ≥ ٦٠٠ سنت فتدلّ عليه
  const why = voiced < 0.35 ? 'voiced' : jr > 0.006 ? 'jumps' : oct > 0.25 ? 'octave' : !tonic || tonic.how === 'seg' ? 'tonic' : '';
  return { low: !!why, why, voiced: +voiced.toFixed(3), oct: +oct.toFixed(3), jumps: +jr.toFixed(4) };
}
// أقرب مقام: قمم التوزيع المطويّ حول القرار تُطابق درجات كل مقام (σ = ٢٥ سنتاً)؛ المرشّحون المقامات الأصول فقط (٧٫٨: حُذفت الفروع)،
// ولا يُقترح شيء إلا إن تقدّم الأول على الذي يليه بفارق واضح
function maqamFit(pts, tonicC, maqamat, opt = {}) {
  const v = pts.filter(p => p.c != null); if (v.length < 60 || tonicC == null) return null;
  const b = new Float64Array(120), sm = new Float64Array(120);
  for (const p of v) b[Math.round((((p.c - tonicC) % 1200) + 1200) % 1200 / 10) % 120]++;
  for (let i = 0; i < 120; i++) for (let k = -3; k <= 3; k++) sm[i] += b[(i + k + 120) % 120] * Math.exp(-k * k / 4);
  const tot = sm.reduce((a, x) => a + x, 0), peaks = [];
  for (let i = 0; i < 120; i++) { const a = sm[(i + 119) % 120], c = sm[(i + 1) % 120]; if (sm[i] >= a && sm[i] > c) { let m = 0; for (let k = -3; k <= 3; k++) m += sm[(i + k + 120) % 120]; if (m / tot >= 0.04) peaks.push({ c: i * 10, w: m / tot }); } }
  const W = peaks.reduce((a, p) => a + p.w, 0); if (peaks.length < 3 || !W) return null;
  const res = [];
  for (const m of maqamat || MAQAMAT()) {
    const ds = [...new Set([...m.asc, ...(m.desc || [])].map(c => ((c % 1200) + 1200) % 1200))];
    let s = 0; for (const p of peaks) { let d = 1200; for (const c of ds) d = Math.min(d, Math.abs(((p.c - c + 1800) % 1200) - 600)); s += p.w * Math.exp(-((d / 25) ** 2)); }
    res.push({ m, s: s / W, fam: m.id });
  }
  res.sort((a, b) => b.s - a.s); const best = res[0], second = res.find(r => r.fam !== best.fam);
  const margin = best.s - (second ? second.s : 0), clear = best.s >= (opt.min ?? 0.8) && margin >= (opt.margin ?? 0.12);
  return { best, second, margin: +margin.toFixed(3), clear, peaks, top: res.slice(0, 3) };
}
// ===== ٨٫١: مقدِّر المقام — القرار والمقام معاً (التفصيل والقياس في notes/استقراء شامل/maqam_estimate.md) =====
// لكل مقام ولكل قرار محتمل (١٢٠ إزاحة × ١٠ سنتات) تُجمع: مطابقة توزيع الدرجات لقالب المقام النظري (من درجات التطبيق)،
// ومطابقة توزيع النغمات الثابتة لقالب متعلَّم (إحصاء من تلاوات موسومة بالمقام، لا صوت فيه)، وإشارات القرار:
// ختام العبارات، وآخر نغمة ثابتة، وقلّة ما تحت القرار. الثقة من الفارق بين أول مقامين ومدة الصوت، معايَرة على قرّاء لم تُبنَ عليهم القوالب؛
// ولا يُعرض مقام إلا عند البوابة EST.GATE (الثقة ≥ ٠٫٩ وصوت ≥ ٢٥ ث): دونها يخطئ كثيراً في المقاطع القصيرة، وخصوصاً التجويد المصري.
const EST = {
  IDS: ['bayati', 'rast', 'sikah', 'saba', 'ajam', 'nahawand', 'hijaz', 'kurd'],
  W: { theo: 1, learn: 1.5, last: 0.05, fin: 0.3, below: 2 },
  CAL: { b0: -3.071, bm: 4.453, bv: 0.925, cap: 25 }, // من tools/estimate/calib.py (مخرجات ترك-القارئ-خارجاً، مقاطع ٨ و١٥ و٣٠ ث والكامل)
  GATE: { p: 0.9, voiced: 25, run: 0.96 }, // لا يُعرض مقام إلا إن بلغت الثقة ٠٫٩ وكان في المادة ٢٥ ثانية من الصوت فأكثر؛ وللتقدير المضموم من عدة آيات (estJoin) حدّ الثقة ٠٫٩٦
  // قوالب متعلَّمة ×١٠^٥، [٨][١٢٠] بترتيب IDS: توزيع النغمات الثابتة حول القرار لكل مقام (إحصاء مشتق من تلاوات موسومة، من tools/estimate)
  TPL: [
    [4227,3211,1643,658,313,237,237,253,304,388,434,539,792,1039,1098,890,582,400,341,306,261,233,240,284,347,456,695,1236,2118,3052,3536,3069,2110,1350,866,535,335,237,185,157,152,155,162,178,231,373,730,1563,2968,4231,4232,2975,1624,782,361,200,163,172,170,169,173,181,179,155,146,178,330,711,1392,2414,3441,3724,3134,2241,1503,1116,1020,963,831,637,419,265,193,162,129,85,64,64,59,58,66,67,74,125,198,220,219,275,423,581,580,468,339,200,106,76,78,72,75,120,176,175,174,220,284,373,551,1048,2206,3684],
    [4084,2948,1432,592,265,140,107,95,94,104,108,103,113,159,188,232,367,586,976,1609,2196,2278,1804,1185,771,587,531,503,463,418,449,669,1108,1627,1924,1795,1386,1002,787,706,677,630,529,438,436,557,884,1588,2721,3744,3774,2682,1487,756,420,321,277,233,195,197,210,207,204,187,167,197,332,674,1612,3318,4440,3733,2332,1291,650,359,299,293,268,264,294,359,451,471,373,285,241,208,216,267,357,400,339,243,219,231,212,194,229,271,284,313,310,288,285,279,263,235,210,185,188,267,367,421,557,798,1093,1516,2474,3741],
    [5148,3485,1480,473,204,167,179,203,262,440,742,1094,1658,2431,2841,2696,2146,1471,947,609,427,344,279,226,215,207,179,160,179,250,447,947,1730,2691,3935,4955,4594,3215,2020,1367,1167,1088,1077,1232,1504,1741,1878,1911,1586,1074,748,546,369,282,260,216,184,172,188,248,328,385,387,367,338,312,303,296,339,459,616,750,722,505,313,234,198,193,202,213,287,388,454,524,634,655,500,298,156,85,61,62,55,43,38,48,81,112,110,83,74,84,100,154,230,291,345,365,334,280,233,196,179,183,229,360,675,1408,2900,4737],
    [5150,4308,2441,1132,605,443,396,392,414,459,572,876,1431,2018,2194,1791,1199,825,656,549,500,508,546,614,802,1341,2461,4063,5567,6152,5375,3840,2529,1839,1587,1586,1839,2237,2334,1870,1207,693,390,248,179,128,110,174,281,356,416,393,233,115,89,76,56,37,27,28,35,45,59,75,85,103,151,266,471,659,757,797,679,478,362,343,386,451,460,397,322,247,176,119,79,65,60,51,43,36,30,29,34,40,48,69,104,167,277,394,446,404,313,219,150,121,116,107,91,82,74,70,71,81,110,174,346,842,2076,3989],
    [4761,3430,1689,695,305,170,130,130,147,189,241,229,178,146,132,150,223,423,881,1459,1767,1615,1123,651,409,313,269,261,269,258,231,208,209,244,315,415,586,1009,1731,2540,3156,3256,2714,2022,1699,1743,2081,2605,3120,3135,2333,1347,723,449,352,329,311,267,223,189,156,140,141,148,172,224,369,831,1751,2658,2821,2232,1384,763,569,631,545,336,248,236,199,155,161,274,493,701,1026,1391,1289,924,720,638,534,394,294,238,206,178,142,119,113,102,85,78,90,117,155,210,254,286,338,396,413,429,496,540,557,817,1964,3945],
    [3390,2638,1410,610,284,199,208,243,243,210,199,189,162,127,107,140,268,559,1083,1928,2841,3082,2596,2014,1707,1677,1853,2304,3003,3367,2869,1886,1073,627,452,416,381,333,312,284,235,188,161,180,260,339,471,936,1805,2643,2855,2245,1299,675,411,290,240,227,224,205,158,132,145,156,159,216,364,786,1884,3588,4616,4016,2635,1532,960,830,911,998,976,745,442,256,179,165,181,205,209,168,115,83,74,78,80,74,74,84,98,133,184,198,170,131,98,91,97,99,110,148,185,187,165,137,121,128,163,232,396,813,1654,2825],
    [3873,3072,1761,835,421,363,447,530,640,808,954,974,820,561,336,196,123,94,86,83,77,68,64,68,77,74,67,72,82,86,68,63,101,180,282,446,777,1255,1792,2270,2415,2020,1418,1054,942,1020,1425,2355,3875,5329,5268,3547,1756,759,357,213,154,135,144,182,219,201,139,94,68,65,134,416,1137,2365,3769,4289,3286,1861,1009,737,757,899,1043,1060,936,819,734,565,439,358,248,177,166,174,171,138,96,75,78,92,115,214,461,763,817,579,373,257,176,125,104,104,102,101,112,125,145,187,208,239,405,901,1959,3303],
    [4836,3999,2271,1065,634,642,862,1257,1650,1756,1534,1156,858,711,622,486,327,227,215,249,275,278,288,346,432,579,879,1496,2453,3273,3397,2797,1856,1079,658,494,451,448,479,513,477,403,372,341,333,480,896,1692,2648,3148,2882,2064,1159,529,233,132,127,163,159,118,100,102,103,119,164,255,463,848,1373,2100,2688,2571,1934,1324,1025,1018,1128,1094,893,695,493,281,155,124,117,106,102,100,113,168,194,141,81,69,97,154,237,330,441,578,670,621,448,260,130,72,58,56,47,40,42,46,48,52,74,154,352,833,1971,3760]
  ],
};
const estSd = (a, b) => ((((a - b + 600) % 1200) + 1200) % 1200) - 600;
function estTheo(maqamat) {
  const out = {};
  for (const m of maqamat) {
    const asc = [...new Set(m.asc.map(c => ((c % 1200) + 1200) % 1200))], alt = [...new Set((m.desc || []).map(c => ((c % 1200) + 1200) % 1200))].filter(c => !asc.includes(c));
    const t = new Float64Array(120); let s = 0;
    for (let i = 0; i < 120; i++) { for (const d of asc) t[i] += Math.exp(-0.5 * (estSd(i * 10, d) / 20) ** 2); for (const d of alt) t[i] += 0.5 * Math.exp(-0.5 * (estSd(i * 10, d) / 20) ** 2); s += t[i]; }
    for (let i = 0; i < 120; i++) t[i] /= s; out[m.id] = t;
  }
  return out;
}
// نغمات ثابتة: المتوسط المتحرك (١٠ إطارات = ٢٠٠ م ث، كلها مصوَّتة) يبقى داخل ٤٥ سنتاً، ومدتها ≥ ٦ إطارات
function estNotes(c) {
  const n = c.length, sm = new Array(n).fill(null), notes = [];
  for (let i = 5; i + 4 < n; i++) { let q = 0, ok = true; for (let j = i - 5; j <= i + 4; j++) { if (c[j] == null) { ok = false; break; } q += c[j]; } if (ok) sm[i] = q / 10; } // نافذة [i-5, i+4]
  let i = 0;
  while (i < n) {
    if (sm[i] == null) { i++; continue; }
    let j = i, lo = sm[i], hi = sm[i];
    while (j + 1 < n && sm[j + 1] != null) { const v = sm[j + 1], nlo = Math.min(lo, v), nhi = Math.max(hi, v); if (nhi - nlo > 45) break; lo = nlo; hi = nhi; j++; }
    if (j - i + 1 >= 6) { const a = sm.slice(i, j + 1).sort((x, y) => x - y), h = a.length >> 1; notes.push({ i, d: j - i + 1, c: a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2 }); }
    i = j + 1;
  }
  return notes;
}
// مدرّج مطويّ ١٢٠ خانة (١٠ سنتات) من خانات ٥ سنتات منعَّمة دائرياً (σ = ١٠ سنتات)، مجموعه ١
function estFold(bins240) {
  const g = []; let gs = 0; for (let k = -8; k <= 8; k++) { const v = Math.exp(-0.5 * (k * 5 / 10) ** 2); g.push(v); gs += v; }
  const H = new Float64Array(120); let tot = 0;
  for (let i = 0; i < 240; i++) { let v = 0; for (let k = -8; k <= 8; k++) v += bins240[(i - k + 240) % 240] * g[k + 8]; v /= gs; H[i >> 1] += v; tot += v; }
  if (tot > 0) for (let i = 0; i < 120; i++) H[i] /= tot;
  return H;
}
// ملامح مقطع: pts = [{t, c (سنت مطلق أو null), e}] بقفزة ٢٠ م ث (وإلا يُعاد أخذ العيّنات عليها)
function estFeat(pts) {
  let c = pts.map(p => (p.c == null ? null : p.c));
  if (pts.length > 4) { const dt = (pts[pts.length - 1].t - pts[0].t) / (pts.length - 1);
    if (Math.abs(dt - 0.02) > 0.002 && dt > 0) { const out = []; let j = 0; for (let t = pts[0].t; t <= pts[pts.length - 1].t + 1e-9; t += 0.02) { while (j + 1 < pts.length && Math.abs(pts[j + 1].t - t) <= Math.abs(pts[j].t - t)) j++; out.push(Math.abs(pts[j].t - t) <= 0.015 ? pts[j].c ?? null : null); } c = out; } }
  const v = c.filter(x => x != null); if (v.length < 60) return null;
  const bf = new Float64Array(240), bn = new Float64Array(240), b5 = x => ((Math.min(959, Math.max(0, Math.round(x / 5))) % 240) + 240) % 240;
  for (const x of v) bf[b5(x)]++;
  const notes = estNotes(c); for (const nt of notes) bn[b5(nt.c)] += nt.d;
  // ختام العبارات: آخر نغمة ثابتة قبل كل سكتة أطول من ٣٠٠ م ث (أو نهاية المقطع)
  const idx = []; for (let i = 0; i < c.length; i++) if (c[i] != null) idx.push(i);
  const fin = new Float64Array(120); let a = idx[0], fmax = 0;
  const phrase = (a, b) => { let best = null; for (const nt of notes) { const e = nt.i + nt.d - 1; if (e > b + 5) break; if (nt.i >= a && e >= b - 25) best = nt; }
    if (best) { const w = Math.min(best.d, 50), m = ((best.c % 1200) + 1200) % 1200; for (let s = 0; s < 120; s++) fin[s] += w * Math.exp(-0.5 * (estSd(s * 10, m) / 20) ** 2); } };
  for (let q = 1; q < idx.length; q++) if (idx[q] - idx[q - 1] > 15) { phrase(a, idx[q - 1]); a = idx[q]; }
  phrase(a, idx[idx.length - 1]);
  for (let s = 0; s < 120; s++) if (fin[s] > fmax) fmax = fin[s]; if (fmax > 0) for (let s = 0; s < 120; s++) fin[s] /= fmax;
  return { H: estFold(bf), Hn: estFold(bn), fin, v: v.slice().sort((x, y) => x - y), notes: notes.length, voiced: v.length * 0.02 };
}
// التقدير: يعيد null إن قلّ الصوت؛ وإلا المقامات مرتبة بدرجاتها، والقرار المقدَّر لكل مقام، والفارق، والثقة المعايَرة
function maqamEst(pts, opt = {}) {
  const F = estFeat(pts); if (!F) return null;
  const all = opt.maqamat || MAQAMAT(), tpl = opt.tpl || EST.TPL, ms = all.filter(m => EST.IDS.includes(m.id)); if (!ms.length || !tpl) return null;
  const theo = estTheo(ms), M = ms.length, W = EST.W;
  const last = opt.last !== undefined ? opt.last : tonicOf(pts, 'last'), low = tonicOf(pts, 'low') || last;
  const ref = low ? low.c : F.v[Math.floor(F.v.length * 0.1)], lastC = last ? ((last.c % 1200) + 1200) % 1200 : null;
  // أولوية القرار لكل إزاحة
  const pri = new Float64Array(120), tAbs = new Float64Array(120), lb = x => { let a = 0, b = F.v.length; while (a < b) { const m = (a + b) >> 1; if (F.v[m] < x) a = m + 1; else b = m; } return a; };
  for (let s = 0; s < 120; s++) { tAbs[s] = s * 10 + 1200 * Math.round((ref - s * 10) / 1200);
    pri[s] = W.fin * F.fin[s] - W.below * lb(tAbs[s] - 250) / F.v.length + (lastC == null ? 0 : W.last * Math.exp(-0.5 * (estSd(s * 10, lastC) / 30) ** 2)); }
  const St = new Float64Array(M * 120), Sl = new Float64Array(M * 120), sq = Float64Array.from(F.Hn, Math.sqrt); let nh = 0; for (let i = 0; i < 120; i++) nh += F.H[i] * F.H[i]; nh = Math.sqrt(nh);
  ms.forEach((m, k) => { const T = theo[m.id], L = tpl[EST.IDS.indexOf(m.id)], sl = Float64Array.from(L, x => Math.sqrt(x / 1e5)); let nt = 0; for (let i = 0; i < 120; i++) nt += T[i] * T[i]; nt = Math.sqrt(nt);
    for (let s = 0; s < 120; s++) { let x = 0, y = 0; for (let i = 0, j = s; i < 120; i++, j++) { if (j === 120) j = 0; x += F.H[j] * T[i]; y += sq[j] * sl[i]; } St[k * 120 + s] = x / (nh * nt); Sl[k * 120 + s] = y; } });
  const norm = S => { const a = Float64Array.from(S).sort(), n = a.length, med = n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2, r = Math.max(a[n - 1] - med, 1e-9); return r; };
  const rt = norm(St), rl = norm(Sl), res = [];
  ms.forEach((m, k) => { let bs = 0, bz = -Infinity; for (let s = 0; s < 120; s++) { const z = W.theo * St[k * 120 + s] / rt + W.learn * Sl[k * 120 + s] / rl + pri[s]; if (z > bz) { bz = z; bs = s; } } res.push({ m, id: m.id, s: bz, shift: bs, tonicC: tAbs[bs] }); });
  res.sort((a, b) => b.s - a.s);
  const best = res[0], second = res[1] || null, margin = second ? best.s - second.s : 0;
  // القرار المقدَّر بدقة: وسيط الإطارات القريبة منه (±٤٠ سنتاً)
  const lo = lb(best.tonicC - 40), hi = lb(best.tonicC + 40); if (hi - lo >= 5) best.tonicC = F.v[(lo + hi) >> 1];
  const out = { best, second, top: res.slice(0, 3), all: res, margin, voiced: F.voiced, notes: F.notes, span: F.v[Math.floor(F.v.length * 0.95)] - F.v[Math.floor(F.v.length * 0.05)] };
  out.p = estProb(margin, F.voiced); out.sure = out.p >= EST.GATE.p && F.voiced >= EST.GATE.voiced; out.level = out.sure ? 2 : 0;
  return out;
}
// احتمال صواب المقام الأول (معايَر): دالة لوجستية في الفارق ولوغاريتم مدة الصوت
function estProb(margin, voiced) { const C = EST.CAL; return 1 / (1 + Math.exp(-(C.b0 + C.bm * margin + C.bv * Math.log(Math.min(C.cap, Math.max(voiced, 1)))))); }
// ضمّ مسارات آيات متتابعة من التلاوة نفسها في مسار واحد (بينها سكتة ٠٫٤ ث) ليُقدَّر مرة واحدة بقرار واحد:
// مقطع أطول لا أكثر، فتنطبق عليه معايرة المقطع الواحد. (٨٫١ الأولى كانت تجمع درجات الآيات حسابياً فتضخّم الثقة؛ حُذف ذلك.)
function estJoin(list) {
  const out = []; let t0 = 0;
  for (const pts of list) { if (!pts || !pts.length) continue; const b = pts[0].t; for (const p of pts) out.push({ t: t0 + (p.t - b), c: p.c == null ? null : p.c, e: p.e });
    t0 = out[out.length - 1].t + 0.02; for (let k = 0; k < 20; k++) { out.push({ t: t0, c: null, e: 0 }); t0 += 0.02; } }
  return out;
}
// ===== ٨٫٢: حارس انجراف القرار في تقدير الآيات المضمومة (التفصيل والقياس في maqam_estimate.md «حارس انجراف القرار (٨٫٢)») =====
// قد ينجرف قرار القارئ بين الآيات (يرتفع أو ينخفض ربع درجة أو أكثر)، فيصير الضمّ الخام (estJoin ثم maqamEst) خليطاً من قرارين
// يشبه مقاماً آخر (غالباً «صبا»). الحارس: لكل آية سطح درجات (٨ مقامات × ١٢٠ قراراً) بمنطق maqamEst نفسه، ثم لكل مقام قرار مرجعي واحد
// يُسمح لكل آية أن تبتعد عنه بعقوبة غاوسية (σ = ٧٠ سنتاً، حتى ±١٥٠)، والدرجة متوسط موزون بمدة الصوت. فإن ابتعدت آية عن المرجع
// بأكثر من EST_DRIFT.T سنتاً عُدّ ذلك انجرافاً وأُخذ هذا التقدير؛ وإلا فالضمّ كما في ٨٫١ تماماً (النتيجة نفسها بتّاً).
// الثقة p بالمعايرة نفسها (estProb) على مجموع الصوت. لا يغيّر تقدير الآية الواحدة ولا EST.
const EST_DRIFT = { T: 25, SIG: 70, DMAX: 150 }; // T: عتبة الانجراف (سنت، اختيرت على dev وحده)؛ SIG وDMAX: انحراف العقوبة وأقصى إزاحة لكل آية (سنت)
// سطح الدرجات لمسار واحد: نسخة من حساب z في maqamEst (لا يُستدعى maqamEst كي لا تتكرر الحسابات لكل مقام وقرار)
function estSurf(pts, F, ms, theo, tpl) {
  const W = EST.W, last = tonicOf(pts, 'last'), low = tonicOf(pts, 'low') || last;
  const ref = low ? low.c : F.v[Math.floor(F.v.length * 0.1)], lastC = last ? ((last.c % 1200) + 1200) % 1200 : null, M = ms.length;
  const pri = new Float64Array(120), tAbs = new Float64Array(120), lb = x => { let a = 0, b = F.v.length; while (a < b) { const m = (a + b) >> 1; if (F.v[m] < x) a = m + 1; else b = m; } return a; };
  for (let s = 0; s < 120; s++) { tAbs[s] = s * 10 + 1200 * Math.round((ref - s * 10) / 1200);
    pri[s] = W.fin * F.fin[s] - W.below * lb(tAbs[s] - 250) / F.v.length + (lastC == null ? 0 : W.last * Math.exp(-0.5 * (estSd(s * 10, lastC) / 30) ** 2)); }
  const St = new Float64Array(M * 120), Sl = new Float64Array(M * 120), sq = Float64Array.from(F.Hn, Math.sqrt); let nh = 0; for (let i = 0; i < 120; i++) nh += F.H[i] * F.H[i]; nh = Math.sqrt(nh);
  ms.forEach((m, k) => { const T = theo[m.id], L = tpl[EST.IDS.indexOf(m.id)], sl = Float64Array.from(L, x => Math.sqrt(x / 1e5)); let nt = 0; for (let i = 0; i < 120; i++) nt += T[i] * T[i]; nt = Math.sqrt(nt);
    for (let s = 0; s < 120; s++) { let x = 0, y = 0; for (let i = 0, j = s; i < 120; i++, j++) { if (j === 120) j = 0; x += F.H[j] * T[i]; y += sq[j] * sl[i]; } St[k * 120 + s] = x / (nh * nt); Sl[k * 120 + s] = y; } });
  const norm = S => { const a = Float64Array.from(S).sort(), n = a.length, med = n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2; return Math.max(a[n - 1] - med, 1e-9); };
  const rt = norm(St), rl = norm(Sl), Z = new Float64Array(M * 120);
  for (let k = 0; k < M; k++) for (let s = 0; s < 120; s++) Z[k * 120 + s] = W.theo * St[k * 120 + s] / rt + W.learn * Sl[k * 120 + s] / rl + pri[s];
  return { F, Z, tAbs, lb };
}
// تقدير الآيات المضمومة بالحارس. list كما في estJoin؛ opt.tpl/opt.maqamat كما في maqamEst؛ opt.cache (WeakMap اختياري) يحفظ سطح كل آية
// بمفتاح مصفوفة نقاطها فلا يُعاد حسابه عند كل آية جديدة (مع القوالب المشحونة وحدها). يعيد null إن لم يُقدَّر شيء؛ وإلا
// { est (بشكل مخرج maqamEst)، how: 'join' (الضمّ كما في ٨٫١) أو 'drift' (تقدير الحارس)، drift: إزاحة كل مجموعة (الآية القصيرة تُضمّ إلى جارتها) عن قرار السلسلة بالسنت أو null، dmax }
function estRun(list, opt = {}) {
  const P = (list || []).filter(p => p && p.length), D = EST_DRIFT;
  const join = (drift, dmax) => { const e = maqamEst(estJoin(P), opt); return e ? { est: e, how: 'join', drift, dmax } : null; };
  const all = opt.maqamat || MAQAMAT(), tpl = opt.tpl || EST.TPL, ms = all.filter(m => EST.IDS.includes(m.id));
  if (P.length < 2 || !ms.length || !tpl) return join(null, 0);
  const cache = !opt.tpl && !opt.maqamat && opt.cache ? opt.cache : null, theo = estTheo(ms);
  const one = p => { if (cache && cache.has(p)) return cache.get(p); const F = estFeat(p), S = F ? estSurf(p, F, ms, theo, tpl) : null; if (cache) cache.set(p, S); return S; };
  // الآية القصيرة (estFeat = null) تُضمّ إلى تاليتها، أو إلى سابقتها إن كانت في الآخر
  const G = []; let buf = [];
  for (const p of P) { buf.push(p);
    if (buf.length === 1) { const S = one(p); if (S) { G.push({ pts: p, S }); buf = []; } }
    else { const j = estJoin(buf), F = estFeat(j); if (F) { G.push({ pts: j, F }); buf = []; } } }
  if (buf.length) { if (G.length) { const j = estJoin([G[G.length - 1].pts, ...buf]); G[G.length - 1] = { pts: j, F: estFeat(j) }; }
    else { const j = buf.length > 1 ? estJoin(buf) : buf[0], F = estFeat(j); if (F) G.push({ pts: j, F }); } }
  if (G.length < 2) return join(null, 0);
  const SS = G.map(g => g.S || estSurf(g.pts, g.F, ms, theo, tpl)), M = ms.length, N = SS.length, R = Math.round(D.DMAX / 10), kap = 1 / EST.CAL.bm;
  let V = 0; for (const S of SS) V += S.F.voiced; const w = SS.map(S => S.F.voiced / V);
  const pen = new Float64Array(2 * R + 1); for (let d = -R; d <= R; d++) pen[d + R] = kap * (d * 10) ** 2 / (2 * D.SIG * D.SIG);
  // لكل مقام: أفضل قرار مرجعي r، ولكل آية أفضل إزاحة عنه بالعقوبة؛ الدرجة متوسط موزون بمدة الصوت
  const sc = new Float64Array(M), sh = new Int32Array(M), offs = [], arg = new Int32Array(N);
  for (let k = 0; k < M; k++) { let bZ = -Infinity, bR = 0, bA = null;
    for (let r = 0; r < 120; r++) { let Zr = 0;
      for (let i = 0; i < N; i++) { const z = SS[i].Z; let bz = -Infinity, bd = 0;
        for (let d = -R; d <= R; d++) { const v = z[k * 120 + (r + d + 120) % 120] - pen[d + R]; if (v > bz) { bz = v; bd = d; } }
        Zr += w[i] * bz; arg[i] = bd; }
      if (Zr > bZ) { bZ = Zr; bR = r; bA = Int32Array.from(arg); } }
    sc[k] = bZ; sh[k] = bR; offs.push(bA); }
  const res = ms.map((m, k) => ({ m, id: m.id, s: sc[k], shift: sh[k], k })); res.sort((a, b) => b.s - a.s);
  const best = res[0], drift = Array.from(offs[best.k], d => d * 10), dmax = Math.max(...drift.map(Math.abs));
  if (!(dmax > D.T)) return join(drift, dmax); // لا انجراف يُعتدّ به: الضمّ كما في ٨٫١ بتّاً
  // القرار المطلق من آخر آية (قرار السلسلة + إزاحتها) لكل مقام، ثم ضبطه بوسيط إطاراتها القريبة (±٤٠ سنتاً) كما في maqamEst
  const A = SS[N - 1]; for (const x of res) { x.tonicC = A.tAbs[(x.shift + offs[x.k][N - 1] + 120) % 120]; delete x.k; }
  const second = res[1] || null, margin = second ? best.s - second.s : 0;
  const lo = A.lb(best.tonicC - 40), hi = A.lb(best.tonicC + 40); if (hi - lo >= 5) best.tonicC = A.F.v[(lo + hi) >> 1];
  let notes = 0; const v = []; for (const S of SS) { notes += S.F.notes; for (const x of S.F.v) v.push(x); } v.sort((a, b) => a - b);
  const est = { best, second, top: res.slice(0, 3), all: res, margin, voiced: V, notes, span: v[Math.floor(v.length * 0.95)] - v[Math.floor(v.length * 0.05)] };
  est.p = estProb(margin, V); est.sure = est.p >= EST.GATE.p && V >= EST.GATE.voiced; est.level = est.sure ? 2 : 0;
  return { est, how: 'drift', drift, dmax };
}
// المسار الكامل لتلاوة القارئ (يستعمله التطبيق وأداة التحقق): الطبقة ← القرار ← خط اللحن المنقول إلى القرار ← الثقة والمقام
CT.analyse = function (tr, opt = {}) {
  const vo = tr.map(p => ({ t: p.t, cAbs: p.f ? 1200 * Math.log2(p.f / 55) : null, e: p.e }));
  // مقاطع قصيرة (< ٠٫٤ ث) بعيدة عن جسم التلاوة بأكثر من ٧٠٠ سنت: صفير أو نَفَس أو حرف صفيري، لا نغمة (كانت تصير «أعلى نغمة»)
  const body = median(vo.filter(p => p.cAbs != null).map(p => p.cAbs)); let blips = 0;
  // الثقة تُحسب على قاعدة ٦٫٧ (مقطع كامل بلا فصل)، فتبقى معايرتها على ٣٣ آية كما هي: القفزات الكبيرة دليل خطأ يُبلَّغ عنه وإن أُخفيت من الرسم
  const vo0 = vo.map(p => p.cAbs);
  for (let i = 0; i < vo0.length; i++) { if (vo0[i] == null) continue; let j = i; while (j < vo0.length && vo0[j] != null) j++;
    const m = median(vo0.slice(i, j)); if (vo[j - 1].t - vo[i].t < 0.4 && Math.abs(m - body) > 700) for (let k = i; k < j; k++) vo0[k] = null; i = j; }
  for (let i = 0; i < vo.length; i++) { if (vo[i].cAbs == null) continue; let j = i + 1; while (j < vo.length && vo[j].cAbs != null && Math.abs(vo[j].cAbs - vo[j - 1].cAbs) <= 600) j++; // ٦٫٩: قفزة > ٦٠٠ سنت تفصل المقطع (نقطة أوكتاف ملتصقة بنغمة حقيقية)
    const m = median(vo.slice(i, j).map(p => p.cAbs)); if (vo[j - 1].t - vo[i].t < 0.4 && Math.abs(m - body) > 700) { for (let k = i; k < j; k++) vo[k].cAbs = null; blips += j - i; } i = j - 1; }
  const pts = vo.map(p => ({ t: p.t, c: p.cAbs, e: p.e }));
  const segs = segments(pts, 0.25); if (!segs.length) return null;
  const tnLast = tonicOf(pts, 'last'), tn = tonicOf(pts, opt.mode || 'last') || tnLast; if (!tn) return null;
  const conf = confOf(tr, vo.map((p, i) => ({ t: p.t, c: vo0[i], e: p.e })), tn);
  // ٨٫١: المقام والقرار يُقدَّران معاً (maqamEst)؛ opt.est يعيد استعمال تقدير سابق للمسار نفسه، و opt.forceTonic يرسم على قرار معيّن (القرار المقدَّر حين يُعرض المقام)
  const est = opt.est !== undefined ? opt.est : maqamEst(pts, { maqamat: opt.maqamat, last: tnLast });
  const forced = opt.forceTonic != null && isFinite(opt.forceTonic);
  const tonicAbs = forced ? opt.forceTonic : tn.c, first = vo.find(p => p.cAbs != null), shift = Math.max(0, (first ? first.t : 0) - 0.4);
  const ref = vo.map(p => ({ t: p.t - shift, c: p.cAbs == null ? null : p.cAbs - tonicAbs }));
  const ct = CT.build(ref);
  // fit بالشكل القديم (best.m، second، margin، clear) ليبقى ما يعتمد عليه؛ clear = بلوغ البوابة EST.GATE
  const fit = conf.low || !est ? null : { best: { m: est.best.m, s: est.best.s, fam: est.best.id }, second: est.second && { m: est.second.m, s: est.second.s, fam: est.second.id }, margin: +est.margin.toFixed(3), clear: est.sure, level: est.level, p: est.p, top: est.top, est };
  return { vo, segs, tonicAbs, shift, ref, ct, conf, est, tonicInfo: { how: forced ? 'est' : tn.how, hold: !forced && tn.hold ? { t0: tn.hold.t0, t1: tn.hold.t1, c: tn.hold.c } : null },
    maqam: fit && { id: fit.best.m.id, s: +fit.best.s.toFixed(3), fam: fit.best.fam, second: fit.second && fit.second.m.id, s2: fit.second && +fit.second.s.toFixed(3), margin: fit.margin, clear: fit.clear, p: +est.p.toFixed(3), level: est.level }, fit };
};
if (typeof module !== 'undefined') module.exports = { CT, median, segments, guessMaqam, peakdet, holdsOf, tonicOf, confOf, maqamFit, pitchHist, EST, maqamEst, estFeat, estJoin, estProb, estTheo, estNotes, EST_DRIFT, estSurf, estRun };
