# كشف تداخل قطع الفحص الجديدة مع مقاطع القائمة (التطوير والمقفلة) بمسار الطبقة: بصمة رباعيات النغمات الثابتة ثم تحقّق بالمحاذاة الزمنية
import sys, json, numpy as np, collections; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C
E = '/home/claude/work/eval'
split = json.load(open(E + '/p2/split.json')); tr = C.load_tracks('tr')
PRE = sys.argv[1]; NF = int(sys.argv[2]); R = [json.loads(l) for l in open(E + '/p3/' + PRE + '.jsonl')]; X = np.fromfile(E + '/p3/' + PRE + '_c.f32', dtype=np.float32).reshape(len(R), NF)
def grams(c):
    notes, _ = C.stable_notes(c); q = [int(round(m / 25)) for i, d, m in notes if d >= 8]
    return set(tuple(q[i:i + 4]) for i in range(len(q) - 3) if len(set(q[i:i + 4])) >= 3)
idx = collections.defaultdict(set); G = {}
for i, (c, e, d) in tr.items():
    g = grams(c); G[i] = g
    for t in g: idx[t].add(i)
def verify(a, b):
    best = (0, 0)
    for lag in range(-len(b), len(a), 5):      # موضع a داخل b
        aa = a[max(0, lag):]; bb = b[max(0, -lag):]; n = min(len(aa), len(bb))
        if n < 300: continue
        d = aa[:n] - bb[:n]; ok = np.isfinite(d)
        if ok.sum() < 200: continue
        m = (np.abs(d[ok]) < 20).mean()
        if m > best[0]: best = (m, int(ok.sum()))
    return best
out = []
for n, r in enumerate(R):
    g = grams(X[n]); cnt = collections.Counter()
    for t in g:
        for i in idx.get(t, ()): cnt[i] += 1
    for i, k in cnt.most_common(3):
        if k >= 6 and k >= 0.3 * min(len(g), len(G[i])):
            m, ov = verify(tr[i][0], X[n])
            if m >= 0.8: out.append(dict(n=n, item=r['item'], k=r['k'], clip=i, set=split[i]['set'], group=split[i]['group'], match=round(m, 3), overlap=ov)); break
json.dump(out, open(E + '/p3/' + PRE + '_dups.json', 'w'), ensure_ascii=False)
c = collections.Counter((o['item'], o['set'], o['group']) for o in out); print(len(out), 'overlapping excerpts:', dict(c))
