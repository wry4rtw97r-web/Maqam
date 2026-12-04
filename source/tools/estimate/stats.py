#!/usr/bin/env python3
# إحصاءات خط الأساس: python3 -I stats.py [results_prefix] [out_prefix]
# يقرأ manifest.csv و results/<prefix>_*.jsonl ويكتب results/<out>_summary.json و results/<out>_tables.md
import sys, os, csv, json, glob, collections
import numpy as np
E = os.path.dirname(os.path.abspath(__file__))
PRE = sys.argv[1] if len(sys.argv) > 1 else 'baseline'
OUT = sys.argv[2] if len(sys.argv) > 2 else PRE
IDS = ['bayati', 'rast', 'sikah', 'saba', 'ajam', 'nahawand', 'hijaz', 'kurd']
AR = {'bayati': 'بياتي', 'rast': 'رست', 'sikah': 'سيكاه', 'saba': 'صبا', 'ajam': 'عجم', 'nahawand': 'نهاوند', 'hijaz': 'حجاز', 'kurd': 'كرد'}
TPL = {'bayati': [0, 150, 300, 500, 700, 800, 1000], 'rast': [0, 200, 350, 500, 700, 900, 1050], 'sikah': [0, 150, 350, 550, 700, 850, 1050], 'saba': [0, 150, 300, 380, 700, 800, 1000],
       'ajam': [0, 200, 400, 500, 700, 900, 1100], 'nahawand': [0, 200, 300, 500, 700, 800, 1100], 'hijaz': [0, 100, 400, 500, 700, 800, 1000], 'kurd': [0, 100, 300, 500, 700, 800, 1000]}
man = {r['id']: r for r in csv.DictReader(open(os.path.join(E, 'manifest.csv'), encoding='utf-8'))}
res = {}
for p in sorted(glob.glob(os.path.join(E, 'results', PRE + '_[0-9]*.jsonl'))):
    for l in open(p, encoding='utf-8'):
        d = json.loads(l)
        if d['id'] in man: res[d['id']] = d
ids = [i for i in man if i in res and 'runs' in res[i]]
missing = [i for i in man if i not in ids]
rng = np.random.default_rng(20261204)
def sdiff(a, b):
    d = (a - b) % 1200
    return d - 1200 if d > 600 else d

def rec(i, key):
    """مؤشرات تسجيل واحد عند طول مقطع؛ None إن لم يوجد هذا الطول"""
    d = res[i]; r = d['runs'].get(key)
    if r is None: return None
    y = d['maqam']; q = r['q']; o = {'y': y}
    ok = 'fail' not in q
    o['q_null'] = not ok
    o['conf_low'] = bool(ok and q['conf']['low']); o['conf_why'] = q['conf'].get('why', '') if ok else 'null'
    sug = q.get('sug') if ok else None
    o['dec'] = sug is not None; o['dec_ok'] = sug == y; o['sug'] = sug
    fo = q.get('forced') if ok else None
    o['forced_has'] = fo is not None
    o['f1'] = bool(fo and fo['best'] == y); o['f2'] = bool(fo and y in (fo['best'], fo.get('second'))); o['fbest'] = fo['best'] if fo else None
    o['margin'] = fo['margin'] if fo else None; o['sbest'] = fo['s'][fo['best']] if fo else None
    ql = r.get('qlow') or {}; fl = ql.get('forced')
    o['low_dec'] = ql.get('sug') is not None; o['low_dec_ok'] = ql.get('sug') == y
    o['low_f1'] = bool(fl and fl['best'] == y); o['low_f2'] = bool(fl and y in (fl['best'], fl.get('second')))
    f = r.get('f')
    if f is None and key == 'whole' and '180' in d['runs']: f = d['runs']['180'].get('f')
    if f is not None:
        t = f.get('top') or []
        o['g_has'] = bool(t); o['g1'] = bool(t[:1] == [y]); o['g2'] = y in t[:2]; o['g3'] = y in t[:3]; o['gbest'] = t[0] if t else None
        o['g_tonic'] = f.get('tonic')
    ref = d.get('ref')
    if ref and ok and q.get('tonic') is not None:
        dv = sdiff(q['tonic'], ref['c']); o['t_dev'] = dv; o['t_ok'] = abs(dv) <= 50
        rel = (q['tonic'] - ref['c']) % 1200; tp = TPL[y]
        k = min(range(7), key=lambda j: abs(sdiff(rel, tp[j]))); o['t_deg'] = k + 1 if abs(sdiff(rel, tp[k])) <= 50 else 0
        if f is not None and f.get('tonic') is not None: o['gt_ok'] = abs(sdiff(f['tonic'], ref['c'])) <= 50
        if ql.get('tonic') is not None: o['lt_ok'] = abs(sdiff(ql['tonic'], ref['c'])) <= 50
    return o

