import sys, numpy as np, itertools; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est
np.seterr(all='ignore')
items = C.load_all(); y = np.array([it['y'] for it in items]); N = len(items); res = []
H = est.clip_hist(items, 'hf', 10); S = est.norm_scores(est.score_all(H, est.theo_templates(20), 'cos'))
ref = np.array([(it['base'].get('ref') or {}).get('c', np.nan) for it in items]); w = C.cell_weights(items)
PL = est.cue_prior(items, {'cue_low': 1.0}, 30); PA = est.cue_prior(items, {'cue_last': 1.0}, 30)
for rec in (0.0, 1.0):
    PF = C.fin_hist(items, 20, rec)
    for wl, wa, wf in itertools.product((0, 0.1, 0.2), (0, 0.1, 0.2), (0, 0.1, 0.2, 0.4)):
        if rec and not wf: continue
        p, p2, sc, bs = est.decide(S, wl * PL + wa * PA + wf * PF); m = C.metrics(items, p, p2)
        tok = float(((np.abs(C.sdiff(bs[np.arange(N), p] * 10, ref)) <= 50) * w).sum() / w.sum())
        res.append((m['cba'], 'low %.1f last %.1f fin %.1f rec %g' % (wl, wa, wf, rec), m, tok))
res.sort(key=lambda r: -r[0])
for cba, name, m, tok in res[:8]:
    bg = m['by_group']; print('%-34s cba %.3f rb %.3f top2 %.3f tonic_ok %.3f | H1 %.2f gh %.2f om %.2f af %.2f do %.2f nu %.2f ms %.2f eg %.2f gu %.2f' % (name, cba, m['rb'], m['cba2'], tok, bg['H1'], bg['ghamdi'], bg['omari'], bg['afasy'], bg['dosari'], bg['nufais'], bg['mshahat'], bg['egypt_misc'], bg['gulf_misc']))
