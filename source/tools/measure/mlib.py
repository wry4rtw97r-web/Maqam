# قياس درجات المقام من تسجيل: طبقة الصوت -> نغمات ثابتة -> مدرّج مطويّ -> قرار -> درجات
import numpy as np, parselmouth, soundfile as sf, subprocess, io, json, sys, os

SCALES = {
 'bayati':[0,150,300,500,700,800,1000],
 'rast':[0,200,350,500,700,900,1050],
 'sikah':[0,150,350,550,700,850,1050],
 'saba':[0,150,300,400,700,800,1000],
 'ajam':[0,200,400,500,700,900,1100],
 'nahawand':[0,200,300,500,700,800,1000],
 'hijaz':[0,100,400,500,700,800,1000],
 'kurd':[0,100,300,500,700,800,1000],
}
REF = 55.0
BIN = 5
NB = 1200 // BIN

def load(path, sr=16000, maxdur=None):
    cmd = ['ffmpeg','-v','error','-i',path,'-ac','1','-ar',str(sr)]
    if maxdur: cmd += ['-t',str(maxdur)]
    cmd += ['-f','f32le','-']
    raw = subprocess.run(cmd, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64), sr

def f0_praat(y, sr, lo=75, hi=500, step=0.01):
    snd = parselmouth.Sound(y, sampling_frequency=sr)
    p = snd.to_pitch_ac(time_step=step, pitch_floor=lo, pitch_ceiling=hi,
                        very_accurate=False, silence_threshold=0.03, voicing_threshold=0.45,
                        octave_cost=0.01, octave_jump_cost=0.35, voiced_unvoiced_cost=0.14)
    f = p.selected_array['frequency']
    return np.asarray(p.xs()), f

def f0_pyin(y, sr, lo=75, hi=500, step=0.01):
    import librosa
    hop = int(sr*step)
    f, vf, vp = librosa.pyin(y.astype(np.float32), fmin=lo, fmax=hi, sr=sr, frame_length=1024, hop_length=hop, resolution=0.05)
    f = np.where(vf & np.isfinite(f), f, 0.0)
    return np.arange(len(f))*step, f

def cents(f):
    c = np.full(len(f), np.nan)
    m = f > 0
    c[m] = 1200*np.log2(f[m]/REF)
    return c

def stable_notes(c, step=0.01, win=0.20, max_range=45, min_dur=0.12):
    """يقسم المسار إلى نغمات ثابتة. النغمة = مقطع متصل يبقى فيه المتوسط المتحرك (طول win، يمحو التموّج)
    داخل نطاق max_range سنت. يعيد قائمة (بداية، مدة، وسيط السنت)."""
    n = len(c); w = max(3, int(round(win/step)))
    # متوسط متحرك على الإطارات المجهورة فقط
    sm = np.full(n, np.nan)
    h = w//2
    ok = np.isfinite(c)
    cs = np.where(ok, c, 0.0)
    k = np.ones(w)
    s = np.convolve(cs, k, 'same'); cnt = np.convolve(ok.astype(float), k, 'same')
    full = cnt >= w-0.5
    sm[full] = s[full]/cnt[full]
    notes = []
    i = 0
    while i < n:
        if not np.isfinite(sm[i]): i += 1; continue
        j = i; lo = hi = sm[i]
        while j+1 < n and np.isfinite(sm[j+1]):
            v = sm[j+1]
            nlo, nhi = min(lo, v), max(hi, v)
            if nhi-nlo > max_range: break
            lo, hi = nlo, nhi; j += 1
        dur = (j-i+1)*step
        if dur >= min_dur:
            notes.append((i*step, dur, float(np.median(sm[i:j+1]))))
        i = j+1
    return notes

def hist_from_notes(notes, sigma=10.0):
    """مدرّج مطويّ على الأوكتاف، موزون بمدة النغمة، منعَّم دائرياً."""
    h = np.zeros(NB)
    for t, d, v in notes:
        h[int(round((v % 1200)/BIN)) % NB] += d
    return smooth(h, sigma)

