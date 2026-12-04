#!/usr/bin/env python3
# التقييم النهائي: التطوير (ترك-القارئ-خارجاً) والمجموعة المقفلة (مرة واحدة). python3 -I p2/final_eval.py
import sys, os, json, numpy as np, collections; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import outlib as O, common as C, est
np.seterr(all='ignore')
E = C.E; cal = json.load(open(os.path.join(E, 'p2/calib.json'))); rng = np.random.default_rng(8101); AR = {'bayati': 'بياتي', 'rast': 'رست', 'sikah': 'سيكاه', 'saba': 'صبا', 'ajam': 'عجم', 'nahawand': 'نهاوند', 'hijaz': 'حجاز', 'kurd': 'كرد'}
GN = {'H1': 'Maqam478 (بليلة/أيوب)', 'ismail': 'مصطفى إسماعيل', 'kurdi': 'رعد الكردي', 'ghamdi': 'الغامدي', 'omari': 'العمري', 'afasy': 'العفاسي', 'dosari': 'الدوسري', 'nufais': 'النفيس', 'mshahat': 'محمود الشحات', 'egypt_misc': 'مصريون متفرقون', 'gulf_misc': 'خليجيون متفرقون'}
def prob(mg, vo): return 1 / (1 + np.exp(-(cal['b0'] + cal['bm'] * mg + cal['bv'] * np.log(np.clip(vo, 1, cal['cap'])))))
pc = lambda x: '—' if x != x else '%.1f' % (100 * x)
def stat(t, fn, B=2000):
    """قيمة + فاصل ٩٥٪ بإعادة معاينة التسجيلات داخل كل مجموعة قارئ"""
    v = fn(np.arange(len(t['y']))); gi = [np.flatnonzero(t['g'] == k) for k in sorted(set(t['g']))]; bs = []
    for _ in range(B):
        ix = np.concatenate([rng.choice(a, len(a)) for a in gi]); bs.append(fn(ix))
    return v, float(np.nanpercentile(bs, 2.5)), float(np.nanpercentile(bs, 97.5))
ci = lambda s: '%s٪ [%s–%s]' % (pc(s[0]), pc(s[1]), pc(s[2]))
def mk(t):
    y, g, p, p2 = t['y'], t['g'], t['p'], t['p2']; ok = (p == y).astype(float); ok2 = ((p == y) | (p2 == y)).astype(float); P = prob(t['margin'], t['voiced']); shown = (P >= 0.75) & ~t['low'] & (p >= 0); high = (P >= 0.9) & ~t['low'] & (p >= 0)
    def cba(v, ix, den=None):
        w = O.cellw(y[ix], g[ix]); d = np.ones(len(ix)) if den is None else den[ix]; return float((v[ix] * w).sum() / max((d * w).sum(), 1e-12))
    def rb(v, ix, den=None):
        r = []
        for k in set(g[ix]):
            s = ix[g[ix] == k]; d = len(s) if den is None else den[s].sum()
            if d > 0: r.append(v[s].sum() / d)
        return float(np.mean(r))
    def mb(v, ix):
        w = O.cellw(y[ix], g[ix]); yy = y[ix]; return float(np.mean([(v[ix] * w)[yy == m].sum() / w[yy == m].sum() for m in set(yy)]))
    return dict(ok=ok, ok2=ok2, P=P, shown=shown.astype(float), high=high.astype(float), cba=cba, rb=rb, mb=mb)
