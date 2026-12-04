import sys, numpy as np, soundfile as sf
B = '/home/claude/work7/bench'
def show(rid, key, T, P, lab, pre=1.0, post=0.45, step=0.05):
    x, sr = sf.read(f'{B}/wav/{rid}/{key}.wav', dtype='float32'); win = 800; out = []
    t = min(T, P) - pre
    while t < max(T, P) + post:
        i = int(t * sr); s = x[i:i + win] * np.hanning(win); S = np.abs(np.fft.rfft(s)) ** 2; f = np.fft.rfftfreq(win, 1 / sr)
        lo = S[(f >= 80) & (f < 450)].sum(); mid = S[(f >= 450) & (f < 1600)].sum()
        v = 10 * np.log10((mid + 1e-12) / (lo + 1e-12)); m = ('P' if t <= P < t + step else '') + ('T' if t <= T < t + step else '')
        out.append(f"{m}{v:+.0f}"); t += step
    print(f'{key} {lab} T={T} P={P} (mid/lo dB كل 50 م.ث من {min(T,P)-pre:.2f}):', ' '.join(out))
show('abdulbasit-raad', '013004', 19.99, 19.61, 'وَزَرْعٌ وَنَخِيلٌ')
show('abdulbasit-raad', '013022', 47.66, 47.21, 'وَعَلَانِيَةً وَيَدْرَءُونَ')
show('husary-fath', '048012', 19.09, 18.77, 'أَبَدًا وَزُيِّنَ')
show('abdulbasit-raad', '013004', 26.26, 25.92, 'صِنْوَانٌ وَغَيْرُ')
show('abdulbasit-raad', '013004', 9.03, 8.69, 'مُتَجَاوِرَاتٌ وَجَنَّاتٌ')
show('abdulbasit-raad', '013003', 15.05, 14.79, 'وَأَنْهَارًا وَمِنْ')
show('abdulbasit-raad', '013001', 36.24, 36.82, 'مِنْ رَبِّكَ')
show('husary-fath', '048012', 3.67, 4.16, 'أَنْ لَنْ')
show('husary-fath', '048020', 43.73, 44.19, 'آيَةً لِلْمُؤْمِنِينَ')
