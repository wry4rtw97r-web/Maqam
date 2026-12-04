#!/usr/bin/env python3
# يكشف المقاطع المكررة غير الحرفية (إعادة ترميز أو اقتطاع) بمقارنة مسار الطبقة: python3 -I tools/near_dups.py > results/near_dups.csv
# لكل زوج من القارئ نفسه: أفضل إزاحة (±٦ ث) بين أول ٤٠ ث؛ مكرر إن تطابق ≥ ٨٠٪ من الإطارات المصوّتة المشتركة ضمن ٢٠ سنتاً.
import csv, os, sys, numpy as np, collections
E = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
man = [r for r in csv.DictReader(open(os.path.join(E, 'manifest.csv'), encoding='utf-8'))]
def load(i, nmax=2000):
    p = os.path.join(E, 'cache/yin', i + '.f64')
    if not os.path.exists(p): return None
    a = np.fromfile(p); n = len(a) // 6; f = a[n:2 * n][:nmax]; c = a[2 * n:3 * n][:nmax]
    out = np.full(len(f), np.nan); m = c >= 0.75; out[m] = 1200 * np.log2(f[m] / 55); return out
by = collections.defaultdict(list)
for r in man: by[r['reciter']].append(r)
w = csv.writer(sys.stdout); w.writerow(['id_a', 'id_b', 'file_a', 'file_b', 'maqam_a', 'maqam_b', 'lag_s', 'match', 'overlap_frames'])
only = set(sys.argv[1:]) or None
for rec, rs in by.items():
    if only and not (set(r['source'] for r in rs) & only): continue
    T = {r['id']: load(r['id']) for r in rs}
    # بصمة خشنة لتقليل الأزواج: نقارن الكل إن كان العدد ≤ ٤٠٠، وإلا نكتفي بمن تقارب وسيط طبقته (±٣٠ سنتاً)
    ids = [r for r in rs if T[r['id']] is not None and np.isfinite(T[r['id']]).sum() > 200]
    med = {r['id']: np.nanmedian(T[r['id']]) for r in ids}
    for x in range(len(ids)):
        a = T[ids[x]['id']]
        for y in range(x + 1, len(ids)):
            if len(ids) > 400 and abs(med[ids[x]['id']] - med[ids[y]['id']]) > 30: continue
            b = T[ids[y]['id']]; best = (0, 0, 0)
            for lag in range(-300, 301, 3):
                aa = a[max(0, lag):]; bb = b[max(0, -lag):]; n = min(len(aa), len(bb))
                if n < 300: continue
                d = aa[:n] - bb[:n]; ok = np.isfinite(d); k = ok.sum()
                if k < 200: continue
                m = (np.abs(d[ok]) < 20).mean()
                if m > best[0]: best = (m, lag, k)
            if best[0] >= 0.8: w.writerow([ids[x]['id'], ids[y]['id'], ids[x]['file'], ids[y]['file'], ids[x]['maqam'], ids[y]['maqam'], round(best[1] * 0.02, 2), round(best[0], 3), best[2]])
