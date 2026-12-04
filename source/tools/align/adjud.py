# ترجيح بين تتابعات مرشّحة (أين أعاد القارئ؟) بنموذجين عامّين مستقلين: jg (عربي) و MMS (متعدد اللغات): مجموع لوغاريتم أفضل مسار قسري
import json, sys, numpy as np, torch, torchaudio
from fa3 import toks, fold, QT, texts
from rom import rom
D = torchaudio.pipelines.MMS_FA.get_dict(star=None)
def score(E, seqtoks):
    flat = torch.tensor([sum(seqtoks, [])], dtype=torch.int32); al, sc = torchaudio.functional.forced_align(torch.from_numpy(E)[None], flat, blank=0); return float(sc.sum())
def cand(rc, k, structs):
    su = k[:3]; a = int(k[3:]); J = fold(np.pad(np.load(f'em/jg/{rc}_{k}.npy'), ((0, 0), (0, 5)), constant_values=-50)); M = np.load(f'em/mms/{rc}_{k}.npy'); R = fold(np.load(f'em/rab/{rc}_{k}.npy'))
    tj = toks(k); tm = [[D[c] for c in w.replace(' ', '') if c in D] for w in rom(texts[k])]
    out = []
    for s in structs:
        ws = [int(c) - 1 for c in s]; out.append((s, round(score(J, [tj[i] for i in ws])), round(score(M, [tm[i] for i in ws])), round(score(R, [tj[i] for i in ws]))))
    return out
if __name__ == '__main__':
    rc, k = sys.argv[1].split(':')
    for r in cand(rc, k, sys.argv[2:]): print(rc, k, r)
