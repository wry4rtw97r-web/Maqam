"""ب٥: دقة التتبع الحيّ على تلاوات حقيقية مُضعَفة (ضجيج ومستوى −٤٥ ديسيبل وصوت رجل منخفض) قبل السلسلة الجديدة وبعدها.
المرجع: refpitch على الصوت النظيف نفسه. التشغيل: python3 test/validate/live_validate.py"""
import os, sys, json, subprocess, numpy as np, hashlib
sys.path.insert(0, os.path.dirname(__file__)); import refpitch as R
HERE = os.path.dirname(os.path.abspath(__file__)); CACHE = '/tmp/vcache'; AUD = '/home/claude/maqam-repo/audio'
ITEMS = [(r, k) for r in ['basit', 'minshawi', 'husarym'] for k in ['001001', '001002', '001004', '088017', '088018']]
LEAD = 1.0
rng = np.random.default_rng(7)
def active_rms(x):
    fr = x[:len(x) // 480 * 480].reshape(-1, 480); e = np.sqrt((fr ** 2).mean(1)); return np.sqrt(np.mean(e[e > np.percentile(e, 99) * 0.1] ** 2))
def noise(n, sr):
    w = rng.standard_normal(n); b = np.cumsum(w); b -= np.convolve(b, np.ones(4800) / 4800, mode='same')  # ضجيج «بني/وردي» تقريباً + أبيض
    z = 0.5 * w / w.std() + 0.5 * b / b.std(); return z / z.std()
def make(path, cond, low_factor=None):
    key = hashlib.md5((path + cond + str(low_factor)).encode()).hexdigest()[:12]; f = os.path.join(CACHE, 'live_' + key + '.f32'); rf = os.path.join(CACHE, 'live_' + key + '.ref.npy')
    if os.path.exists(f) and os.path.exists(rf): return f, np.load(rf)
    if low_factor:
        b = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', 'asetrate=44100*%.4f,aresample=48000' % low_factor, '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(b, np.float32).astype(np.float64)
    else: x = R.decode(path, 48000).astype(np.float64)
    x = np.concatenate([np.zeros(int(LEAD * 48000)), x])
    # المرجع على النظيف (١٦ ك)
    x16 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', '48000', '-ac', '1', '-i', '-', '-ar', '16000', '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    x16 = np.frombuffer(x16, np.float32); t = 0.032 + 0.02 * np.arange(int((len(x16) - 1024) / 320) + 1); _, rc, _ = R.track(x16, 16000, t)
    a = active_rms(x)
    if cond == 'clean': y = x / a * 10 ** (-20 / 20)
    else:
        lvl, snr = cond.split('_'); target = 10 ** (float(lvl) / 20)
        y = x / a * target + noise(len(x), 48000) * target * 10 ** (-float(snr) / 20)
    y.astype(np.float32).tofile(f); z = np.vstack([t, rc]); np.save(rf, z); return f, z
def score(fr, ref):
    t = np.array([a for a, _ in fr]); c = np.array([np.nan if b is None else b for _, b in fr], float)
    rt, rc = ref; idx = np.clip(np.round((t - rt[0]) / 0.02).astype(int), 0, len(rt) - 1); r = rc[idx]
    m = t > LEAD + 0.05; c = c[m]; r = r[m]; av = ~np.isnan(c); rv = ~np.isnan(r); both = av & rv; e = np.abs(c[both] - r[both])
    return dict(rec=both.sum() / max(1, rv.sum()), prec=both.sum() / max(1, av.sum()), mae=float(np.median(e)) if len(e) else np.nan, gross=float(np.mean(e > 100)) if len(e) else np.nan, n=int(rv.sum()))
VS = ['old', 'new', 'newlow'] + (['new+yinfft', 'newlow+yinfft', 'new+yin', 'newlow+yin'] if '--ess' in sys.argv else [])
def main():
    conds = ['clean', '-45_30', '-45_20', '-45_10', '-30_10']; jobs = []; refs = {}
    for r, k in ITEMS:
        p = '%s/%s/%s.mp3' % (AUD, r, k)
        for cd in conds:
            f, z = make(p, cd); refs['%s/%s/%s' % (r, k, cd)] = z
            for v in VS: jobs.append(dict(id='%s/%s/%s/%s' % (r, k, cd, v), f32=f, sr=48000, variant=v))
    # صوت رجل منخفض (~١١٥ هرتز): خفض الطبقة بإعادة التعيين (يتغيّر الإيقاع أيضاً، ولا يضرّ القياس)
    lowf = {'basit': 0.62, 'minshawi': 0.55, 'husarym': 0.63}
    for r, k in ITEMS[::2]:
        p = '%s/%s/%s.mp3' % (AUD, r, k)
        for cd in ['clean', '-45_20']:
            f, z = make(p, cd, lowf[r]); refs['%s/%s/low%s' % (r, k, cd)] = z
            for v in VS: jobs.append(dict(id='%s/%s/low%s/%s' % (r, k, cd, v), f32=f, sr=48000, variant=v))
    jf = os.path.join(CACHE, 'live_jobs.json'); of = os.path.join(CACHE, 'live_out.json'); json.dump(jobs, open(jf, 'w'))
    subprocess.run(['node', os.path.join(HERE, 'live_sim.js'), jf, of], check=True)
    out = {o['id']: o for o in json.load(open(of))}; agg = {}
    for j in jobs:
        rid = j['id'].rsplit('/', 1)[0]; cd = rid.split('/')[2]; v = j['variant']; s = score(out[j['id']]['frames'], refs[rid])
        s['gain'] = out[j['id']]['gain']; s['snr'] = out[j['id']]['snr']; agg.setdefault((cd, v), []).append(s)
    # مدى الطبقة الوسيط للصوت المنخفض
    lowmed = [np.nanmedian(55 * 2 ** (refs[k][1] / 1200)) for k in refs if '/low' in k]
    print('low-voice variants: median f0 %.0f Hz (range %.0f–%.0f)' % (np.median(lowmed), min(lowmed), max(lowmed)))
    print('| condition | chain | voiced recall | voiced prec. | median |err| ¢ | >100¢ frames | AGC gain | est. SNR dB |'); print('|---|---|---|---|---|---|---|---|')
    names = {'clean': 'clean, −20 dBFS', '-45_30': '−45 dBFS, noise −30 dB', '-45_20': '−45 dBFS, noise −20 dB', '-45_10': '−45 dBFS, noise −10 dB', '-30_10': '−30 dBFS, noise −10 dB', 'lowclean': 'low voice ~115 Hz, clean', 'low-45_20': 'low voice, −45 dBFS, noise −20 dB'}
    chain = {'old': 'v6.6 (raw)', 'new': 'v6.7 normal', 'newlow': 'v6.7 «ميكروفون ضعيف»', 'new+yinfft': 'normal, Essentia PitchYinFFT', 'newlow+yinfft': '«ميكروفون ضعيف», Essentia PitchYinFFT', 'new+yin': 'normal, Essentia PitchYin', 'newlow+yin': '«ميكروفون ضعيف», Essentia PitchYin'}
    res = {}
    for (cd, v), L in agg.items():
        w = np.array([s['n'] for s in L], float); f = lambda k: np.nansum([s[k] * s['n'] for s in L]) / w[~np.isnan([s[k] for s in L])].sum()
        snr = [s['snr'] for s in L if s['snr'] is not None]
        res[(cd, v)] = (f('rec'), f('prec'), f('mae'), f('gross'), np.median([s['gain'] for s in L]), np.median(snr) if snr else None)
    for cd in ['clean', '-45_30', '-45_20', '-45_10', '-30_10', 'lowclean', 'low-45_20']:
        for v in VS:
            a = res[(cd, v)]; print('| %s | %s | %.0f%% | %.0f%% | %.1f | %.1f%% | %s | %s |' % (names[cd], chain[v], a[0] * 100, a[1] * 100, a[2], a[3] * 100, '%.1f×' % a[4] if v.startswith('newlow') else '–', '%.0f' % a[5] if a[5] is not None and v != 'old' else '–'))
    json.dump({'%s|%s' % k: v for k, v in res.items()}, open(os.path.join(HERE, 'live_results%s.json' % ('_ess' if '--ess' in sys.argv else '')), 'w'), indent=1, default=float)
    tf = of + '.time.json'
    if os.path.exists(tf): print('\nper-frame pitch estimator time (node, ms): ' + json.dumps(json.load(open(tf))))
main()
