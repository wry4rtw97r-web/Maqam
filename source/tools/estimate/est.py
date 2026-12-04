# مقدِّرات التطوير: قوالب نظرية/متعلَّمة مطويّة، إزاحة مشتركة للقرار، مسافات مختلفة، أولوية القرار
import numpy as np, common as C
NB = 120  # خانات ١٠ سنتات للمطابقة
def clip_hist(items, kind='hf', sigma=15.0):
    H = np.stack([C.fold(it[kind]) for it in items]).astype(np.float64)           # 240 خانة
    H = C.smooth_circ(H, sigma); H = H.reshape(len(items), NB, 2).sum(-1)
    return H / np.maximum(H.sum(1, keepdims=True), 1e-9)
def theo_templates(sigma=30.0, w_alt=0.5, w_tonic=1.0, w_fifth=1.0):
    T = np.zeros((8, NB)); x = np.arange(NB) * 10
    for k, m in enumerate(C.IDS):
        degs = [(d % 1200, 1.0) for d in C.ASC[m]] + [(d, w_alt) for d in C.DESC.get(m, [])]
        for d, w in degs:
            if d == 0: w *= w_tonic
            if d == 700: w *= w_fifth
            T[k] += w * np.exp(-0.5 * (C.sdiff(x, d) / sigma) ** 2)
    return T / T.sum(1, keepdims=True)
def score_all(H, T, dist='bhat'):
    """S[n, m, s]: تشابه مدرّج المقطع n مزاحاً بالقرار s (خانة) مع قالب m — الأكبر أفضل"""
    N = len(H); S = np.zeros((N, len(T), NB))
    if dist in ('cos', 'l2'):
        Hf = np.fft.rfft(H, axis=1); Tf = np.fft.rfft(T, axis=1)
        X = np.fft.irfft(Hf[:, None, :] * np.conj(Tf[None, :, :]), n=NB, axis=2)      # X[n,m,s] = sum_i H[n,i+s] T[m,i]
        if dist == 'cos': return X / (np.linalg.norm(H, axis=1)[:, None, None] * np.linalg.norm(T, axis=1)[None, :, None])
        return -( (H ** 2).sum(1)[:, None, None] + (T ** 2).sum(1)[None, :, None] - 2 * X)
    sT = np.sqrt(T)
    for s in range(NB):
        Hs = np.roll(H, -s, axis=1)
        if dist == 'bhat': S[:, :, s] = np.sqrt(Hs) @ sT.T
        elif dist == 'l1': S[:, :, s] = -np.abs(Hs[:, None, :] - T[None, :, :]).sum(2)
        elif dist == 'kl': S[:, :, s] = Hs @ np.log(T + 1e-4).T        # احتمال المدرّج تحت القالب
    return S
def cue_prior(items, cues, sig=40.0):
    """P[n, s]: مجموع أجراس حول إشارات القرار (آخر نغمة، أخفض نغمة...) بأوزانها"""
    x = np.arange(NB) * 10; P = np.zeros((len(items), NB))
    for name, w in cues.items():
        v = np.array([it[name] if it[name] is not None else np.nan for it in items], float)
        g = np.exp(-0.5 * (C.sdiff(x[None, :], (v % 1200)[:, None]) / sig) ** 2); g[np.isnan(v)] = 0; P += w * g
    return P
def decide(S, P=None):
    Z = S if P is None else S + P[:, None, :]
    best_s = Z.argmax(2); sc = Z.max(2); order = np.argsort(-sc, axis=1)
    return order[:, 0], order[:, 1], sc, best_s

def norm_scores(S):
    S = np.nan_to_num(S, nan=-9.0); rng = S.max((1, 2), keepdims=True) - np.median(S, axis=(1, 2), keepdims=True)
    return S / np.maximum(rng, 1e-9)
def roll_rows(H, s):
    idx = (np.arange(H.shape[1])[None, :] + np.asarray(s)[:, None]) % H.shape[1]
    return np.take_along_axis(H, idx, axis=1)
def learn_templates(H, y, w, P, T0, dist0='cos', dist='cos', iters=2, floor=0.0):
    """قوالب متعلَّمة: يُحاذى كل مقطع تدريب بقرار أفضل مطابقة لقالب مقامه الموسوم (+أولوية الإشارات)، ثم يُتوسَّط (كل خلية قارئ×مقام بوزن واحد)، ويُكرَّر"""
    T = T0; d = dist0
    for it in range(iters + 1):
        S = norm_scores(score_all(H, T, d)); Z = S + P[:, None, :]
        s = Z[np.arange(len(H)), y].argmax(1)                                   # القرار تحت الوسم الصحيح
        A = roll_rows(H, s); Tn = np.zeros((8, H.shape[1]))
        for m in range(8):
            k = y == m
            if k.any(): Tn[m] = (A[k] * w[k, None]).sum(0) / w[k].sum()
            else: Tn[m] = T0[m]
        Tn = Tn + floor / H.shape[1]; T = Tn / Tn.sum(1, keepdims=True); d = dist
    return T, s
def logo(items, H, P, fit, predict):
    """ترك مجموعة قارئ خارجاً: fit(تدريب) -> نموذج؛ predict(نموذج، اختبار) -> (p, p2, sc, bs)"""
    g = np.array([it['group'] for it in items]); y = np.array([it['y'] for it in items]); N = len(items)
    p = np.zeros(N, int); p2 = np.zeros(N, int); SC = np.zeros((N, 8)); BS = np.zeros((N, 8), int)
    for k in sorted(set(g)):
        tr = g != k; te = ~tr; itr = [it for it, f in zip(items, tr) if f]
        model = fit(H[tr], y[tr], C.cell_weights(itr), P[tr])
        a, b, sc, bs = predict(model, H[te], P[te]); p[te] = a; p2[te] = b; SC[te] = sc; BS[te] = bs
    return p, p2, SC, BS

def below(items, thr=250):
    """كتلة ما تحت القرار: لكل إزاحة مطويّة s القرار المطلق = أقرب أوكتاف إلى أخفض نغمة يكثر منها القارئ؛ نسبة الإطارات الأخفض منه بأكثر من thr سنتاً"""
    B = np.zeros((len(items), NB))
    for n, it in enumerate(items):
        v = it['c'][np.isfinite(it['c'])]
        if not len(v): continue
        v = np.sort(v); ref = it['cue_low'] if it['cue_low'] is not None else np.percentile(v, 10)
        s = np.arange(NB) * 10.0; t = s + 1200 * np.round((ref - s) / 1200); B[n] = np.searchsorted(v, t - thr) / len(v)
    return B
