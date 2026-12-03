# معيار رقمي واحد لكل درجات المقامات الثمانية (بعد المراجعة المستقلة)
# ١) التسجيلات الصارمة فقط: القرار = أفضل مطابقة للقالب، وآخر نغمة ثابتة توافقه (±٦٠ سنتاً). حذف المكرَّر.
# ٢) المجموعة = قارئ واحد (أو أسرة أداء)، ٥ تسجيلات صارمة فأكثر. التقدير = قمة المدرّج المجمَّع (كل تسجيل بوزن واحد)
#    في [قيمة التطبيق ± ٧٥]، وفاصل ثقة ٩٥٪ بإعادة المعاينة على التسجيلات.
# ٣) «القياس يقول بالتغيير»: مجموعتان فأكثر من مدرستين فأكثر فاصلُ كلٍّ منهما كلُّه في جهة واحدة من قيمة التطبيق،
#    ولا مجموعة فاصلها كله في الجهة الأخرى، ووسيط تقديرات المجموعات يبعد ١٠ سنتات فأكثر.
# ٤) «المكتوب يوافق»: أكثر من نصف وزن المراجع المستقلة في الجهة نفسها (|فرق| ≥ ٣). مقام وورلد وأبو شميس مرجع واحد،
#    والمنقول بواسطة واحدة نصف وزن.
# ٥) القيمة الجديدة = منتصف التداخل بين مدى تقديرات المجموعات في تلك الجهة ومدى المكتوب في تلك الجهة، مقرّبة إلى ٥؛
#    فإن لم يتداخلا بقيت القيمة مع «ظن». وكل درجة يخالفها فاصل مجموعة واحدة على الأقل ولم تتغيّر: «ظن».
import sys, json, collections, numpy as np
sys.path.insert(0, '/home/claude/work/measure')
import aggregate as A, mlib

RES = sys.argv[1:] or ['/home/claude/work/results_v2/maqam478.jsonl', '/home/claude/work/results_v2/archive_org.jsonl', '/home/claude/work/results_v2/omari.jsonl']
DUP = ['mustafa-ajam-18.mp3', 'mustafa-bayat-68.mp3', 'alfirdwsiy1433_gmail_105_201802', 'Mustafa-nahavand_10.mp3', 'Mustafa-nahavand_36.mp3', 'mustafa-rast-52.mp3', '1218P__1218_p']
APP = {'bayati':[0,150,300,500,700,800,1000], 'rast':[0,200,350,500,700,900,1050], 'sikah':[0,150,350,550,700,850,1050],
       'saba':[0,150,300,400,700,800,1000], 'ajam':[0,200,400,500,700,900,1100], 'nahawand':[0,200,300,500,700,800,1000],
       'hijaz':[0,100,400,500,700,800,1000], 'kurd':[0,100,300,500,700,800,1000]}   # قيم ٧٫٩ (سابعة النهاوند بصورة النزول؛ صورتها الصاعدة في الصور)
H = 0.5
W = {  # (قيمة، وزن) لكل مرجع مستقل — من written_refs.md؛ مقام وورلد+أبو شميس = وسيط أرقامهما
 'bayati':{2:[(143,1),(155,1),(149,1),(153,1),(151,1)],3:[(294,1),(293,1),(298,1),(294,1),(298,1)],4:[(498,1),(499,1),(502,1),(498,1),(500,1)],5:[(704.5,1),(702,1),(702,1),(702,1),(694,1)],6:[(792,1),(796,1),(810,1),(816,1)],7:[(996,1),(999,1),(1000,1),(996,1),(998,1)]},
 'rast':{2:[(204,1),(201,1),(200,1),(204,1),(198,1)],3:[(353,1),(356,1),(349,1),(357,1),(352,1)],4:[(498,1),(494,1),(498,1),(498,1),(496,1)],5:[(702,1),(700,1),(702,1),(702,1),(699,1)],6:[(906,1),(903,1),(902,1),(906,1),(892,1)],7:[(1060,1),(1047,1),(1051,1),(1059,1),(1038,1)]},
 'sikah':{2:[(133,1),(138,1),(149,1),(141,1),(146,1)],3:[(337,1),(344,1),(353,1),(345,1),(347,1)],4:[(541,1),(548,1),(553,1),(549,1)],5:[(698,1),(692,1),(702,1),(702,1)],6:[(835,1),(844,1),(851,1),(843,1),(844,1)],7:[(1039,1),(1045,1),(1051,1),(1047,1),(1043,1)]},
 'saba':{2:[(143.5,1),(155,1),(149,1),(153,1),(160,H)],3:[(294,1),(293,1),(298,1),(294,1),(300,H)],4:[(389.5,1),(403,1),(390,1),(386,1),(395,H),(373,H)],5:[(698.5,1),(702,1),(702,1),(702,1)],6:[(792,1),(796,1),(810,1),(816,1)],7:[(996,1),(999,1),(1000,1),(996,1)]},
 'ajam':{2:[(204,1),(203,1),(190,1),(199,1)],3:[(397,1),(404,1),(390,1),(399,1)],4:[(498,1),(504,1),(483,1),(495,1)],5:[(702,1),(696,1),(688,1),(698,1)],6:[(906,1),(902,1),(892,1),(897,1)],7:[(1110,1),(1106,1),(1092,1),(1097,1)]},
 'nahawand':{2:[(204,1),(201,1),(204,1),(204,1),(198,1)],3:[(290.5,1),(308.5,1),(299,1),(316,1),(295,1)],4:[(498,1),(494,1),(512,1),(498,1),(495,1)],5:[(702,1),(700,1),(702,1),(702,1),(698,1)],6:[(825,1),(803,1),(793,1),(816,1),(788,1)],7:[(993,1),(997,1),(995,1),(1020,1)]},
 'hijaz':{2:[(121,1),(115,1),(95,1),(112,1),(100,1)],3:[(384,1),(403,1),(390,1),(386,1),(404,1)],4:[(498,1),(499,1),(498,1),(498,1),(503,1)],5:[(704.5,1),(702,1),(698,1),(702,1),(694,1)],6:[(797.5,1),(796,1),(790,1),(816,1)],7:[(996,1),(999,1),(996,1),(996,1),(997,1)]},
 'kurd':{2:[(90,1),(107.5,1),(93,1),(112,1)],3:[(294,1),(293,1),(298,1),(294,1)],4:[(498,1),(499,1),(502,1),(498,1)],5:[(703,1),(702,1),(702,1),(702,1)],6:[(792,1),(796,1),(810,1),(816,1)],7:[(996,1),(999,1),(1000,1),(996,1)]}}

