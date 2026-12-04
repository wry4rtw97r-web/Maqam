# يوحّد المصادر المنشورة إلى out/qa.json (Quran.com = quran-align) و out/qul.json (QUL): {rc:{key:[[w,a,b],...]}} بالثواني نسبةً لملف الآية، مع التكرار كما ورد
import json
R = 'research/'; names = {1: 'basit', 8: 'minshawi', 12: 'husarym'}
want = {1: 7, 19: 3, 56: 3, 88: 26, 103: 3, 108: 3, 112: 4, 113: 5, 114: 6}
qa, qul = {}, {}
for id, n in names.items():
    qa[n], qul[n] = {}, {}
    for ch, c in want.items():
        j = json.load(open(R + f'qc_v4_rec{id}_ch{ch}.json'))
        for af in j['audio_files']:
            s, a = af['verse_key'].split(':'); a = int(a)
            if a > c: continue
            seg = [[int(float(e[-3])), float(e[-2]) / 1000, float(e[-1]) / 1000] for e in (af.get('segments') or []) if len(e) >= 3 and float(e[-1]) > float(e[-2])]
            if seg and min(e[0] for e in seg) == 0: seg = [[e[0] + 1, e[1], e[2]] for e in seg]
            if seg: qa[n][f'{ch:03d}{a:03d}'] = sorted(seg, key=lambda e: e[1])
        q = json.load(open(R + f'qul/surah_segments_rec{id}_ch{ch}.json'))['segments']
        qdc = {t['verse_key']: t for t in json.load(open(R + f'qdc_rec{id}_ch{ch}.json'))['audio_files'][0]['verse_timings']}
        for a in range(1, c + 1):
            k = f'{ch}:{a}'
            if k not in q: continue
            base = qdc[k]['timestamp_from']
            seg = [[int(s[0]), (float(s[1]) - base) / 1000, (float(s[2]) - base) / 1000] for s in q[k]['segments'] if len(s) >= 3]
            if seg: qul[n][f'{ch:03d}{a:03d}'] = seg
    print(n, 'qa', len(qa[n]), 'qul', len(qul[n]))
json.dump(qa, open('out/qa.json', 'w')); json.dump(qul, open('out/qul.json', 'w'))
