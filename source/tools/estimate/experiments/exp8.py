import sys, numpy as np, itertools, pickle; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, est
np.seterr(all='ignore')
items = C.load_all(); y = np.array([it['y'] for it in items]); g = np.array([it['group'] for it in items]); N = len(items)
below = est.below
H = est.clip_hist(items, 'hf', 10); Hn = est.clip_hist(items, 'hn', 10); T0 = est.theo_templates(20)
St = est.norm_scores(est.score_all(H, T0, 'cos')); Stn = est.norm_scores(est.score_all(Hn, T0, 'cos'))
PL = est.cue_prior(items, {'cue_low': 1.0}, 30); PA = est.cue_prior(items, {'cue_last': 1.0}, 30); PF = C.fin_hist(items, 20, 0); B = below(items)
P0 = 0.2 * PL + 0.1 * PA + 0.2 * PF - 1.0 * B
S = np.zeros((N, 8, 120))
for k in sorted(set(g)):
    tr = g != k; te = ~tr; w = C.cell_weights([it for it, f in zip(items, tr) if f])
    T, _ = est.learn_templates(Hn[tr], y[tr], w, P0[tr], T0, 'cos', 'bhat', 2, 0.02); S[te] = est.score_all(Hn[te], T, 'bhat')
SLn = est.norm_scores(S)
pickle.dump(dict(St=St.astype(np.float32), Stn=Stn.astype(np.float32), SLn=SLn.astype(np.float32), PL=PL, PA=PA, PF=PF, B=B), open('/home/claude/work/eval/p2/comp_dev.pkl', 'wb'))
def ev(wv):
    a, al, wl, wa, wf, wb, an = wv
    Z = al * SLn + a * St + an * Stn + (wl * PL + wa * PA + wf * PF - wb * B)[:, None, :]
    p, p2, sc, bs = est.decide(Z); return C.metrics(items, p, p2)
wv = [1.0, 1.0, 0.1, 0.05, 0.1, 0.5, 0.0]; grids = [(0, 0.5, 1.0, 1.5), (0, 0.5, 1.0, 1.5, 2.0), (0, 0.05, 0.1, 0.2, 0.3), (0, 0.05, 0.1, 0.2), (0, 0.05, 0.1, 0.2, 0.3), (0, 0.5, 1, 2, 3), (0, 0.5, 1.0)]
best = ev(wv)['cba']
for rnd in range(3):
    for i, gr in enumerate(grids):
        for v in gr:
            w2 = list(wv); w2[i] = v; c = ev(w2)['cba']
            if c > best + 1e-4: best = c; wv = w2
    print('round', rnd, wv, round(best, 4))
m = ev(wv); print('FINAL', wv, {k: round(v, 3) for k, v in m.items() if k != 'by_group'}, {k: round(v, 2) for k, v in m['by_group'].items()})
for name, w2 in (('no learned', [wv[0] or 1.0, 0] + wv[2:6] + [0]), ('no theo', [0, wv[1]] + wv[2:6] + [0]), ('no cues', wv[:2] + [0, 0, 0, 0, wv[6]]), ('no last', wv[:3] + [0] + wv[4:]), ('no fin', wv[:4] + [0] + wv[5:]), ('no low', wv[:2] + [0] + wv[3:]), ('no below', wv[:5] + [0] + wv[6:])):
    m = ev(w2); print('ablate %-11s cba %.3f rb %.3f top2 %.3f H1 %.2f' % (name, m['cba'], m['rb'], m['cba2'], m['by_group']['H1']))
