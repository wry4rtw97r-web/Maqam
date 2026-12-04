# يكتب audio/{rc}/words_{SSS}.json من out/fa3.json. توقيت المصدر المقبول في التطبيق يبقى إن وافقته المحاذاة الآلية (كل بداية كلمة ضمن TOL والتتابع بسيط)
import json, sys, os, collections
TOL = 0.3; OUT = sys.argv[1] if len(sys.argv) > 1 else 'stage'
fa = json.load(open('out/fa3.json')); ref = json.load(open('ref.json')); stat = {}
for rc in fa:
    files = collections.defaultdict(dict); st = collections.Counter(); why = []
    for k, d in fa[rc].items():
        a = int(k[3:]); seq = d['seq']; r = ref[rc][k]; simple = [(e[0], e[1]) for e in seq] == [(a, i + 1) for i in range(r['nw'])]
        keep = False
        if r['exact'] and simple and r['src'] and len(r['src']) == len(seq) and all(x[2] for x in r['src']):
            dmax = max(abs(seq[i][2] - r['src'][i][0]) for i in range(1, len(seq))) if len(seq) > 1 else 0
            keep = dmax <= TOL
        if keep: st['يبقى توقيت المصدر'] += 1; continue
        st['محاذاة آلية'] += 1; why.append(k + ('' if simple else '*'))
        files[k[:3]][k] = {'v': 2, 'w': [[e[0], e[1], int(round(e[2] * 1000)), int(round(e[3] * 1000))] for e in seq]}
    os.makedirs(f'{OUT}/{rc}', exist_ok=True)
    for su, m in files.items():
        m = dict(sorted(m.items())); m['_meta'] = {'by': 'محاذاة آلية لكل كلمة على ملف القارئ نفسه (source/tools/align)', 'v': 2, 'date': '2026-12-05'}
        json.dump(m, open(f'{OUT}/{rc}/words_{su}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(rc, dict(st), 'ملفات', len(files)); print('  ', ' '.join(why))
