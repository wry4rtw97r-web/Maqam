import sys, os, json, numpy as np
os.chdir('/home/claude/work7'); sys.path.insert(0, '/home/claude/work7'); import fa3
B = '/home/claude/work7/bench'; inv = {v: k for k, v in fa3.V.items()}; JV = json.load(open('jg_vocab.json')); jinv = {v: k for k, v in JV.items()}
RUNS = json.load(open(B + '/runs.json'))
def peek(fk, t0, t1, which='rab'):
    E = np.load(f'{B}/em/{which}/{fk}.npy'); r = RUNS[fk]['dur'] / E.shape[0]; iv = inv if which == 'rab' else jinv; out = []; prev = None
    for i in range(int(t0 / r), min(E.shape[0], int(t1 / r) + 1)):
        k = int(E[i].argmax()); 
        if k != prev: out.append(f"{i*r:.2f}:{iv[k] if k else '_'}({np.exp(E[i,k]):.2f})")
        prev = k
    print(fk, which, f'{t0}-{t1}:', ' '.join(out))
for a in sys.argv[1:]:
    fk, t0, t1, *w = a.split(','); peek(fk, float(t0), float(t1), w[0] if w else 'rab')
