# يشغّل المحاذي (fa3.align_core + bounds) على كل ملف ويقارن بالحقيقة. المخرجات: res.json (لكل ملف: تتابع متنبَّأ + تفاصيل)
import sys, os, json, numpy as np
B = '/home/claude/work7/bench'; os.chdir('/home/claude/work7'); sys.path.insert(0, '/home/claude/work7')
import fa3
plan = json.load(open(B + '/plan.json')); RUNS = json.load(open(B + '/runs.json')); LEADS = [0.05]
res = []
for p in plan:
    rid, k = p['rid'], p['key']; su, a = k[:3], int(k[3:]); fk = f'{rid}_{k}'
    ctx = [f'{su}{b:03d}' for b in range(max(1, a - 3), a)]
    if a == 1 and su != '001': ctx = ['BASM']
    units = []; tag = []
    for c in ctx:
        for i, t in enumerate(fa3.toks('001001' if c == 'BASM' else c)): units.append(t); tag.append((0 if c == 'BASM' else int(c[3:]), i + 1))
    cf = len(units)
    for i, t in enumerate(fa3.toks(k)): units.append(t); tag.append((a, i + 1))
    R = np.load(f'{B}/em/rab/{fk}.npy'); J = np.load(f'{B}/em/jg/{fk}.npy'); rr = RUNS[fk]
    V2, tail, ph, info = fa3.align_core(R, J, rr['runs'], rr['dur'], units, tag, cf, a)
    seqs = {str(ld): fa3.bounds(V2, tail, ph, rr['t1'], lead=ld, cls=fa3.classes(V2, su)) for ld in LEADS}
    res.append({'rid': rid, 'key': k, 'a': a, 'dur': rr['dur'], 'vis': V2, 'tail': [round(min(tail), 2), round(max(tail), 2)] if tail else None, 'ph': ph, 'info': info, 'seqs': seqs, 'truth': p['truth'], 'segs': p['segs'], 'shapeR': list(R.shape), 'shapeJ': list(J.shape)})
    print(fk, info, 'pred', len(seqs['0.05']), 'truth', len(p['truth']), flush=True)
json.dump(res, open('/home/claude/work7/bench2/res.json', 'w'))
