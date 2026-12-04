import sys, numpy as np; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est
items = C.load_all()
def row(name, p, p2=None):
    m = C.metrics(items, p, p2); bg = m['by_group']
    print('%-46s cba %.3f rb %.3f mb %.3f mi %.3f top2 %.3f | H1 %.2f gh %.2f om %.2f af %.2f do %.2f nu %.2f ms %.2f' % (name, m['cba'], m['rb'], m['mb'], m['micro'], m.get('cba2', 0), bg['H1'], bg['ghamdi'], bg['omari'], bg['afasy'], bg['dosari'], bg['nufais'], bg['mshahat']))
    return m
bi = lambda it, k: C.IDS.index(k) if k in C.IDS else -1
row('baseline maqamFit last (forced)', [bi(it, (it['base']['runs']['whole']['q'].get('forced') or {}).get('best')) for it in items], [bi(it, (it['base']['runs']['whole']['q'].get('forced') or {}).get('second')) for it in items])
row('baseline maqamFit low (forced)', [bi(it, ((it['base']['runs']['whole'].get('qlow') or {}).get('forced') or {}).get('best')) for it in items], [bi(it, ((it['base']['runs']['whole'].get('qlow') or {}).get('forced') or {}).get('second')) for it in items])
row('baseline guessMaqam (file)', [bi(it, ((it['base']['runs']['whole'].get('f') or it['base']['runs'].get('180', {}).get('f') or {}).get('top') or [None])[0]) for it in items])
if len(sys.argv) > 1 and sys.argv[1] == 'grid':
    for kind in ('hf', 'hn'):
        for sh in (10, 20):
            H = est.clip_hist(items, kind, sh)
            for st in (20, 30, 45):
                T = est.theo_templates(st)
                for dist in ('cos', 'bhat', 'l1', 'kl'):
                    p, p2, sc, bs = est.decide(est.score_all(H, T, dist)); row('theo %s sh%d st%d %s' % (kind, sh, st, dist), p, p2)
