# Measures each WAV (untrusted data; read-only): f0, stable region, stability, noise. Usage: python3 -I analyze.py DIR [DIR...]
import sys, os, wave, json
import numpy as np
from scipy.signal import resample_poly

def read_wav(p):
    with wave.open(p, 'rb') as w:
        sr, ch, sw, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
        assert sw == 2, 'need 16-bit'
        x = np.frombuffer(w.readframes(n), dtype='<i2').astype(np.float64) / 32768.0
    if ch > 1: x = x.reshape(-1, ch).mean(axis=1)
    return x, sr

def yin(x, sr, fmin=55.0, fmax=600.0, thr=0.15):
    N = len(x); tmax = int(sr / fmin); tmin = max(2, int(sr / fmax)); W = N - tmax
    c = np.correlate(x, x[:W], 'valid')[:tmax + 1]
    cs = np.concatenate(([0.0], np.cumsum(x * x)))
    taus = np.arange(tmax + 1)
    e = cs[W + taus] - cs[taus]
    d = e[0] + e - 2 * c
    cm = np.ones(tmax + 1); cm[1:] = d[1:] * taus[1:] / np.maximum(np.cumsum(d[1:]), 1e-12)
    seg = cm[tmin:tmax]
    idx = None
    below = np.where(seg < thr)[0]
    if len(below):
        i = below[0]
        while i + 1 < len(seg) and seg[i + 1] < seg[i]: i += 1
        idx = i
    else:
        idx = int(np.argmin(seg))
    t = idx + tmin
    if 1 <= t < tmax:
        a, b, c2 = cm[t - 1], cm[t], cm[t + 1]; den = a - 2 * b + c2
        off = 0.5 * (a - c2) / den if abs(den) > 1e-12 else 0.0
    else: off = 0.0
    return sr / (t + off), 1.0 - cm[t]

def analyse(p):
    x, sr0 = read_wav(p)
    x = resample_poly(x, 22050, sr0) if sr0 != 22050 else x
    sr = 22050; N = 1024; hop = int(sr * 0.005)
    fr = []
    for s in range(0, len(x) - N, hop):
        f = x[s:s + N]; rms = float(np.sqrt(np.mean(f * f)))
        f0, per = yin(f - f.mean(), sr)
        fr.append((s + N // 2, f0, per, rms))
    fr = np.array(fr); rmax = fr[:, 3].max()
    voiced = (fr[:, 2] > 0.8) & (fr[:, 3] > 0.25 * rmax)
    cents = 1200 * np.log2(np.maximum(fr[:, 1], 1e-9) / 55.0)
    best = None
    i = 0; n = len(fr)
    while i < n:
        if not voiced[i]: i += 1; continue
        j = i
        while j + 1 < n and voiced[j + 1]: j += 1
        # inside voiced run [i..j], find the longest window within +-25 cents of its median and +-3 dB of its median rms
        a = i
        while a <= j:
            b = a
            while b + 1 <= j:
                w = cents[a:b + 2]; r = fr[a:b + 2, 3]
                md = np.median(w); mr = np.median(r)
                if np.max(np.abs(w - md)) > 25 or np.max(np.abs(20 * np.log10(r / mr))) > 3: break
                b += 1
            if best is None or (b - a) > (best[1] - best[0]): best = (a, b)
            a += max(1, (b - a) // 4 + 1)
        i = j + 1
    out = {'file': os.path.basename(p), 'sr0': sr0, 'dur': len(x) / sr, 'peak': float(np.max(np.abs(x)))}
    if best is None or best[1] - best[0] < 20:
        out['ok'] = False; return out
    a, b = best; w = cents[a:b + 1]; r = fr[a:b + 1, 3]
    f0 = 55.0 * 2 ** (np.median(w) / 1200)
    midi = 69 + 12 * np.log2(f0 / 440.0)
    quiet = np.sort(fr[:, 3])[:max(1, n // 20)].mean()
    out.update(ok=True, f0=float(f0), midi=float(midi), t0=float(fr[a, 0] / sr), t1=float(fr[b, 0] / sr), stable=float((fr[b, 0] - fr[a, 0]) / sr),
               sd=float(np.std(w)), maxdev=float(np.max(np.abs(w - np.median(w)))), drift=float(np.mean(w[-10:]) - np.mean(w[:10])),
               rms_cv=float(np.std(r) / np.mean(r)), rms_db=float(20 * np.log10(np.mean(r))), per=float(np.mean(fr[a:b + 1, 2])),
               hnr=float(10 * np.log10(np.mean(fr[a:b + 1, 2]) / max(1e-6, 1 - np.mean(fr[a:b + 1, 2])))), floor_db=float(20 * np.log10(max(quiet, 1e-7) / max(np.mean(r), 1e-9))))
    return out

def main():
    NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
    rows = []
    for d in sys.argv[1:]:
        for f in sorted(os.listdir(d)):
            if f.lower().endswith('.wav'):
                r = analyse(os.path.join(d, f)); r['dir'] = os.path.basename(os.path.dirname(d.rstrip('/'))) ; rows.append(r)
    rows.sort(key=lambda r: r.get('f0', 0))
    for r in rows:
        if not r['ok']: print(f"{r['file']:22s} NOT STABLE dur={r['dur']:.2f} peak={r['peak']:.2f}"); continue
        m = int(round(r['midi'])); nm = NAMES[m % 12] + str(m // 12 - 1)
        print(f"{r['file']:22s} f0={r['f0']:6.1f} {nm:4s}{(r['midi'] - m) * 100:+5.0f}c stable={r['stable']:.2f}s [{r['t0']:.2f}-{r['t1']:.2f}] sd={r['sd']:4.1f} max={r['maxdev']:4.1f} drift={r['drift']:+5.1f} rmsCV={r['rms_cv']:.2f} hnr={r['hnr']:4.1f}dB floor={r['floor_db']:5.1f}dB peak={r['peak']:.2f}")
    json.dump(rows, open(os.environ.get('OUT_JSON', '/dev/null'), 'w'))

if __name__ == '__main__':
    main()
