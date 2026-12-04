// بند ٢: محاكاة «ضمّ آيات متتابعة من التسجيل نفسه في مسار واحد» على التطوير (قوالب ترك-القارئ-خارجاً)
// الوحدة: تسجيل واحد (المجموعات الطويلة) أو مقطعان متتاليان بالرقم من القارئ والمقام نفسيهما (مقاطع ٣٠ ث).
// تُقطَّع الوحدة إلى قطع قصيرة (mid: نوافذ ٨ ث؛ phrase: عند السكتات، ٥–١٢ ث)، يُتتبَّع كل منها مستقلاً (كملف آية)، ثم تُضمّ حتى يبلغ الصوت ٢٥ ث.
process.env.APP_SRC = process.env.APP_SRC || '/home/claude/maqam/source/src';
const fs = require('fs'), path = require('path'), E = path.join(__dirname, '..');
const { C, CT } = require('../lib/app.js'), T = require('../lib/track.js'), { readCSV } = require('../lib/csv.js');
const TPL = JSON.parse(fs.readFileSync(path.join(E, 'p2/templates.json'))), split = JSON.parse(fs.readFileSync(path.join(E, 'p2/split.json')));
const rows = readCSV(path.join(E, 'manifest.csv')).filter(r => split[r.id].set === 'dev'), out = fs.createWriteStream(process.argv[2]);
const sub = (c, i0, n) => { const a = new Float64Array(6 * n); for (let k = 0; k < 6; k++) a.set(c.a.subarray(k * c.n + i0, k * c.n + i0 + n), k * n); return { n, a }; };
const cat = cs => { const n = cs.reduce((s, c) => s + c.n, 0), a = new Float64Array(6 * n); let o = 0; for (const c of cs) { for (let k = 0; k < 6; k++) a.set(c.a.subarray(k * c.n, (k + 1) * c.n), k * n + o); o += c.n; } return { n, a }; };
const clean = tr => { const A = CT.analyse(tr, { mode: 'last', est: null }); return A ? A.vo.map(p => ({ t: p.t, c: p.cAbs, e: p.e })) : null; };
function chunks(c, mode) { // حدود القطع بالإطارات
  const out = [];
  if (mode === 'mid') { for (let i = 0; i + 200 <= c.n; i += 400) out.push([i, Math.min(400, c.n - i)]); if (!out.length) out.push([0, c.n]); return out; }
  const tr = T.trackFrom(c), cuts = [0]; let run = 0;
  for (let i = 0; i < tr.length; i++) { if (tr[i].f == null) run++; else { if (run >= 15 && i - run > 0) { const mid = i - (run >> 1); if (mid - cuts[cuts.length - 1] >= 250) cuts.push(mid); } run = 0; } }
  cuts.push(c.n); for (let k = 0; k + 1 < cuts.length; k++) { let a = cuts[k], b = cuts[k + 1]; while (b - a > 600) { out.push([a, 500]); a += 500; } if (b - a >= 100) out.push([a, b - a]); else if (out.length) out[out.length - 1][1] += b - a; }
  return out;
}
function joinPts(list) { const all = []; let t0 = 0; for (const pts of list) { for (const p of pts) all.push({ t: t0 + p.t, c: p.c, e: p.e }); t0 = all[all.length - 1].t + 0.02; for (let k = 0; k < 20; k++) { all.push({ t: t0, c: null, e: 0 }); t0 += 0.02; } } return all; }
const LONG = new Set(['H1', 'mshahat', 'egypt_misc', 'gulf_misc']), units = [];
const by = {}; for (const r of rows) { const g = split[r.id].group; if (LONG.has(g)) units.push({ g, maqam: r.maqam, ids: [r.id] }); else { const k = g + '|' + r.maqam; (by[k] = by[k] || []).push(r); } }
for (const k in by) { const L = by[k].map(r => ({ r, n: +(r.file.match(/_(\d+)\.wav$/) || [0, 0])[1] })).sort((a, b) => a.n - b.n); for (let i = 0; i + 1 < L.length; i += 2) units.push({ g: k.split('|')[0], maqam: L[i].r.maqam, ids: [L[i].r.id, L[i + 1].r.id] }); }
for (const u of units) {
  const c = cat(u.ids.map(id => T.load(path.join(E, 'cache/yin', id + '.f64')))), tpl = TPL[u.g], res = { g: u.g, maqam: u.maqam, ids: u.ids, sec: +(c.n * 0.02).toFixed(1) };
  for (const mode of ['mid', 'phrase']) {
    const ch = chunks(c, mode), used = []; let voiced = 0;
    for (const [i0, n] of ch) { const pts = clean(T.trackFrom(sub(c, i0, n))); if (!pts) continue; used.push(pts); voiced += pts.filter(p => p.c != null).length * 0.02; if (voiced >= 25) break; }
    const e = used.length ? C.maqamEst(joinPts(used), { tpl }) : null;
    res[mode] = e ? { k: used.length, voiced: +e.voiced.toFixed(1), id: e.best.id, id2: e.second.id, margin: +e.margin.toFixed(3), p: +e.p.toFixed(3) } : { k: used.length, fail: 1 };
  }
  const w = clean(T.trackFrom(c)), e = w && C.maqamEst(w, { tpl }); res.whole = e ? { voiced: +e.voiced.toFixed(1), id: e.best.id, id2: e.second.id, margin: +e.margin.toFixed(3), p: +e.p.toFixed(3) } : { fail: 1 };
  out.write(JSON.stringify(res) + '\n');
}
out.end();
