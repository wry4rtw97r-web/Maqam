# لكل قارئ ولكل طول مقطع: الأول مُجبَراً (خام داخل القارئ)، وما يُعرض بالبوابة النهائية (p ≥ ٠٫٩، صوت ≥ ٢٥ ث، ثقة الرسم غير منخفضة) وصوابه
import sys, json, numpy as np; sys.path.insert(0, '/home/claude/work/eval/p2')
import outlib as O
cal = json.load(open('/home/claude/work/eval/p2/calib.json')); prob = lambda mg, vo: 1 / (1 + np.exp(-(cal['b0'] + cal['bm'] * mg + cal['bv'] * np.log(np.clip(vo, 1, cal['cap'])))))
GN = {'H1': 'Maqam478 (بليلة/أيوب)', 'ismail': 'مصطفى إسماعيل', 'kurdi': 'رعد الكردي', 'ghamdi': 'الغامدي', 'omari': 'العمري', 'afasy': 'العفاسي', 'dosari': 'الدوسري', 'nufais': 'النفيس', 'mshahat': 'محمود الشحات', 'egypt_misc': 'مصريون متفرقون', 'gulf_misc': 'خليجيون متفرقون'}
md = []
for name, pat in (('التطوير (ترك-القارئ-خارجاً)', '/home/claude/work/eval/p2/out_dev_*.jsonl'), ('المقفلة', '/home/claude/work/eval/p2/v1/out_test.jsonl')):
    R = O.load(pat); md.append('#### %s — الأول مُجبَراً، ثم (المعروض بالبوابة النهائية: الصحيح/المعروض)\n' % name); md.append('| القارئ | n | ٨ ث | ١٥ ث | ٣٠ ث | الكامل |\n|---|---|---|---|---|---|')
    T = {L: O.table(R, L) for L in ('8', '15', '30', 'whole')}
    for g in sorted(set(T['whole']['g']), key=lambda k: -int((T['whole']['g'] == k).sum())):
        cells = []
        for L in ('8', '15', '30', 'whole'):
            t = T[L]; s = t['g'] == g; ok = t['p'] == t['y']; sh = s & (prob(t['margin'], t['voiced']) >= 0.9) & (t['voiced'] >= 25) & ~t['low'] & (t['p'] >= 0)
            cells.append('%.0f٪ (%d/%d)' % (100 * ok[s].mean(), ok[sh].sum(), sh.sum()))
        md.append('| %s | %d | %s |' % (GN[g], (T['whole']['g'] == g).sum(), ' | '.join(cells)))
    md.append('')
open('/home/claude/work/eval/results/phase3_by_length.md', 'w').write('\n'.join(md)); print('\n'.join(md))