def group(r):
    s, rc, sc = r['source'], r['reciter'], r['school']
    if s == 'maqam478': return ('بليلة وأيوب', 'حجازي')
    if s == 'ia:mustafa_ismail_blogfa': return ('مصطفى إسماعيل', 'مصري')
    if sc == 'egyptian': return ('مصريون آخرون', 'مصري')
    if rc == 'mishary_alafasy': return ('العفاسي', 'حجازي خليجي')
    if rc == 'saad_al_ghamdi': return ('الغامدي', 'حجازي خليجي')
    if rc == 'ahmad_al_nufais': return ('النفيس', 'حجازي خليجي')
    if rc == 'raad_al_kurdi': return ('رعد الكردي', 'عراقي')
    if rc == 'faisal_omari': return ('فيصل العمري', 'أخرى')
    return None

R = [r for r in A.load(RES) if not any(d in r['path'] for d in DUP)]
for r in R: r['g'] = group(r)
ALL = [r for r in R if r['g']]
import os
S = [r for r in ALL if r['info'].get('agree') is True] if os.environ.get('MODE') != 'all' else ALL
rng = np.random.default_rng(1)

def pooled_peak(rs, v, half=75, sig=7.0):
    h = np.zeros(mlib.NB)
    for r in rs:
        tot = sum(d for t, d, x in r['notes'])
        for t, d, x in r['notes']: h[int(round(((x - r['tonic']) % 1200) / mlib.BIN)) % mlib.NB] += d / tot
    hs = mlib.smooth(h, sig)
    best = None
    for pos, val in mlib.peaks(hs, min_rel=0.0, min_sep=20):
        if abs(mlib.sdiff(pos, v)) <= half and (best is None or val > best[1]): best = (pos, val)
    return None if best is None else v + mlib.sdiff(best[0], v)

def est(rs, v, B=300):
    p = pooled_peak(rs, v)
    if p is None: return None
    bs = [pooled_peak([rs[i] for i in rng.integers(0, len(rs), len(rs))], v) for _ in range(B)]
    bs = [b for b in bs if b is not None]
    if len(bs) < B * 0.8: return (p, -1e9, 1e9, len(rs))       # غير مستقر: فاصل مفتوح
    return (p, float(np.percentile(bs, 2.5)), float(np.percentile(bs, 97.5)), len(rs))

def wside(wl, v):
    tot = sum(w for _, w in wl); up = sum(w for x, w in wl if x - v >= 3); dn = sum(w for x, w in wl if v - x >= 3)
    if up > tot / 2: return 1, [x for x, w in wl if x - v >= 3]
    if dn > tot / 2: return -1, [x for x, w in wl if v - x >= 3]
    return 0, []

