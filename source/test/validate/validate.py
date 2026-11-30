"""تحقق خط اللحن من تلاوات القرّاء الحقيقية. التشغيل: python3 test/validate/validate.py [--quick]
يكتب results_<variant>.json ويطبع الجداول (تُنسخ إلى REPORT.md)."""
import sys, os, json, subprocess, numpy as np, hashlib
sys.path.insert(0, os.path.dirname(__file__)); import refpitch as R
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../..'))
AUD = '/home/claude/maqam-repo/audio'; CACHE = '/tmp/vcache'; os.makedirs(CACHE, exist_ok=True)
RECS = ['basit', 'minshawi', 'husarym']
AYAT = [('001', a) for a in range(1, 8)] + [('088', a) for a in range(17, 21)]
D = None
def data():
    global D
    if D is None:
        js = "global.window={};eval(require('fs').readFileSync('%s/src/data.js','utf8'));console.log(JSON.stringify(window.MAQAM_DATA.maqamat.map(m=>({id:m.id,name:m.name,fam:m.family||m.fam||null,asc:m.asc,desc:m.desc||null}))))" % ROOT
        D = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)
    return D
FAM = {'bayati': 'Bayati', 'husayni': 'Bayati', 'shuri': 'Bayati', 'muhayyar': 'Bayati', 'ushaq': 'Bayati',
       'rast': 'Rast', 'suznak': 'Rast', 'nairuz': 'Rast', 'mahur': 'Rast', 'kirdan': 'Rast', 'nikriz': 'Nahawand',
       'sikah': 'Sika', 'huzam': 'Sika', 'iraq': 'Sika', 'bastanikar': 'Sika', 'saba': 'Saba', 'zamzam': 'Saba',
       'ajam': 'Ajam', 'jiharkah': 'Ajam', 'shawq': 'Ajam', 'ajam_ush': 'Ajam', 'nahawand': 'Nahawand', 'murassa': 'Nahawand',
       'hijaz': 'Hijaz', 'hijazkar': 'Hijaz', 'shahnaz': 'Hijaz', 'zanjaran': 'Hijaz', 'kurd': 'Kurd', 'hkkurd': 'Kurd'}

def f32(path, sr=48000, tag='clean', mod=None):
    key = hashlib.md5((path + tag + str(sr)).encode()).hexdigest()[:12]; out = os.path.join(CACHE, key + '.f32')
    if not os.path.exists(out):
        x = R.decode(path, sr)
        if mod: x = mod(x, sr).astype(np.float32)
        x.astype(np.float32).tofile(out)
    return out

def run_app(variant, jobs):
    jf = os.path.join(CACHE, 'jobs_%s.json' % variant); of = os.path.join(CACHE, 'out_%s.json' % variant)
    json.dump(jobs, open(jf, 'w'))
    subprocess.run(['node', os.path.join(HERE, 'app_track.js'), variant, jf, of], check=True)
    return {r['id']: r for r in json.load(open(of))}

