import sys, numpy as np, pickle; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est
items = C.load_all(); y = np.array([it['y'] for it in items]); N = len(items)
D = pickle.load(open('/home/claude/work/eval/p2/comp_dev.pkl', 'rb'))
Z = 1.5 * D['SLn'] + D['St'] + (0.05 * D['PA'] + 0.3 * D['PF'] - 2 * D['B'])[:, None, :]
p, p2, sc, bs = est.decide(Z)
M = C.confusion(items, p); Mn = M / M.sum(1, keepdims=True)
print('rows=true cols=pred (cell-weighted %):', [m[:4] for m in C.IDS])
for a in range(8): print('%-9s' % C.IDS[a], ' '.join('%3d' % round(100 * v) for v in Mn[a]))
ref = np.array([(it['base'].get('ref') or {}).get('c', np.nan) for it in items]); w = C.cell_weights(items)
sp = bs[np.arange(N), p] * 10; tok = np.abs(C.sdiff(sp, ref)) <= 50; ok = p == y
W = lambda v: float((v * w).sum() / w.sum())
print('tonic ok %.3f | acc given ok %.3f | acc given bad %.3f' % (W(tok), W(ok & tok) / W(tok), W(ok & ~tok) / max(W(~tok), 1e-9)))
# الخطأ حين القرار صحيح: أي الأزواج؟
import collections
c = collections.Counter((C.IDS[a], C.IDS[b]) for a, b, t in zip(y, p, tok) if a != b and t); print('errors with tonic ok:', c.most_common(8))
c = collections.Counter((C.IDS[a], C.IDS[b], int(round(C.sdiff(s, r) / 50) * 50)) for a, b, t, s, r in zip(y, p, tok, sp, ref) if a != b and not t and r == r); print('errors with tonic bad (true,pred,offset):', c.most_common(12))
pickle.dump(dict(p=p, p2=p2, sc=sc, bs=bs), open('/home/claude/work/eval/p2/dev_out.pkl', 'wb'))
