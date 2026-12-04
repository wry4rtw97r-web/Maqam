#!/usr/bin/env python3
# يبني manifest.csv من الملفات المنزَّلة. التشغيل: python3 -I build_manifest.py
import os, re, csv, json, hashlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
D = '/home/claude/work/data'; OUT = '/home/claude/work/eval/manifest.csv'
MAP = {'Ajam': 'ajam', 'Bayat': 'bayati', 'Hijaz': 'hijaz', 'Kurd': 'kurd', 'Nahawand': 'nahawand', 'Rast': 'rast', 'Saba': 'saba', 'Seka': 'sikah'}
rows = []; excluded = []
def add(rel, source, reciter, school, maqam, labeler, note='', title=''):
    rows.append(dict(id=source + '_' + hashlib.sha1(rel.encode()).hexdigest()[:10], file=rel, source=source, reciter=reciter, school=school, maqam=maqam, labeler=labeler, note=note, title=title))
# H1: Maqam478 الأصلية (الأطوال الكاملة)
for mq in sorted(MAP):
    dd = os.path.join(D, 'maqam478/Maqam478/Dataset', mq)
    for f in sorted(os.listdir(dd)):
        add(os.path.relpath(os.path.join(dd, f), D), 'H1', 'بندر بليلة أو محمد أيوب (الملفات بلا اسم قارئ)', 'حجازي', MAP[mq], 'معدّو Maqam478')
# مجموعة العمري ٣٨٦٩ (تحوي الـ٦٩٩ كلها)
for mq in sorted(MAP):
    dd = os.path.join(D, 'omari3869', mq)
    for f in sorted(os.listdir(dd)):
        rel = os.path.relpath(os.path.join(dd, f), D); sz = os.path.getsize(os.path.join(dd, f))
        if '_Faisal_' in f: a = ('O1', 'فيصل العمري', 'غير محدَّد (صاحب المجموعة)')
        elif '_Saed_ghamdi_' in f: a = ('G2', 'سعد الغامدي', 'خليجي')
        elif '_nufis_' in f: a = ('G2', 'أحمد النفيس', 'خليجي')
        elif '_afasi_' in f: a = ('G1', 'مشاري العفاسي', 'خليجي')
        elif '_raed_' in f: a = ('I1', 'رعد الكردي', 'عراقي')
        elif re.fullmatch(r'[A-Za-z]+_\d+\.wav', f):
            sr = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', os.path.join(dd, f)], capture_output=True, text=True).stdout.strip()
            if sr == '44100': excluded.append((rel, 'نسخة ٣٠ ث من Maqam478 (مكرر H1)')); continue
            a = ('D1', 'ياسر الدوسري (استنتاجاً: ملفات بلا اسم قارئ)', 'خليجي')
        else: excluded.append((rel, 'اسم غير مفهوم')); continue
        add(rel, a[0], a[1], a[2], MAP[mq], 'فيصل العمري')
# E1: مصطفى إسماعيل (مدوّنة mustafa-ismail.blogfa.com على archive.org)
E1 = {'Mustafa-Nahavand': 'nahawand', 'mustafa-bayat': 'bayati', 'mustafa-rast-': 'rast', 'mustafa-ajam-': 'ajam', 'mustafa-saba-': 'saba', 'mustafa-hicaz': 'hijaz'}
SUB = [(r'bastan|بستن', 'بستنكار'), (r'كردان|kurdan', 'كردان'), (r'حجاز ?كار|hicazkar|hijazkar', 'حجاز كار'), (r'شور[يى]|shuri', 'شوري'), (r'حسيني|huseyni|husseini', 'حسيني'), (r'جهاركاه|چهارگاه|jahar|chahar', 'جهاركاه'), (r'سوزناك|suznak', 'سوزناك'), (r'نكريز|nikriz', 'نكريز'), (r'نوا ?[اأ]ثر|nawa', 'نوا أثر'), (r'عشاق|ushaq', 'عشاق'), (r'ماهور|mahur', 'ماهور'), (r'هزام|huzam', 'هزام'), (r'عراق', 'عراق'), (r'زنجران|zanjaran', 'زنجران')]
for l in open(os.path.join(D, 'ia/e1_list.tsv'), encoding='utf-8'):
    url, dest, item, name, ln, size = l.rstrip('\n').split('\t')
    if not os.path.exists(os.path.join(D, 'ia', dest)): excluded.append(('ia/' + dest, 'لم يُنزَّل')); continue
    note = '؛'.join(n for rx, n in SUB if re.search(rx, name.lower()))
    add('ia/' + dest, 'E1', 'مصطفى إسماعيل', 'مصري', E1[item], 'صاحب مدوّنة mustafa-ismail.blogfa.com', ('اسم الملف يذكر فرعاً: ' + note) if note else '', name)