def smooth(h, sigma):
    if sigma <= 0: return h
    x = np.arange(-NB//2, NB//2)*BIN
    g = np.exp(-0.5*(x/sigma)**2); g /= g.sum()
    return np.real(np.fft.ifft(np.fft.fft(h)*np.fft.fft(np.fft.ifftshift(g))))

def peaks(h, min_rel=0.04, min_sep=45):
    """قمم المدرّج: مواضع بدقة جزء من الخانة (قطع مكافئ)، مرتبة بالقوة."""
    mx = h.max()
    if mx <= 0: return []
    cand = []
    for i in range(NB):
        a, b, c = h[(i-1) % NB], h[i], h[(i+1) % NB]
        if b > a and b >= c and b >= min_rel*mx:
            den = (a-2*b+c)
            off = 0.5*(a-c)/den if den != 0 else 0.0
            cand.append(((i+off)*BIN % 1200, b))
    cand.sort(key=lambda p: -p[1])
    out = []
    for pos, v in cand:
        if all(circ(pos, q[0]) >= min_sep for q in out): out.append((pos, v))
    return out

def circ(a, b):
    d = abs(a-b) % 1200
    return min(d, 1200-d)

def sdiff(a, b):
    """a-b مطويّاً إلى (-600, 600]"""
    d = (a-b) % 1200
    return d-1200 if d > 600 else d

def align(h, template, sigma_wide=30.0, keep=0.80):
    """يزيح قالباً عريضاً على المدرّج. يعيد قائمة المرشّحين (إزاحة بالسنت، نسبة إلى الأفضل) مرتبة:
    كل قمة محلية في منحنى المطابقة لا تقل عن keep من الأفضل. تعدد المرشّحين = التباس حقيقي في القرار."""
    hw = smooth(h, sigma_wide)
    sc = np.zeros(NB)
    for s in range(NB):
        sc[s] = sum(hw[(s + int(round(d/BIN))) % NB] for d in template)
    mx = sc.max()
    c = [(s*BIN, sc[s]/mx) for s in range(NB) if sc[s] >= sc[(s-1) % NB] and sc[s] > sc[(s+1) % NB] and sc[s] >= keep*mx]
    c.sort(key=lambda p: -p[1])
    out = []
    for p in c:
        if all(circ(p[0], q[0]) > 75 for q in out): out.append(p)
    return out

def degrees(h, template, fin=None, slot_tol=70, tonic_tol=50, sigma_wide=30.0):
    """يعيد (قرار مطلق مطويّ، {رقم الدرجة: (سنت من القرار، وزن)}، معلومات).
    القرار = القمة الفعلية قرب خانة الصفر، وكل درجة = أقرب قمة فعلية إلى خانتها؛ فالقيم مسافات بين القمم نفسها لا قيم القالب.
    عند تعدد مرشّحي القرار يُرجَّح الموافق لآخر نغمة ثابتة (fin). info: n_cand عدد المرشّحين، agree هل وافق القرارُ آخرَ نغمة."""
    cands = align(h, template, sigma_wide)
    pk = peaks(h)
    info = {'n_cand': len(cands), 'agree': None, 'by': 'template'}
    if not pk or not cands: return None, {}, info
    s = cands[0][0]   # المراجعة المستقلة (ح١): القرار = أفضل مطابقة دائماً؛ وآخر نغمة فحص مستقل لا مرجّح
    near = [p for p in pk if circ(p[0], s) <= tonic_tol]
    if not near: return None, {}, info
    tonic = max(near, key=lambda p: p[1])[0]
    if fin is not None: info['agree'] = bool(circ(tonic, fin) <= 60)
    out = {}
    for k, d in enumerate(template):
        if k == 0: continue
        best = None
        for pos, v in pk:
            rel = (pos - tonic) % 1200
            e = abs(sdiff(rel, d))
            nearest = min(range(len(template)), key=lambda q: abs(sdiff(rel, template[q])))
            if nearest != k or e > slot_tol: continue
            if best is None or v > best[1]: best = (rel, v)
        if best: out[k+1] = (best[0], best[1]/h.max())
    return tonic, out, info

def finalis(notes, min_dur=0.25):
    """آخر نغمة ثابتة طويلة في التسجيل (قرار بديل لا يعتمد على قالب)."""
    for t, d, v in reversed(notes):
        if d >= min_dur: return v % 1200
    return None

def analyse(y, sr, maqam, method='praat', template=None, track=None):
    t, f = track if track is not None else (f0_praat if method == 'praat' else f0_pyin)(y, sr)
    c = cents(f)
    notes = stable_notes(c)
    if len(notes) < 5: return None
    h = hist_from_notes(notes)
    tpl = template or SCALES[maqam]
    fin = finalis(notes)
    tonic, deg, info = degrees(h, tpl, fin)
    return {'tonic': tonic, 'deg': {k: round(v[0], 1) for k, v in deg.items()},
            'w': {k: round(v[1], 3) for k, v in deg.items()}, 'info': info,
            'finalis': fin, 'n_notes': len(notes),
            'voiced': float(np.mean(f > 0)), 'notes': notes, 'hist': h}
