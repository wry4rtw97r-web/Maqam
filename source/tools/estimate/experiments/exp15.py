import sys, numpy as np, pickle; sys.path.insert(0, '/home/claude/work/eval/p2')
import outlib as O, common as C
R = O.load('/home/claude/work/eval/p2/out_dev_*.jsonl'); t = O.table(R, 'whole'); m = O.metrics(t)
print('JS whole dev LOGO: cba %.3f rb %.3f mb %.3f micro %.3f top2 %.3f/%.3f' % (m['cba'], m['rb'], m['mb'], m['micro'], m['cba2'], m['rb2']), {k: round(v[0], 2) for k, v in m['by_group'].items()})
items = C.load_all(); D = pickle.load(open('/home/claude/work/eval/p2/dev_out.pkl', 'rb')); pj = dict(zip(t['ids'], t['p'])); mj = dict(zip(t['ids'], t['margin']))
srt = np.sort(D['sc'], axis=1)[:, ::-1]; mgp = srt[:, 0] - srt[:, 1]
same = np.array([pj[it['id']] == D['p'][i] for i, it in enumerate(items)]); dm = np.array([mj[it['id']] - mgp[i] for i, it in enumerate(items)])
print('parity JS vs Python: same top-1 %.4f ; |margin diff| median %.4f p95 %.4f ; disagreements have python margin median %.3f' % (same.mean(), np.median(np.abs(dm)), np.percentile(np.abs(dm), 95), np.median(mgp[~same]) if (~same).any() else 0))
for L in ('8', '15', '30', '60'):
    tt = O.table(R, L); mm = O.metrics(tt); print('prefix %ss n=%d: cba %.3f rb %.3f top2 %.3f | H1 %.2f' % (L, mm['n'], mm['cba'], mm['rb'], mm['cba2'], mm['by_group'].get('H1', (0, 0))[0]))
