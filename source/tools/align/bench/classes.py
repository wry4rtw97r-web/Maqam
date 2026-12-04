# تصنيف الوصل بين الكلمتين بحسب حكم التجويد عند الحدّ، وانحياز بداية الكلمة الثانية في كل صنف
import sys, os, json, re, numpy as np
os.chdir('/home/claude/work7'); sys.path.insert(0, '/home/claude/work7'); import fa3
B = '/home/claude/work7/bench'; LEAD = sys.argv[1] if len(sys.argv) > 1 else '0.08'
M = json.load(open(B + f'/metrics_{LEAD}.json'))['rows']; res = {f['key']: f for f in json.load(open(B + '/res.json'))}
H = 'ًٌٍَُِّْٰـٓ'
def bare(w): return ''.join(c for c in w if c not in H)
def cls(p, n):
    pb = bare(p); nb = bare(n); n0 = nb[0]
    tan = bool(re.search('[ًٌٍ][اى]?$', p)) or bool(re.search('[ًٌٍ]', p[-3:])); nun = p.endswith('نْ') or (pb.endswith('ن') and p[-1] == 'ن')
    if tan or nun:
        if n0 in 'ينمو': return 'إدغام بغنّة (ن/تنوين + ي ن م و)'
        if n0 in 'لر': return 'إدغام بلا غنّة (ن/تنوين + ل ر)'
        if n0 == 'ب': return 'إقلاب'
        if n0 in 'ءأإآهعحغخ': return 'إظهار حلقي'
        if n0 == 'ا': return 'ن/تنوين + همزة وصل'
        return 'إخفاء'
    if n0 == 'ا': return 'الثانية تبدأ بهمزة وصل (ال…)'
    if n0 in 'ءأإآ': return 'الثانية تبدأ بهمزة قطع'
    return 'غير ذلك'
G = {}
for r in M:
    if r['first'] or r['rid'] == 'minshawi-luqman': continue
    W = fa3.QT[r['key']].split(); f = res[r['key']]; P = f['seqs'][LEAD]
    j = next(i for i, x in enumerate(P) if abs(x[2] - r['ps']) < 1e-6 and x[1] == r['w']); pw = P[j - 1][1]
    c = cls(W[pw - 1], W[r['w'] - 1]); G.setdefault(c, []).append((r['es'], r['rid'], W[pw - 1] + ' ' + W[r['w'] - 1]))
print(f'LEAD={LEAD} — المجوّد، الكلمات الموصولة بما قبلها')
for c, v in sorted(G.items(), key=lambda kv: -len(kv[1])):
    e = np.array([x[0] for x in v]); a = np.abs(e)
    print(f'  {c}: n={len(e)} انحياز وسيط={np.median(e):+.3f} وسيط|خ|={np.median(a):.3f} م90={np.percentile(a,90):.3f} >0.2:{(a>0.2).mean()*100:.0f}%  [عبد الباسط {np.median([x[0] for x in v if x[1].startswith("abd")] or [np.nan]):+.3f} n={sum(x[1].startswith("abd") for x in v)} | الحصري {np.median([x[0] for x in v if x[1].startswith("hus")] or [np.nan]):+.3f} n={sum(x[1].startswith("hus") for x in v)}]')
    if '-v' in sys.argv and len(e) < 40: print('      ', ' ؛ '.join(f'{x[2]} {x[0]:+.2f}' for x in v))