def smooth(c, k1=7, k2=5):
    """وسيط ثم متوسط داخل كل مقطع مصوَّت (مثل خط التطبيق) — على المرجع"""
    out = np.full_like(c, np.nan); v = ~np.isnan(c); i = 0
    while i < len(c):
        if not v[i]: i += 1; continue
        j = i
        while j < len(c) and v[j]: j += 1
        s = c[i:j]; m = np.array([np.median(s[max(0, q - k1 // 2):q + k1 // 2 + 1]) for q in range(len(s))])
        out[i:j] = [np.mean(m[max(0, q - k2 // 2):q + k2 // 2 + 1]) for q in range(len(s))]; i = j
    return out

def turns(ts, cs, H=70):
    mv = []; P = [(t, c) for t, c in zip(ts, cs) if not np.isnan(c)]
    if len(P) < 2: return mv
    lo = hi = P[0]; st = ex = None; d = 0
    for p in P:
        if not d:
            if p[1] < lo[1]: lo = p
            if p[1] > hi[1]: hi = p
            if p[1] - lo[1] > H: d = 1; st = lo; ex = p
            elif hi[1] - p[1] > H: d = -1; st = hi; ex = p
            continue
        if d * (p[1] - ex[1]) >= 0: ex = p
        elif d * (ex[1] - p[1]) > H: mv.append((st[0], ex[0], d)); st = ex; ex = p; d = -d
    if d and abs(ex[1] - st[1]) > H: mv.append((st[0], ex[0], d))
    return mv

def runs_split(ts, cs, gap=0.15):
    """يقسم المرجع إلى مقاطع عند صمت > gap ويحسب الحركات لكل مقطع (كما يفعل التطبيق)"""
    out = []; cur = []
    for t, c in zip(ts, cs):
        if np.isnan(c): continue
        if cur and t - cur[-1][0] > gap: out.append(cur); cur = []
        cur.append((t, c))
    if cur: out.append(cur)
    return out

def holds(ts, cs, dur=0.25, span=60):
    out = []; v = [(t, c) for t, c in zip(ts, cs) if not np.isnan(c)]; i = 0
    while i < len(v):
        j = i; lo = hi = v[i][1]
        while j + 1 < len(v) and v[j + 1][0] - v[j][0] <= 0.07 and max(hi, v[j + 1][1]) - min(lo, v[j + 1][1]) <= span:
            j += 1; lo = min(lo, v[j][1]); hi = max(hi, v[j][1])
        if v[j][0] - v[i][0] >= dur: out.append((v[i][0], v[j][0], float(np.median([q[1] for q in v[i:j + 1]])))); i = j + 1
        else: i += 1
    return out

def med5(c):
    o = c.copy()
    for i in range(len(c)):
        if np.isnan(c[i]): continue
        w = c[max(0, i - 2):i + 3]; w = w[~np.isnan(w)]; o[i] = np.sort(w)[len(w) // 2]
    return o

REFE = {}
RMS = {}
def ref_final(ts, cs, e=None):
    """قفلة الآية المرجعية: آخر ثبات (≥٠٫٢٥ ث ضمن ٦٠ سنتاً، مستواه ≥ ثلث وسيط المستوى المصوَّت) — نفس التعريف، على المرجع"""
    h = holds_e(ts, med5(cs), e)
    return h[-1][2] if h else None

def holds_e(ts, cs, e):
    h = holds(ts, cs)
    if e is None: return h
    v = ~np.isnan(cs); em = np.median(e[v]); keep = []
    for t0, t1, c in h:
        m = (ts >= t0) & (ts <= t1)
        if np.median(e[m]) >= 0.33 * em: keep.append((t0, t1, c))
    return keep or h

def hist(cents, tonic):
    c = cents[~np.isnan(cents)]; pc = np.mod(c - tonic, 1200); b = np.zeros(120)
    for v in pc: b[int(round(v / 10)) % 120] += 1
    sm = np.zeros(120)
    for i in range(120):
        for k in range(-3, 4): sm[i] += b[(i + k) % 120] * np.exp(-k * k / 4)
    return sm

def fit(cents, tonic):
    """مطابقة قمم توزيع الدرجات (حول القرار) بدرجات المقامات (سنتات src/data، σ=25¢) — الأفضل لكل عائلة.
    تنفيذ مستقل بلغة أخرى للطريقة نفسها التي يستعملها التطبيق، على طبقة المرجع لا طبقة التطبيق"""
    sm = hist(cents, tonic); tot = sm.sum(); peaks = []
    for i in range(120):
        if sm[i] >= sm[(i - 1) % 120] and sm[i] > sm[(i + 1) % 120]:
            m = sum(sm[(i + k) % 120] for k in range(-3, 4)) / tot
            if m >= 0.04: peaks.append((i * 10, m))
    W = sum(p[1] for p in peaks) or 1; res = {}
    for m in data():
        ds = set(((c % 1200) + 1200) % 1200 for c in m['asc'] + (m['desc'] or []))
        sc = sum(w * np.exp(-(min(abs(((p - c + 1800) % 1200) - 600) for c in ds) / 25) ** 2) for p, w in peaks) / W
        fam = FAM.get(m['id'], m['id'])
        if fam not in res or sc > res[fam][0]: res[fam] = (sc, m['id'])
    return sorted(((v[0], k, v[1]) for k, v in res.items()), reverse=True)

def on_degrees(cents, tonic, mid, tol=35):
    m = next(x for x in data() if x['id'] == mid); ds = sorted(set(((c % 1200) + 1200) % 1200 for c in m['asc'] + (m['desc'] or [])))
    c = np.mod(cents[~np.isnan(cents)] - tonic, 1200)
    d = np.min(np.abs(((c[:, None] - np.array(ds + [1200])[None, :]) + 600) % 1200 - 600), axis=1)
    return float(np.mean(d <= tol))

def metrics(a, rt, rc, segs=None):
    f = np.array([np.nan if v is None else v for v in a['f']], float)
    ac = 1200 * np.log2(f / 55); n = min(len(ac), len(rc)); ac = ac[:n]; rc = rc[:n]; ts = rt[:n]
    av = ~np.isnan(ac); rv = ~np.isnan(rc); both = av & rv
    err = ac[both] - rc[both]
    M = dict(n=int(n), ref_voiced=float(rv.mean()), app_voiced=float(av.mean()),
             vrecall=float((both.sum()) / max(1, rv.sum())), vprec=float(both.sum() / max(1, av.sum())),
             vagree=float((av == rv).mean()),
             mae=float(np.median(np.abs(err))) if len(err) else None,
             p90=float(np.percentile(np.abs(err), 90)) if len(err) else None,
             gross=float(np.mean(np.abs(err) > 100)) if len(err) else None,
             octave=float(np.mean(np.abs(np.abs(err) - 1200) < 200)) if len(err) else None,
             fifth=float(np.mean((np.abs(err) > 300) & (np.abs(np.abs(err) - 1200) >= 200))) if len(err) else None)
    ct = a.get('ct')
    rs = smooth(rc)
    def rat(t):
        i = int(round((t - ts[0]) / 0.02))
        for d in (0, 1, -1, 2, -2, 3, -3):
            j = i + d
            if 0 <= j < n and not np.isnan(rs[j]): return rs[j]
        return None
    if ct:
        ok = tot = 0
        for m in ct['moves']:
            ca, cb = rat(m['a']), rat(m['b'])
            if ca is None or cb is None: continue
            tot += 1; ok += int(np.sign(cb - ca) == m['dir'] and abs(cb - ca) >= 35)
        M['arrow_prec'] = ok / tot if tot else None; M['n_arrows'] = len(ct['moves'])
        rm = []
        for run in runs_split(ts, rs):
            if run[-1][0] - run[0][0] < 0.12: continue
            rm += [x for x in turns([p[0] for p in run], [p[1] for p in run]) if x[1] - x[0] >= 0.06]
        hit = sum(1 for (x0, x1, d) in rm if any(m['dir'] == d and m['a'] < x1 + 0.1 and m['b'] > x0 - 0.1 for m in ct['moves']))
        M['arrow_rec'] = hit / len(rm) if rm else None; M['n_ref_moves'] = len(rm)
        # أعلى نغمة: أعلى نقطة في المرجع المنعَّم ضمن مقاطع ≥ ٠٫١٢ ث
        best = None
        for run in runs_split(ts, rs):
            if run[-1][0] - run[0][0] < 0.12: continue
            for p in run:
                if best is None or p[1] > best[1]: best = p
        pa = ct['peak']['c'] + a['tonicAbs']
        if best: M['peak_dc'] = float(pa - best[1]); M['peak_dt'] = float(ct['peak']['t'] - best[0])
    rf = ref_final(ts, rc, RMS.get(id(rc))); M['ref_final'] = rf; M['app_tonic'] = a['tonicAbs']
    if a.get('fail'): M['fail'] = a['fail']; return M
    M['tonic_err'] = float(a['tonicAbs'] - rf) if rf is not None else None
    # موضع قفلة القارئ المرجعية على اللوحة (بالسنت من خط القرار): يجب أن تكون ≈ ٠
    if ct and rf is not None:
        h = holds_e(ts, med5(rc), RMS.get(id(rc))); t0, t1, c = h[-1]; dr = ct.get('drawn') or []; sh = a['shift']
        vals = [dr[int(round((t - sh) / 0.02))] for t in np.arange(t0, t1, 0.02) if 0 <= int(round((t - sh) / 0.02)) < len(dr) and dr[int(round((t - sh) / 0.02))] is not None]
        M['final_on_line'] = float(np.median(vals)) if vals else None
    # النقل إلى القرار: الخط المرسوم مقابل طبقة التطبيق نفسها ناقص القرار (أمانة التنعيم والتبسيط)، والفروق بين الدرجات محفوظة
    if ct and ct.get('drawn'):
        dr = ct['drawn']; sh = a['shift']; dv = []
        for i in range(n):
            if np.isnan(ac[i]): continue
            j = int(round((ts[i] - sh) / 0.02))
            if 0 <= j < len(dr) and dr[j] is not None: dv.append(dr[j] - (ac[i] - a['tonicAbs']))
        if dv: M['line_dev'] = float(np.median(np.abs(dv))); M['line_p90'] = float(np.percentile(np.abs(dv), 90))
        hh = holds(ts, ac)
        if len(hh) > 1:
            # الفرق بين أول ثبات وآخره: في الطبقة المطلقة وعلى الخط المنقول
            def dat(t0, t1): v = [dr[j] for j in (int(round((t - sh) / 0.02)) for t in np.arange(t0, t1, 0.02)) if 0 <= j < len(dr) and dr[j] is not None]; return np.median(v) if v else None
            a0, a1 = dat(hh[0][0], hh[0][1]), dat(hh[-1][0], hh[-1][1])
            if a0 is not None and a1 is not None: M['interval_err'] = float((a1 - a0) - (hh[-1][2] - hh[0][2]))
    ti = a.get('tonicInfo') or {}; hd = ti.get('hold')
    if hd:
        # القفلة التي اختارها التطبيق: طبقة المرجع المستقل فيها، منسوبةً إلى خط القرار (يجب ≈ ٠)
        m_ = (ts >= hd['t0']) & (ts <= hd['t1']) & ~np.isnan(rc)
        if m_.sum(): M['qafla_ref_dev'] = float(np.median(rc[m_]) - a['tonicAbs'])
        dr = (ct or {}).get('drawn') or []; sh = a['shift']
        vals = [dr[j] for j in (int(round((t - sh) / 0.02)) for t in np.arange(hd['t0'], hd['t1'], 0.02)) if 0 <= j < len(dr) and dr[j] is not None]
        if vals: M['qafla_line'] = float(np.median(vals))
    if segs:
        # توقيتات الكلمات: نسبة الإطارات المصوّتة المرجعية داخل الكلمات، والكلمات التي لا صوت فيها
        inw = np.zeros(n, bool); empty = 0
        for w, s, e in segs:
            m_ = (ts >= s / 1000) & (ts <= e / 1000); inw |= m_
            if m_.sum() and np.mean(rv[m_]) < 0.15: empty += 1
        M['voiced_in_words'] = float(np.mean(inw[rv])) if rv.sum() else None; M['words'] = len(segs); M['silent_words'] = empty
        M['seg_end_vs_audio'] = float(segs[-1][2] / 1000 - ts[rv][-1]) if rv.sum() else None
    return M

def ref_track(path):
    key = hashlib.md5((path + 'ref5').encode()).hexdigest()[:12]; cf = os.path.join(CACHE, key + '.ref.npy')
    if os.path.exists(cf): z = np.load(cf); c = z[1].copy(); RMS[id(c)] = z[2] / z[2].max(); return z[0], c
    x = R.decode(path, 16000); times = 0.032 + 0.02 * np.arange(int((len(x) - 1024) / 320) + 1)
    t, c, e = R.track(x, 16000, times); np.save(cf, np.vstack([t, c, e])); return t, c

def main(variants=('baseline', 'new'), quick=False):
    items = [(r, s, a) for r in RECS for s, a in AYAT]
    if quick: items = items[::4]
    jobs = [dict(id='%s/%s%03d' % (r, s, a), f32=f32('%s/%s/%s%03d.mp3' % (AUD, r, s, a)), sr=48000) for r, s, a in items]
    out = {v: run_app(v, jobs) for v in variants}
    res = {v: {} for v in variants}; refs = {}
    for r, s, a in items:
        k = '%s/%s%03d' % (r, s, a); p = '%s/%s/%s%03d.mp3' % (AUD, r, s, a)
        rt, rc = ref_track(p); refs[k] = (rt, rc)
        sj = '%s/%s/segments_%s.json' % (AUD, r, s); segs = None
        if os.path.exists(sj): segs = json.load(open(sj)).get('%s%03d' % (s, a))
        for v in variants: res[v][k] = metrics(out[v][k], rt, rc, segs); res[v][k]['conf'] = out[v][k].get('conf'); res[v][k]['app_maqam'] = out[v][k].get('maqam'); res[v][k]['guess'] = out[v][k].get('guess'); res[v][k]['ms'] = out[v][k].get('ms'); res[v][k]['essMs'] = out[v][k].get('essMs'); res[v][k]['dur'] = out[v][k].get('dur')
    # مقامات: لكل آية (بقفلتها المرجعية) ولكل قارئ/سورة (قرار = أكثر القفلات تكراراً)
    mq = {}
    for r in RECS:
        for s in sorted(set(x[0] for x in AYAT)):
            ks = ['%s/%s%03d' % (r, s, a) for (s2, a) in AYAT if s2 == s and ('%s/%s%03d' % (r, s, a)) in refs]
            if not ks: continue
            finals = [res[variants[0]][k]['ref_final'] for k in ks if res[variants[0]][k]['ref_final'] is not None]
            # القرار العام: أكثر القفلات تكراراً (عنقود ±٥٠ سنتاً)، والتعادل للأخفض
            best = max(finals, key=lambda f: (sum(abs(g - f) <= 50 for g in finals), -f))
            T = float(np.median([g for g in finals if abs(g - best) <= 50]))
            allc = np.concatenate([refs[k][1] for k in ks])
            fr = fit(allc, T)
            sm = hist(allc, T); pk = [(i * 10, round(float(sum(sm[(i + k) % 120] for k in range(-3, 4)) / sm.sum()), 2)) for i in range(120) if sm[i] >= sm[(i - 1) % 120] and sm[i] > sm[(i + 1) % 120]]
            mq['%s/%s' % (r, s)] = dict(tonic=T, tonic_hz=55 * 2 ** (T / 1200), finals=finals, fit=fr[:3], ondeg=on_degrees(allc, T, fr[0][2]), peaks=[p for p in pk if p[1] >= 0.04])
            for k in ks:
                rf = res[variants[0]][k]['ref_final']
                if rf is None: continue
                fa = fit(refs[k][1], rf); mq[k] = dict(tonic=rf, rel=rf - T, fit=fa[:3], ondeg=on_degrees(refs[k][1], rf, fa[0][2]))
    json.dump(dict(res=res, maqam=mq), open(os.path.join(HERE, 'results.json'), 'w'), indent=1, default=float)
    report(res, mq, variants)

def fmt(v, p=1, pct=False):
    if v is None or (isinstance(v, float) and np.isnan(v)): return '–'
    return ('%.' + str(p) + 'f') % (v * 100 if pct else v) + ('%' if pct else '')

def report(res, mq, variants):
    cols = [('ref_voiced', 'ref voiced', 0, True), ('vrecall', 'voiced recall', 0, True), ('vprec', 'voiced prec.', 0, True), ('mae', 'median |err| ¢', 1, False),
            ('p90', 'p90 |err| ¢', 0, False), ('gross', '>100¢', 1, True), ('octave', 'octave err', 2, True), ('arrow_prec', 'arrows confirmed', 0, True), ('arrow_rec', 'ref moves found', 0, True),
            ('peak_dc', 'peak Δ¢', 0, False), ('peak_dt', 'peak Δt s', 2, False), ('tonic_err', 'tonic−ref final ¢', 0, False), ('final_on_line', 'ref final on line ¢', 0, False), ('qafla_ref_dev', 'qafla (ref pitch) vs line ¢', 0, False), ('qafla_line', 'qafla drawn ¢', 0, False), ('line_dev', 'line vs pitch ¢', 1, False), ('interval_err', 'interval kept ¢', 0, False)]
    for v in variants:
        print('\n### %s' % v)
        print('| ayah | ' + ' | '.join(c[1] for c in cols) + ' | conf |'); print('|' + '---|' * (len(cols) + 2))
        for k, M in res[v].items():
            cf = M.get('conf'); print('| %s | ' % k + ' | '.join(fmt(M.get(c[0]), c[2], c[3]) for c in cols) + ' | %s |' % ('–' if not cf else ('low' if cf.get('low') else 'ok')))
        for r in RECS:
            ks = [k for k in res[v] if k.startswith(r + '/')]
            agg = lambda key, f=np.median: f([res[v][k][key] for k in ks if res[v][k].get(key) is not None]) if ks else None
            print('| **%s (median)** | ' % r + ' | '.join(fmt(agg(c[0]) if c[0] not in ('tonic_err', 'final_on_line', 'peak_dc', 'peak_dt', 'qafla_ref_dev', 'qafla_line', 'interval_err') else agg(c[0], lambda z: np.median(np.abs(z))), c[2], c[3]) for c in cols) + ' | |')
    print('\n### pooled (all %d ayat)' % len(res[variants[0]]))
    print('| variant | voiced recall | voiced prec. | median |err| ¢ | >100¢ frames | octave-err frames | arrows confirmed | ref moves found | peak off >100¢ (ayat) | reciter final off qarar line >50¢ (ayat) | median |final on line| ¢ | low-conf ayat | node ms/ayah (median) |')
    print('|---|---|---|---|---|---|---|---|---|---|---|---|---|')
    for v in variants:
        R_ = list(res[v].values()); W = [m['n'] for m in R_]
        wm = lambda key: np.average([m[key] for m in R_ if m.get(key) is not None], weights=[m['n'] for m in R_ if m.get(key) is not None])
        fo = [abs(m['final_on_line']) for m in R_ if m.get('final_on_line') is not None]
        ms = [m['ms'] for m in R_ if m.get('ms') is not None]
        print('| %s | %s | %s | %s | %s | %s | %s | %s | %d/%d | %d/%d | %.0f | %d | %s |' % (v, fmt(wm('vrecall'), 0, True), fmt(wm('vprec'), 0, True), fmt(wm('mae'), 1), fmt(wm('gross'), 2, True), fmt(wm('octave'), 2, True),
              fmt(wm('arrow_prec'), 0, True), fmt(wm('arrow_rec'), 0, True), sum(1 for m in R_ if m.get('peak_dc') is not None and abs(m['peak_dc']) > 100), len(R_),
              sum(1 for x in fo if x > 50), len(R_), np.median(fo), sum(1 for m in R_ if m.get('conf') and m['conf'].get('low')), ('%.0f' % np.median(ms)) if ms else '–'))
    print('\n### maqam fit')
    print('| key | tonic (Hz) | best family (maqam, score) | runner-up | margin | mass on degrees ±35¢ |'); print('|---|---|---|---|---|---|')
    for k, M in mq.items():
        f = M['fit']; t = M.get('tonic_hz') or 55 * 2 ** (M['tonic'] / 1200)
        print('| %s | %.1f%s | %s (%s, %.2f) | %s (%.2f) | %.2f | %s |%s' % (k, t, '' if 'rel' not in M else ' (%+.0f¢ vs surah)' % M['rel'], f[0][1], f[0][2], f[0][0], f[1][1], f[1][0], f[0][0] - f[1][0], fmt(M['ondeg'], 0, True), ' peaks ¢(mass): ' + ', '.join('%d(%d%%)' % (c, w * 100) for c, w in M['peaks']) if 'peaks' in M else ''))

if __name__ == '__main__':
    q = '--quick' in sys.argv; vs = [a for a in sys.argv[1:] if not a.startswith('--')] or ['baseline']
    main(tuple(vs), q)
