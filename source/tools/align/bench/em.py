# مخرجات النموذجين على ملفات bench/wav — الطريقة نفسها في em_w2v.py و em_jg.py (تطبيع الموجة، تقطيع 30 ث بتداخل 3 ث)
import json, sys, torch, soundfile as sf, numpy as np, os, time
from transformers import Wav2Vec2ForCTC
torch.set_num_threads(2)
which = sys.argv[1]; name = {'rab': 'rabah2026/wav2vec2-large-xlsr-53-arabic-quran-v_final', 'jg': 'jonatasgrosman/wav2vec2-large-xlsr-53-arabic'}[which]
model = Wav2Vec2ForCTC.from_pretrained(name).eval(); plan = json.load(open('plan.json')); os.makedirs(f'em/{which}', exist_ok=True)
def run(x):
    x = (x - x.mean()) / (x.std() + 1e-7)
    with torch.inference_mode(): return model(x[None]).logits[0]
t00 = time.time(); tot = 0
for p in plan:
    o = f"em/{which}/{p['rid']}_{p['key']}.npy"
    if os.path.exists(o): continue
    x, sr = sf.read(f"wav/{p['rid']}/{p['key']}.wav", dtype='float32'); assert sr == 16000; x = torch.from_numpy(x); n = x.shape[0]
    CH, OV = 30 * 16000, 3 * 16000
    if n <= CH + OV: e = run(x)
    else:
        outs = []; i = 0
        while i < n:
            a0 = max(0, i - OV); seg = x[a0: i + CH + OV]; e = run(seg); r = seg.shape[0] / e.shape[0]
            a = int(round((i - a0) / r)); b = a + int(round(min(CH, n - i) / r)); outs.append(e[a:b]); i += CH
        e = torch.cat(outs)
    np.save(o, torch.log_softmax(e, -1).numpy().astype(np.float32)); tot += n / 16000
    print(which, p['rid'], p['key'], e.shape, 'audio %.0f s, elapsed %.0f s' % (tot, time.time() - t00), flush=True)
print(which, 'done', flush=True)
