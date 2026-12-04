# فحص صوتي مستقل: أين يبدأ/ينتهي الصوت فعلاً (RMS) عند بدايات مقاطع الحقيقة ونهاياتها، مقابل الحقيقة ومقابل المتنبَّأ
import json, numpy as np, soundfile as sf, sys
B = '/home/claude/work7/bench'; res = json.load(open(B + '/res.json')); M = json.load(open(B + '/metrics_0.08.json'))['rows']
env = {}
def E(rid, key):
    if (rid, key) not in env:
        x, sr = sf.read(f'{B}/wav/{rid}/{key}.wav', dtype='float32'); hop = 160; win = 400
        n = (len(x) - win) // hop; r = np.array([np.sqrt(np.mean(x[i * hop: i * hop + win] ** 2)) for i in range(n)]); env[(rid, key)] = (20 * np.log10(r + 1e-9), 20 * np.log10(np.percentile(r, 99) + 1e-9), 20 * np.log10(np.percentile(r, 5) + 1e-9))
    return env[(rid, key)]
def onset(rid, key, t, lo=-0.8, hi=1.0, thr=-30):
    d, pk, fl = E(rid, key); th = max(pk + thr, fl + 6); a = max(0, int((t + lo) * 100)); b = min(len(d), int((t + hi) * 100)); seg = d[a:b] > th
    # أول موضع يبقى فوق العتبة 50 م.ث بعد أن كان تحتها
    for i in range(len(seg) - 5):
        if seg[i:i + 5].all() and (i == 0 or not seg[i - 1]): return (a + i) / 100 + 0.0125 if i > 0 else None
    return None
def offset(rid, key, t, lo=-2.0, hi=1.5, thr=-30):
    d, pk, fl = E(rid, key); th = max(pk + thr, fl + 6); a = max(0, int((t + lo) * 100)); b = min(len(d), int((t + hi) * 100)); seg = d[a:b] > th
    for i in range(len(seg) - 1, 4, -1):
        if seg[i - 4:i + 1].all(): return ((a + i) / 100 + 0.0125) if i < len(seg) - 1 else None
    return None
for thr in (-30, -40):
    print('عتبة', thr, 'dB تحت القمة')
    for rid in ['abdulbasit-raad', 'husary-fath', 'minshawi-luqman']:
        ts = []; ps = []; te = []; pe = []
        for r in M:
            if r['rid'] != rid: continue
            if r['first']:
                o = onset(rid, r['key'], r['ts'], thr=thr)
                if o is not None: ts.append(r['ts'] - o); ps.append(r['ps'] - o)
            if r['last']:
                o = offset(rid, r['key'], r['te'], thr=thr)
                if o is not None: te.append(r['te'] - o); pe.append(r['pe'] - o)
        f = lambda v: 'n=%d وسيط=%+.3f [%+.2f..%+.2f]' % (len(v), np.median(v), np.percentile(v, 10), np.percentile(v, 90)) if v else 'n=0'
        print(' ', rid, '| بداية بعد وقف: الحقيقة−بدء الصوت', f(ts), '؛ المتنبأ−بدء الصوت', f(ps)); print('      | نهاية قبل وقف: الحقيقة−انقطاع الصوت', f(te), '؛ المتنبأ−انقطاع الصوت', f(pe))