def frac(a): return float(np.mean(a)) if len(a) else float('nan')
def boot(vals, den=None, B=2000):
    """فاصل ٩٥٪ بإعادة المعاينة على التسجيلات. den: مقام النسبة (مثلاً الحاسمة) فتكون النسبة sum(vals)/sum(den)."""
    v = np.asarray(vals, float); n = len(v)
    if n == 0: return (float('nan'),) * 3
    idx = rng.integers(0, n, (B, n))
    if den is None: s = v[idx].mean(1); p = v.mean()
    else:
        dn = np.asarray(den, float); ds = dn[idx].sum(1); s = np.where(ds > 0, v[idx].sum(1) / np.maximum(ds, 1), np.nan); p = v.sum() / dn.sum() if dn.sum() else float('nan')
    return (float(p), float(np.nanpercentile(s, 2.5)), float(np.nanpercentile(s, 97.5)))
def boot_macro(vals, groups, B=2000, den=None, minn=1):
    """متوسط نسب المجموعات (موزون بالتساوي)، بإعادة المعاينة على التسجيلات؛ minn: أدنى حجم للمجموعة لتدخل"""
    cg = collections.Counter(groups); keep = [k for k, x in enumerate(groups) if cg[x] >= minn]
    vals = [vals[k] for k in keep]; groups = [groups[k] for k in keep]; den = None if den is None else [den[k] for k in keep]
    v = np.asarray(vals, float); g = np.asarray(groups); n = len(v); us = sorted(set(groups)); gi = np.array([us.index(x) for x in g]); G = len(us)
    dn = np.ones(n) if den is None else np.asarray(den, float)
    def one(ix):
        num = np.bincount(gi[ix], weights=v[ix], minlength=G); dd = np.bincount(gi[ix], weights=dn[ix], minlength=G)
        m = dd > 0; return float(np.mean(num[m] / dd[m])) if m.any() else float('nan')
    p = one(np.arange(n)); s = [one(rng.integers(0, n, n)) for _ in range(B)]
    return (p, float(np.nanpercentile(s, 2.5)), float(np.nanpercentile(s, 97.5)))
pc = lambda x: '—' if x != x else ('%.1f' % (100 * x))
ci = lambda t: '%s٪ [%s–%s]' % (pc(t[0]), pc(t[1]), pc(t[2]))

S = {'n_manifest': len(man), 'n_results': len(ids), 'missing': missing}
md = []
W = [rec(i, 'whole') for i in ids]
src = [man[i]['source'] for i in ids]; rct = [man[i]['reciter'] for i in ids]; ys = [man[i]['maqam'] for i in ids]
sec = np.array([res[i]['sec'] for i in ids])

