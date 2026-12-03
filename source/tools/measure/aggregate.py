# تجميع النتائج: وسيط كل درجة لكل (مصدر/مدرسة، مقام)، على الكل وعلى ما وافق قرارُه آخرَ نغمة، ومدرّج مجمَّع، وتحليل الاتجاه
import sys, json, collections, numpy as np
sys.path.insert(0, '/home/claude/work/measure')
import mlib

def load(paths):
    R = []
    for p in paths:
        for l in open(p, encoding='utf-8'):
            r = json.loads(l)
            if 'error' in r or r.get('tonic') is None: continue
            R.append(r)
    return R

def q(v, p): return float(np.percentile(v, p))

def table(R, key=lambda r: r['source'], only_agree=False, min_w=0.0):
    G = collections.defaultdict(lambda: collections.defaultdict(list)); N = collections.Counter()
    for r in R:
        if only_agree and r['info'].get('agree') is not True: continue
        g = (key(r), r['maqam']); N[g] += 1
        for k, v in r['deg'].items():
            if r['w'][k] >= min_w: G[g][int(k)].append(v)
    out = {}
    for g, d in G.items():
        out[g] = {'n': N[g], 'deg': {k: (round(float(np.median(v)), 0), round(q(v, 25), 0), round(q(v, 75), 0), len(v)) for k, v in sorted(d.items())}}
    return out

def pooled(R, maqam, key=None, sigma=7.0):
    """مدرّج مجمَّع بعد إزاحة كل تسجيل بقراره؛ يعيد القمم (سنت من القرار، قوة نسبية)."""
    h = np.zeros(mlib.NB)
    for r in R:
        if r['maqam'] != maqam or (key and not key(r)): continue
        tot = sum(d for t, d, v in r['notes'])
        for t, d, v in r['notes']:
            h[int(round(((v-r['tonic']) % 1200)/mlib.BIN)) % mlib.NB] += d/tot
    hs = mlib.smooth(h, sigma)
    return [(round(p, 0), round(v/hs.max(), 2)) for p, v in sorted(mlib.peaks(hs, min_rel=0.03, min_sep=35))], hs

def direction(R, maqam, lo, hi, key=None, gap=0.6):
    """نغمات تقع نسبتها إلى القرار بين lo و hi، مصنّفة بسياقها: صاعدة (قبلها أدنى وبعدها أعلى)، نازلة، قمة (قبلها وبعدها أدنى)، قاع."""
    C = collections.defaultdict(list)
    for r in R:
        if r['maqam'] != maqam or (key and not key(r)): continue
        ns = r['notes']
        for i, (t, d, v) in enumerate(ns):
            rel = (v-r['tonic']) % 1200
            if not (lo <= rel <= hi): continue
            pv = ns[i-1] if i > 0 and t-(ns[i-1][0]+ns[i-1][1]) <= gap else None
            nx = ns[i+1] if i+1 < len(ns) and ns[i+1][0]-(t+d) <= gap else None
            if not pv or not nx: continue
            a, b = pv[2]-v, nx[2]-v
            if abs(a) < 60 or abs(b) < 60 or abs(a) > 450 or abs(b) > 450: continue
            c = 'up' if a < 0 < b else 'down' if a > 0 > b else 'top' if a < 0 and b < 0 else 'bottom'
            C[c].append((rel, d))
    out = {}
    for c, v in C.items():
        x = np.array([a for a, _ in v]); w = np.array([b for _, b in v])
        out[c] = dict(n=len(x), median=round(float(np.median(x)), 0), q25=round(q(x, 25), 0), q75=round(q(x, 75), 0), dur=round(float(w.sum()), 1))
    return out

def show(R, key=lambda r: r['source'], title=''):
    print('##', title)
    for label, oa in (('الكل', False), ('القرار = آخر نغمة', True)):
        T = table(R, key, oa)
        print('--', label)
        for g in sorted(T):
            t = T[g]
            print(f"{g[0]:<22}{g[1]:<9} n={t['n']:<4}", '  '.join(f"{k}:{int(v[0])}[{int(v[1])}-{int(v[2])}]x{v[3]}" for k, v in t['deg'].items()))

if __name__ == '__main__':
    R = load(sys.argv[1:])
    print(len(R), 'recordings; agree:', sum(r['info'].get('agree') is True for r in R), 'disagree:', sum(r['info'].get('agree') is False for r in R))
    show(R)
    for m in mlib.SCALES:
        pk, _ = pooled(R, m)
        print(m, 'pooled', pk)
        pk, _ = pooled(R, m, key=lambda r: r['info'].get('agree') is True)
        print(m, 'pooled/agree', pk)
