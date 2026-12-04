# محاكاة (بلا حساب نماذج جديد): لصق مخرجات آخر مقطع من ملف الآية السابقة قبل مخرجات ملف الآية — يختبر مسار «إعادة آخر السابقة في أول الملف»
import sys, os, json, numpy as np
B = '/home/claude/work7/bench'; os.chdir('/home/claude/work7'); sys.path.insert(0, '/home/claude/work7'); import fa3
plan = {(p['rid'], p['a']): p for p in json.load(open(B + '/plan.json'))}; RUNS = json.load(open(B + '/runs.json'))
ok = 0; n = 0
for (rid, a), p in plan.items():
    q = plan.get((rid, a - 1))
    if not q or rid.startswith('min'): continue
    k = p['key']; su = k[:3]; fq = f"{rid}_{q['key']}"; fp = f'{rid}_{k}'
    s0 = max(0.0, q['segs'][-1][0] - 0.3); lastseg = len(q['segs']) - 1 + min(x[4] for x in q['truth'])
    prevw = [(x[0], x[1]) for x in q['truth'] if x[4] == max(y[4] for y in q['truth'])]
    out = {}
    for m in ('rab', 'jg'):
        Eq = np.load(f'{B}/em/{m}/{fq}.npy'); Ep = np.load(f'{B}/em/{m}/{fp}.npy'); r = RUNS[fq]['dur'] / Eq.shape[0]; i0 = int(round(s0 / r)); out[m] = np.concatenate([Eq[i0:], Ep]); nq = Eq.shape[0] - i0
    off = RUNS[fq]['dur'] - s0; runs = [[x - s0, y - s0] for x, y in RUNS[fq]['runs'] if x >= s0] + [[x + off, y + off] for x, y in RUNS[fp]['runs']]; dur = off + RUNS[fp]['dur']
    ctx = [f'{su}{b:03d}' for b in range(max(1, a - 3), a)]; units = []; tag = []
    for c in ctx:
        for i, t in enumerate(fa3.toks(c)): units.append(t); tag.append((int(c[3:]), i + 1))
    cf = len(units)
    for i, t in enumerate(fa3.toks(k)): units.append(t); tag.append((a, i + 1))
    V2, tail, ph, info = fa3.align_core(out['rab'], out['jg'], runs, dur, units, tag, cf, a); seq = fa3.bounds(V2, tail, ph, runs[-1][1])
    want = prevw + [(x[0], x[1]) for x in p['truth']]; got = [(x[0], x[1]) for x in seq]; n += 1; ok += want == got
    tw = [x for x in q['truth'] if x[4] == max(y[4] for y in q['truth'])]
    es = [seq[i][2] - (tw[i][2] - s0) for i in range(len(prevw))] if got[:len(prevw)] == prevw else None
    print(rid, k, 'سبقه آخر مقطع من', q['key'], f'({len(prevw)} كلمات، {off:.1f} ث)', 'مطابق' if want == got else 'غير مطابق', '' if want == got else f'\n   want {want[:len(prevw)+3]}\n   got  {got[:len(prevw)+3]}', 'خطأ بداية أول كلمة جديدة %.2f' % (seq[len(prevw)][2] - (p['truth'][0][2] + off)) if want == got else '')
print('المحاكاة:', ok, '/', n)