def headline(R, grp_rec, grp_y, tag):
    h = {}
    dec = [r['dec'] for r in R]; dok = [r['dec'] and r['dec_ok'] for r in R]
    h['n'] = len(R)
    h['decision_rate'] = boot(dec); h['acc_decided'] = boot(dok, dec); h['n_decided'] = int(sum(dec)); h['n_decided_ok'] = int(sum(dok))
    h['forced_top1'] = boot([r['f1'] for r in R]); h['forced_top2'] = boot([r['f2'] for r in R]); h['forced_coverage'] = frac([r['forced_has'] for r in R])
    h['forced_top1_given_answer'] = boot([r['f1'] for r in R], [r['forced_has'] for r in R])
    g = [r for r in R if 'g1' in r]
    h['file_n'] = len(g); h['file_top1'] = boot([r['g1'] for r in g]); h['file_top2'] = boot([r['g2'] for r in g]); h['file_top3'] = boot([r['g3'] for r in g])
    h['conf_low'] = frac([r['conf_low'] for r in R]); h['q_null'] = frac([r['q_null'] for r in R])
    h['why'] = dict(collections.Counter(r['conf_why'] for r in R if r['conf_low'] or r['q_null']))
    # متوازنة
    h['forced_top1_macro_maqam'] = boot_macro([r['f1'] for r in R], grp_y); h['forced_top2_macro_maqam'] = boot_macro([r['f2'] for r in R], grp_y)
    h['forced_top1_macro_reciter'] = boot_macro([r['f1'] for r in R], grp_rec, minn=60); h['forced_top2_macro_reciter'] = boot_macro([r['f2'] for r in R], grp_rec, minn=60)
    h['decision_rate_macro_reciter'] = boot_macro(dec, grp_rec, minn=60)
    h['acc_decided_macro_maqam'] = boot_macro(dok, grp_y, den=dec)
    gi = [k for k, r in enumerate(R) if 'g1' in r]
    h['file_top1_macro_maqam'] = boot_macro([R[k]['g1'] for k in gi], [grp_y[k] for k in gi]); h['file_top1_macro_reciter'] = boot_macro([R[k]['g1'] for k in gi], [grp_rec[k] for k in gi], minn=60)
    h['file_top2_macro_maqam'] = boot_macro([R[k]['g2'] for k in gi], [grp_y[k] for k in gi])
    # القرار «أخفض نغمة» (زر في التطبيق)
    h['low_decision_rate'] = boot([r['low_dec'] for r in R]); h['low_acc_decided'] = boot([r['low_dec'] and r['low_dec_ok'] for r in R], [r['low_dec'] for r in R]); h['low_forced_top1'] = boot([r['low_f1'] for r in R]); h['low_forced_top2'] = boot([r['low_f2'] for r in R])
    S[tag] = h; return h
H = headline(W, rct, ys, 'headline_whole')
md.append('## العناوين (المقطع الكامل حتى ٢٤٠ ث)، n=%d\n' % H['n'])
md.append('| المؤشر | كل التسجيلات | متوازن بالمقام | متوازن بالقارئ (٦٠ تسجيلاً فأكثر) |\n|---|---|---|---|')
md.append('| «قلّد القارئ»: نسبة الحسم (fit.clear) | %s | — | %s |' % (ci(H['decision_rate']), ci(H['decision_rate_macro_reciter'])))
md.append('| «قلّد القارئ»: الصواب بين الحاسمة (%d من %d) | %s | %s | — |' % (H['n_decided_ok'], H['n_decided'], ci(H['acc_decided']), ci(H['acc_decided_macro_maqam'])))
md.append('| «قلّد القارئ»: لو أُجبر على الجواب، الأول | %s | %s | %s |' % (ci(H['forced_top1']), ci(H['forced_top1_macro_maqam']), ci(H['forced_top1_macro_reciter'])))
md.append('| «قلّد القارئ»: لو أُجبر، ضمن الأولين | %s | %s | %s |' % (ci(H['forced_top2']), ci(H['forced_top2_macro_maqam']), ci(H['forced_top2_macro_reciter'])))
md.append('| «حلّل تلاوة من ملف» (≤١٨٠ ث، n=%d): الأول | %s | %s | %s |' % (H['file_n'], ci(H['file_top1']), ci(H['file_top1_macro_maqam']), ci(H['file_top1_macro_reciter'])))
md.append('| «حلّل تلاوة من ملف»: ضمن الأولين | %s | %s | — |' % (ci(H['file_top2']), ci(H['file_top2_macro_maqam'])))
md.append('| «حلّل تلاوة من ملف»: ضمن الثلاثة المعروضة | %s | — | — |' % ci(H['file_top3']))
md.append('')
HEAD_MD = list(md)

def confusion(R, key, cond=lambda r: True):
    M = np.zeros((8, 9), int)
    for r in R:
        if not cond(r) or key not in r: continue
        p = r[key]; M[IDS.index(r['y']), IDS.index(p) if p in IDS else 8] += 1
    return M
def cm_md(M, title, last='بلا جواب'):
    o = ['### ' + title, '', '| الموسوم ↓ / المقدَّر → | ' + ' | '.join(AR[i] for i in IDS) + ' | %s | المجموع | الصواب |' % last, '|---' * 12 + '|']
    for a, i in enumerate(IDS):
        t = M[a].sum(); o.append('| **%s** | ' % AR[i] + ' | '.join(('**%d**' % M[a, b]) if a == b else str(M[a, b]) for b in range(8)) + ' | %d | %d | %s٪ |' % (M[a, 8], t, pc(M[a, a] / t if t else float('nan'))))
    cs = M.sum(0); o.append('| المجموع | ' + ' | '.join(str(x) for x in cs) + ' | %d | |' % M.sum())
    o.append('| دقة العمود | ' + ' | '.join(pc(M[b, b] / cs[b] if cs[b] else float('nan')) + '٪' for b in range(8)) + ' | | | |'); o.append(''); return o
