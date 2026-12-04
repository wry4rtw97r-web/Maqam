# بند ٧: هل استبعاد خلية «الغامدي×كرد» (أو تخفيف وزنها) من قالب الكرد يحسّن كرد/بياتي عند غيره؟ ترك-القارئ-خارجاً على التطوير
import sys, numpy as np; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est, model
np.seterr(all='ignore')
items = C.load_all(); y = np.array([it['y'] for it in items]); g = np.array([it['group'] for it in items]); N = len(items); ku, ba = C.IDS.index('kurd'), C.IDS.index('bayati')
Hn = est.clip_hist(items, 'hn', 10); P = model.prior(items); H = est.clip_hist(items, 'hf', 10); St = est.norm_scores(est.score_all(H, model.T0, 'cos'))
for wk in (1.0, 0.5, 0.0):
    p = np.zeros(N, int); p2 = p.copy()
    for k in sorted(set(g)):
        tr = g != k; te = ~tr; w = C.cell_weights([it for it, f in zip(items, tr) if f]); w = w * np.where((g[tr] == 'ghamdi') & (y[tr] == ku), wk, 1.0)
        T = est.learn_templates(Hn[tr], y[tr], w, P[tr], model.T0, 'cos', 'bhat', 2, 0.02)[0]
        Z = St[te] + 1.5 * est.norm_scores(est.score_all(Hn[te], T, 'bhat')) + P[te][:, None, :]; a, b, sc, bs = est.decide(Z); p[te] = a; p2[te] = b
    ng = g != 'ghamdi'; its = [it for it, f in zip(items, ng) if f]; m = C.metrics(its, p[ng], p2[ng]); mall = C.metrics(items, p, p2)
    rec = lambda lab, sel: float((p[sel & (y == lab)] == lab).mean())
    print('ghamdi-kurd weight %.1f | all cba %.3f rb %.3f | non-Ghamdi cba %.3f rb %.3f top2 %.3f | non-Ghamdi kurd recall %.3f (n %d) bayati recall %.3f (n %d) | kurd->bayati %d bayati->kurd %d | ghamdi acc %.3f' % (wk, mall['cba'], mall['rb'], m['cba'], m['rb'], m['cba2'], rec(ku, ng), (ng & (y == ku)).sum(), rec(ba, ng), (ng & (y == ba)).sum(), ((p == ba) & (y == ku) & ng).sum(), ((p == ku) & (y == ba) & ng).sum(), mall['by_group']['ghamdi']))
    print('    per group kurd recall:', {k: '%.2f' % (p[(g == k) & (y == ku)] == ku).mean() for k in sorted(set(g)) if ((g == k) & (y == ku)).sum() >= 5}, '| bayati:', {k: '%.2f' % (p[(g == k) & (y == ba)] == ba).mean() for k in sorted(set(g)) if ((g == k) & (y == ba)).sum() >= 5})
