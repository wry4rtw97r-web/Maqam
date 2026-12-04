import sys, numpy as np, pickle; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est
items = C.load_all(); y = np.array([it['y'] for it in items]); g = np.array([it['group'] for it in items]); N = len(items)
O = pickle.load(open('/home/claude/work/eval/p2/dev_out.pkl', 'rb')); p, p2, sc, bs = O['p'].copy(), O['p2'].copy(), O['sc'], O['bs']
bi, ku = C.IDS.index('bayati'), C.IDS.index('kurd')
def second_deg(it, tonic_fold):
    num = den = 0.0
    for i0, d, m in it['notes']:
        r = (m - tonic_fold) % 1200
        if 50 <= r <= 210: num += d * r; den += d
    return num / den if den > 2 else np.nan
m0 = C.metrics(items, p, p2)
for thr in (115, 120):
    q = p.copy(); q2 = p2.copy(); ch = 0
    for n in range(N):
        if p[n] in (bi, ku):
            x = second_deg(items[n], bs[n, p[n]] * 10)
            if x == x:
                new = bi if x >= thr else ku
                if new != p[n]: q2[n] = p[n]; q[n] = new; ch += 1
    m = C.metrics(items, q, q2)
    print('thr', thr, 'changed', ch, 'cba %.3f -> %.3f rb %.3f -> %.3f top2 %.3f -> %.3f' % (m0['cba'], m['cba'], m0['rb'], m['rb'], m0['cba2'], m['cba2']), {k: '%.2f>%.2f' % (m0['by_group'][k], m['by_group'][k]) for k in m['by_group']})