CM = {'forced': confusion(W, 'fbest'), 'decided': confusion(W, 'sug', lambda r: r['dec']), 'file': confusion([r for r in W if 'g1' in r], 'gbest')}
S['confusion'] = {k: v.tolist() for k, v in CM.items()}
md += cm_md(CM['forced'], 'مصفوفة الالتباس — «قلّد القارئ» مُجبَراً (أعلى مقام في maqamFit)، المقطع الكامل')
md += cm_md(CM['decided'], 'مصفوفة الالتباس — «قلّد القارئ» حين يحسم فقط (ما يراه المستخدم)', last='—')
md += cm_md(CM['file'], 'مصفوفة الالتباس — «حلّل تلاوة من ملف» (أعلى مقام في guessMaqam)')
for tag, selq, ttl in [('H1', lambda i: man[i]['source'] == 'H1', 'Maqam478 وحدها (آيات كاملة)'), ('noGhamdi', lambda i: man[i]['reciter'] != 'سعد الغامدي', 'كل التسجيلات عدا الغامدي')]:
    kk = [k for k, i in enumerate(ids) if selq(i)]; Rk = [W[k] for k in kk]
    hh = headline(Rk, [rct[k] for k in kk], [ys[k] for k in kk], 'headline_' + tag)
    md.append('### عناوين — %s، n=%d' % (ttl, hh['n'])); md.append('')
    md.append('- الحسم %s؛ الصواب بين الحاسمة %s (%d من %d)؛ مُجبَراً: الأول %s، الأولان %s؛ الملف: الأول %s، الأولان %s، الثلاثة %s.' % (ci(hh['decision_rate']), ci(hh['acc_decided']), hh['n_decided_ok'], hh['n_decided'], ci(hh['forced_top1']), ci(hh['forced_top2']), ci(hh['file_top1']), ci(hh['file_top2']), ci(hh['file_top3'])))
    md.append('- متوازن بالمقام: مُجبَراً الأول %s، الأولان %s؛ الملف الأول %s.' % (ci(hh['forced_top1_macro_maqam']), ci(hh['forced_top2_macro_maqam']), ci(hh['file_top1_macro_maqam']))); md.append('')
    cmk = confusion(Rk, 'fbest'); S['confusion']['forced_' + tag] = cmk.tolist(); md += cm_md(cmk, 'مصفوفة الالتباس — مُجبَراً — ' + ttl)
    cmk = confusion([r for r in Rk if 'g1' in r], 'gbest'); S['confusion']['file_' + tag] = cmk.tolist(); md += cm_md(cmk, 'مصفوفة الالتباس — مسار الملف — ' + ttl)
# أكثر الالتباسات
def top_conf(M, k=10):
    L = [(M[a, b], IDS[a], IDS[b]) for a in range(8) for b in range(8) if a != b]; L.sort(reverse=True)
    return [(int(n), a, b, float(n / M[IDS.index(a)].sum())) for n, a, b in L[:k]]
S['top_confusions_forced'] = top_conf(CM['forced']); S['top_confusions_file'] = top_conf(CM['file'])
pred = CM['forced'][:, :8].sum(0); lab = CM['forced'].sum(1); S['pred_share'] = {m: [float(pred[k] / pred.sum()), float(lab[k] / lab.sum())] for k, m in enumerate(IDS)}
md.append('### نصيب كل مقام من التقديرات (مُجبَراً) مقابل نصيبه من الوسوم'); md.append('')
md.append('، '.join('%s %s٪ (الوسوم %s٪)' % (AR[m], pc(S['pred_share'][m][0]), pc(S['pred_share'][m][1])) for m in IDS)); md.append('')
md.append('### أكثر الالتباسات (مُجبَراً): الموسوم ← المقدَّر'); md.append('')
md.append('، '.join('%s←%s %d (%s٪ من الموسوم)' % (AR[a], AR[b], n, pc(f)) for n, a, b, f in S['top_confusions_forced'])); md.append('')

