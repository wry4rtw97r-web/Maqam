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
  segNorm(raw) {
    if (!Array.isArray(raw)) return null; const out = [];
    for (const e of raw) { if (!Array.isArray(e) || e.length < 3) continue; const n = e.map(Number); if (n.some(v => !isFinite(v))) continue;
      const w = n[0], s = n[n.length - 2], t = n[n.length - 1]; if (w < 0 || s < 0 || t <= s) continue; out.push([w, s, t]); }
    if (!out.length) return null; if (out.some(e => e[0] === 0)) out.forEach(e => e[0]++);
    return out.sort((a, b) => a[1] - b[1]);
  },
  // محاذاة دقيقة: كل كلمة في زمنها المسجّل (منقولاً بإزاحة بداية التحليل)؛ وما فات من الكلمات يُوزَّع بين جاريه بعدد الحروف
  exact(words, seg, shift = 0) {
    const N = words.length; if (!N || !seg || !seg.length) return null;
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
  wordsFor(q, ct) {
    const W = q && q.text ? CT.words(q.text) : []; if (q) q.exact = false; if (!W.length) return [];
    const ex = q.wseg ? CT.exact(W, q.wseg, q.shift || 0) : null; q.exact = !!ex; return ex || CT.align(ct, W);
  },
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
// أقرب مقام: قمم التوزيع المطويّ حول القرار تُطابق درجات كل مقام (σ = ٢٥ سنتاً)؛ أفضل مقام لكل عائلة،
// ولا يُقترح شيء إلا إن تقدّم الأول على عائلة أخرى بفارق واضح
const FAMILY = { bayati: 'bayati', husayni: 'bayati', shuri: 'bayati', muhayyar: 'bayati', ushaq: 'bayati', rast: 'rast', suznak: 'rast', nairuz: 'rast', mahur: 'rast', kirdan: 'rast',
  nikriz: 'nahawand', sikah: 'sikah', huzam: 'sikah', iraq: 'sikah', bastanikar: 'sikah', saba: 'saba', zamzam: 'saba', ajam: 'ajam', jiharkah: 'ajam', shawq: 'ajam', ajam_ush: 'ajam',
  nahawand: 'nahawand', murassa: 'nahawand', hijaz: 'hijaz', hijazkar: 'hijaz', shahnaz: 'hijaz', zanjaran: 'hijaz', kurd: 'kurd', hkkurd: 'kurd' };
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
    res.push({ m, s: s / W, fam: FAMILY[m.id] || m.id });
  }
  res.sort((a, b) => b.s - a.s); const best = res[0], second = res.find(r => r.fam !== best.fam);
  const margin = best.s - (second ? second.s : 0), clear = best.s >= (opt.min ?? 0.8) && margin >= (opt.margin ?? 0.12);
  return { best, second, margin: +margin.toFixed(3), clear, peaks, top: res.slice(0, 3) };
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
  const tn = tonicOf(pts, opt.mode || 'last') || tonicOf(pts, 'last'); if (!tn) return null;
  const tonicAbs = tn.c, first = vo.find(p => p.cAbs != null), shift = Math.max(0, (first ? first.t : 0) - 0.4);
  const ref = vo.map(p => ({ t: p.t - shift, c: p.cAbs == null ? null : p.cAbs - tonicAbs }));
  const ct = CT.build(ref), conf = confOf(tr, vo.map((p, i) => ({ t: p.t, c: vo0[i], e: p.e })), tn);
  const fit = conf.low ? null : maqamFit(pts, tonicAbs, opt.maqamat);
  return { vo, segs, tonicAbs, shift, ref, ct, conf, tonicInfo: { how: tn.how, hold: tn.hold && { t0: tn.hold.t0, t1: tn.hold.t1, c: tn.hold.c } },
    maqam: fit && { id: fit.best.m.id, s: +fit.best.s.toFixed(3), fam: fit.best.fam, second: fit.second && fit.second.m.id, s2: fit.second && +fit.second.s.toFixed(3), margin: fit.margin, clear: fit.clear }, fit };
};
if (typeof module !== 'undefined') module.exports = { CT, median, segments, guessMaqam, peakdet, holdsOf, tonicOf, confOf, maqamFit, pitchHist };
