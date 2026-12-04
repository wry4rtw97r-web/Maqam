import sys, numpy as np, pickle; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est
np.seterr(all='ignore')
items = C.load_all(); y = np.array([it['y'] for it in items]); g = np.array([it['group'] for it in items]); N = len(items)
D = pickle.load(open('/home/claude/work/eval/p2/comp_dev.pkl', 'rb')); O = pickle.load(open('/home/claude/work/eval/p2/dev_out.pkl', 'rb'))
P = (0.05 * D['PA'] + 0.3 * D['PF'] - 2 * D['B']); T0 = est.theo_templates(20)
# (أ) تنعيم أدقّ للقوالب المتعلَّمة
for sh in (5, 15):
    Hn = est.clip_hist(items, 'hn', sh); S = np.zeros((N, 8, 120))
    for k in sorted(set(g)):
        tr = g != k; te = ~tr; w = C.cell_weights([it for it, f in zip(items, tr) if f])
        T, _ = est.learn_templates(Hn[tr], y[tr], w, P[tr], T0, 'cos', 'bhat', 2, 0.02); S[te] = est.score_all(Hn[te], T, 'bhat')
    p, p2, sc, bs = est.decide(1.5 * est.norm_scores(S) + D['St'] + P[:, None, :]); m = C.metrics(items, p, p2); print('learned sh%d: cba %.3f rb %.3f top2 %.3f' % (sh, m['cba'], m['rb'], m['cba2']))
# (ب) مميِّز البياتي/الكرد: موضع الدرجة الثانية (متوسط موزون لوسيط النغمات الثابتة بين ٥٠ و٢١٠ سنتات فوق القرار المقدَّر)
p, bs = O['p'], O['bs']
def second_deg(it, tonic_fold):
    num = den = 0.0
    for i0, d, m in it['notes']:
        r = (m - tonic_fold) % 1200
        if 50 <= r <= 210: num += d * r; den += d
    return num / den if den > 2 else np.nan
bi, ku = C.IDS.index('bayati'), C.IDS.index('kurd')
sel = [n for n in range(N) if p[n] in (bi, ku) and y[n] in (bi, ku)]
x = np.array([second_deg(items[n], bs[n, p[n]] * 10) for n in sel]); yy = np.array([y[n] == bi for n in sel]); gg = g[sel]; ww = C.cell_weights([items[n] for n in sel])
print('bayati/kurd n', len(sel), 'nan', int(np.isnan(x).sum()), '| median 2nd: bayati %.0f kurd %.0f' % (np.nanmedian(x[yy]), np.nanmedian(x[~yy])))
cur = float((((np.array([p[n] for n in sel]) == bi) == yy) * ww).sum() / ww.sum())
for thr in (110, 115, 120, 125, 130, 135):
    pr = np.where(np.isnan(x), np.array([p[n] for n in sel]) == bi, x >= thr); acc = float(((pr == yy) * ww).sum() / ww.sum())
    print('  thr %d: pair acc %.3f (current %.3f) by group:' % (thr, acc, cur), {k: round(float((pr == yy)[gg == k].mean()), 2) for k in sorted(set(gg))})
