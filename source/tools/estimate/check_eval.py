# تقييم مجموعة الفحص الجديدة (مرة واحدة): قطع ٣٠ ث وأزواجها المضمومة؛ فواصل الثقة بإعادة معاينة المواد (عناقيد)
import sys, json, csv, numpy as np, collections; sys.path.insert(0, '/home/claude/work/eval/p2')
E = '/home/claude/work/eval'; rng = np.random.default_rng(93)
man = {r['item']: r for r in csv.DictReader(open(E + '/p3/manifest_check.csv'))}
R = [json.loads(l) for l in open(E + '/p3/check_out.jsonl')]; dup = {(o['item'], o['k']) for o in json.load(open(E + '/p3/check_dups.json'))}
AR = {'bayati': 'بياتي', 'rast': 'رست', 'sikah': 'سيكاه', 'saba': 'صبا', 'ajam': 'عجم', 'nahawand': 'نهاوند', 'hijaz': 'حجاز', 'kurd': 'كرد'}
def units(kind):
    U = []
    for r in R:
        if kind == 'one':
            if (r['item'], r['k']) in dup: continue
            e = r['one']; U.append(dict(item=r['item'], y=r['maqam'], e=e, low=r['low']))
        elif 'pair' in r:
            if (r['item'], r['k']) in dup or (r['item'], r['k'] - 1) in dup: continue
            U.append(dict(item=r['item'], y=r['maqam'], e=r['pair'], low=r['pairLow']))
    return U
def stats(U):
    n = len(U); ans = [u for u in U if u['e']]; f1 = sum(u['e']['id'] == u['y'] for u in ans); f2 = sum(u['y'] in (u['e']['id'], u['e']['id2']) for u in ans)
    sh = [u for u in ans if u['e']['sure'] and not u['low']]; ok = sum(u['e']['id'] == u['y'] for u in sh)
    r25 = sum(1 for u in ans if u['e']['voiced'] >= 25)
    return dict(n=n, ans=len(ans), f1=f1 / max(len(ans), 1), f2=f2 / max(len(ans), 1), shown=len(sh), ok=ok, r25=r25)
def boot(U, fn, B=4000):
    by = collections.defaultdict(list)
    for u in U: by[u['item']].append(u)
    items = sorted(by); v = []
    for _ in range(B):
        S = []
        for i in rng.integers(0, len(items), len(items)): S += by[items[i]]
        v.append(fn(S))
    return np.nanpercentile(v, 2.5), np.nanpercentile(v, 97.5)
pc = lambda x: '—' if x != x else '%.1f' % (100 * x)
md = []; S = {}
for kind, title in (('one', 'قطع ٣٠ ث مفردة'), ('pair', 'أزواج متتالية مضمومة (٦٠ ث، مسار ضمّ الآيات)')):
    U = units(kind); s = stats(U)
    acc = lambda X: (lambda t: t['ok'] / t['shown'] if t['shown'] else float('nan'))(stats(X)); rate = lambda X: (lambda t: t['shown'] / max(t['n'], 1))(stats(X)); f1 = lambda X: stats(X)['f1']; f2 = lambda X: stats(X)['f2']
    ca, cr, c1, c2 = boot(U, acc), boot(U, rate), boot(U, f1), boot(U, f2)
    by = collections.defaultdict(list)
    for u in U: by[u['item']].append(u)
    im = [stats(v) for v in by.values()]; ish = [t['ok'] / t['shown'] for t in im if t['shown'] >= 3]
    S[kind] = dict(total=s, acc_ci=ca, rate_ci=cr, f1_ci=c1, f2_ci=c2, item_mean_f1=float(np.mean([t['f1'] for t in im])), items_with_shown=sum(t['shown'] > 0 for t in im))
    md.append('### %s (n=%d من %d مادة)\n' % (title, s['n'], len(by)))
    md.append('- يُعرض (ثقة ≥ ٠٫٩، صوت ≥ ٢٥ ث، ثقة الرسم غير منخفضة): **%d من %d = %s٪** [%s–%s]؛ **صوابها %d من %d = %s٪** [%s–%s] (الفواصل بعناقيد المواد).' % (s['shown'], s['n'], pc(s['shown'] / s['n']), pc(cr[0]), pc(cr[1]), s['ok'], s['shown'], pc(s['ok'] / s['shown'] if s['shown'] else float('nan')), pc(ca[0]), pc(ca[1])))
    md.append('- مُجبَراً (بين ما أُجيب عنه، %d؛ الباقي ثقة رسمه منخفضة فلا يُحلَّل): الأول %s٪ [%s–%s]، ضمن الأولين %s٪ [%s–%s]؛ متوسط المواد للأول %s٪. ما بلغ ٢٥ ث صوتاً: %d.' % (s['ans'], pc(s['f1']), pc(c1[0]), pc(c1[1]), pc(s['f2']), pc(c2[0]), pc(c2[1]), pc(S[kind]['item_mean_f1']), s['r25'])); md.append('')
    md.append('| المادة | الوسم (من العنوان) | القارئ | n | أُجيب | الأول | الأولان | بلغ ٢٥ ث | يُعرض | صواب المعروض | أكثر ما قُدِّر |\n|---|---|---|---|---|---|---|---|---|---|---|')
    for it in sorted(by):
        t = stats(by[it]); m = man[it]; top = collections.Counter(u['e']['id'] for u in by[it] if u['e']).most_common(2)
        md.append('| %s `%s` | %s | %s | %d | %d | %s٪ | %s٪ | %d | %d | %s | %s |' % (it, m['ia'][:28], AR[m['maqam']], m['reciter'], t['n'], t['ans'], pc(t['f1']), pc(t['f2']), t['r25'], t['shown'], ('%d/%d' % (t['ok'], t['shown'])) if t['shown'] else '—', '، '.join('%s %d' % (AR[a], b) for a, b in top)))
    md.append('')
    sh = [u for u in U if u['e'] and u['e']['sure'] and not u['low']]; wrong = collections.Counter((u['y'], u['e']['id']) for u in sh if u['e']['id'] != u['y'])
    md.append('أخطاء المعروض (الموسوم ← المقدَّر): ' + ('، '.join('%s←%s %d' % (AR[a], AR[b], n) for (a, b), n in wrong.most_common()) or 'لا شيء') + '.'); md.append('')
    # نطاقات الثقة عند ≥ ٢٥ ث (لعبارات مسار الملف)
    md.append('| نطاق p (صوت ≥ ٢٥ ث) | n | الأول | أحد الأولين |\n|---|---|---|---|')
    for a, b in ((0.9, 1.01), (0.75, 0.9), (0.5, 0.75), (0, 0.5)):
        X = [u for u in U if u['e'] and u['e']['voiced'] >= 25 and a <= u['e']['p'] < b]
        md.append('| %.2f–%.2f | %d | %s٪ | %s٪ |' % (a, min(b, 1), len(X), pc(np.mean([u['e']['id'] == u['y'] for u in X]) if X else float('nan')), pc(np.mean([u['y'] in (u['e']['id'], u['e']['id2']) for u in X]) if X else float('nan'))))
    md.append('')
json.dump(S, open(E + '/results/phase3_check_summary.json', 'w'), ensure_ascii=False, indent=1, default=float)
open(E + '/results/phase3_check_tables.md', 'w').write('\n'.join(md) + '\n'); print('\n'.join(md))
