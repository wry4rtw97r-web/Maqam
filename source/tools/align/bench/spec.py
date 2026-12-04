import sys, numpy as np, soundfile as sf
B = '/home/claude/work7/bench'
def show(rid, key, t0, t1, marks, step=0.05):
    x, sr = sf.read(f'{B}/wav/{rid}/{key}.wav', dtype='float32'); win = 800
    print(rid, key, marks)
    t = t0
    while t < t1:
        i = int(t * sr); s = x[i:i + win] * np.hanning(win); S = np.abs(np.fft.rfft(s)) ** 2; f = np.fft.rfftfreq(win, 1 / sr)
        lo = S[(f >= 80) & (f < 450)].sum(); mid = S[(f >= 450) & (f < 1600)].sum(); hi = S[(f >= 1600) & (f < 4000)].sum(); tot = S.sum() + 1e-12
        print(f"  {t:6.2f} rms={10*np.log10(tot/win+1e-12):6.1f}dB  mid/lo={10*np.log10((mid+1e-12)/(lo+1e-12)):+6.1f}dB hi/lo={10*np.log10((hi+1e-12)/(lo+1e-12)):+6.1f}dB " + ' '.join(n for n, m in marks.items() if t <= m < t + step))
        t += step
for a in sys.argv[1:]:
    rid, key, t0, t1, *mk = a.split(','); show(rid, key, float(t0), float(t1), {m.split('=')[0]: float(m.split('=')[1]) for m in mk})
