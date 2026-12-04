# المقاييس من res.json
import json, sys, difflib, numpy as np
B = '/home/claude/work7/bench'; res = json.load(open('/home/claude/work7/bench2/res.json')); LEAD = sys.argv[1] if len(sys.argv) > 1 else '0.08'; VERB = '-v' in sys.argv
def jumps(seq):  # أحداث الإعادة: (الكلمة قبل الرجوع، كلمة الاستئناف، زمن الاستئناف)
    return [(seq[i - 1][:2], seq[i][:2], seq[i][2]) for i in range(1, len(seq)) if tuple(seq[i][:2]) <= tuple(seq[i - 1][:2]) and seq[i][0] >= 0 and seq[i - 1][0] >= 0]
def stats(x, name):
    x = np.array(x, float)
    if not len(x): return f'{name}: n=0'
    a = np.abs(x)
    return f'{name}: n={len(x)} وسيط|خ|={np.median(a):.3f} متوسط|خ|={a.mean():.3f} م90={np.percentile(a,90):.3f} م95={np.percentile(a,95):.3f} أقصى={a.max():.3f} انحياز وسيط={np.median(x):+.3f} | >0.1:{(a>0.1).mean()*100:.1f}% >0.2:{(a>0.2).mean()*100:.1f}% >0.3:{(a>0.3).mean()*100:.1f}% >0.5:{(a>0.5).mean()*100:.1f}%'
rows = []; files = {}
for f in res:
    rid = f['rid']; T = f['truth']; P = f['seqs'][LEAD]; a = f['a']
    tt = [(x[0], x[1]) for x in T]; pp = [(x[0], x[1]) for x in P]
    exact = tt == pp
    tj = jumps(T); pj = jumps(P); used = set(); ok = part = 0
    for e in tj:
        m = [i for i, q in enumerate(pj) if i not in used and tuple(q[0]) == tuple(e[0]) and tuple(q[1]) == tuple(e[1])]
        if m: used.add(m[0]); ok += 1; continue
        m = [i for i, q in enumerate(pj) if i not in used and abs(q[2] - e[2]) < 2.0]
        if m: used.add(m[0]); part += 1
    extra = len(pj) - len(used); miss = len(tj) - ok - part
    pre = sum(1 for x in P if x[0] != a and x[0] >= 0); non = sum(1 for x in P if x[0] < 0)
    sm = difflib.SequenceMatcher(None, tt, pp, autojunk=False); nm = 0
    for i, j, n in sm.get_matching_blocks():
        for d in range(n):
            t = T[i + d]; q = P[j + d]; nm += 1
            first = (i + d == 0) or T[i + d - 1][4] != t[4]; last = (i + d == len(T) - 1) or T[i + d + 1][4] != t[4]
            rows.append({'rid': rid, 'key': f['key'], 'w': t[1], 'occ': i + d, 'ts': t[2], 'ps': q[2], 'te': t[3], 'pe': q[3], 'es': q[2] - t[2], 'ee': q[3] - t[3], 'first': first, 'last': last})
    files[f['key']] = dict(rid=rid, exact=exact, nt=len(T), np=len(P), nm=nm, tj=len(tj), ok=ok, part=part, miss=miss, extra=extra, pre=pre, non=non)
    if VERB:
        print(f"{rid} {f['key']} exact={exact} truth_w={len(T)} pred_w={len(P)} matched={nm} rep T={len(tj)} ok={ok} part={part} miss={miss} extra={extra} ctxwords={pre} nonq={non} info={f['info']} tail={f['tail']}")
        if not exact:
            print('   T:', ' '.join(f"{x[1]}@{x[2]:.1f}" for x in T)); print('   P:', ' '.join((f"{x[1]}" if x[0] == a else f"[{x[0]}/{x[1]}]") + f"@{x[2]:.1f}" for x in P))
            print('   T jumps', [(e[0][1], e[1][1], round(e[2], 1)) for e in tj], 'P jumps', [(e[0][1], e[1][1], round(e[2], 1)) for e in pj])
rids = []
for f in res:
    if f['rid'] not in rids: rids.append(f['rid'])
print(f'===== LEAD={LEAD} =====')
for grp in rids + ['mujawwad', 'ALL']:
    sel = lambda r: r == grp or grp == 'ALL' or (grp == 'mujawwad' and r in ('abdulbasit-raad', 'husary-fath'))
    F = [v for v in files.values() if sel(v['rid'])]; R = [r for r in rows if sel(r['rid'])]
    print(f"--- {grp}: ملفات={len(F)} تتابع مطابق تماماً={sum(v['exact'] for v in F)}/{len(F)} | كلمات الحقيقة={sum(v['nt'] for v in F)} المتنبأ={sum(v['np'] for v in F)} المتطابقة={sum(v['nm'] for v in F)} | إعادات: حقيقة={sum(v['tj'] for v in F)} صحيحة={sum(v['ok'] for v in F)} جزئية(زمن صحيح وكلمة خاطئة)={sum(v['part'] for v in F)} فائتة={sum(v['miss'] for v in F)} زائدة={sum(v['extra'] for v in F)} | كلمات سياق زائدة={sum(v['pre'] for v in F)} كلام خارج الآية={sum(v['non'] for v in F)}")
    print('   ' + stats([r['es'] for r in R], 'بداية/الكل'))
    print('   ' + stats([r['es'] for r in R if r['first']], 'بداية/بعد وقف'))
    print('   ' + stats([r['es'] for r in R if not r['first']], 'بداية/موصولة'))
    print('   ' + stats([r['ee'] for r in R], 'نهاية/الكل'))
    print('   ' + stats([r['ee'] for r in R if r['last']], 'نهاية/قبل وقف'))
    print('   ' + stats([r['ee'] for r in R if not r['last']], 'نهاية/موصولة'))
if VERB:
    for nm, kf in [('بداية', 'es'), ('نهاية', 'ee')]:
        print(f'أسوأ 10 ({nm}):')
        for r in sorted(rows, key=lambda r: -abs(r[kf]))[:10]:
            print(f"   {r['rid']} {r['key']} كلمة {r['w']} (ترتيب النطق {r['occ']+1}) حقيقة={r['ts' if kf=='es' else 'te']:.2f} متنبأ={r['ps' if kf=='es' else 'pe']:.2f} خطأ={r[kf]:+.2f} {('بعد وقف' if r['first'] else 'موصولة بما قبلها') if kf == 'es' else ('قبل وقف' if r['last'] else 'موصولة بما بعدها')}")
json.dump({'rows': rows, 'files': files}, open(f'/home/claude/work7/bench2/metrics_{LEAD}.json', 'w'))
