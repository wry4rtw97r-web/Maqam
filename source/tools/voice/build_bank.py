# Builds the voice bank WAV from chosen takes (untrusted inputs are only read). Usage: python3 -I build_bank.py SRC_DIR OUT_WAV name1.wav name2.wav ...
# Each take: resample to 22050 Hz, keep the sustained part only, 8 ms fades, peak -3 dBFS; takes are joined with 0.25 s of digital silence.
import sys, os, wave
import numpy as np
from scipy.signal import resample_poly
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from analyze import read_wav, yin

SR = 22050
def sustained(x):
    N = 1024; hop = int(SR * 0.005); fr = []
    for s in range(0, len(x) - N, hop):
        f = x[s:s + N]; f0, per = yin(f - f.mean(), SR); fr.append((s + N // 2, f0, per, float(np.sqrt(np.mean(f * f)))))
    fr = np.array(fr); top = np.sort(fr[:, 3])[len(fr) // 2:]; ref = np.median(top)
    cents = 1200 * np.log2(np.maximum(fr[:, 1], 1e-9) / 55.0); ok0 = (fr[:, 2] > 0.8) & (fr[:, 3] >= 0.6 * ref)
    md = np.median(cents[ok0]); ok = ok0 & (np.abs(cents - md) <= 45)
    best = (0, -1); i = 0
    while i < len(ok):
        if not ok[i]: i += 1; continue
        j = i
        while j + 1 < len(ok) and ok[j + 1]: j += 1
        if j - i > best[1] - best[0]: best = (i, j)
        i = j + 1
    a = int(fr[best[0], 0]) + int(0.03 * SR); b = int(fr[best[1], 0]) - int(0.03 * SR)
    w = cents[best[0]:best[1] + 1]
    return a, b, 55.0 * 2 ** (np.median(w) / 1200), float(np.std(w)), float(np.mean(fr[best[0]:best[1] + 1, 2]))

src, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
MAXLEN = float(os.environ.get('MAXLEN', '9')); FLAT = os.environ.get('FLAT') == '1'
parts = []; gap = np.zeros(int(0.25 * SR))
for nm in names:
    x, sr0 = read_wav(os.path.join(src, nm)); clip = int(np.sum(np.abs(x) >= 0.999))
    x = resample_poly(x, SR, sr0) if sr0 != SR else x
    x = x - np.mean(x)
    a, b, f0, sd, per = sustained(x)
    if (b - a) / SR > MAXLEN: mid = (a + b) // 2; a = mid - int(MAXLEN * SR / 2); b = mid + int(MAXLEN * SR / 2)
    seg = x[a:b].copy()
    if FLAT:  # even out slow loudness changes (RMS over 60 ms, smoothed), so that long held notes do not swell and fade
        w = int(0.06 * SR); env = np.sqrt(np.convolve(seg * seg, np.ones(w) / w, 'same')); k = int(0.15 * SR); env = np.convolve(np.pad(env, k, mode='edge'), np.hanning(2 * k + 1) / np.hanning(2 * k + 1).sum(), 'valid')
        seg = seg * (np.median(env) / np.maximum(env, 1e-4)); lv = 20 * np.log10(env.max() / env.min())
    else: lv = 0.0
    n = int(0.008 * SR); fade = 0.5 - 0.5 * np.cos(np.pi * np.arange(n) / n)
    seg[:n] *= fade; seg[-n:] *= fade[::-1]; seg *= 0.7079 / np.max(np.abs(seg))
    q = np.round(seg * 32767).astype('<i2')
    # no long run of exact zeros inside a take (the app splits takes on >=0.1 s of digital silence)
    z = 0; zmax = 0
    for v in q:
        z = z + 1 if v == 0 else 0; zmax = max(zmax, z)
    assert zmax < 200, (nm, zmax)
    print(f"{nm:14s} f0={f0:6.1f} Hz  kept={len(seg) / SR:.2f}s [{a / SR:.2f}-{b / SR:.2f}]  pitch sd={sd:4.1f}c  hnr={10 * np.log10(per / (1 - per)):4.1f}dB  clipped samples in source={clip}  longest zero run={zmax}  level range evened={lv:.1f}dB")
    parts.append(q); parts.append(gap.astype('<i2'))
pcm = np.concatenate(parts[:-1])
with wave.open(out, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('wrote', out, f"{len(pcm) / SR:.2f}s", os.path.getsize(out), 'bytes')
