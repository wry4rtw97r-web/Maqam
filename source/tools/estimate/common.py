# أدوات التطوير (بايثون): تحميل المسارات، الملامح، التقسيم، المقاييس. المجموعة المقفلة لا تُحمَّل إلا بـ locked=True
import os, json, csv, numpy as np, collections
E = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IDS = ['bayati', 'rast', 'sikah', 'saba', 'ajam', 'nahawand', 'hijaz', 'kurd']
ASC = {'bayati': [0, 150, 300, 500, 700, 800, 1000], 'rast': [0, 200, 350, 500, 700, 900, 1050], 'sikah': [0, 150, 350, 550, 700, 850, 1050], 'saba': [0, 150, 300, 380, 700, 800, 1000, 1100],
       'ajam': [0, 200, 400, 500, 700, 900, 1100], 'nahawand': [0, 200, 300, 500, 700, 800, 1100], 'hijaz': [0, 100, 400, 500, 700, 800, 1000], 'kurd': [0, 100, 300, 500, 700, 800, 1000]}
DESC = {'rast': [1000], 'nahawand': [1000]}   # الوجه الثاني (نزولاً) في بيانات التطبيق
HOP = 0.02; BIN = 5; NB = 240; NA = 960      # خانات ٥ سنتات؛ المطلق ٠..٤٨٠٠ سنت فوق ٥٥ هرتز

def load_tracks(pre='tr'):
    idx = json.load(open(os.path.join(E, 'p2', pre + '_idx.json')))
    c = np.fromfile(os.path.join(E, 'p2', pre + '_c.f32'), dtype=np.float32); e = np.fromfile(os.path.join(E, 'p2', pre + '_e.f32'), dtype=np.float32)
    return {d['id']: (c[d['off']:d['off'] + d['n']], e[d['off']:d['off'] + d['n']], d) for d in idx}

def stable_notes(c, win=10, max_range=45.0, min_fr=6):
    """نغمات ثابتة: المتوسط المتحرك (٢٠٠ م ث) يبقى داخل ٤٥ سنتاً، ≥ ١٢٠ م ث. يعيد [(بداية إطار، عدد الإطارات، وسيط)]"""
    n = len(c); ok = np.isfinite(c); cs = np.where(ok, c, 0.0)
    k = np.ones(win); h = win // 2
    s = np.convolve(np.r_[np.zeros(h), cs, np.zeros(win)], k, 'valid')[:n]; cnt = np.convolve(np.r_[np.zeros(h), ok.astype(float), np.zeros(win)], k, 'valid')[:n]
    sm = np.where(cnt >= win - 0.5, s / np.maximum(cnt, 1), np.nan)
    notes = []; i = 0; smv = sm.tolist(); fin = np.isfinite(sm).tolist()
    while i < n:
        if not fin[i]: i += 1; continue
        j = i; lo = hi = smv[i]
        while j + 1 < n and fin[j + 1]:
            v = smv[j + 1]; nlo = min(lo, v); nhi = max(hi, v)
            if nhi - nlo > max_range: break
            lo, hi = nlo, nhi; j += 1
        if j - i + 1 >= min_fr: notes.append((i, j - i + 1, float(np.median(sm[i:j + 1]))))
        i = j + 1
    return notes, sm

def feats(c, e=None):
    """ملامح مقطع: مدرّج مطلق للإطارات (hf) ومدرّج النغمات الثابتة موزوناً بالمدة (hn)، والنغمات"""
    v = c[np.isfinite(c)]
    hf = np.bincount(np.clip(np.round(v / BIN).astype(int), 0, NA - 1), minlength=NA).astype(np.float32)
    notes, sm = stable_notes(c)
    hn = np.zeros(NA, np.float32)
    for i, d, m in notes: hn[min(NA - 1, max(0, int(round(m / BIN))))] += d
    return dict(hf=hf, hn=hn, notes=notes, nv=len(v), n=len(c))

def gauss_kernel(sigma, bin=BIN):
    R = int(np.ceil(4 * sigma / bin)); x = np.arange(-R, R + 1) * bin; g = np.exp(-0.5 * (x / sigma) ** 2); return g / g.sum()
def smooth_circ(h, sigma):
    if sigma <= 0: return h
    g = gauss_kernel(sigma); R = len(g) // 2; n = h.shape[-1]
    out = np.zeros_like(h, dtype=np.float64)
    for k in range(-R, R + 1): out += np.roll(h, k, axis=-1) * g[k + R]
    return out
def smooth_lin(h, sigma):
    if sigma <= 0: return h
    g = gauss_kernel(sigma); R = len(g) // 2; out = np.zeros(h.shape, np.float64); n = h.shape[-1]
    for k in range(-R, R + 1):
        if k >= 0: out[..., k:] += h[..., :n - k] * g[k + R]
        else: out[..., :n + k] += h[..., -k:] * g[k + R]
    return out
