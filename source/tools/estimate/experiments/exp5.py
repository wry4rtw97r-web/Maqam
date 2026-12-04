import sys, numpy as np; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est
np.seterr(all='ignore')
items = C.load_all(); y = np.array([it['y'] for it in items]); N = len(items)
H = est.clip_hist(items, 'hf', 10); T = est.theo_templates(20); S = est.norm_scores(est.score_all(H, T, 'cos'))
P = est.cue_prior(items, {'cue_low': 0.15, 'cue_last': 0.15}, 30)
p, p2, sc, bs = est.decide(S, P)
ref = np.array([(it['base'].get('ref') or {}).get('c', np.nan) for it in items])
st = bs[np.arange(N), y] * 10; sp = bs[np.arange(N), p] * 10
w = C.cell_weights(items); W = lambda v: float((v * w).sum() / w.sum())
print('tonic(est under predicted) ~ ref:', W(np.abs(C.sdiff(sp, ref)) <= 50), '| tonic(best under TRUE label) ~ ref:', W(np.abs(C.sdiff(st, ref)) <= 50))
ok = p == y; tok = np.abs(C.sdiff(sp, ref)) <= 50
print('acc | tonic ok: %.3f ; acc | tonic bad: %.3f ; share tonic ok %.3f' % (W(ok & tok) / W(tok), W(ok & ~tok) / W(~tok), W(tok)))
# لو عُرف القرار (المرجعي، يعتمد على الوسم): أفضل مقام عند ذلك القرار
rb = np.round((ref % 1200) / 10).astype(int) % 120; So = S[np.arange(N), :, np.where(np.isnan(ref), 0, rb)]
print('oracle-tonic acc (same matcher): %.3f' % C.metrics(items, So.argmax(1))['cba'])
M = C.confusion(items, p); M = M / M.sum(1, keepdims=True)
print('rows=true cols=pred (cell-weighted %):', C.IDS)
for a in range(8): print('%-9s' % C.IDS[a], ' '.join('%3d' % round(100 * v) for v in M[a]))
# فرق القرار المقدَّر عن المرجعي عند الخطأ: على أي بعد؟
d = np.round(C.sdiff(sp, ref) / 50) * 50; import collections
c = collections.Counter(d[~ok & ~np.isnan(d)].astype(int).tolist()); print('tonic offset (est-ref) among errors:', sorted(c.items(), key=lambda kv: -kv[1])[:10])
