import sys, os, json
os.chdir('/home/claude/work7'); sys.path.insert(0, '/home/claude/work7'); import fa3
B = '/home/claude/work7/bench'; M = json.load(open(B + '/metrics_0.08.json'))['rows']; res = {f['key']: f for f in json.load(open(B + '/res.json'))}
C = [r for r in M if not r['first'] and r['rid'] != 'minshawi-luqman']
for r in sorted(C, key=lambda r: -abs(r['es']))[:34]:
    W = fa3.QT[r['key']].split(); f = res[r['key']]; a = f['a']
    # زيارة الكلمة في vis (first spike) والكلمة السابقة
    P = f['seqs']['0.08']; j = next(i for i, x in enumerate(P) if abs(x[2] - r['ps']) < 1e-6 and x[1] == r['w']); v = f['vis'][j]; pv = f['vis'][j - 1]
    print(f"{r['key']} w{r['w']:<2} {r['es']:+.2f}  حقيقة={r['ts']:.2f} متنبأ={r['ps']:.2f} | السابقة «{W[pv[1]-1]}» [{pv[2]:.2f}-{pv[3]:.2f}] → «{W[r['w']-1]}» أول نبضة {v[2]:.2f} آخر {v[3]:.2f} ثقة {v[4]:.2f}{v[5]}")
