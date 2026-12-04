import sys, numpy as np, pickle; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est, model
np.seterr(all='ignore')
items = C.load_all(); FT = model.fold_templates(items)
p, p2, sc, bs = model.logo_scores(items, FT); m = C.metrics(items, p, p2)
print('M1 whole (LOGO): cba %.3f rb %.3f mb %.3f micro %.3f top2 cba %.3f rb %.3f' % (m['cba'], m['rb'], m['mb'], m['micro'], m['cba2'], m['rb2']), {k: round(v, 2) for k, v in m['by_group'].items()})
pickle.dump(dict(p=p, p2=p2, sc=sc, bs=bs), open('/home/claude/work/eval/p2/dev_out.pkl', 'wb'))
for L in (15, 30):
    pi = model.prefix(items, L); a, b, s, t = model.logo_scores(pi, FT); mm = C.metrics(pi, a, b)
    print('prefix %ds n=%d: cba %.3f rb %.3f top2 %.3f | H1 %.2f gh %.2f' % (L, len(pi), mm['cba'], mm['rb'], mm['cba2'], mm['by_group']['H1'], mm['by_group']['ghamdi']))
    pickle.dump(dict(ids=[it['id'] for it in pi], p=a, p2=b, sc=s, bs=t), open('/home/claude/work/eval/p2/dev_out_%d.pkl' % L, 'wb'))
