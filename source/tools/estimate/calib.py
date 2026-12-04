# معايرة الثقة: P(صواب الأول) = σ(b0 + bm·الفارق + bv·ln(مدة الصوت بالثواني))، من مخرجات ترك-القارئ-خارجاً على أطوال ٨ و١٥ و٣٠ ث والكامل
import sys, os, numpy as np, json; sys.path.insert(0, '/home/claude/work/eval/p2')
import outlib as O
from sklearn.linear_model import LogisticRegression
CAP = 25.0; SCAP = 700.0
def pool(R, keys=('8', '15', '30', 'whole')):   # الأطوال التي بُنيت عليها الثوابت المشحونة (لا تُغيَّر إلا مع إعادة التقييم)
    X = []; ok = []; w = []; g = []; L = []; ok2 = []
    for k in keys:
        t = O.table(R, k); s = ~t['low'] & (t['p'] >= 0); ww = O.cellw(t['y'][s], t['g'][s])
        X.append(np.c_[t['margin'][s], np.log(np.clip(t['voiced'][s], 1, CAP))]); ok.append(t['p'][s] == t['y'][s]); ok2.append((t['p'][s] == t['y'][s]) | (t['p2'][s] == t['y'][s])); w.append(ww / ww.sum()); g.append(t['g'][s]); L += [k] * int(s.sum())
    return np.vstack(X), np.concatenate(ok), np.concatenate(w), np.concatenate(g), np.array(L), np.concatenate(ok2)
def fit(X, ok, w):
    m = LogisticRegression(C=1e6, max_iter=1000).fit(X, ok, sample_weight=w * len(w)); return (float(m.intercept_[0]),) + tuple(float(v) for v in m.coef_[0])
def prob(c, X): return 1 / (1 + np.exp(-(c[0] + X @ np.array(c[1:]))))
if __name__ == '__main__':
    R = O.load('/home/claude/work/eval/p2/out_dev_*.jsonl'); X, ok, w, g, L, ok2 = pool(R)
    c = fit(X, ok, w); print('coef (all dev):', [round(v, 3) for v in c])
    # تحقق: معايرة تُبنى بلا المجموعة المختبَرة
    P = np.zeros(len(ok))
    for k in sorted(set(g)): P[g == k] = prob(fit(X[g != k], ok[g != k], w[g != k]), X[g == k])
    print('reliability (held-out groups): bin | share | predicted | actual top1 | actual top2')
    ed = [0, 0.3, 0.5, 0.65, 0.75, 0.85, 0.92, 1.01]
    for a, b in zip(ed[:-1], ed[1:]):
        s = (P >= a) & (P < b); print('[%.2f,%.2f) %.2f %.3f %.3f %.3f' % (a, b, w[s].sum() / w.sum(), (P * w)[s].sum() / w[s].sum(), (ok * w)[s].sum() / w[s].sum(), (ok2 * w)[s].sum() / w[s].sum()))
    print('threshold on p: for each length -> share shown (cell-w), accuracy among shown, [H1: share, acc]')
    for thr in (0.65, 0.7, 0.75, 0.8, 0.9):
        out = []
        for k in ('8', '15', '30', 'whole'):
            s = L == k; sh = s & (P >= thr); h = sh & (g == 'H1'); hh = s & (g == 'H1')
            out.append('%s: %.2f %.3f [%.2f %.2f]' % (k, w[sh].sum() / w[s].sum(), (ok * w)[sh].sum() / max(w[sh].sum(), 1e-9), h.sum() / max(hh.sum(), 1), ok[h].mean() if h.any() else 0))
        print('p>=%.2f | ' % thr + ' | '.join(out))
    vs = np.exp(X[:, 1])
    for a_, b_ in ((0, 3), (3, 5), (5, 8), (8, 15), (15, 99)):
        q = (vs >= a_) & (vs < b_); sh = q & (P >= 0.75); print('voiced %d-%d s: share shown %.3f acc shown %.3f (n %d) | forced acc %.3f' % (a_, b_, w[sh].sum() / max(w[q].sum(), 1e-9), (ok * w)[sh].sum() / max(w[sh].sum(), 1e-9), sh.sum(), (ok * w)[q].sum() / max(w[q].sum(), 1e-9)))
    SHIPPED = (-3.071, 4.453, 0.925)      # EST.CAL في source/src/contour.js
    same = all(abs(round(x, 3) - y) < 1e-9 for x, y in zip(c, SHIPPED)); print('reproduces shipped constants:', same, [round(x, 3) for x in c], 'vs', SHIPPED)
    if '--write' in sys.argv:             # لا يُكتب فوق calib.json إلا بطلب صريح
        json.dump({'b0': c[0], 'bm': c[1], 'bv': c[2], 'cap': CAP}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'calib.json'), 'w')); print('calib.json written')
    sys.exit(0 if same else 1)
