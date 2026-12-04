# المحاذاة النهائية: إطارات النموذج القرآني (rab) حيث ينطق، وإطارات النموذج العربي العام (jg) حيث يسكت القرآني (إعادات لم يكتبها)،
# على بيان يسمح بالبدء من آية سابقة وبالرجوع عند الوقف، ثم حدود الكلمات من مقاطع الصوت.
# ← out/fa3.json: {rc:{key:{vis:[[ay,w,first,last,score,src]], seq:[[ay,w,a,b]], tail:[...]}}}
import json, sys, glob, numpy as np, os
from galign import galign
texts = json.load(open('texts.json')); ref = json.load(open('ref.json')); QUL = json.load(open('out/qul.json'))
P = glob.glob('/root/.cache/huggingface/hub/models--rabah2026--wav2vec2-large-xlsr-53-arabic-quran-v_final/snapshots/*/')[0]
V = json.load(open(P + 'vocab.json')); QT = {}
for ln in open(P + 'quran_text.txt', encoding='utf8'):
    s, a, t = ln.rstrip('\n').split('|', 2); QT[f'{int(s):03d}{int(a):03d}'] = t
FOLD = [0, 4, 5, 32] + list(range(43, 56)); LET = set(range(6, 43)) - {32}
def toks(k): return [t for t in [[V[c] for c in w if c in V and V[c] in LET] for w in QT[k].split()] if t]
def fold(E):
    E = E.copy(); m = E[:, FOLD].max(1, keepdims=True); E[:, 0] = (m + np.log(np.exp(E[:, FOLD] - m).sum(1, keepdims=True)))[:, 0]; E[:, FOLD[1:]] = -50; return E
def phrases(runs, gap=0.25):
    out = []
    for a, b in runs:
        if out and a - out[-1][1] < gap: out[-1][1] = b
        else: out.append([a, b])
    return out
def mix(R, J, dur, win=0.25):
    T = min(len(R), len(J)); R = fold(R[:T]); J = J[:T]
    if J.shape[1] < R.shape[1]: J = np.pad(J, ((0, 0), (0, R.shape[1] - J.shape[1])), constant_values=-50)
    J = fold(J[:, :R.shape[1]]); r = dur / T; sp = np.nonzero(R.argmax(1) != 0)[0]; near = np.zeros(T, bool); w = int(round(win / r))
    for i in sp: near[max(0, i - w): i + w + 1] = True
    return np.where(near[:, None], R, J), r, near
def align_core(R, J, runs, dur, units, tag, cf, a, qs=None, **kw):
    """R و J: مخرجات النموذجين لملف واحد. runs: مقاطع الصوت المصوَّت [[t0,t1]]. units/tag: كلمات السياق ثم كلمات الآية. cf: رقم أول كلمة من الآية. qs: تتابع مصدر آخر للترجيح (اختياري)."""
    E, r, near = mix(R, J, dur); T = E.shape[0]; ph = phrases(runs); pause = np.ones(T, bool)
    for x, y in ph: pause[int(x / r): int(y / r) + 1] = False
    vis, sc, tail = galign(E, units, 0, None, pause, cur_first=cf, r=r, **kw)
    mk = lambda vis, tag: [[tag[u][0], tag[u][1], round(x, 3), round(y, 3), round(s, 3), 'r' if near[min(T - 1, int(round(x / r)))] else 'j'] for u, x, y, s in vis]
    V2 = mk(vis, tag); info = {'struct': 'free', 'tot': round(sc * T, 1)}
    # ترجيح مع تتابع QUL (مصدر مستقل يصرّح بالإعادة): إن صرّح بإعادة أكثر مما التقطنا وكان مساره القسري قريباً من مسارنا أُخذ به
    mine = [e[1] for e in V2 if e[0] == a]; nw = len(tag) - cf
    if qs and qs != mine and len(qs) > len(mine) and set(qs) == set(range(1, nw + 1)):
        fi = next(i for i, x in enumerate(V2) if x[0] == a); pre = [(e[0], e[1]) for e in V2[:fi]]
        tg = pre + [(a, w) for w in qs]; idx = {t: i for i, t in enumerate(tag)}; un = [units[idx[t]] for t in tg]
        vis2, sc2, tail2 = galign(E, un, 0, None, pause, cur_first=0, r=r, lam_pause=-1e31, lam_any=-1e31)
        info['qul_tot'] = round(sc2 * T, 1)
        if sc2 * T >= sc * T - 10: V2 = mk(vis2, tg); tail = tail2; info['struct'] = 'qul'
    if tail and max(tail) - min(tail) < 0.3: tail = []
    return V2, tail, ph, info
def align(rc, k, **kw):
    su, a = k[:3], int(k[3:]); ctx = [f'{su}{b:03d}' for b in range(max(1, a - 3), a)]
    if a == 1 and su != '001': ctx = ['BASM']
    units = []; tag = []
    for c in ctx:
        for i, t in enumerate(toks('001001' if c == 'BASM' else c)): units.append(t); tag.append((0 if c == 'BASM' else int(c[3:]), i + 1))
    cf = len(units)
    for i, t in enumerate(toks(k)): units.append(t); tag.append((a, i + 1))
    q = QUL.get(rc, {}).get(k)
    return align_core(np.load(f'em/rab/{rc}_{k}.npy'), np.load(f'em/jg/{rc}_{k}.npy'), ref[rc][k]['runs'], ref[rc][k]['dur'], units, tag, cf, a, [e[0] for e in q] if q else None, **kw)
