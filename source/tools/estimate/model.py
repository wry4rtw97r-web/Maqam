# النموذج المعتمد (M1): قالب نظري (إطارات، جيب تمام) + ١٫٥ × قالب متعلَّم (نغمات ثابتة، باتاتشاريا) + إشارات القرار
import numpy as np, pickle, os, common as C, est
W = dict(a_theo=1.0, a_learn=1.5, w_last=0.05, w_fin=0.3, w_below=2.0)
T0 = est.theo_templates(20)
def prior(items):
    return W['w_last'] * est.cue_prior(items, {'cue_last': 1.0}, 30) + W['w_fin'] * C.fin_hist(items, 20, 0) - W['w_below'] * est.below(items)
def fit(items):
    """القوالب المتعلَّمة من مقاطع موسومة (كل خلية قارئ×مقام بوزن واحد)"""
    y = np.array([it['y'] for it in items]); Hn = est.clip_hist(items, 'hn', 10)
    return est.learn_templates(Hn, y, C.cell_weights(items), prior(items), T0, 'cos', 'bhat', 2, 0.02)[0]
def scores(items, T):
    """Z[n, m, s] ثم (الأول، الثاني، درجة كل مقام عند أفضل قرار له، خانة القرار)"""
    H = est.clip_hist(items, 'hf', 10); Hn = est.clip_hist(items, 'hn', 10)
    Z = W['a_theo'] * est.norm_scores(est.score_all(H, T0, 'cos')) + W['a_learn'] * est.norm_scores(est.score_all(Hn, T, 'bhat')) + prior(items)[:, None, :]
    return est.decide(Z)
def fold_templates(items, path='/home/claude/work/eval/p2/fold_T.pkl'):
    if os.path.exists(path): return pickle.load(open(path, 'rb'))
    g = np.array([it['group'] for it in items]); out = {}
    for k in sorted(set(g)): out[k] = fit([it for it in items if it['group'] != k])
    out['ALL'] = fit(items); pickle.dump(out, open(path, 'wb')); return out
def logo_scores(items, FT, sub=None):
    """مخرجات ترك-قارئ-خارجاً لعناصر (قد تكون مقاطع مقصوصة من عناصر التطوير)"""
    g = np.array([it['group'] for it in items]); N = len(items); p = np.zeros(N, int); p2 = p.copy(); sc = np.zeros((N, 8)); bs = np.zeros((N, 8), int)
    for k in sorted(set(g)):
        ix = np.flatnonzero(g == k); a, b, s, t = scores([items[i] for i in ix], FT[k]); p[ix] = a; p2[ix] = b; sc[ix] = s; bs[ix] = t
    return p, p2, sc, bs
def prefix(items, L):
    """مقطع أوّلي بطول L ثانية (١٥ أو ٣٠...) من كل عنصر طوله يكفي؛ الإشارات من نتائج المرحلة الأولى لذلك الطول"""
    out = []
    for it in items:
        r = it['base']['runs'].get(str(L))
        if r is None: continue
        n = int(round((L * 16000 - 1024) / 320)) + 1; c = it['c'][:n]; f = C.feats(c)
        q = r['q']; ql = r.get('qlow') or {}
        out.append(dict(it, c=c, cue_last=q.get('tonic'), cue_low=ql.get('tonic'), **f))
    return out