def report(t, title, md, boot=True):
    k = mk(t); S = (lambda f: stat(t, f)) if boot else (lambda f: (f(np.arange(len(t['y']))), float('nan'), float('nan')))
    r = dict(n=len(t['y']), top1_cba=S(lambda ix: k['cba'](k['ok'], ix)), top1_rb=S(lambda ix: k['rb'](k['ok'], ix)), top1_mb=S(lambda ix: k['mb'](k['ok'], ix)), top1_micro=S(lambda ix: float(k['ok'][ix].mean())),
             top2_cba=S(lambda ix: k['cba'](k['ok2'], ix)), top2_rb=S(lambda ix: k['rb'](k['ok2'], ix)),
             shown_rb=S(lambda ix: k['rb'](k['shown'], ix)), shown_cba=S(lambda ix: k['cba'](k['shown'], ix)),
             acc_shown_cba=S(lambda ix: k['cba'](k['ok'] * k['shown'], ix, k['shown'])), acc_shown_rb=S(lambda ix: k['rb'](k['ok'] * k['shown'], ix, k['shown'])), acc_shown_micro=S(lambda ix: float((k['ok'] * k['shown'])[ix].sum() / max(k['shown'][ix].sum(), 1))),
             high_rb=S(lambda ix: k['rb'](k['high'], ix)), acc_high_micro=S(lambda ix: float((k['ok'] * k['high'])[ix].sum() / max(k['high'][ix].sum(), 1))), n_shown=int(k['shown'].sum()), n_high=int(k['high'].sum()))
    md.append('### %s (n=%d)\n' % (title, r['n']))
    md.append('| المؤشر | متوازن بخلايا القارئ×المقام | متوازن بالقارئ | متوازن بالمقام | كل المقاطع |\n|---|---|---|---|---|')
    md.append('| الأول صحيح (مُجبَراً) | %s | %s | %s | %s |' % (ci(r['top1_cba']), ci(r['top1_rb']), ci(r['top1_mb']), ci(r['top1_micro'])))
    md.append('| الصحيح ضمن الأولين | %s | %s | — | — |' % (ci(r['top2_cba']), ci(r['top2_rb'])))
    md.append('| نسبة ما يُعرض (p ≥ ٠٫٧٥ وثقة الرسم غير منخفضة) | %s | %s | — | %d من %d |' % (ci(r['shown_cba']), ci(r['shown_rb']), r['n_shown'], r['n']))
    md.append('| الصواب فيما يُعرض | %s | %s | — | %s |' % (ci(r['acc_shown_cba']), ci(r['acc_shown_rb']), ci(r['acc_shown_micro'])))
    md.append('| المستوى العالي (p ≥ ٠٫٩): نسبته / صوابه | — | %s | — | %s (%d مقطعاً) |' % (ci(r['high_rb']), ci(r['acc_high_micro']), r['n_high'])); md.append('')
    gs = sorted(set(t['g'])); md.append('| القارئ | n | الأول | الأولان | يُعرض | صواب المعروض |\n|---|---|---|---|---|---|')
    for q in gs:
        s = t['g'] == q; sh = s & (k['shown'] > 0); md.append('| %s | %d | %s٪ | %s٪ | %s٪ (%d) | %s |' % (GN.get(q, q), s.sum(), pc(k['ok'][s].mean()), pc(k['ok2'][s].mean()), pc(sh.sum() / s.sum()), sh.sum(), ('%d/%d = %s٪' % (k['ok'][sh].sum(), sh.sum(), pc(k['ok'][sh].mean()))) if sh.any() else '—'))
    md.append(''); return r, k
def calib_table(t, k, md, title):
    md.append('#### معايرة الثقة — %s\n' % title); md.append('| نطاق p | نصيبه من المقاطع | متوسط p | صواب الأول | صواب أحد الأولين | n |\n|---|---|---|---|---|---|')
    ok_ = ~t['low'] & (t['p'] >= 0); w = O.cellw(t['y'], t['g']); out = []
    for a, b in ((0, 0.5), (0.5, 0.75), (0.75, 0.9), (0.9, 1.01)):
        s = ok_ & (k['P'] >= a) & (k['P'] < b)
        row = (a, b, float(w[s].sum() / w.sum()), float((k['P'] * w)[s].sum() / max(w[s].sum(), 1e-12)), float((k['ok'] * w)[s].sum() / max(w[s].sum(), 1e-12)), float((k['ok2'] * w)[s].sum() / max(w[s].sum(), 1e-12)), int(s.sum()), float(k['ok'][s].mean()) if s.any() else float('nan'), float(k['ok2'][s].mean()) if s.any() else float('nan')); out.append(row)
        md.append('| %.2f–%.2f | %s٪ | %.2f | %s٪ (خام %s٪) | %s٪ (خام %s٪) | %d |' % (a, min(b, 1), pc(row[2]), row[3], pc(row[4]), pc(row[7]), pc(row[5]), pc(row[8]), row[6]))
    md.append(''); return out
