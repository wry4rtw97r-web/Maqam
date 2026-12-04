import sys, numpy as np, itertools; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est
np.seterr(all='ignore')
items = C.load_all(); y = np.array([it['y'] for it in items]); g = np.array([it['group'] for it in items]); N = len(items); res = []
H = est.clip_hist(items, 'hf', 10); Hn = est.clip_hist(items, 'hn', 10); T0 = est.theo_templates(20)
St = est.norm_scores(est.score_all(H, T0, 'cos'))
PL = est.cue_prior(items, {'cue_low': 1.0}, 30); PA = est.cue_prior(items, {'cue_last': 1.0}, 30); PF = C.fin_hist(items, 20, 0)
# كتلة ما تحت القرار: لكل إزاحة مطويّة s، القرار المطلق = أقرب أوكتاف إلى أخفض نغمة يكثر منها؛ نسبة الإطارات الأخفض منه بأكثر من ٢٥٠ سنتاً
def below(items, thr=250):
    B = np.zeros((len(items), 120))
    for n, it in enumerate(items):
        v = it['c'][np.isfinite(it['c'])]
        if not len(v): continue
        v = np.sort(v); ref = it['cue_low'] if it['cue_low'] is not None else np.percentile(v, 10)
        s = np.arange(120) * 10.0; t = s + 1200 * np.round((ref - s) / 1200); B[n] = np.searchsorted(v, t - thr) / len(v)
    return B
B = below(items)
# قوالب مطويّة متعلَّمة (ترك قارئ خارجاً) تُحاذى بالنظرية + الإشارات
P0 = 0.2 * PL + 0.1 * PA + 0.2 * PF
SL = {}
for kind, HH in (('hf', H), ('hn', Hn)):
    for dist, fl in (('kl', 0.05), ('bhat', 0.02)):
        S = np.zeros((N, 8, 120))
        for k in sorted(set(g)):
            tr = g != k; te = ~tr; w = C.cell_weights([it for it, f in zip(items, tr) if f])
            T, _ = est.learn_templates(HH[tr], y[tr], w, P0[tr], T0, 'cos', dist, 2, fl); S[te] = est.score_all(HH[te], T, dist)
        SL[(kind, dist)] = est.norm_scores(S)
def run(name, Z):
    p, p2, sc, bs = est.decide(Z); m = C.metrics(items, p, p2); res.append((m['cba'], name, m))
for wb in (0, 0.5, 1.0, 2.0):
    run('theo + cues + below %.1f' % wb, St + (P0 - wb * B)[:, None, :])
for key, S in SL.items():
    for a in (0.0, 0.5, 1.0):
        for wb in (0, 1.0):
            for cs in (0.5, 1.0, 1.5):
                run('learn %s %s + %.1f theo + %.1f*cues + below %.1f' % (key[0], key[1], a, cs, wb), S + a * St + (cs * P0 - wb * B)[:, None, :])
res.sort(key=lambda r: -r[0])
for cba, name, m in res[:10] + [r for r in res if r[1].startswith('theo')]:
    bg = m['by_group']; print('%-52s cba %.3f rb %.3f top2 %.3f | H1 %.2f gh %.2f om %.2f af %.2f do %.2f nu %.2f ms %.2f eg %.2f gu %.2f' % (name, cba, m['rb'], m['cba2'], bg['H1'], bg['ghamdi'], bg['omari'], bg['afasy'], bg['dosari'], bg['nufais'], bg['mshahat'], bg['egypt_misc'], bg['gulf_misc']))
