# يبني قائمة تنزيل لملفات الصوت الأصلية في مواد archive.org: python3 -I ia_list.py <meta_dir> <id> [<id>...]  -> TSV: url \t dest \t item \t name \t length
import sys, json, os, urllib.parse
AUD = ('mp3', 'wav', 'wma', 'ogg', 'm4a', 'amr', 'flac', 'mp4', 'mkv', 'webm', 'wmv', 'avi', 'flv', 'ogv', 'mpeg', 'mpg', 'm4v', '3gp')
meta = sys.argv[1]
for it in sys.argv[2:]:
    d = json.load(open(os.path.join(meta, it + '.json')))
    for f in d.get('files', []):
        ext = f['name'].rsplit('.', 1)[-1].lower()
        if f.get('source') != 'original' or ext not in AUD: continue
        url = 'https://archive.org/download/%s/%s' % (it, urllib.parse.quote(f['name']))
        safe = f['name'].replace('/', '__')
        print('\t'.join([url, os.path.join(it, safe), it, f['name'], str(f.get('length', '')), str(f.get('size', ''))]))