def breakdown(keyf, title, minn=1):
    groups = collections.defaultdict(list)
    for i, r in zip(ids, W): groups[keyf(i)].append(r)
    T = {}
    o = ['### ' + title, '', '| المجموعة | n | الحسم | صواب الحاسمة | مُجبَر: الأول | مُجبَر: الأولان | الملف: الأول | الملف: الأولان | القرار معقول |', '|---|---|---|---|---|---|---|---|---|']
    for g in sorted(groups, key=lambda g: -len(groups[g])):
        R = groups[g]
        if len(R) < minn: continue
        nd = sum(r['dec'] for r in R); nk = sum(r['dec'] and r['dec_ok'] for r in R); G = [r for r in R if 'g1' in r]; Tn = [r for r in R if 't_ok' in r]
        t = dict(n=len(R), dec=nd, dec_ok=nk, f1=frac([r['f1'] for r in R]), f2=frac([r['f2'] for r in R]), g1=frac([r['g1'] for r in G]), g2=frac([r['g2'] for r in G]), t_ok=frac([r['t_ok'] for r in Tn]))
        T[g] = t
        o.append('| %s | %d | %s٪ (%d) | %s | %s٪ | %s٪ | %s٪ | %s٪ | %s٪ |' % (g, t['n'], pc(nd / len(R)), nd, ('%d/%d' % (nk, nd)) if nd else '—', pc(t['f1']), pc(t['f2']), pc(t['g1']), pc(t['g2']), pc(t['t_ok'])))
    o.append(''); return o, T
SRCN = {'H1': 'H1 Maqam478 (بليلة وأيوب)', 'E1': 'E1 مصطفى إسماعيل (المدوّنة)', 'E2': 'E2 مصريون آخرون (archive.org)', 'G1': 'G1 العفاسي', 'G2': 'G2 الغامدي والنفيس', 'I1': 'I1 رعد الكردي', 'O1': 'O1 فيصل العمري', 'D1': 'D1 بلا اسم (الدوسري استنتاجاً)', 'X': 'X خليجيون متفرقون (archive.org)'}
o, S['by_source'] = breakdown(lambda i: SRCN.get(man[i]['source'], man[i]['source']), 'بحسب المصدر'); md += o
o, S['by_reciter'] = breakdown(lambda i: man[i]['reciter'], 'بحسب القارئ'); md += o
o, S['by_maqam'] = breakdown(lambda i: AR[man[i]['maqam']], 'بحسب المقام الموسوم'); md += o
o, S['by_school'] = breakdown(lambda i: man[i]['school'], 'بحسب المدرسة'); md += o

# أثر طول المقطع
def length_table(sel, title):
    o = ['### ' + title, '', '| الطول | n | الحسم | صواب الحاسمة | مُجبَر: الأول | مُجبَر: الأولان | ثقة منخفضة | الملف: الأول | الملف: الأولان | القرار معقول |', '|---|---|---|---|---|---|---|---|---|---|']; T = {}
    for key in ['15', '30', '60', '120', '180', '240', 'whole']:
        R = [rec(i, key) for i in sel]; R = [r for r in R if r is not None]
        if not R: continue
        nd = sum(r['dec'] for r in R); nk = sum(r['dec'] and r['dec_ok'] for r in R); G = [r for r in R if 'g1' in r]; Tn = [r for r in R if 't_ok' in r]
        t = dict(n=len(R), dec=boot([r['dec'] for r in R]), dec_n=nd, dec_ok=nk, f1=boot([r['f1'] for r in R]), f2=boot([r['f2'] for r in R]), low=frac([r['conf_low'] or r['q_null'] for r in R]),
                 g_n=len(G), g1=boot([r['g1'] for r in G]) if G else None, g2=boot([r['g2'] for r in G]) if G else None, t_ok=frac([r['t_ok'] for r in Tn]))
        T[key] = t
        o.append('| %s | %d | %s | %s | %s | %s | %s٪ | %s | %s | %s٪ |' % ('كامل' if key == 'whole' else key + ' ث', t['n'], ci(t['dec']), ('%d/%d' % (nk, nd)) if nd else '—', ci(t['f1']), ci(t['f2']), pc(t['low']), ci(t['g1']) if G else '—', ci(t['g2']) if G else '—', pc(t['t_ok'])))
    o.append(''); return o, T
