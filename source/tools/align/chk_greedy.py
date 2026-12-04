# يقارن ما يسمعه النموذج (فكّ حرّ) بتتابع الكلمات في المحاذاة: يكشف كلاماً زائداً أو تكراراً لم يُلتقط
import json, glob, re, difflib, numpy as np, soundfile as sf, sys
from greedy2 import greedy, P
QT = {}
for ln in open(P + 'quran_text.txt', encoding='utf8'):
    s, a, t = ln.rstrip('\n').split('|', 2); QT[f'{int(s):03d}{int(a):03d}'] = t.split()
sk = lambda w: re.sub('[ً-ْٰـٓۥۦ]', '', w).replace('ٱ', 'ا').replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ى', 'ي').replace('ة', 'ه')
g = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'out/g_rab.json')); bad = 0
for rc in g:
    for k, v in g[rc].items():
        su = k[:3]; exp = [sk(QT['001001' if e[0] == 0 else f'{su}{e[0]:03d}'][e[1] - 1]) for e in v if e[0] >= 0]
        gr = greedy(rc, k).split(); got = [sk(x.split('@')[0]) for x in gr]
        sm = difflib.SequenceMatcher(None, exp, got, autojunk=False); ops = [o for o in sm.get_opcodes() if o[0] != 'equal']
        # تجاهل الاستبدال بكلمة قريبة جداً
        real = []
        for tag, i1, i2, j1, j2 in ops:
            if tag == 'replace' and i2 - i1 == j2 - j1 and all(difflib.SequenceMatcher(None, a, b).ratio() >= 0.6 for a, b in zip(exp[i1:i2], got[j1:j2])): continue
            real.append((tag, ' '.join(exp[i1:i2]), '←→', ' '.join(gr[j1:j2])))
        if real: bad += 1; print(rc, k, real)
print('ملفات فيها اختلاف:', bad)
