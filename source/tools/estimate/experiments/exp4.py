import sys, numpy as np, itertools; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est, est2
np.seterr(all='ignore')
items = C.load_all(); res = []; y = np.array([it['y'] for it in items]); g = np.array([it['group'] for it in items])
def add(name, p, p2=None):
    m = C.metrics(items, p, p2); res.append((m['cba'], name, m))
# محاذاة ابتدائية مطويّة بالقوالب النظرية + الإشارات، تحت الوسم الصحيح
Hf = est.clip_hist(items, 'hf', 10); Pf = est.cue_prior(items, {'cue_low': 0.15, 'cue_last': 0.15}, 30)
Sf = est.norm_scores(est.score_all(Hf, est.theo_templates(20), 'cos')) + Pf[:, None, :]
s0 = Sf[np.arange(len(items)), y].argmax(1); t0 = est2.init_tonic(items, s0)
for kind, sg in (('hf', 10), ('hn', 10), ('hf', 20)):
    H = est2.abs_hist(items, kind, sg)
    for dist, fl in (('bhat', 0), ('kl', 1e-3), ('kl', 1e-2)):
        for cues in ({}, {'cue_low': 0.05}, {'cue_last': 0.05}, {'cue_low': 0.05, 'cue_last': 0.05}):
            P = est2.cue_prior_abs(items, cues, 40) if cues else np.zeros((len(items), est2.NA))
            if dist == 'kl': P = P * 10       # مقياس درجات kl أكبر
            p = np.zeros(len(items), int); p2 = p.copy()
            for k in sorted(set(g)):
                tr = g != k; te = ~tr; w = C.cell_weights([it for it, f in zip(items, tr) if f])
                T, _ = est2.learn(H[tr], y[tr], w, t0[tr], dist, 2, fl)
                a, b, sc, bt = est2.decide(est2.score(H[te], T, dist, fl), P[te]); p[te] = a; p2[te] = b
            add('unfolded %s sg%d %s fl%g cues %s' % (kind, sg, dist, fl, ','.join('%s=%.2f' % (a[4:], b) for a, b in cues.items())), p, p2)
res.sort(key=lambda r: -r[0])
for cba, name, m in res[:10]:
    bg = m['by_group']; print('%-50s cba %.3f rb %.3f mb %.3f top2 %.3f | H1 %.2f gh %.2f om %.2f af %.2f do %.2f nu %.2f ms %.2f eg %.2f gu %.2f' % (name, cba, m['rb'], m['mb'], m['cba2'], bg['H1'], bg['ghamdi'], bg['omari'], bg['afasy'], bg['dosari'], bg['nufais'], bg['mshahat'], bg['egypt_misc'], bg['gulf_misc']))
