#!/usr/bin/env python3
# يثبّت مجموعات القرّاء والمجموعة المقفلة (لا تُفتح أثناء التطوير). python3 -I p2/split.py
import csv, json, os, random, collections
E = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = list(csv.DictReader(open(os.path.join(E, 'manifest.csv'), encoding='utf-8')))
EG = {'محمود الشحات أنور': 'mshahat'}
def group(r):
    s, rc = r['source'], r['reciter']
    if s == 'H1': return 'H1'
    if s == 'E1': return 'ismail'
    if s == 'I1': return 'kurdi'
    if s == 'O1': return 'omari'
    if s == 'G1': return 'afasy'
    if rc == 'سعد الغامدي': return 'ghamdi'
    if rc == 'أحمد النفيس': return 'nufais'
    if s == 'D1' or rc == 'ياسر الدوسري': return 'dosari'
    if rc == 'محمود الشحات أنور': return 'mshahat'
    if s == 'E2': return 'egypt_misc'
    return 'gulf_misc'
rng = random.Random(8101)
out = {}
h1 = collections.defaultdict(list)
for r in R:
    g = group(r); st = 'test' if g in ('ismail', 'kurdi') else 'dev'
    out[r['id']] = {'group': g, 'set': st, 'maqam': r['maqam']}
    if g == 'H1': h1[r['maqam']].append(r['id'])
for m, ids in sorted(h1.items()):      # نصف H1 عشوائياً ثابتاً، طبقياً بالمقام
    ids = sorted(ids); rng.shuffle(ids)
    for i in ids[:len(ids) // 2]: out[i]['set'] = 'test'; out[i]['group'] = 'H1'
json.dump(out, open(os.path.join(E, 'p2/split.json'), 'w'), ensure_ascii=False)
c = collections.Counter((v['set'], v['group']) for v in out.values())
for k in sorted(c): print(k, c[k])
ms = ['bayati', 'rast', 'sikah', 'saba', 'ajam', 'nahawand', 'hijaz', 'kurd']
for st in ('dev', 'test'):
    cc = collections.Counter(v['maqam'] for v in out.values() if v['set'] == st); print(st, [cc[m] for m in ms])
