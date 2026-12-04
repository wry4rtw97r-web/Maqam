# مقارنة بدايات الكلمات بين مصدرين (آخر نطق لكل كلمة، وتُستثنى أول كلمة في الملف)
import json, sys, numpy as np
texts = json.load(open('texts.json'))
def load(n):
    if n in ('qa', 'qul'):
        d = json.load(open(f'out/{n}.json')); return {rc: {k: [[int(k[3:]), e[0], e[1], e[2]] for e in v] for k, v in d[rc].items()} for rc in d}
    if n == 'enver':
        import gzip; j = json.load(gzip.open('research/enver/letter_timing_abdulbasit_mujawwad.json.gz')); out = {}
        for k in texts:
            key = f'{int(k[:3])}:{int(k[3:])}'; ws = {}
            for c in j.get(key, []): w = c['wordIdx'] + 1; ws.setdefault(w, [1e9, 0]); ws[w][0] = min(ws[w][0], c['start'] / 1000); ws[w][1] = max(ws[w][1], c['end'] / 1000)
            out[k] = [[int(k[3:]), w, v[0], v[1]] for w, v in sorted(ws.items())]
        return {'basit': out}
    d = json.load(open(f'out/{n}.json')); return {rc: {k: v['seq'] for k, v in d[rc].items()} for rc in d}
def starts(seq, a, last=True):
    m = {}
    for i, e in enumerate(seq):
        if e[0] == a and i > 0: m[e[1]] = e[2]
    if seq and seq[0][0] == a and seq[0][1] in m and sum(1 for e in seq if e[0] == a and e[1] == seq[0][1]) == 1: pass
    return m
def cmp(A, B, na, nb, skip=()):
    for rc in A:
        if rc not in B: continue
        D = []; W = []
        for k in A[rc]:
            if k not in B[rc] or (rc, k) in skip: continue
            a = int(k[3:]); x = starts(A[rc][k], a); y = starts(B[rc][k], a)
            for w in x:
                if w in y: D.append(x[w] - y[w]); W.append((abs(x[w] - y[w]), k, w))
        D = np.array(D); ad = np.abs(D); W.sort(reverse=True)
        print(f"{na}−{nb} {rc:9s} n={len(D)} وسيط|فرق|={np.median(ad):.3f} متوسط={ad.mean():.3f} ٩٠٪={np.percentile(ad, 90):.3f} >٠٫٣={100*(ad>0.3).mean():.0f}٪ >٠٫٥={100*(ad>0.5).mean():.0f}٪ انحياز(وسيط)={np.median(D):+.3f} أسوأ={[(round(d,2),k,w) for d,k,w in W[:6]]}")
if __name__ == '__main__':
    na, nb = sys.argv[1], sys.argv[2]; cmp(load(na), load(nb), na, nb)
