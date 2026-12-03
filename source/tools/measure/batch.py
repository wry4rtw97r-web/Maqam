# قياس دفعة: labels.csv (path,maqam,reciter,school,source) -> results/<name>.jsonl
import sys, os, csv, json, numpy as np
from multiprocessing import Pool
sys.path.insert(0, '/home/claude/work/measure')
import mlib

MAXDUR = 240  # ثوانٍ من أول كل ملف

def one(row):
    path, maqam = row['path'], row['maqam']
    try:
        y, sr = mlib.load(path, maxdur=MAXDUR)
        if len(y) < sr*5: return None
        r = mlib.analyse(y, sr, maqam)
        if r is None: return None
        out = {k: row.get(k, '') for k in ('path', 'maqam', 'reciter', 'school', 'source')}
        out.update(dur=round(len(y)/sr, 1), tonic=r['tonic'], deg=r['deg'], w=r['w'], info=r['info'], finalis=r['finalis'],
                   voiced=round(r['voiced'], 3), notes=[(round(t, 2), round(d, 2), round(v, 1)) for t, d, v in r['notes']])
        return out
    except Exception as e:
        return {'path': path, 'error': repr(e)}

if __name__ == '__main__':
    labels, outp = sys.argv[1], sys.argv[2]
    rows = [r for r in csv.DictReader(open(labels, encoding='utf-8')) if r['maqam'] in mlib.SCALES]
    done = set()
    if os.path.exists(outp):
        done = {json.loads(l)['path'] for l in open(outp, encoding='utf-8')}
    rows = [r for r in rows if r['path'] not in done]
    print(len(rows), 'to do', flush=True)
    with Pool(2) as p, open(outp, 'a', encoding='utf-8') as f:
        for i, r in enumerate(p.imap_unordered(one, rows, chunksize=2)):
            if r: f.write(json.dumps(r, ensure_ascii=False)+'\n'); f.flush()
            if i % 50 == 0: print(i, flush=True)
