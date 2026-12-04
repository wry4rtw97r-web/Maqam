import numpy as np, sys, json, glob, soundfile as sf
P = glob.glob('/root/.cache/huggingface/hub/models--rabah2026--wav2vec2-large-xlsr-53-arabic-quran-v_final/snapshots/*/')[0]
V = json.load(open(P + 'vocab.json')); inv = {v: k for k, v in V.items()}
def greedy(rc, k):
    e = np.load(f'em/rab/{rc}_{k}.npy'); n = sf.info(f'wav/{rc}/{k}.wav').frames; r = n / 16000 / e.shape[0]
    ids = e.argmax(1); out = []; prev = -1; cur = ''; t0 = 0
    for i, x in enumerate(ids):
        if x != prev and x != 0:
            c = inv[x]
            if c == '|':
                if cur: out.append(f"{cur}@{t0:.1f}"); cur = ''
            else:
                if not cur: t0 = i * r
                cur += c
        prev = x
    if cur: out.append(f"{cur}@{t0:.1f}")
    return ' '.join(out)
if __name__ == '__main__':
    for a in sys.argv[1:]: rc, k = a.split(':'); print(rc, k, greedy(rc, k))
