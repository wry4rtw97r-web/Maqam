# اختبار الطريقة على معلوم: نولّد ألحاناً بدرجات معروفة (قيم التطبيق، وقيم محرَّفة عمداً) ثم نقيس
import numpy as np, soundfile as sf, sys, json
sys.path.insert(0, '/home/claude/work/measure')
import mlib
SR = 16000
rng = np.random.default_rng(7)

def melody(scale, dur=45.0, drift=0.0):
    """سير عشوائي على السلّم (أوكتاف ونصف)، مدد متفاوتة، مع ترجيح القرار والخامسة."""
    degs = [d-1200 for d in scale[4:]] + list(scale) + [d+1200 for d in scale[:5]]
    w = np.ones(len(degs));
    for i, d in enumerate(degs):
        if d % 1200 == 0: w[i] = 2.5
        if d % 1200 == scale[4] % 1200 or d % 1200 == scale[3] % 1200: w[i] = 1.6
    i = degs.index(0); t = 0; seq = []
    while t < dur:
        step = rng.choice([-2, -1, -1, 0, 1, 1, 2])
        j = int(np.clip(i+step, 0, len(degs)-1))
        if rng.random() > w[j]/2.5 and step != 0: continue
        i = j
        d = float(rng.choice([0.18, 0.25, 0.35, 0.5, 0.8, 1.2]))
        off = rng.normal(0, 8)                      # خطأ المؤدّي في كل نغمة
        seq.append((degs[i] + off + drift*t/dur, d)); t += d
        if rng.random() < 0.12: seq.append((None, float(rng.choice([0.2, 0.4])))); t += 0.3
    seq.append(((0.0 if rng.random() < 0.5 else float(rng.choice(scale[1:]))) + drift, 1.2))  # الختام على القرار نصف المرات فقط (المراجعة: ح١)
    return seq

def f0_track(seq, tonic_hz, glide=0.07, vib=22.0):
    f = []
    prev = None
    for c, d in seq:
        n = int(d*SR)
        if c is None: f.append(np.zeros(n)); prev = None; continue
        tt = np.arange(n)/SR
        v = vib*rng.uniform(0.4, 1.2)*np.sin(2*np.pi*rng.uniform(5, 6.2)*tt + rng.uniform(0, 6.28))*np.clip(tt/0.15, 0, 1)
        cc = np.full(n, c) + v
        if prev is not None:
            g = int(glide*SR); g = min(g, n)
            cc[:g] = prev + (cc[:g]-prev)*(0.5-0.5*np.cos(np.pi*np.arange(g)/g))
        prev = c
        f.append(tonic_hz*2**(cc/1200))
    return np.concatenate(f)

def synth(f0):
    ph = 2*np.pi*np.cumsum(f0)/SR
    y = np.zeros(len(f0))
    for h in range(1, 13):
        fh = f0*h
        amp = (1.0/h)*(np.exp(-0.5*((fh-650)/250)**2) + 0.6*np.exp(-0.5*((fh-1150)/300)**2) + 0.15)
        y += np.where(fh < SR/2-200, amp, 0)*np.sin(h*ph)
    y *= (f0 > 0)
    y += rng.normal(0, 0.003, len(y))
    return 0.3*y/np.max(np.abs(y))

def singer_bank():
    y, sr = sf.read('/home/claude/maqam/voice/singer_m_a.wav')
    idx = np.where(np.abs(y) > 1e-4)[0]
    segs = []; s = idx[0]; p = idx[0]
    for i in idx[1:]:
        if i-p > int(0.1*sr): segs.append(y[s:p+1]); s = i
        p = i
    segs.append(y[s:p+1])
    out = []
    for g in segs:
        t, f = mlib.f0_praat(np.interp(np.arange(0, len(g), sr/SR), np.arange(len(g)), g), SR, 100, 600)
        out.append((float(np.median(f[f > 0])), g, sr))
    return out