rows = []; out = {}
for m, app in APP.items():
    G = collections.defaultdict(list)
    for r in S:
        if r['maqam'] == m: G[r['g']].append(r)
    G = {g: rs for g, rs in G.items() if len(rs) >= 5}
    for k in range(2, 8):
        v = app[k - 1]; E = {}
        for g, rs in G.items():
            e = est(rs, v)
            if e: E[g] = e
        side_g = {g: (1 if e[1] > v else -1 if e[2] < v else 0) for g, e in E.items()}
        pts = [e[0] for e in E.values()]
        med = float(np.median(pts)) if pts else v
        msig = 0; mrange = []
        for sd in (1, -1):
            gs = [g for g, s in side_g.items() if s == sd]
            if len({g[1] for g in gs}) >= 2 and not any(s == -sd for s in side_g.values()) and sd * (med - v) >= 10:
                msig = sd; mrange = [E[g][0] for g in gs]
        ws, wr = wside(W[m][k], v)
        new = None; why = ''
        if msig and ws == msig:
            lo, hi = max(min(mrange), min(wr)), min(max(mrange), max(wr))
            if lo <= hi: new = int(5 * round((lo + hi) / 2 / 5)); why = 'تغيير'
            else: why = 'لا تداخل'
        far = [g for g, s in side_g.items() if s != 0 and abs(E[g][0] - v) >= 10]
        contra = msig != 0 or (ws != 0 and any(np.sign(E[g][0] - v) == ws for g in far)) or len({np.sign(E[g][0] - v) for g in far}) == 1 and len({g[1] for g in far}) >= 2
        verdict = (f'← {new}' if new is not None else ('ظن' if contra else 'يبقى'))
        out[f'{m}{k}'] = dict(app=v, groups={g[0]: [round(e[0]), round(e[1]), round(e[2]), e[3]] for g, e in E.items()}, med=round(med),
                              msig=msig, wside=ws, wrange=[min(wr), max(wr)] if wr else [], verdict=verdict, why=why)
        gtxt = '  '.join(f"{g[0]}:{e[0]:.0f}[{e[1]:.0f}–{e[2]:.0f}]n{e[3]}" for g, e in sorted(E.items(), key=lambda x: x[0][1]))
        rows.append(f"{m:<9}{k} app={v:<5} med={med:<6.0f} قياس={msig:+d} مكتوب={ws:+d}{'(' + str(round(min(wr))) + '–' + str(round(max(wr))) + ')' if wr else ''}  => {verdict} {why}\n      {gtxt}")

# الصور (وجهان للدرجة): نسبة مدة الوجه الثاني في كل تسجيل، ووسيطها لكل مجموعة، وبحسب السياق مجمَّعاً
FORMS = {'hijaz6': ('hijaz', (760, 815), (815, 880)), 'bayati6': ('bayati', (760, 815), (815, 880)), 'sikah4': ('sikah', (410, 490), (510, 590)), 'nahawand7': ('nahawand', (960, 1040), (1060, 1130))}
ftxt = []
for key, (m, a, b) in FORMS.items():
    G = collections.defaultdict(list); C = collections.defaultdict(lambda: [0.0, 0.0])
    for r in S:
        if r['maqam'] != m: continue
        ns = r['notes']; da = db = 0.0
        for i, (t, d, x) in enumerate(ns):
            rel = (x - r['tonic']) % 1200
            ina, inb = a[0] <= rel < a[1], b[0] <= rel < b[1]
            if not (ina or inb): continue
            da += d * ina; db += d * inb
            pv = ns[i - 1] if i > 0 and t - (ns[i - 1][0] + ns[i - 1][1]) <= 0.6 else None
            nx = ns[i + 1] if i + 1 < len(ns) and ns[i + 1][0] - (t + d) <= 0.6 else None
            if pv and nx:
                p_, n_ = pv[2] - x, nx[2] - x
                if 60 <= abs(p_) <= 450 and 60 <= abs(n_) <= 450:
                    c = 'صاعد' if p_ < 0 < n_ else 'نازل' if p_ > 0 > n_ else 'قمة' if p_ < 0 and n_ < 0 else 'قاع'
                    C[c][1 if inb else 0] += d
        if da + db >= 0.3: G[r['g']].append(db / (da + db))
    gl = '  '.join(f"{g[0]}:{np.median(v):.0%}n{len(v)}" for g, v in sorted(G.items(), key=lambda x: x[0][1]) if len(v) >= 5)
    cl = '  '.join(f"{c}:{v[1] / (v[0] + v[1]):.0%}" for c, v in C.items() if v[0] + v[1] >= 2)
    ftxt.append(f"{key}: نسبة الوجه {b} — {gl}\n      بالسياق (كل المجموعات): {cl}")
    out['form_' + key] = dict(groups={g[0]: [round(float(np.median(v)), 2), len(v)] for g, v in G.items() if len(v) >= 5}, ctx={c: round(v[1] / (v[0] + v[1]), 2) for c, v in C.items() if v[0] + v[1] >= 2})

head = f"تسجيلات: {len(R)} بعد حذف المكرَّر؛ في المجموعات {len(ALL)}؛ الصارمة {len(S)} ({len(S) / len(ALL):.0%})"
txt = head + '\n\n' + '\n'.join(rows) + '\n\nالصور:\n' + '\n'.join(ftxt)
open('/home/claude/work/results_v2/decide_' + os.environ.get('MODE', 'strict') + '.txt', 'w').write(txt)
json.dump(out, open('/home/claude/work/results_v2/decide_' + os.environ.get('MODE', 'strict') + '.json', 'w'), ensure_ascii=False, indent=1)
print(head)
for l in rows:
    if '=> يبقى' not in l: print(l)
print('\n'.join(ftxt))