S['length'] = {}
o, S['length']['all'] = length_table(ids, 'أثر طول المقطع — كل تسجيل طوله يبلغ الطول المذكور (المجموعات تختلف بين الصفوف)'); md += o
long120 = [i for i in ids if res[i]['sec'] >= 119.75]
o, S['length']['ge120'] = length_table(long120, 'أثر طول المقطع — التسجيلات نفسها (التي طولها ١٢٠ ث فأكثر، n=%d)' % len(long120)); md += o
long60 = [i for i in ids if res[i]['sec'] >= 59.75]
o, S['length']['ge60'] = length_table(long60, 'أثر طول المقطع — التسجيلات نفسها (التي طولها ٦٠ ث فأكثر، n=%d)' % len(long60)); md += o
h1 = [i for i in ids if man[i]['source'] == 'H1']
o, S['length']['H1'] = length_table(h1, 'أثر طول المقطع — Maqam478 وحدها (آيات كاملة تُختم بقفلتها، n=%d)' % len(h1)); md += o

# القرار
Tn = [r for r in W if 't_ok' in r]
S['tonic'] = {'n': len(Tn), 'plausible': boot([r['t_ok'] for r in Tn]), 'file_plausible': boot([r['gt_ok'] for r in Tn if 'gt_ok' in r]), 'low_plausible': boot([r['lt_ok'] for r in Tn if 'lt_ok' in r]),
              'deg': dict(collections.Counter(r['t_deg'] for r in Tn)),
              'f1_when_ok': frac([r['f1'] for r in Tn if r['t_ok']]), 'f1_when_bad': frac([r['f1'] for r in Tn if not r['t_ok']]), 'f2_when_ok': frac([r['f2'] for r in Tn if r['t_ok']]), 'f2_when_bad': frac([r['f2'] for r in Tn if not r['t_ok']]),
              'ref_ambiguous': frac([((res[i].get('ref') or {}).get('r2') or 0) >= 0.95 for i in ids if res[i].get('ref')]),
              'ref_missing': sum(1 for i in ids if not res[i].get('ref'))}
orc = [(res[i]['oracle'], res[i]['maqam']) for i in ids if res[i].get('oracle')]
S['oracle'] = {'n': len(orc), 'n_total': len(ids), 'top1': boot([o['best'] == y for o, y in orc]), 'top2': boot([y in (o['best'], o.get('second')) for o, y in orc]), 'clear': frac([o['clear'] for o, y in orc]), 'clear_ok': frac([o['best'] == y for o, y in orc if o['clear']])}
md.append('### القرار (آخر نغمة ثابتة) مقابل القرار المرجعي (أفضل مطابقة لقالب المقام الموسوم على المقطع الكامل)'); md.append('')
md.append('- معقول (ضمن ±٥٠ سنتاً، بطيّ الأوكتاف): %s من %d تسجيلاً.' % (ci(S['tonic']['plausible']), len(Tn)))
md.append('- قرار مسار الملف (آخر مقطع): %s. قرار «أخفض نغمة»: %s.' % (ci(S['tonic']['file_plausible']), ci(S['tonic']['low_plausible'])))
dg = S['tonic']['deg']; tot = sum(dg.values())
md.append('- على أي درجة من سلّم المقام الموسوم يقع قرار التطبيق: ' + '، '.join('%s %s٪' % (('الدرجة %d' % k) if k else 'خارج الدرجات', pc(dg.get(k, 0) / tot)) for k in [1, 2, 3, 4, 5, 6, 7, 0]) + '.')
md.append('- الصواب (مُجبَراً، الأول) حين القرار معقول: %s٪؛ حين غير معقول: %s٪. (الأولان: %s٪ و %s٪)' % (pc(S['tonic']['f1_when_ok']), pc(S['tonic']['f1_when_bad']), pc(S['tonic']['f2_when_ok']), pc(S['tonic']['f2_when_bad'])))
md.append('- تشخيص (حدّ أعلى يعتمد على الوسم): maqamFit نفسه بالقرار المرجعي: الأول %s، الأولان %s؛ يحسم في %s٪ ويصيب في %s٪ منها.' % (ci(S['oracle']['top1']), ci(S['oracle']['top2']), pc(S['oracle']['clear']), pc(S['oracle']['clear_ok'])))
md.append('- القرار المرجعي نفسه ملتبس (مرشّح ثانٍ يبلغ ٩٥٪ من الأفضل فأكثر) في %s٪ من التسجيلات.' % pc(S['tonic']['ref_ambiguous'])); md.append('')
o = ['| المقام الموسوم | n | قرار معقول | على الرابعة | على الخامسة | على الثانية | على الثالثة | خارج الدرجات |', '|---|---|---|---|---|---|---|---|']
S['tonic']['by_maqam'] = {}
for m in IDS:
    R = [r for r in Tn if r['y'] == m]; c = collections.Counter(r['t_deg'] for r in R); n = len(R) or 1
    S['tonic']['by_maqam'][m] = {'n': len(R), 'deg': dict(c)}
    o.append('| %s | %d | %s٪ | %s٪ | %s٪ | %s٪ | %s٪ | %s٪ |' % (AR[m], len(R), pc(c[1] / n), pc(c[4] / n), pc(c[5] / n), pc(c[2] / n), pc(c[3] / n), pc(c[0] / n)))