def conf_md(t, md, title):
    M = np.zeros((8, 8), int)
    for a, b in zip(t['y'], t['p']):
        if b >= 0: M[a, b] += 1
    md.append('#### مصفوفة الالتباس — %s (أعداد المقاطع؛ الصف الموسوم والعمود المقدَّر)\n' % title); md.append('| | ' + ' | '.join(AR[i] for i in C.IDS) + ' | المجموع | الصواب |\n' + '|---' * 11 + '|')
    for a in range(8): md.append('| **%s** | ' % AR[C.IDS[a]] + ' | '.join(('**%d**' % M[a, b]) if a == b else str(M[a, b]) for b in range(8)) + ' | %d | %s٪ |' % (M[a].sum(), pc(M[a, a] / max(M[a].sum(), 1))))
    md.append(''); return M.tolist()
def base_tables(ids, groups):
    """خط الأساس (المرحلة الأولى) والبديل البسيط (قالب نظري بإزاحة مشتركة) للمقاطع نفسها"""
    base = {}
    for l in open(os.path.join(E, 'results/baseline_perfile.jsonl')):
        d = json.loads(l); base[d['id']] = d
    bi = lambda k: C.IDS.index(k) if k in C.IDS else -1; out = {}
    def tab(pf, p2f, shf=None):
        y = np.array([bi(base[i]['maqam']) for i in ids]); return dict(ids=ids, y=y, g=np.array(groups), p=np.array([pf(base[i]) for i in ids]), p2=np.array([p2f(base[i]) for i in ids]), margin=np.zeros(len(ids)), voiced=np.ones(len(ids)), low=np.zeros(len(ids), bool), shown_base=np.array([shf(base[i]) for i in ids]) if shf else None)
    q = lambda d: d['runs']['whole']['q']; fo = lambda d: (q(d).get('forced') or {})
    out['fit'] = tab(lambda d: bi(fo(d).get('best')), lambda d: bi(fo(d).get('second')), lambda d: q(d).get('sug') is not None)
    f = lambda d: ((d['runs']['whole'].get('f') or d['runs'].get('180', {}).get('f') or {}).get('top') or [None, None]) + [None]
    out['guess'] = tab(lambda d: bi(f(d)[0]), lambda d: bi(f(d)[1]))
    return out
def simple_alt(locked):
    items = C.load_all(locked=locked); H = est.clip_hist(items, 'hf', 10); S = est.norm_scores(est.score_all(H, est.theo_templates(20), 'cos')); out = {}
    for name, P in (('theo', None), ('theo_cues', 0.05 * est.cue_prior(items, {'cue_last': 1.0}, 30) + 0.3 * C.fin_hist(items, 20, 0) - 2 * est.below(items))):
        p, p2, sc, bs = est.decide(S, P); out[name] = dict(ids=[it['id'] for it in items], y=np.array([it['y'] for it in items]), g=np.array([it['group'] for it in items]), p=p, p2=p2, margin=np.zeros(len(items)), voiced=np.ones(len(items)), low=np.zeros(len(items), bool))
    return out
def short(t):
    k = mk(t); ix = np.arange(len(t['y'])); return dict(n=len(ix), cba=k['cba'](k['ok'], ix), rb=k['rb'](k['ok'], ix), cba2=k['cba'](k['ok2'], ix), rb2=k['rb'](k['ok2'], ix), shown=k['rb'](k['shown'], ix), acc_shown=float((k['ok'] * k['shown']).sum() / max(k['shown'].sum(), 1)), n_shown=int(k['shown'].sum()))
