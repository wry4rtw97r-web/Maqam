import sys, numpy as np, itertools; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est
np.seterr(all='ignore')
items = C.load_all(); res = []
def add(name, p, p2=None):
    m = C.metrics(items, p, p2); res.append((m['cba'], name, m))
T0 = est.theo_templates(20)
for kind, sh in (('hf', 10), ('hf', 20), ('hn', 10)):
    H = est.clip_hist(items, kind, sh)
    for wl, wa in ((0.15, 0.15), (0.3, 0.15), (0.15, 0.0)):
        P = est.cue_prior(items, {'cue_low': wl, 'cue_last': wa}, 30)
        for dist, floor in (('cos', 0), ('bhat', 0.02), ('kl', 0.05), ('l1', 0)):
            fit = lambda Htr, ytr, w, Ptr: est.learn_templates(Htr, ytr, w, Ptr, T0, 'cos', dist, 2, floor)[0]
            pred = lambda T, Hte, Pte: est.decide(est.norm_scores(est.score_all(Hte, T, dist)), Pte)
            p, p2, SC, BS = est.logo(items, H, P, fit, pred); add('learned %s sh%d %s | low %.2f last %.2f' % (kind, sh, dist, wl, wa), p, p2)
res.sort(key=lambda r: -r[0])
for cba, name, m in res[:10]:
    bg = m['by_group']; print('%-44s cba %.3f rb %.3f mb %.3f top2 %.3f | H1 %.2f gh %.2f om %.2f af %.2f do %.2f nu %.2f ms %.2f eg %.2f gu %.2f' % (name, cba, m['rb'], m['mb'], m['cba2'], bg['H1'], bg['ghamdi'], bg['omari'], bg['afasy'], bg['dosari'], bg['nufais'], bg['mshahat'], bg['egypt_misc'], bg['gulf_misc']))
