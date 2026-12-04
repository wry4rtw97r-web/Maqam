import sys, numpy as np, itertools; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est
items = C.load_all()
res = []
def add(name, p, p2=None):
    m = C.metrics(items, p, p2); res.append((m['cba'], name, m))
for kind, sh, st, dist in [('hf', 10, 20, 'cos'), ('hf', 20, 20, 'cos'), ('hn', 10, 20, 'bhat'), ('hf', 10, 30, 'l1')]:
    H = est.clip_hist(items, kind, sh); S = est.score_all(H, est.theo_templates(st), dist)
    S = np.nan_to_num(S, nan=-9); rng = S.max((1, 2), keepdims=True) - np.median(S, axis=(1, 2), keepdims=True); Sn = S / np.maximum(rng, 1e-9)   # تطبيع المدى لكل مقطع كي تتشابه أوزان الأولوية بين المسافات
    for wl, wa, sg in itertools.product((0, 0.15, 0.3, 0.6, 1.0), (0, 0.15, 0.3), (30, 60)):
        if wl == 0 and wa == 0 and sg == 60: continue
        P = est.cue_prior(items, {'cue_low': wl, 'cue_last': wa}, sg); p, p2, sc, bs = est.decide(Sn, P); add('theo %s sh%d st%d %s | low %.2f last %.2f sg%d' % (kind, sh, st, dist, wl, wa, sg), p, p2)
res.sort(key=lambda r: -r[0])
for cba, name, m in res[:12]:
    bg = m['by_group']; print('%-52s cba %.3f rb %.3f mb %.3f top2 %.3f | H1 %.2f gh %.2f om %.2f af %.2f do %.2f nu %.2f ms %.2f' % (name, cba, m['rb'], m['mb'], m['cba2'], bg['H1'], bg['ghamdi'], bg['omari'], bg['afasy'], bg['dosari'], bg['nufais'], bg['mshahat']))
