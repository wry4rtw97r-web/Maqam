import json, sys, torch, soundfile as sf, numpy as np, os
from transformers import Wav2Vec2ForCTC
torch.set_num_threads(2)
name = 'jonatasgrosman/wav2vec2-large-xlsr-53-arabic'; model = Wav2Vec2ForCTC.from_pretrained(name).eval()
from huggingface_hub import hf_hub_download
V = json.load(open(hf_hub_download(name, 'vocab.json'))); inv = {v: k for k, v in V.items()}; json.dump(V, open('jg_vocab.json', 'w'))
os.makedirs('em/jg', exist_ok=True)
def run(x):
    x = (x - x.mean()) / (x.std() + 1e-7)
    with torch.inference_mode(): return model(x[None]).logits[0]
items = [a.split(':') for a in sys.argv[1:]]
if not items: items = [(rc, k) for rc in ['basit', 'minshawi', 'husarym'] for k in json.load(open('texts.json'))]
for rc, k in items:
    p = f'em/jg/{rc}_{k}.npy'
    if not os.path.exists(p):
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
    if sys.argv[1:]:
        e = np.load(p); r = sf.info(f'wav/{rc}/{k}.wav').frames / 16000 / e.shape[0]; ids = e.argmax(1); out = []; prev = -1; pad = V.get('<pad>', 0)
        for i, x in enumerate(ids):
            if x != prev and x != pad: out.append(inv[x] if inv[x] != '|' else f' @{i*r:.1f} ')
            prev = x
        print(rc, k, ''.join(out))