def singer(seq, tonic_hz, bank):
    """غناء بصوت المغني: لكل نغمة أقرب عيّنة منقولة بإعادة الاعتيان (تغيّر الطابع لا يهم هنا)."""
    out = []
    for c, d in seq:
        n = int(d*SR)
        if c is None: out.append(np.zeros(n)); continue
        target = tonic_hz*2**(c/1200)
        f, g, sr = min(bank, key=lambda b: abs(np.log2(b[0]/target)))
        ratio = (target/f)*(sr/SR)               # خطوة القراءة في العيّنة
        pos = np.arange(n)*ratio
        pos = pos % (len(g)-2)
        seg = np.interp(pos, np.arange(len(g)), g)
        e = int(0.02*SR); env = np.ones(n); env[:e] = np.linspace(0, 1, e); env[-e:] = np.linspace(1, 0, e)
        out.append(seg*env)
    return np.concatenate(out)

APP = mlib.SCALES
ALT = {  # قيم محرَّفة عمداً عن قالب التطبيق: يجب أن يعيد القياس هذه لا قيم القالب
 'hijaz':[0,110,380,490,709,850,1000],
 'saba':[0,135,270,380,685,760,994],
 'sikah':[0,141,355,500,715,850,1055],
 'bayati':[0,135,280,490,704,850,1000],
 'rast':[0,205,340,478,700,910,1000],
 'kurd':[0,95,290,494,705,785,1000],
 'nahawand':[0,205,294,495,700,804,1100],
 'ajam':[0,209,391,484,701,906,1080],
}
bank = singer_bank()
print('bank Hz', [round(b[0], 1) for b in bank])
res = {}
import collections
for label, table in (('app', APP), ('alt', ALT)):
    for voice in ('synth', 'singer'):
        method = 'praat'
        per = collections.defaultdict(list); errs = []; amb = 0; disagree = 0; nrec = 0; miss = 0
        for m, true in table.items():
            for rep in range(12):
                tonic = float(rng.uniform(120, 185))
                seq = melody(true, drift=float(rng.uniform(-15, 15)) if rep % 3 == 2 else 0.0)
                y = synth(f0_track(seq, tonic)) if voice == 'synth' else singer(seq, tonic, bank)
                r = mlib.analyse(y, SR, m, method)       # القالب دائماً قالب التطبيق
                nrec += 1
                if r is None or r['tonic'] is None: miss += 6; continue
                amb += r['info']['n_cand'] > 1; disagree += r['info']['agree'] is False
                for k in range(2, 8):
                    if k not in r['deg']: miss += 1; continue
                    per[(m, k)].append(r['deg'][k]); errs.append(r['deg'][k]-true[k-1])
        errs = np.array(errs)
        med_err = {f'{m}{k}': round(float(np.median(v))-table[m][k-1], 1) for (m, k), v in per.items()}
        worst = max(med_err.items(), key=lambda kv: abs(kv[1]))
        key = f'{label}/{voice}'
        res[key] = dict(recordings=nrec, ambiguous=int(amb), finalis_disagree=int(disagree), missing=miss,
                        per_recording_mae=round(float(np.abs(errs).mean()), 2), per_recording_within10=round(float(np.mean(np.abs(errs) <= 10)), 3),
                        per_recording_max=round(float(np.abs(errs).max()), 1),
                        median_max_abs_err=abs(worst[1]), median_worst=worst, median_within10=round(float(np.mean([abs(e) <= 10 for e in med_err.values()])), 3),
                        median_err=med_err)
        res[key]['missing_by_degree'] = {f'{m}{k}': 12 - len(per.get((m, k), [])) for m in table for k in range(2, 8) if 12 - len(per.get((m, k), [])) > 3}
        print(key, {k: v for k, v in res[key].items() if k != 'median_err'}, flush=True)
json.dump(res, open('/home/claude/work/measure/validate_known.json', 'w'), ensure_ascii=False, indent=1)
