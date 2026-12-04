import json, sys
M = json.load(open('truth_all.json'))
def key(w):
    p = w.split(':')
    return (int(p[0]), int(p[1]), int(p[2])) if p[0].isdigit() else (0, 0, int(p[1]))
for rid in sys.argv[1:]:
    m = M[rid]; W = m['truth']['words']; S = m['segments']
    print('==', rid, 'words', len(W), 'segs', len(S), 'nonq', m['truth']['non_quran'][:5])
    prev = None
    # repeat events: backward jumps
    for i, w in enumerate(W):
        k = key(w['word'])
        if prev is not None and k <= prev and not w['word'][0].isalpha(): print('  REPEAT at', round(w['start_s'], 2), W[i-1]['word'], '->', w['word'])
        prev = k
    for s in S[:int(1e9)]:
        print('  seg %.2f-%.2f (%.1f) %s .. %s' % (s['start_s'], s['end_s'], s['end_s'] - s['start_s'], s['first_word'], s['last_word']))
