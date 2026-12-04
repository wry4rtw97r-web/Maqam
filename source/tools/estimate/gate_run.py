# بوابة التقدير المضموم: ٠٫٩٠ مقابل ٠٫٩٦ على محاكاة الضمّ في التطوير فقط (p3/concat_dev.jsonl، قوالب ترك-القارئ-خارجاً)، لكل مجموعة قارئ ولنوعَي القطع
import json
R = [json.loads(l) for l in open('/home/claude/work/eval/p3/concat_dev.jsonl')]
G = ['H1', 'ghamdi', 'omari', 'afasy', 'dosari', 'nufais', 'mshahat', 'egypt_misc', 'gulf_misc']
GN = {'H1': 'Maqam478', 'ghamdi': 'الغامدي', 'omari': 'العمري', 'afasy': 'العفاسي', 'dosari': 'الدوسري', 'nufais': 'النفيس', 'mshahat': 'محمود الشحات', 'egypt_misc': 'مصريون متفرقون', 'gulf_misc': 'خليجيون متفرقون'}
md = ['| القارئ | الوحدات | وسط الجملة: ٠٫٩٠ | وسط الجملة: ٠٫٩٦ | عند السكتات: ٠٫٩٠ | عند السكتات: ٠٫٩٦ |', '|---|---|---|---|---|---|']
tot = {}
def cell(L, mode, thr):
    sh = [r for r in L if not r[mode].get('fail') and r[mode]['voiced'] >= 25 and r[mode]['p'] >= thr]; ok = sum(r[mode]['id'] == r['maqam'] for r in sh)
    t = tot.setdefault((mode, thr), [0, 0, 0]); t[0] += ok; t[1] += len(sh); t[2] += len(L)
    return '%d/%d' % (ok, len(sh)) if sh else '—'
for g in G:
    L = [r for r in R if r['g'] == g]
    md.append('| %s | %d | %s | %s | %s | %s |' % (GN[g], len(L), cell(L, 'mid', 0.9), cell(L, 'mid', 0.96), cell(L, 'phrase', 0.9), cell(L, 'phrase', 0.96)))
f = lambda k: '%d/%d = %.1f٪ (يُعرض %.1f٪)' % (tot[k][0], tot[k][1], 100 * tot[k][0] / tot[k][1], 100 * tot[k][1] / tot[k][2])
md.append('| **الكل** | %d | %s | %s | %s | %s |' % (len(R), f(('mid', 0.9)), f(('mid', 0.96)), f(('phrase', 0.9)), f(('phrase', 0.96))))
ng = [r for r in R if r['g'] != 'ghamdi']; eg = [r for r in R if r['g'] in ('mshahat', 'egypt_misc')]
for name, L in (('بلا الغامدي', ng), ('المصريون في التطوير', eg)):
    row = []
    for mode in ('mid', 'phrase'):
        for thr in (0.9, 0.96):
            sh = [r for r in L if not r[mode].get('fail') and r[mode]['voiced'] >= 25 and r[mode]['p'] >= thr]; ok = sum(r[mode]['id'] == r['maqam'] for r in sh); row.append('%d/%d' % (ok, len(sh)) if sh else '—')
    md.append('| %s | %d | %s |' % (name, len(L), ' | '.join(row)))
open('/home/claude/work/eval/results/phase3_gate_run.md', 'w').write('\n'.join(md) + '\n'); print('\n'.join(md))
