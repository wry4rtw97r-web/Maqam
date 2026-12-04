import sys, numpy as np, pickle; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, model
items = C.load_all(); by = {it['id']: it for it in items}
for L in (15, 30):
    O = pickle.load(open('/home/claude/work/eval/p2/dev_out_%d.pkl' % L, 'rb')); its = [by[i] for i in O['ids']]
    y = np.array([it['y'] for it in its]); g = np.array([it['group'] for it in its]); w = C.cell_weights(its); ok = (O['p'] == y).astype(float); ok2 = ((O['p'] == y) | (O['p2'] == y)).astype(float)
    srt = np.sort(O['sc'], axis=1)[:, ::-1]; mg = srt[:, 0] - srt[:, 1]
    print('prefix %d s:' % L, ' | '.join('thr %.2f share %.2f acc %.3f H1 %.2f(%d)' % (t, w[mg >= t].sum() / w.sum(), (ok * w)[mg >= t].sum() / w[mg >= t].sum(), ok[(mg >= t) & (g == 'H1')].mean(), ((mg >= t) & (g == 'H1')).sum()) for t in (0.15, 0.2, 0.3, 0.4)))
    ed = [0, 0.1, 0.2, 0.4, 9]; print('   bins top1/top2:', ' '.join('[%.1f,%.1f) %.2f/%.2f' % (a, b, (ok * w)[(mg >= a) & (mg < b)].sum() / w[(mg >= a) & (mg < b)].sum(), (ok2 * w)[(mg >= a) & (mg < b)].sum() / w[(mg >= a) & (mg < b)].sum()) for a, b in zip(ed[:-1], ed[1:])))