LEAD = 0.05  # نبضة الحرف في مخرجات CTC تتأخر عن أول صوته: على الحقيقة المراجَعة (QUD) يصفّر الانحيازَ الوسيط للوصل العادي نحو 0.055 ث
TANW = 'ًٌٍ'
def classes(V2, su):
    """صنف وصل كل كلمة بما قبلها نصّاً: 'wasl' تبدأ بألف وصل (نبضة الألف الصامتة تسبق)، 'idn'/'idt' إدغام بلا غنّة بعد نون ساكنة/تنوين (نبضة اللام أو الراء تقع عند انفكاك المشدّد فتتأخر نصف ثانية)."""
    wt = lambda ay, w: (QT['001001'] if ay == 0 else QT[f'{su}{ay:03d}']).split()[w - 1]
    nw = lambda ay: len((QT['001001'] if ay == 0 else QT[f'{su}{ay:03d}']).split()); out = ['']
    for i in range(1, len(V2)):
        p, v = V2[i - 1], V2[i]; c = ''
        if v[0] >= 0 and p[0] >= 0 and ((p[0] == v[0] and p[1] + 1 == v[1]) or (v[1] == 1 and p[1] == nw(p[0]) and p[0] != v[0])):
            cur, prv = wt(v[0], v[1]), wt(p[0], p[1])
            if cur[0] in 'لر':
                if prv[-1] in TANW or (len(prv) > 1 and prv[-1] in 'اى' and prv[-2] in TANW): c = 'idt'
                elif prv.endswith('نْ') or prv[-1] == 'ن': c = 'idn'
            elif cur[0] == 'ا': c = 'wasl'
        out.append(c)
    return out
def bounds(V2, tail, ph, t1, lead=LEAD, cls=None):
    """حدود الكلمات: بين كلمتين متصلتين الحدّ عند أول حرف من الثانية؛ وإن فصل بينهما وقف (بعد آخر حرف من الأولى) فالأولى تنتهي عند بدء الوقف والثانية تبدأ عند عودة الصوت."""
    gaps = [(ph[i][1], ph[i + 1][0]) for i in range(len(ph) - 1)]; n = len(V2); st = [None] * n; en = [None] * n
    for i in range(n):
        c = cls[i] if cls else ''
        f = V2[i][2] - (0.0 if c == 'wasl' else lead)
        if c in ('idn', 'idt'): f = min(V2[i][2], max(V2[i - 1][2] + 0.05, V2[i - 1][3] - 0.02 + (0.1 if c == 'idt' else -0.1)))
        if i == 0:
            on = [p[0] for p in ph if f - 0.6 <= p[0] <= f + 0.12]; st[0] = on[-1] if on else f; continue
        lp = V2[i - 1][3]; g = [(x, y) for x, y in gaps if x >= lp - 0.3 and x <= f]; lo = V2[i - 1][2] + 0.05
        if g and g[-1][1] <= f + 0.12 and f - g[-1][1] <= 0.6: en[i - 1] = max(g[0][0], lo); st[i] = g[-1][1]  # وقف بين الكلمتين
        elif g and any(y - x >= 1.0 for x, y in g): en[i - 1] = max(next(x for x, y in g if y - x >= 1.0), lo); st[i] = f  # صمت طويل ثم صوت لا يُعرف: يبقى بلا كلمة
        else: st[i] = f; en[i - 1] = f  # موصولتان (أو غنّة ممدودة بينهما): الحدّ عند أول حرف من الثانية
    ln = V2[-1][3]; g = [x for x, y in gaps if x >= ln - 0.3]; pe = [p[1] for p in ph if p[0] <= ln + 0.1]
    en[-1] = g[0] if g else (pe[-1] if pe else t1)
    st = [max(0.0, x) for x in st]
    seq = [[v[0], v[1], round(st[i], 3), round(max(en[i], st[i] + 0.05), 3)] for i, v in enumerate(V2)]
    if tail:
        t0 = min(tail)
        for p in ph:
            if p[0] >= seq[-1][3] - 0.05 and p[1] > t0 and p[1] - p[0] >= 0.3: seq.append([-1, 0, round(p[0], 3), round(p[1], 3)])
    return seq
if __name__ == '__main__':
    only = sys.argv[1:]; res = {}
    for rc in ['basit', 'minshawi', 'husarym']:
        res[rc] = {}
        for k in texts:
            if only and f'{rc}:{k}' not in only: continue
            if not os.path.exists(f'em/jg/{rc}_{k}.npy'): continue
            V2, tail, ph, info = align(rc, k); seq = bounds(V2, tail, ph, ref[rc][k]['t1'], cls=classes(V2, k[:3]))
            res[rc][k] = {'vis': V2, 'seq': seq, 'tail': [round(min(tail), 2), round(max(tail), 2)] if tail else None, 'info': info}
            if only:
                a = int(k[3:]); print(rc, k, 'tail', res[rc][k]['tail'], info); print('  vis', ' '.join(f"{'' if e[0]==a else str(e[0])+'/'}{e[1]}:{e[2]:.2f}-{e[3]:.2f}({e[4]:.2f}{e[5]})" for e in V2)); print('  seq', ' '.join(f"{'' if e[0]==a else str(e[0])+'/'}{e[1]}:{e[2]:.2f}-{e[3]:.2f}" for e in seq))
        print(rc, len(res[rc]), flush=True)
    if not only: json.dump(res, open('out/fa3.json', 'w'))