if __name__ == '__main__':
    which = sys.argv[1] if len(sys.argv) > 1 else 'dev'; md = []; S = {}
    R = O.load(os.path.join(E, 'p2/out_%s*.jsonl' % which)); t = O.table(R, 'whole'); name = 'التطوير (ترك-القارئ-خارجاً)' if which == 'dev' else 'المجموعة المقفلة'
    r, k = report(t, 'المقدِّر الجديد — ' + name + ' — المقطع الكامل', md); S['new'] = r
    S['calib'] = calib_table(t, k, md, name); S['confusion'] = conf_md(t, md, 'المقدِّر الجديد، ' + name)
    B = base_tables(t['ids'], t['g'].tolist()); A = simple_alt(which == 'test')
    md.append('### المقارنة على المقاطع نفسها (المقطع الكامل)\n'); md.append('| الطريقة | الأول: خلايا | الأول: بالقارئ | الأولان: خلايا | الأولان: بالقارئ |\n|---|---|---|---|---|'); S['compare'] = {}
    for nm, tt in (('خط الأساس: maqamFit بقرار آخر نغمة (٨٫٠)', B['fit']), ('خط الأساس: guessMaqam لمسار الملف (٨٫٠)', B['guess']), ('البديل البسيط: قالب نظري بإزاحة مشتركة للقرار', A['theo']), ('القالب النظري + إشارات القرار (بلا قوالب متعلَّمة)', A['theo_cues']), ('**المقدِّر الجديد**', t)):
        s = short(tt); S['compare'][nm] = s; md.append('| %s | %s٪ | %s٪ | %s٪ | %s٪ |' % (nm, pc(s['cba']), pc(s['rb']), pc(s['cba2']), pc(s['rb2'])))
    sb = B['fit']['shown_base']; yb = B['fit']['y']; pb = B['fit']['p']; S['base_shown'] = dict(n=int(sb.sum()), ok=int((sb & (pb == yb)).sum()), total=len(sb))
    md.append('\nخط الأساس كان يعرض اقتراحاً في %d من %d (%s٪) ويصيب في %d منها (%s٪).\n' % (sb.sum(), len(sb), pc(sb.mean()), (sb & (pb == yb)).sum(), pc((sb & (pb == yb)).sum() / max(sb.sum(), 1))))
    md.append('### أثر طول المقطع (أول كذا ثانية، فينتهي غالباً بلا قفلة)\n'); md.append('| الطول | n | الأول: خلايا | الأول: بالقارئ | الأولان: خلايا | يُعرض (بالقارئ) | صواب المعروض |\n|---|---|---|---|---|---|---|'); S['length'] = {}
    for L in ('8', '15', '30', 'whole'):
        s = short(O.table(R, L)); S['length'][L] = s; md.append('| %s | %d | %s٪ | %s٪ | %s٪ | %s٪ | %s٪ (%d) |' % ('كامل' if L == 'whole' else L + ' ث', s['n'], pc(s['cba']), pc(s['rb']), pc(s['cba2']), pc(s['shown']), pc(s['acc_shown']), s['n_shown']))
    md.append('')
    if which == 'test':
        h = t['g'] == 'H1'; tn = O.table(R, 'whole', '_noH1'); s1 = short({a: (b[h] if isinstance(b, np.ndarray) else [x for x, f in zip(b, h) if f]) for a, b in t.items()}); s2 = short(tn); S['H1_strict'] = dict(shipped=s1, noH1=s2)
        md.append('### نصف Maqam478 المقفل: بقوالب التطبيق (فيها نصفه الآخر، فالقارئان مرئيان) مقابل قوالب بلا أي مقطع من Maqam478\n')
        md.append('| القوالب | n | الأول | الأولان | يُعرض | صواب المعروض |\n|---|---|---|---|---|---|')
        for nm, s in (('قوالب التطبيق (ALL)', s1), ('بلا Maqam478 (صارم)', s2)): md.append('| %s | %d | %s٪ | %s٪ | %s٪ | %s٪ (%d) |' % (nm, s['n'], pc(s['rb']), pc(s['rb2']), pc(s['shown']), pc(s['acc_shown']), s['n_shown']))
        md.append('')
    json.dump(S, open(os.path.join(E, 'results/phase2_%s_summary.json' % which), 'w'), ensure_ascii=False, indent=1, default=float)
    open(os.path.join(E, 'results/phase2_%s_tables.md' % which), 'w').write('\n'.join(md) + '\n'); print('\n'.join(md))
