# يختار مواد archive.org ذات المقام الواحد والقارئ المعروف من عنوان المادة، ويجلب بياناتها، ويكتب قائمة التنزيل
import json, re, os, subprocess, sys, urllib.parse
SD = '/home/claude/work/data/ia_meta/search'; MD = '/home/claude/work/data/ia_meta'
cands = json.load(open(os.path.join(SD, 'e2_candidates.json')))
cands.append(['saba', 'saba-m', 'maqam elsaba (shyikh mishary alafasy)', 0, 'audio'])
REC = [  # (regex, reciter, school, source)
 (r'محم[ـ]*ود ال?شح[ـ]*ات|mahmood shahat|محمود الشحات', 'محمود الشحات أنور', 'مصري', 'E2'),
 (r'الشحات محم?د?م? ?[اأ]نور|shahat muhammad anwar', 'الشحات محمد أنور', 'مصري', 'E2'),
 (r'[اأ]نور الشحات|anwar shahat', 'أنور الشحات أنور', 'مصري', 'E2'),
 (r'المنشاوي|المنشاوى', 'محمد صديق المنشاوي', 'مصري', 'E2'),
 (r'البنا', 'محمود علي البنا', 'مصري', 'E2'),
 (r'الطاروط', 'عبد الفتاح الطاروطي', 'مصري', 'E2'),
 (r'الليثي', 'محمد الليثي', 'مصري', 'E2'),
 (r'البهتيم|bahtimi', 'كامل يوسف البهتيمي', 'مصري', 'E2'),
 (r'الحصري', 'محمود خليل الحصري', 'مصري', 'E2'),
 (r'ممدوح عامر', 'ممدوح عامر', 'مصري', 'E2'),
 (r'القطامي', 'ناصر القطامي', 'خليجي', 'X'),
 (r'الدوسري|dosari', 'ياسر الدوسري', 'خليجي', 'X'),
 (r'الزهراني', 'عبد العزيز الزهراني', 'خليجي', 'X'),
 (r'الكلباني', 'عادل الكلباني', 'خليجي', 'X'),
 (r'الجليل', 'خالد الجليل', 'خليجي', 'X'),
 (r'الرفاعي', 'نبيل الرفاعي', 'خليجي', 'X'),
 (r'afasy|العفاسي', 'مشاري العفاسي', 'خليجي', 'G1'),
]
sel = []
for maq, it, title, size, mt in cands:
    tl = title.lower(); hit = None
    for rx, name, school, src in REC:
        if re.search(rx, tl): hit = (name, school, src); break
    if it in ('saba-m2',): hit = ('مشاري العفاسي', 'خليجي', 'G1')
    if not hit: continue
    sel.append((maq, it, title, hit))
print(len(sel), file=sys.stderr)
VID = ('mp4', 'mkv', 'webm', 'wmv', 'avi', 'flv', 'ogv', 'mpeg', 'mpg', 'm4v', '3gp', 'mov'); AUD = ('mp3', 'wav', 'wma', 'ogg', 'm4a', 'amr', 'flac')
rows = []
for maq, it, title, (name, school, src) in sel:
    mp = os.path.join(MD, it + '.json')
    if not os.path.exists(mp) or os.path.getsize(mp) < 50:
        subprocess.run(['curl', '-sS', '-m', '60', '--retry', '3', '-o', mp, 'https://archive.org/metadata/' + urllib.parse.quote(it)])
    try: d = json.load(open(mp))
    except Exception as e: print('META FAIL', it, e, file=sys.stderr); continue
    fs = [f for f in d.get('files', []) if f.get('source') == 'original' and f['name'].rsplit('.', 1)[-1].lower() in AUD + VID]
    for f in fs:
        ext = f['name'].rsplit('.', 1)[-1].lower(); name_dl = f['name']; size = int(f.get('size', 0) or 0)
        ln = f.get('length', '')
        try: ln = float(ln) if ':' not in str(ln) else sum(float(x) * 60 ** i for i, x in enumerate(reversed(str(ln).split(':'))))
        except: ln = ''
        # للمرئي: إن وُجد مشتق أصغر (mp4 منخفض) يُؤخذ لتقليل الحجم
        if ext in VID and size > 25e6:
            der = [g for g in d['files'] if g.get('original') == f['name'] and g['name'].lower().endswith(('.mp4', '.ogv', '.mp3')) and int(g.get('size', 0) or 0) < size]
            if der: g = min(der, key=lambda g: int(g.get('size', 0) or 0)); name_dl = g['name']; size = int(g.get('size', 0) or 0)
        rows.append(['https://archive.org/download/%s/%s' % (it, urllib.parse.quote(name_dl)), os.path.join(it, name_dl.replace('/', '__')), it, f['name'], str(ln), str(size), maq, name, school, src, title.replace('\t', ' '), str(len(fs))])
with open('/home/claude/work/data/ia/e2_all.tsv', 'w') as o:
    for r in rows: o.write('\t'.join(r) + '\n')
print(len(rows), 'files', round(sum(int(r[5]) for r in rows) / 1e6), 'MB', file=sys.stderr)