# E2 / X / G1: مواد archive.org بعنوان فيه مقام واحد وقارئ معروف
p = os.path.join(D, 'ia/e2_list.tsv')
if os.path.exists(p):
    for l in open(p, encoding='utf-8'):
        url, dest, item, name, ln, size, maq, reciter, school, src, title, nf = l.rstrip('\n').split('\t')
        if not os.path.exists(os.path.join(D, 'ia', dest)): excluded.append(('ia/' + dest, 'لم يُنزَّل')); continue
        add('ia/' + dest, src, reciter, school, maq, 'رافع المادة على archive.org (من العنوان)', 'وسم ضعيف: من عنوان المادة', title)
def probe(r):
    o = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', os.path.join(D, r['file'])], capture_output=True, text=True).stdout.strip()
    try: r['duration'] = round(float(o), 2)
    except: r['duration'] = ''
    h = hashlib.md5()
    with open(os.path.join(D, r['file']), 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    r['md5'] = h.hexdigest()
with ThreadPoolExecutor(4) as ex: list(ex.map(probe, rows))
seen = {}; keep = []; conflict = set()
for r in rows:
    if r['duration'] == '' or r['duration'] < 5: excluded.append((r['file'], 'لا يُفكّ أو أقصر من ٥ ث')); continue
    if r['source'] in ('E1', 'E2', 'X', 'G1') and r['file'].startswith('ia/') and r['duration'] > 900: excluded.append((r['file'], 'أطول من ١٥ دقيقة (%d ث)' % r['duration'])); continue
    if r['md5'] in seen:
        o = seen[r['md5']]
        if o['maqam'] != r['maqam']:
            excluded.append((r['file'], 'مكرر حرفياً بوسم مخالف (%s هنا و%s في %s): استُبعد الاثنان' % (r['maqam'], o['maqam'], o['file']))); conflict.add(o['file'])
        else: excluded.append((r['file'], 'مكرر حرفياً لـ ' + o['file']))
        continue
    seen[r['md5']] = r; keep.append(r)
for r in keep:
    if r['file'] in conflict: excluded.append((r['file'], 'مكرر حرفياً بوسم مخالف: استُبعد الاثنان'))
keep = [r for r in keep if r['file'] not in conflict]
# مكررات غير حرفية (إعادة ترميز/اقتطاع) كشفها tools/near_dups.py من مسار الطبقة: يُستبعد الثاني من كل زوج
nd = os.path.join(os.path.dirname(OUT), 'results/near_dups.csv')
if os.path.exists(nd):
    drop = {r['file_b']: r['file_a'] for r in csv.DictReader(open(nd, encoding='utf-8'))}
    for r in keep:
        if r['file'] in drop: excluded.append((r['file'], 'مكرر غير حرفي (مسار الطبقة نفسه) لـ ' + drop[r['file']]))
    keep = [r for r in keep if r['file'] not in drop]
cols = ['id', 'file', 'source', 'reciter', 'school', 'maqam', 'duration', 'labeler', 'note', 'title', 'md5']
with open(OUT, 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, cols); w.writeheader(); w.writerows(keep)
with open(OUT.replace('manifest.csv', 'manifest_excluded.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['file', 'reason']); w.writerows(excluded)
print(len(keep), 'kept;', len(excluded), 'excluded')
import collections
for k, v in sorted(collections.Counter(e[1].split(' (')[0][:40] for e in excluded).items()): print('  excl', v, k)
c = collections.Counter((r['source'], r['maqam']) for r in keep)
ms = ['bayati', 'rast', 'sikah', 'saba', 'ajam', 'nahawand', 'hijaz', 'kurd']
for s in sorted(set(r['source'] for r in keep)): print(s, [c[(s, m)] for m in ms], sum(c[(s, m)] for m in ms))
