# قراءة مخرجات المقدِّر (JS) وتحويلها إلى مصفوفات للتقييم
import json, glob, numpy as np, os, collections
IDS = ['bayati', 'rast', 'sikah', 'saba', 'ajam', 'nahawand', 'hijaz', 'kurd']
def load(pattern):
    R = []
    for p in sorted(glob.glob(pattern)):
        for l in open(p): R.append(json.loads(l))
    return R
def table(R, key, suffix=''):
    """صفوف لطول معيّن: dict من المصفوفات (فقط التسجيلات التي لها هذا الطول)"""
    rows = []
    for d in R:
        r = d['runs'].get(key + suffix)
        if r is None: continue
        if r.get('fail'): rows.append((d, None)); continue
        rows.append((d, r))
    n = len(rows); y = np.array([IDS.index(d['maqam']) if d['maqam'] in IDS else -1 for d, r in rows]); g = np.array([d['group'] for d, r in rows])
    p = np.array([IDS.index(r['order'][0]) if r else -1 for d, r in rows]); p2 = np.array([IDS.index(r['order'][1]) if r else -1 for d, r in rows])
    mg = np.array([r['margin'] if r else 0.0 for d, r in rows]); vo = np.array([r['voiced'] if r else 0.0 for d, r in rows]); low = np.array([bool(r['low']) if r else True for d, r in rows])
    sc = np.full((n, 8), -9.0)
    for i, (d, r) in enumerate(rows):
        if r:
            for k, s in zip(r['order'], r['sc']): sc[i, IDS.index(k)] = s
    return dict(ids=[d['id'] for d, r in rows], y=y, g=g, p=p, p2=p2, margin=mg, voiced=vo, low=low, sc=sc, sec=np.array([d['sec'] for d, r in rows]),
                tonic=np.array([r['tonic'] if r else np.nan for d, r in rows]), span=np.array([r.get('span', np.nan) if r else np.nan for d, r in rows]), notes=np.array([r.get('notes', 0) if r else 0 for d, r in rows]), last=np.array([r['last'] if r else np.nan for d, r in rows]))
def cellw(y, g):
    c = collections.Counter(zip(g.tolist(), y.tolist())); return np.array([1.0 / c[(a, b)] for a, b in zip(g.tolist(), y.tolist())])
def metrics(t, sel=None):
    s = np.ones(len(t['y']), bool) if sel is None else sel
    y, g, p, p2 = t['y'][s], t['g'][s], t['p'][s], t['p2'][s]; w = cellw(y, g); ok = (p == y).astype(float); ok2 = ((p == y) | (p2 == y)).astype(float); gs = sorted(set(g))
    return dict(n=int(s.sum()), cba=float((ok * w).sum() / w.sum()), rb=float(np.mean([ok[g == k].mean() for k in gs])), mb=float(np.mean([(ok * w)[y == m].sum() / w[y == m].sum() for m in range(8) if (y == m).any()])),
                micro=float(ok.mean()), cba2=float((ok2 * w).sum() / w.sum()), rb2=float(np.mean([ok2[g == k].mean() for k in gs])), by_group={k: (float(ok[g == k].mean()), int((g == k).sum())) for k in gs})