def fold(h): return h.reshape(h.shape[:-1] + (NA // NB, NB)).sum(-2)
def sdiff(a, b): return (np.asarray(a) - b + 600) % 1200 - 600

def load_all(locked=False, pre='tr', cache=True):
    """يعيد قائمة العناصر (dev فقط إلا إن locked) بملامحها؛ تُخزَّن الملامح في p2/feats_<pre>.npz"""
    split = json.load(open(os.path.join(E, 'p2/split.json'))) if pre == 'tr' else {}
    p = os.path.join(E, 'p2', 'feats_%s.npz' % pre)
    tr = load_tracks(pre)
    if cache and os.path.exists(p):
        z = np.load(p, allow_pickle=True); F = {i: f for i, f in zip(z['ids'], z['F'])}
    else:
        F = {i: feats(c, e) for i, (c, e, d) in tr.items()}
        np.savez_compressed(p, ids=np.array(list(F.keys())), F=np.array(list(F.values()), dtype=object))
    items = []
    base = {}
    bp = os.path.join(E, 'results', 'baseline_perfile.jsonl' if pre == 'tr' else 'app_ayat_perfile.jsonl')
    for l in open(bp):
        d = json.loads(l); base[d['id']] = d
    for i, (c, e, d) in tr.items():
        sp = split.get(i, {'group': 'app', 'set': 'app', 'maqam': None})
        if pre == 'tr' and (sp['set'] == 'test') != locked: continue
        b = base[i]; q = b['runs']['whole']['q']; ql = b['runs']['whole'].get('qlow') or {}
        it = dict(id=i, c=c, e=e, group=sp['group'], y=IDS.index(sp['maqam']) if sp['maqam'] else -1, low=d['low'], sec=b['sec'],
                  cue_last=q.get('tonic'), cue_low=ql.get('tonic'), base=b, **F[i])
        items.append(it)
    return items

def cell_weights(items):
    """وزن كل مقطع بحيث تتساوى خلايا (القارئ، المقام)"""
    c = collections.Counter((it['group'], it['y']) for it in items)
    return np.array([1.0 / c[(it['group'], it['y'])] for it in items])
def metrics(items, pred, pred2=None):
    """cba: متوسط دقة خلايا (قارئ، مقام)؛ rb: متوازن بالقارئ؛ mb: متوازن بالمقام (كل قارئ بوزن متساوٍ داخل المقام)؛ micro"""
    y = np.array([it['y'] for it in items]); g = np.array([it['group'] for it in items]); ok = (np.asarray(pred) == y).astype(float)
    w = cell_weights(items); out = {'cba': float((ok * w).sum() / w.sum()), 'micro': float(ok.mean())}
    out['rb'] = float(np.mean([ok[g == k].mean() for k in sorted(set(g))]))
    out['mb'] = float(np.mean([(ok[y == m] * w[y == m]).sum() / w[y == m].sum() for m in range(8) if (y == m).any()]))
    out['by_group'] = {k: float(ok[g == k].mean()) for k in sorted(set(g))}
    if pred2 is not None:
        ok2 = ((np.asarray(pred) == y) | (np.asarray(pred2) == y)).astype(float); out['cba2'] = float((ok2 * w).sum() / w.sum()); out['rb2'] = float(np.mean([ok2[g == k].mean() for k in sorted(set(g))]))
    return out
def confusion(items, pred, weighted=True):
    w = cell_weights(items) if weighted else np.ones(len(items)); M = np.zeros((8, 8))
    for it, p, ww in zip(items, pred, w): M[it['y'], p] += ww
    return M

def phrase_finals(it, gap=15, tail=25, cap=50):
    """نغمات ختام العبارات: آخر نغمة ثابتة قبل كل سكتة ≥ ٠٫٣ ث (أو نهاية المقطع). يعيد [(سنت، وزن بالإطارات، موضع الإطار)]"""
    c = it['c']; ok = np.isfinite(c); n = len(c); idx = np.flatnonzero(ok)
    if not len(idx): return []
    brk = np.flatnonzero(np.diff(idx) > gap); ends = list(idx[brk]) + [idx[-1]]; starts = [idx[0]] + list(idx[brk + 1]); out = []
    notes = it['notes']; j = 0
    for a, b in zip(starts, ends):
        best = None
        for (i0, d, m) in notes:
            e = i0 + d - 1
            if e > b + 5: break
            if i0 >= a and e >= b - tail: best = (m, min(d, cap), e)
        if best: out.append(best)
    return out
def fin_hist(items, sigma=20.0, recency=0.0):
    """مدرّج مطويّ (١٢٠ خانة) لنغمات ختام العبارات، أعلاه = ١"""
    x = np.arange(120) * 10; P = np.zeros((len(items), 120))
    for n, it in enumerate(items):
        F = phrase_finals(it); L = max(1, len(it['c']))
        for m, d, e in F: P[n] += d * (1 + recency * e / L) * np.exp(-0.5 * (sdiff(x, m % 1200) / sigma) ** 2)
        if P[n].max() > 0: P[n] /= P[n].max()
    return P