md += o; md.append('')

# أسباب عدم الحسم
nodec = [r for r in W if not r['dec']]
why = collections.Counter()
for r in nodec:
    if r['q_null']: why['لا نغمات (analyse أعاد null)'] += 1
    elif r['conf_low']: why['ثقة الرسم منخفضة: ' + r['conf_why']] += 1
    elif not r['forced_has']: why['maqamFit بلا جواب (قمم < ٣ أو إطارات < ٦٠)'] += 1
    elif r['sbest'] < 0.8 and r['margin'] < 0.12: why['الدرجة < ٠٫٨ والفارق < ٠٫١٢'] += 1
    elif r['sbest'] < 0.8: why['الدرجة < ٠٫٨ (والفارق كافٍ)'] += 1
    else: why['الفارق < ٠٫١٢ (والدرجة كافية)'] += 1
S['why_not_decided'] = dict(why)
md.append('### لماذا لا يحسم (المقطع الكامل)'); md.append('')
md += ['- %s: %d (%s٪)' % (k, v, pc(v / len(W))) for k, v in why.most_common()]; md.append('')
sb = np.array([r['sbest'] for r in W if r['sbest'] is not None]); mg = np.array([r['margin'] for r in W if r['margin'] is not None])
S['score_dist'] = {'sbest_q': [float(np.percentile(sb, q)) for q in (10, 25, 50, 75, 90)], 'margin_q': [float(np.percentile(mg, q)) for q in (10, 25, 50, 75, 90)]}
md.append('- توزيع أعلى درجة (المئينات ١٠/٢٥/٥٠/٧٥/٩٠): ' + ' / '.join('%.2f' % x for x in S['score_dist']['sbest_q']) + '؛ والفارق: ' + ' / '.join('%.2f' % x for x in S['score_dist']['margin_q'])); md.append('')
# عدّ البيانات
cnt = collections.Counter((man[i]['source'], man[i]['reciter'], man[i]['maqam']) for i in ids)
o = ['### ما قيس: عدد التسجيلات بحسب المصدر والقارئ والمقام', '', '| المصدر | القارئ | ' + ' | '.join(AR[m] for m in IDS) + ' | المجموع | الدقائق |', '|---' * 11 + '|']
durs = collections.defaultdict(float)
for i in ids: durs[(man[i]['source'], man[i]['reciter'])] += float(man[i]['duration'] or 0)
for (s, r) in sorted(set((a, b) for a, b, c in cnt), key=lambda k: (k[0], k[1])):
    row = [cnt[(s, r, m)] for m in IDS]; o.append('| %s | %s | ' % (s, r) + ' | '.join(str(x) for x in row) + ' | %d | %d |' % (sum(row), durs[(s, r)] / 60))
tot = [sum(cnt[(s, r, m)] for (s, r, mm) in cnt if mm == m) for m in IDS]
o.append('| **المجموع** | | ' + ' | '.join(str(x) for x in tot) + ' | %d | %d |' % (sum(tot), sum(durs.values()) / 60)); o.append(''); md += o
S['counts'] = {'|'.join(k): v for k, v in cnt.items()}; S['minutes_total'] = sum(durs.values()) / 60
S['dur_quantiles'] = [float(np.percentile(sec, q)) for q in (0, 10, 50, 90, 100)]
json.dump(S, open(os.path.join(E, 'results', OUT + '_summary.json'), 'w'), ensure_ascii=False, indent=1)
open(os.path.join(E, 'results', OUT + '_tables.md'), 'w', encoding='utf-8').write('\n'.join(md) + '\n')
print('n', len(ids), 'missing', len(missing)); print('\n'.join(md[:14]))
