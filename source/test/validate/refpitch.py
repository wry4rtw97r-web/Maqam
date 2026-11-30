"""مقدِّر مرجعي مستقل للطبقة (لا يشارك التطبيق أي شيفرة):
YIN/CMNDF بنافذة ٥٠ م ث على صوت ١٦ ك هرتز (إعادة تعيين ffmpeg)، مرشّحات متعددة لكل إطار مع استيفاء قطعي،
ودرجة توافقيّة طيفية (جمع التوافقيات) لكل مرشّح، ثم Viterbi على المرشّحات + حالة «غير مصوَّت» (على نهج pYIN).
"""
import numpy as np, subprocess

def decode(path, sr):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, dtype=np.float32).copy()

def track(x, sr=16000, times=None, fmin=60.0, fmax=900.0, W=800):
    tmax = int(np.ceil(sr / fmin)); tmin = int(np.floor(sr / fmax))
    if times is None: times = np.arange(0.032, len(x) / sr - 0.032, 0.02)
    N = W + tmax + 2
    xp = np.concatenate([np.zeros(N), x, np.zeros(N)])
    win = np.hanning(2048); F = np.fft.rfftfreq(8192, 1 / sr)
    rms = np.zeros(len(times)); cands = []
    for k, t in enumerate(times):
        c = int(round(t * sr)) + N; seg = xp[c - W // 2: c - W // 2 + W + tmax + 1].astype(np.float64)
        rms[k] = np.sqrt(np.mean(seg[:W] ** 2))
        # دالة الفرق بالتحويل السريع
        a = seg[:W]; L = 1 << int(np.ceil(np.log2(len(seg) + W)))
        A = np.fft.rfft(a, L); B = np.fft.rfft(seg, L); acf = np.fft.irfft(np.conj(A) * B, L)[:tmax + 1]
        cs = np.concatenate([[0], np.cumsum(seg ** 2)]); E1 = cs[W]; E2 = cs[np.arange(tmax + 1) + W] - cs[np.arange(tmax + 1)]
        d = E1 + E2 - 2 * acf; d[0] = 0
        cm = np.ones_like(d); run = np.cumsum(d[1:]); cm[1:] = d[1:] * np.arange(1, tmax + 1) / np.maximum(run, 1e-12)
        sp = np.abs(np.fft.rfft(xp[c - 1024:c + 1024] * win, 8192))
        cl = []
        for tau in range(max(tmin, 2), tmax):
            if cm[tau] < cm[tau - 1] and cm[tau] <= cm[tau + 1] and cm[tau] < 0.6:
                x0, x1, x2 = cm[tau - 1], cm[tau], cm[tau + 1]; den = x0 + x2 - 2 * x1
                tt = tau + (x0 - x2) / (2 * den) if den > 0 else tau
                f = sr / tt
                # توافقيّة: مجموع الطيف عند التوافقيات ناقص ما بينها (يعاقب نصف الطبقة وضعفها)
                hs = sum((np.interp(h * f, F, sp) - np.interp((h - 0.5) * f, F, sp)) * 0.85 ** (h - 1) for h in range(1, 9) if h * f < sr / 2 - 200)
                hs = max(hs, 0.0)
                cl.append((f, x1, hs))
        cl.sort(key=lambda z: z[1]); cl = cl[:6]
        if cl:
            mh = max(z[2] for z in cl) or 1.0
            cl = [(f, a_, h / mh) for f, a_, h in cl]
        cands.append(cl)
    peak = np.percentile(rms, 99) if len(rms) else 1
    # Viterbi
    INF = 1e9; prev = None; back = []
    states_all = []
    for k, cl in enumerate(cands):
        loud = rms[k] > max(peak * 10 ** (-38 / 20), 1e-4)
        st = [(None, 0.0 if not loud else (0.6 if (not cl or cl[0][1] > 0.25) else 1.6))]
        for f, a_, h in cl:
            e = 3.0 * a_ + 1.2 * (1 - h) + (0 if loud else 4.0)
            st.append((1200 * np.log2(f / 55), e))
        states_all.append(st)
        cost = np.array([s[1] for s in st]); bp = np.zeros(len(st), int)
        if prev is not None:
            pst, pc = prev
            for j, (cj, ej) in enumerate(st):
                best = INF; bi = 0
                for i, (ci, _) in enumerate(pst):
                    if ci is None and cj is None: tcost = 0
                    elif ci is None or cj is None: tcost = 1.0
                    else: tcost = min(abs(cj - ci), 1500) / 180.0
                    v = pc[i] + tcost
                    if v < best: best = v; bi = i
                cost[j] += best; bp[j] = bi
        back.append(bp); prev = (st, cost)
    j = int(np.argmin(prev[1])); path = [0] * len(cands)
    for k in range(len(cands) - 1, -1, -1):
        path[k] = j; j = back[k][j]
    cents = np.array([np.nan if states_all[k][path[k]][0] is None else states_all[k][path[k]][0] for k in range(len(cands))])
    # إطارات معزولة (< ٣) تُعدّ غير مصوّتة
    v = ~np.isnan(cents); i = 0
    while i < len(v):
        if v[i]:
            j = i
            while j < len(v) and v[j]: j += 1
            if j - i < 3: cents[i:j] = np.nan
            i = j
        else: i += 1
    return np.asarray(times), cents, rms
