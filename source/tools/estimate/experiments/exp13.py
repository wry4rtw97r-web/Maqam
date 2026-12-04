import sys, numpy as np, pickle; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est, model
items = C.load_all(); O = pickle.load(open('/home/claude/work/eval/p2/dev_out.pkl', 'rb')); p, p2, sc, bs = O['p'], O['p2'], O['sc'], O['bs']
y = np.array([it['y'] for it in items]); g = np.array([it['group'] for it in items]); w = C.cell_weights(items); N = len(items)
ok = (p == y).astype(float); srt = np.sort(sc, axis=1)[:, ::-1]; margin = srt[:, 0] - srt[:, 1]; m3 = srt[:, 0] - srt[:, 2]; top = srt[:, 0]
nv = np.array([it['nv'] for it in items]) * 0.02; low = np.array([it['low'] for it in items])
last = np.array([it['cue_last'] if it['cue_last'] is not None else np.nan for it in items]); agree = (np.abs(C.sdiff(bs[np.arange(N), p] * 10, last)) <= 50)
def auc(x, ok, w):
    o = np.argsort(x); x, ok, w = x[o], ok[o], w[o]; cw = np.cumsum(w * (1 - ok)); return float((w * ok * cw).sum() / ((w * ok).sum() * (w * (1 - ok)).sum()))
for name, x in (('margin', margin), ('margin13', m3), ('top', top), ('voiced_s', nv), ('margin+0.1*agree', margin + 0.1 * agree), ('margin+0.2*agree', margin + 0.2 * agree), ('margin*min(1,nv/15)', margin * np.minimum(1, nv / 15))):
    print('AUC %-22s %.3f' % (name, auc(x, ok, w)))
print('low-confidence drawing: n %d acc %.2f ; others acc %.2f' % (low.sum(), (ok * w)[low].sum() / w[low].sum(), (ok * w)[~low].sum() / w[~low].sum()))
print('margin quantiles', np.round(np.quantile(margin, [0.1, 0.25, 0.5, 0.75, 0.9]), 3))
print('thr | share(cell-w) share(micro) | acc(cell-w) acc(reciter-bal) | per group acc (n shown)')
for thr in (0.0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5):
    s = margin >= thr
    rb = np.mean([ok[s & (g == k)].mean() for k in sorted(set(g)) if (s & (g == k)).sum() >= 5])
    print('%.2f | %.2f %.2f | %.3f %.3f |' % (thr, w[s].sum() / w.sum(), s.mean(), (ok * w)[s].sum() / w[s].sum(), rb), ' '.join('%s %.2f(%d)' % (k[:4], ok[s & (g == k)].mean() if (s & (g == k)).any() else 0, (s & (g == k)).sum()) for k in sorted(set(g))))
print('bins: margin range | share | acc top1 | acc top2 (cell-weighted)')
ok2 = ((p == y) | (p2 == y)).astype(float); ed = [0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 9]
for a, b in zip(ed[:-1], ed[1:]):
    s = (margin >= a) & (margin < b); print('[%.2f,%.2f) %.2f %.3f %.3f' % (a, b, w[s].sum() / w.sum(), (ok * w)[s].sum() / w[s].sum(), (ok2 * w)[s].sum() / w[s].sum()))
