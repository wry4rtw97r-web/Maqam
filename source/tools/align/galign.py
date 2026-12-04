# محاذاة بيانية على مخرجات CTC: تسمح بالبدء من كلمة في آية سابقة (إعادة ما قبلها) وبالرجوع إلى كلمة سابقة (تكرار)، وتنتهي بآخر كلمة من الآية
import numpy as np
NEG = -1e30
def galign(E, units, blank, delim=None, pause=None, cur_first=0, lam_pause=-3.0, lam_any=-15.0, lam_start=-3.0, r=0.02, tail_cap=-1.0):
    """E: [T,V] log-probs. units: قائمة كلمات، كل كلمة قائمة رموز. cur_first: رقم أول كلمة من الآية الحالية.
    يعيد قائمة زيارات [(unit, t_first_spike, t_last_spike, score)] بترتيب الزمن."""
    T = E.shape[0]; z = []; wof = []; first = []; last = []
    for u, toks in enumerate(units):
        if u > 0 and delim is not None: z.append(delim); wof.append(-1)
        first.append(len(z)); z += toks; wof += [u] * len(toks); last.append(len(z) - 1)
    L = len(z); S = 2 * L + 1; z = np.array(z); U = len(units)
    tok = np.full(S, blank); tok[1::2] = z
    allow2 = np.zeros(S, bool); allow2[3::2] = z[1:] != z[:-1]
    allow4 = np.zeros(S, bool)
    if delim is not None:
        for i in range(1, L - 1):
            if z[i] == delim and z[i - 1] != z[i + 1]: allow4[2 * (i + 1) + 1] = True
    sstart = np.array([2 * f for f in first]); # فراغ قبل أول رمز من الكلمة
    ends = [[2 * l + 1, 2 * l + 2] + ([2 * l + 3, 2 * l + 4] if (delim is not None and u < U - 1) else []) for u, l in enumerate(last)]
    alpha = np.full(S, NEG); bp = np.zeros((T, S), np.int32)
    for u in range(cur_first + 1):  # البدء من أول الآية أو من كلمة في آية سابقة فقط
        pen = 0.0 if u == cur_first else lam_start
        alpha[sstart[u]] = pen + E[0, blank]; alpha[sstart[u] + 1] = pen + E[0, tok[sstart[u] + 1]]
    bp[0] = np.arange(S)
    idx = np.arange(S)
    for t in range(1, T):
        p = alpha; best = p.copy(); src = idx.copy()
        c = np.full(S, NEG); c[1:] = p[:-1]; m = c > best; best[m] = c[m]; src[m] = idx[m] - 1
        c = np.full(S, NEG); c[2:] = p[:-2]; c[~allow2] = NEG; m = c > best; best[m] = c[m]; src[m] = idx[m] - 2
        if delim is not None:
            c = np.full(S, NEG); c[4:] = p[:-4]; c[~allow4] = NEG; m = c > best; best[m] = c[m]; src[m] = idx[m] - 4
        lam = lam_pause if (pause is not None and pause[t]) else lam_any
        if lam > -1e9:
            ev = np.array([max(p[s] for s in e) for e in ends]); ea = np.array([e[int(np.argmax([p[s] for s in e]))] for e in ends])
            # لاحقة عظمى: أفضل نهاية كلمة j >= i
            sm = np.empty(U); si = np.empty(U, int); bv = NEG; bi = -1
            for j in range(U - 1, -1, -1):
                if ev[j] > bv: bv = ev[j]; bi = ea[j]
                sm[j] = bv; si[j] = bi
            cj = sm + lam; ss = sstart; m = cj > best[ss]; best[ss[m]] = cj[m]; src[ss[m]] = si[m]
        em = E[t, tok]
        if tail_cap is not None: em[S - 1] = max(em[S - 1], tail_cap)
        alpha = best + em; bp[t] = src
    fin = [2 * last[-1] + 1, 2 * last[-1] + 2]; s = fin[int(np.argmax([alpha[x] for x in fin]))]; total = alpha[s]
    path = np.empty(T, np.int32)
    for t in range(T - 1, -1, -1): path[t] = s; s = bp[t, s]
    # زيارات الكلمات
    vis = []; curu = -1; prev_s = -1
    for t in range(T):
        s = path[t]
        if t > 0 and s < path[t - 1]: curu = -1  # رجوع (تكرار)
        if s % 2 == 1:
            u = wof[(s - 1) // 2]
            if u >= 0:
                newv = (u != curu)
                if newv: vis.append([u, t, t, [E[t, tok[s]]]]); curu = u
                else: vis[-1][2] = t; vis[-1][3].append(E[t, tok[s]])
                prev_s = s
    tail = [t * r for t in range(T) if path[t] == S - 1 and E[t, blank] < (tail_cap if tail_cap is not None else -1e9)]
    return [(u, a * r, (b + 1) * r, float(np.exp(np.mean(sc)))) for u, a, b, sc in vis], float(total / T), tail
