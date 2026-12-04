import sys, os, json, numpy as np
B = '/home/claude/work7/bench'; os.chdir('/home/claude/work7'); sys.path.insert(0, '/home/claude/work7'); import fa3
plan = {(p['rid'], p['a']): p for p in json.load(open(B + '/plan.json'))}; RUNS = json.load(open(B + '/runs.json'))
rid, a = 'husary-fath', 2; p = plan[(rid, a)]; q = plan[(rid, a - 1)]; k = p['key']; su = k[:3]; fq = f"{rid}_{q['key']}"; fp = f'{rid}_{k}'
s0 = q['segs'][-1][0] - 0.3; out = {}
for m in ('rab', 'jg'):
    Eq = np.load(f'{B}/em/{m}/{fq}.npy'); Ep = np.load(f'{B}/em/{m}/{fp}.npy'); r = RUNS[fq]['dur'] / Eq.shape[0]; i0 = max(0, int(round(s0 / r))); out[m] = np.concatenate([Eq[i0:], Ep])
s0 = max(s0, 0); off = RUNS[fq]['dur'] - s0; runs = [[x - s0, y - s0] for x, y in RUNS[fq]['runs'] if x >= s0] + [[x + off, y + off] for x, y in RUNS[fp]['runs']]; dur = off + RUNS[fp]['dur']
print('s0', s0, 'off', off, 'runs', runs[:6], 'frames', out['rab'].shape)
units = []; tag = []
for i, t in enumerate(fa3.toks('048001')): units.append(t); tag.append((1, i + 1))
cf = len(units)
for i, t in enumerate(fa3.toks(k)): units.append(t); tag.append((a, i + 1))
V2, tail, ph, info = fa3.align_core(out['rab'], out['jg'], runs, dur, units, tag, cf, a); seq = fa3.bounds(V2, tail, ph, runs[-1][1])
print(info, tail); print([(x[0], x[1], x[2], x[3]) for x in seq])
