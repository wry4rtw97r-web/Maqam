# مقدِّر غير مطويّ: قوالب متعلَّمة على المدى [-600, +1800) سنتاً حول القرار (خانات ١٠ سنتات)، وبحث مشترك عن القرار المطلق والمقام
import numpy as np, common as C, est
NA = 480; LO = 60; NT = 240; FFT = 1024      # المطلق: ٤٨٠ خانة (٠..٤٨٠٠ فوق ٥٥ هرتز)؛ القالب: ٦٠ خانة تحت القرار و١٨٠ فوقه
def abs_hist(items, kind='hf', sigma=10.0):
    H = np.stack([it[kind] for it in items]).astype(np.float64); H = C.smooth_lin(H, sigma); H = H.reshape(len(items), NA, 2).sum(-1)
    return H / np.maximum(H.sum(1, keepdims=True), 1e-9)
def xcorr(A, B):
    """X[n, m, t] = sum_i A[n, t - LO + i] * B[m, i] لكل قرار مطلق t (خانة) — بالتحويل السريع"""
    Af = np.fft.rfft(A, FFT, axis=1); Bf = np.fft.rfft(B, FFT, axis=1)
    X = np.fft.irfft(Af[:, None, :] * np.conj(Bf[None, :, :]), FFT, axis=2)        # X[..., k] = sum_i A[k+i] B[i]
    k = (np.arange(NA) - LO) % FFT
    return X[:, :, k]
def score(H, T, dist='bhat', floor=1e-3):
    out = np.zeros((len(H), len(T), NA))
    for a in range(0, len(H), 400):
        h = H[a:a + 400]
        if dist == 'bhat': out[a:a + 400] = xcorr(np.sqrt(h), np.sqrt(T))
        elif dist == 'kl':
            L = np.log(T + floor) - np.log(floor); out[a:a + 400] = xcorr(h, L)       # = Σ h·log((T+ε)/ε)؛ الكتلة خارج النافذة تأخذ صفراً
        elif dist == 'cos': out[a:a + 400] = xcorr(h, T) / (np.linalg.norm(h, axis=1)[:, None, None] * np.linalg.norm(T, axis=1)[None, :, None])
    return out
def win(H, t):
    """المدرّج النسبي حول القرار t لكل مقطع: [t-LO, t-LO+NT)"""
    Hp = np.pad(H, ((0, 0), (LO, NT)))
    idx = np.asarray(t)[:, None] + np.arange(NT)[None, :]
    return np.take_along_axis(Hp, idx, axis=1)
def init_tonic(items, s_fold):
    """القرار المطلق الابتدائي: صنف النغمة s_fold (خانة ١٠ من ١٢٠) في الأوكتاف الأقرب إلى أخفض نغمة يكثر منها القارئ"""
    t = np.zeros(len(items), int)
    for n, it in enumerate(items):
        v = it['c'][np.isfinite(it['c'])]; ref = it['cue_low'] if it['cue_low'] is not None else (np.median(v) - 350 if len(v) else 1500)
        k = np.round((ref - s_fold[n] * 10) / 1200); t[n] = int(np.clip(s_fold[n] + 120 * k, 0, NA - 1))
    return t
def learn(H, y, w, t0, dist='bhat', iters=2, floor=1e-3, span=30, P=None):
    """قوالب متعلَّمة غير مطويّة؛ تُعاد المحاذاة تحت الوسم الصحيح ضمن ±span خانة من القرار السابق"""
    t = t0.copy(); T = None
    for it in range(iters + 1):
        A = win(H, t); T = np.zeros((8, NT))
        for m in range(8):
            k = y == m
            T[m] = (A[k] * w[k, None]).sum(0) / w[k].sum() if k.any() else 1.0 / NT
        T = C.smooth_lin(T, 10.0, ) if False else T
        T = T / T.sum(1, keepdims=True)
        if it == iters: break
        S = score(H, T, dist, floor)[np.arange(len(H)), y]                          # (N, NA)
        if P is not None: S = S + P
        mask = np.abs(np.arange(NA)[None, :] - t[:, None]) <= span; S = np.where(mask, S, -1e9); t = S.argmax(1)
    return T, t
def decide(S, P=None):
    Z = S if P is None else S + P[:, None, :]
    bt = Z.argmax(2); sc = Z.max(2); order = np.argsort(-sc, axis=1)
    return order[:, 0], order[:, 1], sc, bt
def cue_prior_abs(items, cues, sig=40.0, fold=True):
    x = np.arange(NA) * 10.0; P = np.zeros((len(items), NA))
    for name, w in cues.items():
        v = np.array([it[name] if it[name] is not None else np.nan for it in items], float)
        d = C.sdiff(x[None, :], v[:, None]) if fold else (x[None, :] - v[:, None])
        g = np.exp(-0.5 * (d / sig) ** 2); g[np.isnan(v)] = 0; P += w * g
    return P
