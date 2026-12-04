# يصدّر القوالب المتعلَّمة (لكل طيّة ترك-قارئ، وALL، وnoH1) إلى JSON بأعداد صحيحة ×1e5
import sys, json, numpy as np; sys.path.insert(0, '/home/claude/work/eval/p2')
import common as C, model
items = C.load_all(); FT = model.fold_templates(items)
if 'noH1' not in FT:
    FT['noH1'] = FT['H1']        # طيّة H1 = التدريب بلا أي مقطع من H1 (للتقييم الصارم لنصف H1 المقفل)
out = {k: [[int(round(v * 1e5)) for v in row] for row in T] for k, T in FT.items()}
json.dump(out, open('/home/claude/work/eval/p2/templates.json', 'w'))
print({k: len(v) for k, v in out.items()}, len(json.dumps(out['ALL'])))
