# مخرجات نموذج CTC قرآني (rabah2026) لكل ملف — تُحفظ في em/rab/
import json, sys, torch, soundfile as sf, numpy as np, os
from transformers import Wav2Vec2ForCTC
torch.set_num_threads(2)
name = 'rabah2026/wav2vec2-large-xlsr-53-arabic-quran-v_final'; model = Wav2Vec2ForCTC.from_pretrained(name).eval()
os.makedirs('em/rab', exist_ok=True); texts = json.load(open('texts.json'))
def run(x):
    x = (x - x.mean()) / (x.std() + 1e-7)
    with torch.inference_mode(): return model(x[None]).logits[0]
for rc in ['basit', 'minshawi', 'husarym']:
    for k in texts:
        p = f'em/rab/{rc}_{k}.npy'
        if os.path.exists(p): continue
        x, sr = sf.read(f'wav/{rc}/{k}.wav', dtype='float32'); x = torch.from_numpy(x); n = x.shape[0]
        CH, OV = 30 * 16000, 3 * 16000
        if n <= CH + OV: e = run(x)
        else:
            outs = []; i = 0
            while i < n:
                a0 = max(0, i - OV); seg = x[a0: i + CH + OV]; e = run(seg); r = seg.shape[0] / e.shape[0]
                a = int(round((i - a0) / r)); b = a + int(round(min(CH, n - i) / r)); outs.append(e[a:b]); i += CH
            e = torch.cat(outs)
        np.save(p, torch.log_softmax(e, -1).numpy().astype(np.float32))
    print(rc, 'done', flush=True)
