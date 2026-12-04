// قرار مرجعي بأفضل مطابقة لقالب (نقل لطريقة source/tools/measure/mlib.py إلى مسار YIN بقفزة ٢٠ م ث)
const BIN = 5, NB = 240;
function stableNotes(c, step = 0.02, win = 0.2, maxRange = 45, minDur = 0.12) {
  const n = c.length, w = Math.max(3, Math.round(win / step)), h = w >> 1, sm = new Array(n).fill(null);
  for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let j = i - h; j < i - h + w; j++) if (j >= 0 && j < n && c[j] != null) { s += c[j]; k++; } if (k >= w) sm[i] = s / k; }
  const notes = []; let i = 0;
  while (i < n) { if (sm[i] == null) { i++; continue; } let j = i, lo = sm[i], hi = sm[i];
    while (j + 1 < n && sm[j + 1] != null) { const v = sm[j + 1], nlo = Math.min(lo, v), nhi = Math.max(hi, v); if (nhi - nlo > maxRange) break; lo = nlo; hi = nhi; j++; }
    const dur = (j - i + 1) * step; if (dur >= minDur) { const a = sm.slice(i, j + 1).sort((x, y) => x - y); notes.push({ t: i * step, d: dur, c: a[a.length >> 1] }); } i = j + 1; }
  return notes;
}
function smooth(h, sigma) { const o = new Float64Array(NB), R = Math.ceil(4 * sigma / BIN); let ws = 0; const g = []; for (let k = -R; k <= R; k++) { const v = Math.exp(-0.5 * (k * BIN / sigma) ** 2); g.push(v); ws += v; }
  for (let i = 0; i < NB; i++) { let s = 0; for (let k = -R; k <= R; k++) s += h[((i + k) % NB + NB) % NB] * g[k + R]; o[i] = s / ws; } return o; }
function hist(notes, sigma = 10) { const h = new Float64Array(NB); for (const n of notes) h[Math.round((((n.c % 1200) + 1200) % 1200) / BIN) % NB] += n.d; return smooth(h, sigma); }
const circ = (a, b) => { const d = Math.abs(a - b) % 1200; return Math.min(d, 1200 - d); };
const sdiff = (a, b) => { const d = (((a - b) % 1200) + 1200) % 1200; return d > 600 ? d - 1200 : d; };
// مرشّحو القرار لقالب: قمم منحنى المطابقة ≥ keep من الأفضل، مرتبة
function align(h, tpl, sigmaWide = 30, keep = 0.8) {
  const hw = smooth(h, sigmaWide), sc = new Float64Array(NB); let mx = 0;
  for (let s = 0; s < NB; s++) { let v = 0; for (const d of tpl) v += hw[(s + Math.round(d / BIN)) % NB]; sc[s] = v; if (v > mx) mx = v; }
  if (!mx) return [];
  const c = []; for (let s = 0; s < NB; s++) if (sc[s] >= sc[(s + NB - 1) % NB] && sc[s] > sc[(s + 1) % NB] && sc[s] >= keep * mx) c.push({ c: s * BIN, r: sc[s] / mx, raw: sc[s] });
  c.sort((a, b) => b.r - a.r); const out = []; for (const p of c) if (out.every(q => circ(p.c, q.c) > 75)) out.push(p); return out;
}
function refTonic(cents, tpl) {
  const notes = stableNotes(cents); if (notes.length < 5) return null;
  const h = hist(notes), cands = align(h, tpl); if (!cands.length) return null;
  let fin = null; for (let i = notes.length - 1; i >= 0; i--) if (notes[i].d >= 0.25) { fin = ((notes[i].c % 1200) + 1200) % 1200; break; }
  return { c: cands[0].c, nCand: cands.length, c2: cands[1] ? cands[1].c : null, r2: cands[1] ? +cands[1].r.toFixed(3) : null, fin, nNotes: notes.length };
}
module.exports = { stableNotes, hist, align, refTonic, circ, sdiff, smooth };
