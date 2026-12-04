# جدول الموثوقية بحسب نطاق p عند صوت ≥ ٢٥ ث (المقطع الكامل): التطوير (ترك-القارئ-خارجاً) والمقفلة (قُيّمت سابقاً؛ قراءة فقط)
import sys, json, numpy as np; sys.path.insert(0, '/home/claude/work/eval/p2')
import outlib as O
cal = json.load(open('/home/claude/work/eval/p2/calib.json')); prob = lambda mg, vo: 1 / (1 + np.exp(-(cal['b0'] + cal['bm'] * mg + cal['bv'] * np.log(np.clip(vo, 1, cal['cap'])))))
for name, pat in (('dev LOGO', '/home/claude/work/eval/p2/out_dev_*.jsonl'), ('locked', '/home/claude/work/eval/p2/v1/out_test.jsonl')):
    t = O.table(O.load(pat), 'whole'); P = prob(t['margin'], t['voiced']); ok = t['p'] == t['y']; ok2 = ok | (t['p2'] == t['y']); g = t['g']; base = (t['voiced'] >= 25) & (t['p'] >= 0) & ~t['low']
    print('==', name, 'n', len(ok), 'voiced>=25 & drawing ok:', int(base.sum()))
    for a, b in ((0.9, 1.01), (0.75, 0.9), (0.5, 0.75), (0, 0.5), (0, 0.9)):
        s = base & (P >= a) & (P < b); gs = [k for k in sorted(set(g)) if (s & (g == k)).sum() >= 5]
        print('  p[%.2f,%.2f) n %4d | raw top1 %.3f top2 %.3f | reciter-mean top1 %.3f top2 %.3f |' % (a, b, s.sum(), ok[s].mean(), ok2[s].mean(), np.mean([ok[s & (g == k)].mean() for k in gs]), np.mean([ok2[s & (g == k)].mean() for k in gs])), ' '.join('%s %d/%d' % (k[:5], ok[s & (g == k)].sum(), (s & (g == k)).sum()) for k in sorted(set(g)) if (s & (g == k)).any()))
    s = (t['voiced'] < 25) & (t['p'] >= 0); print('  voiced<25: n %d top1 %.3f top2 %.3f' % (s.sum(), ok[s].mean(), ok2[s].mean()))
