# يبني خطة القطع: ملف لكل آية. بداية ملف الآية A = بداية المقطع الذي تظهر فيه أول كلمة من A لأول مرة ناقص هامش داخل الصمت
import json, sys
M = json.load(open('truth_all.json')); MARGIN = 0.30
SEL = json.loads(sys.argv[1])   # {rid: [ayat]}
def key(w):
    p = w.split(':'); return (int(p[0]), int(p[1]), int(p[2])) if p[0].isdigit() else None
plan = []; tot = 0
for rid, ayat in SEL.items():
    m = M[rid]; S = m['segments']; W = m['truth']['words']
    first = {}  # ayah -> index of first segment where A:1 appears as first occurrence
    for i, s in enumerate(S):
        k = key(s['first_word'])
        if k is None: continue
        # كلمات المقطع
        for w in W:
            if s['start_s'] - 1e-6 <= w['start_s'] < s['end_s'] - 1e-6:
                kk = key(w['word'])
                if kk and kk[2] == 1 and kk[1] not in first: first[kk[1]] = i
    def cutpoint(i):
        if i is None or i >= len(S): return m['dur']
        if i == 0: return max(0.0, S[0]['start_s'] - MARGIN)
        gap = S[i]['start_s'] - S[i - 1]['end_s']
        return S[i]['start_s'] - min(MARGIN, max(0.0, gap) / 2)
    su = key(S[-1]['last_word'])[0]
    for a in ayat:
        t0 = cutpoint(first[a]); t1 = cutpoint(first.get(a + 1))
        tw = []
        for w in W:
            if t0 <= w['start_s'] < t1:
                kk = key(w['word']); si = next(i for i, s in enumerate(S) if s['start_s'] - 1e-6 <= w['start_s'] < s['end_s'] - 1e-6)
                tw.append([kk[1] if kk else 0, kk[2] if kk else int(w['word'].split(':')[1]), round(w['start_s'] - t0, 3), round(w['end_s'] - t0, 3), si])
        assert all(x[0] == a for x in tw), (rid, a, [x for x in tw if x[0] != a][:3])
        segs = [[round(s['start_s'] - t0, 3), round(s['end_s'] - t0, 3)] for s in S if t0 <= s['start_s'] < t1]
        seqw = [x[1] for x in tw]; rep = sum(1 for i in range(1, len(seqw)) if seqw[i] <= seqw[i - 1])
        plan.append({'rid': rid, 'key': f'{su:03d}{a:03d}', 'a': a, 't0': round(t0, 3), 't1': round(t1, 3), 'truth': tw, 'segs': segs, 'rep': rep})
        tot += t1 - t0
        print(rid, a, 'cut %.2f-%.2f (%.1f s)' % (t0, t1, t1 - t0), 'words', len(tw), 'segs', len(segs), 'repeats', rep)
print('TOTAL %.1f s = %.2f min' % (tot, tot / 60), 'files', len(plan), 'repeats', sum(p['rep'] for p in plan), 'words', sum(len(p['truth']) for p in plan))
if len(sys.argv) > 2: json.dump(plan, open(sys.argv[2], 'w'))
