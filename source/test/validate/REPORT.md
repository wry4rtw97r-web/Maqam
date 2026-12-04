> تقرير تاريخي قبل ٧٫٨؛ ذُكرت فيه مقامات فرعية حُذفت من التطبيق

# مدرّب المقامات ٦٫٧ — التحقق من خط اللحن على تلاوات القرّاء الحقيقية، والميكروفون الضعيف

How to reproduce (offline, no browser):
`python3 test/validate/validate.py baseline new` (reciters, A) and `python3 test/validate/live_validate.py` (weak mic, B).
`app_track.js` runs the app's own code (`src/pitch.js` + `src/contour.js`, the same files `build.sh` bundles); `baseline/` holds the v6.6 copies.
`refpitch.py` is an independent reference that shares no code with the app: numpy YIN/CMNDF with a 50 ms window on an ffmpeg 16 kHz resample, several candidates per frame,
a spectral harmonic-minus-inter-harmonic salience term (which penalises half- and double-pitch candidates), and Viterbi decoding with an unvoiced state (in the style of pYIN).
Audio: the real files in `maqam-repo/audio/{basit,minshawi,husarym}` (Quran.com sources): Fatiha 1–7 and Ghashiya 17–20 for each of the 3 reciters = 33 ayat. Word timings come from `segments_SSS.json` (basit has no `segments_088`).

## A. Summary (all 33 ayat, before = v6.6, after = v6.7)

### pooled (all 33 ayat)
| variant | voiced recall | voiced prec. | median |err| ¢ | >100¢ frames | octave-err frames | arrows confirmed | ref moves found | peak off >100¢ (ayat) | reciter final off qarar line >50¢ (ayat) | median |final on line| ¢ | low-conf ayat |
|---|---|---|---|---|---|---|---|---|---|---|---|
| baseline | 80% | 99% | 4.6 | 3.35% | 2.78% | 92% | 75% | 8/33 | 4/33 | 11 | 0 |
| new | 94% | 93% | 5.1 | 0.94% | 0.36% | 96% | 93% | 0/33 | 2/33 | 4 | 3 |

Column meanings: *voiced recall/prec.*: voiced frames compared with the reference. *>100¢ / octave-err*: share of frames voiced in both that are more than 100¢ off, or one octave (±200¢) off.
*arrows confirmed*: share of the app's rise/fall arrows whose direction the reference confirms (Δ ≥ 35¢). *ref moves found*: share of the reference's moves (same H = 70¢ rule) that the app also marks.
*peak off*: the «أعلى نغمة» (highest note) point is more than 100¢ from the reference's highest note. *final on line*: the independent reference's final held note, measured on the drawn line relative to the qarar line.

### Bugs found and fixed (all measured on the real recordings)
1. **Octave repair spread errors (pitch.js)**: v6.6 corrected each frame against the frame before it (which might itself be wrong), so one octave error dragged a whole segment off (minshawi 088017: 18% octave errors; 001006: 12%; basit 088017: 11%).
   It is replaced by dynamic programming over {pitch, half, double} for each voiced segment. The cost of an alternative depends on the depth of the YIN dip there. YIN threshold is 0.10 (it was 0.15, which caught the 2nd harmonic when the fundamental is weak, e.g. Abdul Basit at 150 Hz).
   With no dip under the threshold, the first dip within 0.08 of the lowest one is taken (not the lowest dip itself, which is often at double the period). Hysteresis (0.6–0.75) keeps the line from breaking.
   Result: octave-error frames 2.78% → 0.36%, >100¢ frames 3.35% → 0.94%, voiced recall 80% → 94%.
2. **«أعلى نغمة» on an octave error or a noise blip**: 8 of 33 ayat had the peak 470–1480¢ wrong. Now short segments (<0.4 s) more than 700¢ from the body of the recitation are dropped (whistle/sibilant/breath), and the octave fix applies. Result: 0/33.
3. **Reciter's qarar/«القفلة» misplaced**: v6.6 took the median of the last «segment» (chained with 70¢ tolerance), which could take in the glide, the reverb or an octave jump. The line was off by up to ±320¢, and up to 1209¢ in basit 001002.
   Now (`tonicOf` in contour.js) the qarar is the median of the last stable hold (≥ 0.25 s within 60¢) whose level is ≥ ⅓ of the median voiced level, so a faint tail is ignored, and the contour is moved so that this note falls exactly on the qarar line.
   The «أخفض نغمة» (lowest note) mode is now the lowest clear peak in the distribution (≥ 8%), no longer the 10th percentile of the segments. The simplification tolerance (RDP) is 14¢ (it was 28, which made the final note drift up to 20¢ from the line).
   On the 33 ayat: the reference pitch inside the final note the app chose sits **within −13…+8¢ of the line** (median 1–2¢), and the drawn line within −16…+8¢.
   The «ref final on line» column measures something different: is the app's final note the same as the reference's final note? In 2 of 33 ayat (basit 088020, minshawi 001006) they differ (−152/+253¢). These are melismatic endings where both trackers agree on the pitch but differ on which note counts as the last «stable» one.
4. **The maqam guess never showed in «قلّد القارئ» (Imitate the reciter)**: `guessMaqam(q.vo)` filtered on `p.c`, while the reciter frames only have `cAbs`, so it always returned []. It is replaced by a «اقتراح» (suggestion) (see below).
5. The pitch-analysis cache in IndexedDB now has key `tr2:` (so the v6.6 analysis is not reused) and stores the level and the number of octave corrections.
6. (UI) `.opts` had a two-column grid, which put «خيارات» (Options) in a narrow column in recent Chrome. Fixed: `details.opts{display:block}`.

### Drawing confidence («ثقة الرسم منخفضة في هذه الآية» — low drawing confidence in this ayah)
`confOf`: low if voiced ratio < 35%, or remaining ≥ 600¢ jumps > 0.6% of adjacent frames, or octave corrections > 25%, or no stable final note.
Calibration on the 33 ayat: the 3 flagged ayat (minshawi 001003 and 001006, husarym 001006) include 2 of the 3 ayat with the most >100¢ frames (3.3% and 3.8%) and the one with the largest final-note disagreement (+253¢). In the other 30, >100¢ ≤ 3.6%.

### Per ayah — before (v6.6)
### baseline
| ayah | ref voiced | voiced recall | voiced prec. | median |err| ¢ | p90 |err| ¢ | >100¢ | octave err | arrows confirmed | ref moves found | peak Δ¢ | peak Δt s | tonic−ref final ¢ | ref final on line ¢ | qafla (ref pitch) vs line ¢ | qafla drawn ¢ | line vs pitch ¢ | interval kept ¢ | conf |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| basit/001001 | 70% | 77% | 100% | 2.4 | 22 | 3.6% | 2.38% | 100% | 100% | 14 | 0.02 | -11 | – | – | – | 5.8 | -8 | – |
| basit/001002 | 68% | 85% | 100% | 7.9 | 28 | 4.8% | 4.14% | 83% | 100% | 1156 | -2.98 | 10 | – | – | – | 10.7 | 10 | – |
| basit/001003 | 68% | 84% | 100% | 3.2 | 21 | 0.4% | 0.00% | 100% | 100% | 1 | 0.00 | -3 | – | – | – | 9.3 | 17 | – |
| basit/001004 | 68% | 77% | 100% | 3.6 | 13 | 0.0% | 0.00% | 100% | 100% | 1 | 0.02 | -0 | – | – | – | 10.0 | -6 | – |
| basit/001005 | 69% | 81% | 100% | 5.0 | 20 | 0.3% | 0.00% | 100% | 29% | 8 | 1.68 | -2 | – | – | – | 12.1 | -14 | – |
| basit/001006 | 73% | 80% | 99% | 2.9 | 14 | 0.0% | 0.00% | 100% | 67% | -5 | 0.02 | -1 | – | – | – | 6.0 | -6 | – |
| basit/001007 | 79% | 92% | 100% | 2.9 | 12 | 0.4% | 0.00% | 100% | 88% | 3 | -0.02 | -0 | – | – | – | 9.2 | 10 | – |
| basit/088017 | 64% | 88% | 98% | 3.5 | 1191 | 11.0% | 10.98% | 86% | 75% | -6 | 0.06 | -3 | 8 | – | – | 4.9 | -2 | – |
| basit/088018 | 53% | 90% | 98% | 3.2 | 22 | 0.0% | 0.00% | 100% | 80% | 7 | 0.02 | 2 | -5 | – | – | 4.5 | -4 | – |
| basit/088019 | 47% | 66% | 98% | 2.8 | 11 | 0.0% | 0.00% | 100% | 67% | 2 | -0.02 | 138 | – | – | – | 4.2 | -17 | – |
| basit/088020 | 35% | 88% | 99% | 4.4 | 17 | 1.3% | 0.00% | 100% | 100% | -3 | 0.08 | 147 | -145 | – | – | 6.6 | 3 | – |
| minshawi/001001 | 60% | 81% | 100% | 2.8 | 68 | 9.2% | 9.23% | 67% | 100% | 508 | -1.88 | -1 | 0 | – | – | 6.3 | 4 | – |
| minshawi/001002 | 43% | 80% | 100% | 4.8 | 17 | 0.0% | 0.00% | 100% | 100% | 4 | 0.16 | 329 | -323 | – | – | 9.5 | -7 | – |
| minshawi/001003 | 63% | 81% | 100% | 3.8 | 24 | 3.7% | 2.84% | 75% | 57% | 470 | 0.96 | 4 | -6 | – | – | 8.0 | 3 | – |
| minshawi/001004 | 73% | 81% | 100% | 4.7 | 19 | 2.2% | 1.84% | 77% | 77% | 1324 | -14.74 | 0 | 9 | – | – | 7.8 | 13 | – |
| minshawi/001005 | 55% | 70% | 100% | 4.4 | 30 | 3.8% | 3.83% | 100% | 67% | 12 | -0.46 | 67 | – | – | – | 7.0 | 3 | – |
| minshawi/001006 | 38% | 75% | 100% | 8.7 | 1198 | 12.9% | 12.26% | 100% | 43% | 1064 | -0.56 | 264 | -266 | – | – | 6.0 | -9 | – |
| minshawi/001007 | 63% | 76% | 99% | 4.6 | 26 | 6.0% | 4.71% | 81% | 83% | 1166 | -24.28 | 5 | -11 | – | – | 8.4 | -7 | – |
| minshawi/088017 | 54% | 61% | 97% | 5.6 | 1201 | 22.6% | 18.08% | 100% | 56% | 1316 | -5.98 | 1 | -2 | – | – | 3.8 | -6 | – |
| minshawi/088018 | 77% | 77% | 99% | 2.2 | 18 | 0.5% | 0.00% | 100% | 57% | -40 | 3.74 | 1 | -3 | – | – | 5.3 | -5 | – |
| minshawi/088019 | 70% | 66% | 99% | 3.7 | 39 | 7.5% | 7.52% | 100% | 50% | 6 | 0.02 | -456 | 452 | – | – | 6.0 | 2 | – |
| minshawi/088020 | 57% | 50% | 99% | 3.5 | 15 | 0.0% | 0.00% | 100% | 67% | -3 | 0.36 | 5 | – | – | – | 5.4 | -9 | – |
| husarym/001001 | 41% | 88% | 97% | 10.5 | 42 | 0.7% | 0.00% | 100% | 100% | -0 | 0.02 | -3 | -3 | – | – | 15.3 | – | – |
| husarym/001002 | 42% | 89% | 99% | 7.2 | 33 | 0.7% | 0.00% | 100% | 90% | 1 | 0.04 | 1 | -21 | – | – | 19.0 | – | – |
| husarym/001003 | 39% | 91% | 99% | 10.9 | 29 | 1.0% | 0.00% | 100% | 100% | 3 | 0.02 | -3 | -12 | – | – | 12.8 | – | – |
| husarym/001004 | 42% | 89% | 99% | 9.4 | 28 | 0.0% | 0.00% | 100% | 57% | 0 | 0.02 | -2 | -3 | – | – | 14.2 | – | – |
| husarym/001005 | 43% | 90% | 97% | 8.8 | 43 | 0.6% | 0.00% | 100% | 90% | 1 | 0.02 | -10 | 12 | – | – | 11.8 | -20 | – |
| husarym/001006 | 38% | 81% | 98% | 7.8 | 42 | 4.5% | 3.64% | 100% | 88% | 1223 | -0.06 | 4 | 0 | – | – | 13.5 | – | – |
| husarym/001007 | 55% | 87% | 99% | 5.1 | 30 | 0.4% | 0.00% | 100% | 90% | 1 | 0.02 | -21 | 19 | – | – | 9.0 | 4 | – |
| husarym/088017 | 52% | 81% | 99% | 2.3 | 14 | 0.4% | 0.00% | 100% | 57% | 2 | -1.98 | 0 | -12 | – | – | 5.0 | -9 | – |
| husarym/088018 | 47% | 85% | 99% | 1.9 | 11 | 4.3% | 4.32% | 50% | 40% | -95 | -4.20 | -0 | -17 | – | – | 8.1 | -27 | – |
| husarym/088019 | 44% | 73% | 99% | 1.6 | 13 | 0.0% | 0.00% | 100% | 20% | -86 | 0.00 | 1 | -7 | – | – | 2.9 | -3 | – |
| husarym/088020 | 35% | 70% | 99% | 2.7 | 11 | 0.0% | 0.00% | 100% | 50% | -61 | -0.04 | 35 | -35 | – | – | 4.1 | – | – |
/usr/local/lib/python3.13/site-packages/numpy/_core/fromnumeric.py:3862: RuntimeWarning: Mean of empty slice
  return _methods._mean(a, axis=axis, dtype=dtype,
/usr/local/lib/python3.13/site-packages/numpy/_core/_methods.py:142: RuntimeWarning: invalid value encountered in scalar divide
  ret = ret.dtype.type(ret / rcount)
| **basit (median)** | 68% | 84% | 100% | 3.2 | 20 | 0.4% | 0.00% | 100% | 88% | 5 | 0.02 | 3 | 8 | – | – | 6.6 | 8 | |
| **minshawi (median)** | 60% | 76% | 100% | 4.4 | 26 | 3.8% | 3.83% | 100% | 67% | 470 | 0.96 | 5 | 9 | – | – | 6.3 | 6 | |
| **husarym (median)** | 42% | 87% | 99% | 7.2 | 29 | 0.6% | 0.00% | 100% | 88% | 2 | 0.02 | 3 | 12 | – | – | 11.8 | 9 | |

### Per ayah — after (v6.7)
### new
| ayah | ref voiced | voiced recall | voiced prec. | median |err| ¢ | p90 |err| ¢ | >100¢ | octave err | arrows confirmed | ref moves found | peak Δ¢ | peak Δt s | tonic−ref final ¢ | ref final on line ¢ | qafla (ref pitch) vs line ¢ | qafla drawn ¢ | line vs pitch ¢ | interval kept ¢ | conf |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| basit/001001 | 70% | 91% | 94% | 3.1 | 27 | 3.6% | 2.03% | 100% | 100% | 14 | 0.02 | -10 | – | -1 | 3 | 6.7 | -1 | ok |
| basit/001002 | 68% | 92% | 96% | 6.5 | 25 | 0.6% | 0.00% | 100% | 71% | -5 | 0.02 | 7 | -7 | -4 | -1 | 8.3 | -3 | ok |
| basit/001003 | 68% | 92% | 97% | 3.2 | 25 | 0.0% | 0.00% | 100% | 100% | 1 | 0.00 | -3 | – | -0 | 1 | 5.0 | -6 | ok |
| basit/001004 | 68% | 84% | 92% | 3.9 | 15 | 0.5% | 0.00% | 100% | 100% | -2 | 0.26 | 0 | – | 1 | -7 | 6.9 | -3 | ok |
| basit/001005 | 69% | 93% | 94% | 5.8 | 27 | 0.3% | 0.00% | 100% | 100% | -4 | 0.02 | -2 | – | 0 | -3 | 6.4 | -4 | ok |
| basit/001006 | 73% | 86% | 94% | 3.1 | 16 | 0.0% | 0.00% | 100% | 100% | -5 | 0.02 | -1 | – | -0 | 1 | 5.7 | -8 | ok |
| basit/001007 | 79% | 98% | 98% | 3.0 | 14 | 0.2% | 0.00% | 100% | 100% | -0 | 0.02 | -0 | – | 0 | -4 | 4.8 | -6 | ok |
| basit/088017 | 64% | 98% | 93% | 3.6 | 16 | 0.6% | 0.00% | 100% | 100% | -3 | 0.04 | -3 | 8 | 2 | 8 | 5.1 | 1 | ok |
| basit/088018 | 53% | 98% | 90% | 3.5 | 24 | 0.0% | 0.00% | 100% | 100% | 7 | 0.02 | 2 | -1 | -3 | -1 | 5.8 | -3 | ok |
| basit/088019 | 47% | 85% | 84% | 3.9 | 14 | 0.0% | 0.00% | 100% | 100% | 0 | 0.02 | -2 | – | 3 | 8 | 5.4 | 3 | ok |
| basit/088020 | 35% | 98% | 91% | 4.6 | 18 | 0.6% | 0.00% | 67% | 100% | -3 | 0.08 | -152 | 153 | -1 | -6 | 5.8 | -0 | ok |
| minshawi/001001 | 60% | 88% | 98% | 2.7 | 12 | 0.6% | 0.00% | 100% | 100% | 2 | 0.02 | -1 | 0 | 1 | 0 | 5.8 | -8 | ok |
| minshawi/001002 | 43% | 99% | 94% | 5.6 | 27 | 1.1% | 0.00% | 100% | 100% | 6 | -0.02 | 3 | 6 | -0 | 6 | 6.5 | 3 | ok |
| minshawi/001003 | 63% | 98% | 93% | 5.6 | 32 | 3.3% | 2.36% | 93% | 100% | 1 | 0.02 | 0 | 1 | -0 | 1 | 7.3 | 4 | low |
| minshawi/001004 | 73% | 95% | 97% | 4.7 | 17 | 1.3% | 0.67% | 79% | 92% | 0 | -14.76 | -1 | 4 | -3 | -1 | 6.5 | -3 | ok |
| minshawi/001005 | 55% | 92% | 93% | 5.7 | 26 | 0.3% | 0.00% | 100% | 89% | 8 | 0.02 | 61 | -48 | -13 | -8 | 9.6 | -8 | ok |
| minshawi/001006 | 38% | 96% | 95% | 6.8 | 23 | 1.0% | 0.00% | 100% | 86% | 1 | 0.02 | 253 | -254 | -2 | 4 | 8.2 | -2 | low |
| minshawi/001007 | 63% | 96% | 92% | 4.8 | 23 | 3.2% | 1.92% | 91% | 79% | 4 | 0.02 | 2 | -5 | -5 | -6 | 7.3 | 6 | ok |
| minshawi/088017 | 54% | 97% | 83% | 3.8 | 26 | 0.0% | 0.00% | 100% | 100% | -2 | -2.96 | -2 | 2 | 2 | 2 | 5.7 | 4 | ok |
| minshawi/088018 | 77% | 94% | 94% | 3.0 | 32 | 0.0% | 0.00% | 100% | 71% | 5 | 0.02 | 1 | 1 | -1 | 1 | 4.5 | -4 | ok |
| minshawi/088019 | 70% | 90% | 95% | 4.0 | 18 | 0.0% | 0.00% | 100% | 75% | 2 | 0.00 | -6 | 3 | 4 | 3 | 5.5 | 0 | ok |
| minshawi/088020 | 57% | 78% | 79% | 3.9 | 21 | 0.0% | 0.00% | 100% | 100% | 3 | 0.12 | 1 | – | 0 | 1 | 6.4 | -5 | ok |
| husarym/001001 | 41% | 99% | 95% | 13.8 | 44 | 0.0% | 0.00% | 100% | 100% | -0 | 0.02 | 0 | -4 | 2 | -4 | 10.4 | – | ok |
| husarym/001002 | 42% | 100% | 96% | 9.7 | 40 | 0.0% | 0.00% | 100% | 100% | 1 | 0.04 | 1 | -1 | -1 | -1 | 12.0 | – | ok |
| husarym/001003 | 39% | 98% | 97% | 12.2 | 33 | 0.0% | 0.00% | 100% | 100% | 3 | 0.02 | -1 | -0 | 1 | 1 | 8.9 | – | ok |
| husarym/001004 | 42% | 98% | 95% | 10.9 | 39 | 0.8% | 0.00% | 100% | 100% | 0 | 0.02 | 1 | -6 | -1 | -6 | 11.5 | – | ok |
| husarym/001005 | 43% | 96% | 90% | 9.5 | 37 | 0.5% | 0.00% | 100% | 100% | 1 | 0.02 | -26 | 26 | 2 | -16 | 10.4 | 2 | ok |
| husarym/001006 | 38% | 97% | 94% | 10.0 | 57 | 3.8% | 0.00% | 100% | 100% | -3 | 2.98 | 2 | 0 | -2 | -0 | 12.8 | – | low |
| husarym/001007 | 55% | 98% | 97% | 6.7 | 33 | 0.7% | 0.00% | 100% | 100% | 1 | 0.02 | -1 | -2 | 1 | 0 | 8.4 | 0 | ok |
| husarym/088017 | 52% | 93% | 90% | 2.7 | 21 | 0.7% | 0.00% | 86% | 93% | 29 | 0.02 | -1 | -10 | -0 | -9 | 5.7 | -10 | ok |
| husarym/088018 | 47% | 95% | 92% | 2.0 | 15 | 0.5% | 0.00% | 100% | 100% | -30 | 0.00 | -0 | -0 | 1 | -0 | 4.3 | -7 | ok |
| husarym/088019 | 44% | 89% | 90% | 2.4 | 16 | 0.0% | 0.00% | 100% | 40% | -86 | 0.00 | -1 | -5 | -0 | -5 | 4.1 | -7 | ok |
| husarym/088020 | 35% | 90% | 82% | 3.2 | 13 | 0.0% | 0.00% | 100% | 75% | -61 | -0.04 | -0 | -1 | 0 | -1 | 3.1 | -1 | ok |
| **basit (median)** | 68% | 92% | 94% | 3.6 | 18 | 0.3% | 0.00% | 100% | 100% | 3 | 0.02 | 2 | 8 | 1 | 3 | 5.8 | 3 | |
| **minshawi (median)** | 60% | 95% | 94% | 4.7 | 23 | 0.6% | 0.00% | 100% | 92% | 2 | 0.02 | 2 | 4 | 2 | 2 | 6.5 | 4 | |
| **husarym (median)** | 42% | 97% | 94% | 9.5 | 33 | 0.5% | 0.00% | 100% | 100% | 3 | 0.02 | 1 | 2 | 1 | 1 | 8.9 | 4 | |

*qafla (ref pitch) vs line*: reference pitch inside the final note the app chose, relative to the qarar line (should be ≈ 0). *line vs pitch*: median |drawn line − app pitch after transposition| (how faithful smoothing and simplification are).
*interval kept*: the difference between the first and last hold on the line minus the same difference in absolute pitch. Transposing to the user's qarar is a subtraction of one constant, so intervals are preserved exactly; the remaining 1–9¢ comes from smoothing only.
husarym Fatiha shows 7–14¢ |err|: Husary's Mu'allim style is close to speech (unstable pitch inside the syllable), and the two windows (32 vs 50 ms) differ in that case. The bias (signed median) is ≈ 0.

## A-2. Closest maqam (on the reference pitch, independent implementation of the same method)
Method: fold the pitch distribution around the qarar (10¢ bins), take the peaks (≥ 4% of the mass), and match them to the degrees of each maqam in `src/data` (σ = 25¢). Keep the best maqam per family.
A surah row uses as qarar the final note that recurs most across its ayat. An ayah row uses its own final note. *mass on degrees*: share of frames within ±35¢ of a degree of the best maqam.

### maqam fit
| key | tonic (Hz) | best family (maqam, score) | runner-up | margin | mass on degrees ±35¢ |
|---|---|---|---|---|---|
| basit/001 | 179.1 | Saba (saba, 0.67) | Bayati (0.67) | 0.00 | 75% | peaks ¢(mass): 0(32%), 170(16%), 240(11%), 700(11%), 820(7%), 970(8%)
| basit/001001 | 134.6 (-495¢ vs surah) | Rast (rast, 0.77) | Ajam (0.77) | 0.00 | 83% |
| basit/001002 | 144.1 (-377¢ vs surah) | Sika (sikah, 0.93) | Saba (0.93) | 0.00 | 87% |
| basit/001003 | 134.7 (-493¢ vs surah) | Kurd (kurd, 0.82) | Hijaz (0.82) | 0.00 | 85% |
| basit/001004 | 177.6 (-15¢ vs surah) | Saba (saba, 0.95) | Bayati (0.95) | 0.00 | 94% |
| basit/001005 | 178.2 (-9¢ vs surah) | Sika (sikah, 0.74) | Saba (0.74) | 0.00 | 76% |
| basit/001006 | 180.3 (+11¢ vs surah) | Rast (rast, 0.75) | Nahawand (0.75) | 0.00 | 79% |
| basit/001007 | 180.1 (+9¢ vs surah) | Saba (saba, 0.76) | Bayati (0.76) | 0.00 | 72% |
| basit/088 | 280.1 | Saba (saba, 0.79) | Bayati (0.78) | 0.01 | 72% | peaks ¢(mass): 150(17%), 310(42%), 1060(10%), 1190(10%)
| basit/088017 | 303.0 (+136¢ vs surah) | Sika (sikah, 0.48) | Bayati (0.47) | 0.01 | 80% |
| basit/088018 | 279.5 (-4¢ vs surah) | Sika (iraq, 0.75) | Rast (0.69) | 0.06 | 81% |
| basit/088019 | 258.2 (-141¢ vs surah) | Sika (huzam, 0.73) | Bayati (0.57) | 0.16 | 84% |
| basit/088020 | 280.6 (+4¢ vs surah) | Bayati (bayati, 0.68) | Sika (0.64) | 0.04 | 78% |
| minshawi/001 | 157.4 | Rast (nairuz, 0.79) | Bayati (0.71) | 0.08 | 75% | peaks ¢(mass): 10(13%), 340(8%), 510(24%), 700(13%), 840(5%), 1030(10%)
| minshawi/001001 | 157.4 (+0¢ vs surah) | Saba (saba, 0.91) | Nahawand (0.91) | 0.00 | 89% |
| minshawi/001002 | 171.7 (+151¢ vs surah) | Rast (mahur, 0.54) | Saba (0.52) | 0.03 | 73% |
| minshawi/001003 | 208.8 (+489¢ vs surah) | Rast (rast, 0.61) | Ajam (0.61) | 0.00 | 77% |
| minshawi/001004 | 192.3 (+347¢ vs surah) | Sika (sikah, 0.74) | Rast (0.62) | 0.12 | 87% |
| minshawi/001005 | 216.3 (+551¢ vs surah) | Sika (bastanikar, 0.64) | Saba (0.16) | 0.48 | 69% |
| minshawi/001006 | 237.7 (+714¢ vs surah) | Saba (saba, 0.65) | Bayati (0.65) | 0.00 | 66% |
| minshawi/001007 | 316.3 (+1209¢ vs surah) | Rast (nairuz, 0.73) | Bayati (0.73) | 0.00 | 84% |
| minshawi/088 | 277.8 | Bayati (bayati, 0.92) | Saba (0.88) | 0.04 | 88% | peaks ¢(mass): 0(54%), 140(16%), 290(8%), 480(6%)
| minshawi/088017 | 301.7 (+143¢ vs surah) | Sika (sikah, 0.79) | Rast (0.73) | 0.06 | 89% |
| minshawi/088018 | 277.7 (-1¢ vs surah) | Saba (saba, 0.81) | Bayati (0.81) | 0.00 | 86% |
| minshawi/088019 | 365.1 (+473¢ vs surah) | Sika (huzam, 0.65) | Rast (0.45) | 0.20 | 75% |
| minshawi/088020 | 277.9 (+1¢ vs surah) | Bayati (bayati, 0.92) | Sika (0.85) | 0.07 | 92% |
| husarym/001 | 182.9 | Rast (rast, 0.68) | Ajam (0.64) | 0.04 | 64% | peaks ¢(mass): 0(15%), 800(7%), 910(13%), 970(13%), 1060(21%)
| husarym/001001 | 176.9 (-58¢ vs surah) | Sika (huzam, 0.44) | Rast (0.34) | 0.11 | 50% |
| husarym/001002 | 181.3 (-16¢ vs surah) | Saba (saba, 0.40) | Nahawand (0.40) | 0.00 | 54% |
| husarym/001003 | 184.4 (+14¢ vs surah) | Sika (huzam, 0.61) | Rast (0.45) | 0.16 | 61% |
| husarym/001004 | 181.5 (-14¢ vs surah) | Rast (mahur, 0.50) | Saba (0.47) | 0.04 | 53% |
| husarym/001005 | 188.4 (+51¢ vs surah) | Sika (bastanikar, 0.48) | Rast (0.18) | 0.31 | 48% |
| husarym/001006 | 184.3 (+14¢ vs surah) | Sika (bastanikar, 0.60) | Rast (0.50) | 0.10 | 58% |
| husarym/001007 | 185.9 (+28¢ vs surah) | Rast (rast, 0.48) | Ajam (0.48) | 0.00 | 69% |
| husarym/088 | 202.2 | Sika (sikah, 0.83) | Rast (0.83) | 0.00 | 87% | peaks ¢(mass): 1070(5%), 1190(78%)
| husarym/088017 | 202.4 (+2¢ vs surah) | Sika (sikah, 0.81) | Rast (0.81) | 0.00 | 80% |
| husarym/088018 | 202.1 (-0¢ vs surah) | Sika (sikah, 0.85) | Saba (0.85) | 0.00 | 92% |
| husarym/088019 | 202.2 (+0¢ vs surah) | Sika (sikah, 0.85) | Saba (0.85) | 0.00 | 92% |
| husarym/088020 | 198.6 (-31¢ vs surah) | Sika (sikah, 0.53) | Saba (0.53) | 0.00 | 78% |

**Reading:** most margins are under 0.05: Bayati/Saba (same first three degrees 0/150/300), Rast/Ajam/Nahawand, and Sika/Rast (same scale from a different qarar). Within one ayah you cannot separate them without knowing the real qarar of the maqam (an ayah often ends on a degree other than the qarar).
- minshawi, Ghashiya: clearest. **Bayati** on 277.8 Hz (peaks 0/140/290/480¢; mass on degrees 88%; ahead of Saba by 0.04 only).
- basit: Fatiha and Ghashiya, Bayati ≈ Saba (tie), mass 72–75%.
- husarym (Mu'allim): no reliable maqam. Ghashiya is almost a reciting tone (78% of the mass on one note), and Fatiha has only 64% of the mass on any template's degrees.
- So in the app the suggestion «اقتراح: أقرب مقام لهذا الأداء» (suggestion: closest maqam to this performance) appears only when s ≥ 0.8, the lead over the nearest other family is ≥ 0.12, and drawing confidence is not low. Of the 33 real ayat it appeared only for basit 088018 (Sika family, Iraq, margin 0.18). Otherwise nothing is shown.

## A-3. Cross-check of our maqam data against DiArMaqAr (AUB Music Intelligence Lab, commit f058039, 2026-11-20)
Their note names are converted to cents with the 24-EDO system (`angloeuropean_1800`). For names it lacks, the median of the modern systems is used (Ronzevalle 1904, Cairo 1929, Mukhtar & Musharrafa 1937/1944, al-Ṣabbāgh 1954).
| ours id | DiArMaqAr | ours asc (¢) | DiArMaqAr asc, 24-EDO | Ronzevalle 1904 | Δ vs 24-EDO (¢) |
|---|---|---|---|---|---|
| bayati | maqam_bayyat | [0, 150, 300, 500, 700, 800, 1000, 1200] | [0, 150, 300, 500, 700, 800, 1000, 1200] | [0, 149, 299, 500, 699, 799, 999, 1200] | [0, 0, 0, 0, 0, 0, 0, 0] |
| husayni | maqam_husayni | [0, 150, 300, 500, 700, 850, 1000, 1200] | [0, 150, 300, 500, 700, 850, 1000, 1200] | [0, 149, 299, 500, 699, 849, 999, 1200] | [0, 0, 0, 0, 0, 0, 0, 0] |
| shuri | maqam_qarjaghar_bayyat_shuri_alsabbagh | [0, 150, 300, 500, 600, 900, 1000, 1200] | names unmapped ['dūgāh', 'segāh', 'chahārgāh', 'nawā', 'ḥiṣār', 'nīm māhūr', 'kurdān'] | | |
| muhayyar | maqam_muhayyar | [0, 150, 300, 500, 700, 850, 1000, 1200] | [0, 150, 300, 500, 700, 850, 1000, 1200] | [0, 149, 299, 500, 699, 849, 999, 1200] | [0, 0, 0, 0, 0, 0, 0, 0] |
| rast | maqam_rast | [0, 200, 350, 500, 700, 900, 1050, 1200] | [0, 200, 350, 500, 700, 900, 1050, 1200] | [0, 201, 351, 500, 701, 900, 1050, 1200] | [0, 0, 0, 0, 0, 0, 0, 0] |
| suznak | maqam_suznak | [0, 200, 350, 500, 700, 800, 1100, 1200] | names unmapped ['rāst', 'dūgāh', 'segāh', 'chahārgāh', 'nawā', 'ḥiṣār', 'nīm māhūr', 'kurdān', 'muḥayyar', 'sunbuleh/zawāl'] | | |
| nairuz | maqam_nayruz | [0, 200, 350, 500, 700, 850, 1000, 1200] | [0, 200, 350, 500, 700, 850, 1000, 1200] | [0, 201, 351, 500, 701, 851, 1000, 1200] | [0, 0, 0, 0, 0, 0, 0, 0] |
| mahur | maqam_mahur | [0, 200, 350, 500, 700, 900, 1100, 1200] | names unmapped ['rāst', 'dūgāh', 'segāh', 'chahārgāh', 'nawā', 'ḥusaynī', 'nīm māhūr'] | | |
| kirdan | maqam_kurdan | [0, 200, 350, 500, 700, 900, 1050, 1200] | [0, 150, 300, 500, 700, 850, 1000, 1200] | [0, 149, 299, 500, 699, 849, 999, 1200] | [0, 50, 50, 0, 0, 50, 50, 0] |
| nikriz | maqam_nikriz | [0, 200, 300, 600, 700, 900, 1000, 1200] | [0, 200, 300, 600, 700, 900, 1000, 1200] | [0, 201, 300, 601, 701, 900, 1000, 1200] | [0, 0, 0, 0, 0, 0, 0, 0] |
| sikah | maqam_segah | [0, 150, 350, 550, 700, 850, 1050, 1200] | [0, 150, 350, 550, 700, 850, 1050, 1200] | [0, 150, 350, 550, 700, 849, 1051, 1200] | [0, 0, 0, 0, 0, 0, 0, 0] |
| huzam | maqam_huzam | [0, 150, 350, 450, 750, 850, 1050, 1200] | names unmapped ['segāh', 'chahārgāh', 'nawā', 'ḥiṣār', 'nīm māhūr', 'kurdān', 'muḥayyar'] | | |
| iraq | maqam_iraq | [0, 150, 350, 500, 650, 850, 1050, 1200] | [0, 150, 350, 500, 650, 850, 1050, 1200] | [0, 150, 351, 500, 650, 851, 1050, 1200] | [0, 0, 0, 0, 0, 0, 0, 0] |
| bastanikar | maqam_bestenegar | [0, 150, 350, 500, 650, 750, 1050, 1150] | [0, 150, 350, 500, 650, 750, 1050, 1150, 1350, 1550] | [0, 150, 351, 500, 650, 751, 1050, 1150, 1350, 1551] | [0, 0, 0, 0, 0, 0, 0, 0] |
| saba | maqam_saba | [0, 150, 300, 400, 700, 800, 1000, 1100] | [0, 150, 300, 400, 700, 800, 1000, 1200] | [0, 149, 299, 400, 699, 799, 999, 1200] | [0, 0, 0, 0, 0, 0, 0, -100] |
| zamzam | maqam_saba_zamzam | [0, 100, 300, 400, 700, 800, 1000, 1100] | [0, 100, 300, 450, 700, 800, 1000, 1200] | [0, 99, 299, 450, 699, 799, 999, 1200] | [0, 0, 0, -50, 0, 0, 0, -100] |
| ajam | maqam_ajam_ushayran | [0, 200, 400, 500, 700, 900, 1100, 1200] | [0, 200, 400, 500, 700, 900, 1100, 1200] | [0, 200, 401, 500, 700, 901, 1101, 1200] | [0, 0, 0, 0, 0, 0, 0, 0] |
| jiharkah | maqam_chahargah | [0, 200, 400, 500, 700, 900, 1050, 1200] | [0, 200, 400, 500, 700, 900, 1050, 1200] | [0, 200, 400, 500, 700, 901, 1050, 1200] | [0, 0, 0, 0, 0, 0, 0, 0] |
| shawq | maqam_shawq_afza | [0, 200, 400, 500, 700, 800, 1100, 1200] | [0, 200, 400, 550, 700, 800, 1100, 1200, 1400, 1600, 1700, 1900] | [0, 200, 401, 551, 700, 801, 1101, 1200, 1400, 1601, 1700, 1900] | [0, 0, 0, -50, 0, 0, 0, 0] |
| ajam_ush | maqam_ajam_ushayran | [0, 200, 400, 500, 700, 900, 1100, 1200] | [0, 200, 400, 500, 700, 900, 1100, 1200] | [0, 200, 401, 500, 700, 901, 1101, 1200] | [0, 0, 0, 0, 0, 0, 0, 0] |
| nahawand | maqam_nahawand | [0, 200, 300, 500, 700, 800, 1100, 1200] | names unmapped ['rāst', 'dūgāh', 'kurdī', 'chahārgāh', 'nawā', 'ḥiṣār', 'nīm māhūr'] | | |
| murassa | maqam_ajam_ajam_murassa | [0, 200, 300, 500, 600, 900, 1000, 1200] | [0, 150, 300, 500, 700, 800, 1000, 1200, 1300, 1500] | [0, 149, 299, 500, 699, 799, 999, 1200, 1299, 1499] | [0, 50, 0, 0, -100, 100, 0, 0] |
| ushaq | maqam_ushshaq_misri | [0, 200, 300, 500, 700, 850, 1000, 1200] | names unmapped ['dūgāh', 'nīm būselīk', 'chahārgāh', 'nawā', 'ḥusaynī', 'awj', 'kurdān'] | | |
| hijaz | maqam_hijaz | [0, 100, 400, 500, 700, 800, 1000, 1200] | names unmapped ['dūgāh', 'kurdī', 'ḥijāz', 'nawā', 'ḥusaynī', 'awj', 'kurdān', 'muḥayyar', 'jawāb nīm būselīk', 'māhūrān'] | | |
| hijazkar | maqam_hijaz_kar | [0, 100, 400, 500, 700, 800, 1100, 1200] | names unmapped ['rāst', 'zīrgūleh', 'nīm būselīk', 'chahārgāh', 'nawā', 'ḥiṣār', 'nīm māhūr'] | | |
| shahnaz | maqam_shahnaz | [0, 100, 400, 500, 700, 800, 1100, 1200] | names unmapped ['dūgāh', 'kurdī', 'ḥijāz', 'nawā', 'ḥusaynī', 'ʿajam', 'shahnāz', 'muḥayyar', 'jawāb nīm būselīk', 'māhūrān'] | | |
| zanjaran | maqam_zangulah_zanjaran_alsabbagh | [0, 100, 400, 500, 700, 900, 1000, 1200] | [0, 100, 400, 500, 700, 900, 950, 1200] | [0, 100, 400, 500, 701, 900, 950, 1200] | [0, 0, 0, 0, 0, 0, 50, 0] |
| kurd | maqam_kurd | [0, 100, 300, 500, 700, 800, 1000, 1200] | [0, 100, 300, 500, 700, 800, 1000, 1200] | [0, 99, 299, 500, 699, 799, 999, 1200] | [0, 0, 0, 0, 0, 0, 0, 0] |
| hkkurd | maqam_hijaz_kar_kurd | [0, 100, 300, 500, 700, 800, 1000, 1200] | [0, 100, 300, 500, 700, 800, 1000, 1200] | [0, 100, 300, 500, 701, 800, 1000, 1200] | [0, 0, 0, 0, 0, 0, 0, 0] |


Result: 20 maqamat match to the cent. The differences are not clear errors in our data, so **nothing was changed**:
- *kirdan*: their «maqam kurdān» is a Bayati on kurdān. Ours is the Kirdan of the Rast family (Rast on the octave): same name, different maqam.
- *saba* / *zamzam*: the 8th degree in their list is 7 notes only (I added the 1200 for comparison). Our 1100 is the usual Saba octave. Their Zamzam 4th degree is 450 (tīk ḥijāz) where ours is 400 (common practice).
- *shawq afza* 4th degree 550 vs 500, *zanjaran* 7th degree 950 vs 1000, *nahawand murassaʿ* (Abbas source) 5th degree 650 vs 600: historical sources; our values follow modern practice.
- *ushaq misri* 2nd degree ≈185 (nīm būselīk) vs 200, and *hijaz* (their ascending 6th degree is ḥusaynī 850, descending ʿajam 800; ours is 800 only): known variants of practice. Possible improvement later: add `desc`/a variant of the 6th degree in Hijaz.
- Unmapped names (huzam, nahawand…) were filled from the other systems: huzam [0,147,349,448,741,848,1049] ≈ ours; nahawand [0,201,300,499,700,800,1093] = ours; hijazkar/shahnaz/mahur/suznak match.

## B. Weak / iPhone microphone (offline simulation of the same JavaScript code)
`live_sim.js` reproduces the session loop: every 1/60 s, an analyser window of 2048 samples at 48 kHz, averaging down to 16 kHz, the old (v6.6) or new decision, then octave correction against the previous frame and a 5-frame median as in `liveFrame`.
The new chain: biquad high-pass 65 Hz + low-pass 1400 Hz (RBJ, the same coefficients as BiquadFilterNode), software AGC (target −26 dBFS of the median voiced level, cap ×32), noise floor learned in the silent second before the start then tracked by its minimum, YIN threshold depending on SNR, spectral-flatness check, hysteresis (0.74/0.64), and a longer YIN integration window.
Signals: 15 real ayat (3 reciters × 5) preceded by 1 s of silence, scaled to −45 dBFS of active level, plus pink/white noise 30/20/10 dB below the speech. A low male voice: the reciters lowered by resampling (median 104 Hz).
The reference is refpitch on the clean signal.

low-voice variants: median f0 104 Hz (range 83–210)
| condition | chain | voiced recall | voiced prec. | median |err| ¢ | >100¢ frames | AGC gain | est. SNR dB |
|---|---|---|---|---|---|---|---|
| clean, −20 dBFS | v6.6 (raw) | 63% | 95% | 10.6 | 3.8% | – | – |
| clean, −20 dBFS | v6.7 normal | 90% | 96% | 9.8 | 4.4% | – | 78 |
| clean, −20 dBFS | v6.7 «ميكروفون ضعيف» | 86% | 95% | 8.3 | 2.6% | 1.0× | 77 |
| −45 dBFS, noise −30 dB | v6.6 (raw) | 24% | 95% | 13.5 | 6.4% | – | – |
| −45 dBFS, noise −30 dB | v6.7 normal | 52% | 98% | 10.4 | 3.1% | – | 38 |
| −45 dBFS, noise −30 dB | v6.7 «ميكروفون ضعيف» | 85% | 98% | 8.3 | 2.9% | 11.6× | 55 |
| −45 dBFS, noise −20 dB | v6.6 (raw) | 23% | 95% | 14.4 | 7.7% | – | – |
| −45 dBFS, noise −20 dB | v6.7 normal | 52% | 98% | 10.7 | 4.0% | – | 30 |
| −45 dBFS, noise −20 dB | v6.7 «ميكروفون ضعيف» | 85% | 98% | 8.3 | 3.6% | 11.1× | 45 |
| −45 dBFS, noise −10 dB | v6.6 (raw) | 14% | 94% | 75.2 | 12.0% | – | – |
| −45 dBFS, noise −10 dB | v6.7 normal | 53% | 98% | 12.2 | 4.6% | – | 21 |
| −45 dBFS, noise −10 dB | v6.7 «ميكروفون ضعيف» | 80% | 98% | 8.1 | 3.2% | 10.2× | 35 |
| −30 dBFS, noise −10 dB | v6.6 (raw) | 16% | 93% | 21.7 | 6.9% | – | – |
| −30 dBFS, noise −10 dB | v6.7 normal | 84% | 97% | 10.3 | 6.2% | – | 20 |
| −30 dBFS, noise −10 dB | v6.7 «ميكروفون ضعيف» | 84% | 98% | 8.5 | 3.0% | 1.9× | 21 |
| low voice ~115 Hz, clean | v6.6 (raw) | 65% | 97% | 10.2 | 3.3% | – | – |
| low voice ~115 Hz, clean | v6.7 normal | 89% | 97% | 9.3 | 4.2% | – | 74 |
| low voice ~115 Hz, clean | v6.7 «ميكروفون ضعيف» | 85% | 94% | 8.2 | 2.9% | 1.0× | 73 |
| low voice, −45 dBFS, noise −20 dB | v6.6 (raw) | 27% | 97% | 17.1 | 4.7% | – | – |
| low voice, −45 dBFS, noise −20 dB | v6.7 normal | 58% | 98% | 10.7 | 6.8% | – | 32 |
| low voice, −45 dBFS, noise −20 dB | v6.7 «ميكروفون ضعيف» | 84% | 99% | 8.4 | 2.9% | 11.2× | 41 |


- With a weak mic (−45 dBFS), v6.6 tracked only 14–27% of the voiced frames. With «ميكروفون ضعيف» (weak microphone): 80–85% at 94–99% precision and ≈ 8¢ error (the AGC brought the level up by ×10–12).
- Even without the option, the v6.7 chain (filters + rejecting the YIN fallback) raised clean recall 63% → 90%.
- In the simulation the SNR is estimated after the filters (the brown noise below 65 Hz is removed), so it is higher than the SNR of the added noise.
- Not measured offline: the real behaviour of iOS (actual AGC/echo cancellation, iOS ignoring channelCount). The «فحص جهازي» (device check) report now shows what was requested, the constraints applied and what was actually granted, so you can check on the phone itself.

## Caveats
- The reference is a second tracker, not human annotation. Disagreements were checked with the spectrum in the important cases (basit 001002: real energy at 150 Hz, so the reference is right and v6.6 was right while the first draft of v6.7 was wrong. Fixed with the 0.10 threshold).
- The ayah's «القفلة» is not necessarily the maqam's qarar. That is why the toggle button stays, and why the maqam suggestion is cautious.
- The weak-microphone results are a simulation on additive noise. Real room reverb and the iPhone mic's frequency response were not modelled.

## E. Essentia.js (v6.9) — tested, kept optional; YIN stays the default

Library: Essentia.js / Essentia **2.1-beta6-dev** (MTG, Universitat Pompeu Fabra; **AGPL-3.0**), the prebuilt WebAssembly build from `MTG/essentia.js` master 819c00e
(`examples/starter-code/autotagging/lib/essentia-wasm.module.js`; the repo has no committed `dist/`, and npm/jsDelivr are not reachable from here).
The embedded base64 binary was moved out to `vendor/essentia/essentia-wasm.wasm` (byte-identical; the glue is marked as modified). Sizes:
`essentia-wasm.wasm` 1,817,958 B (gzip 537,553), glue `essentia-wasm.web.js` 139,309 B (gzip 35,221), our `ess-worker.js` 6.6 KB. The upstream single file was 2,562,667 B (gzip 792,662).
How to reproduce: `python3 test/validate/validate.py new ess-melodia ess-pyin ess-melodia:blend=40,br=5` (`app_track.js` loads the same vendor files in node through `vm`; `src/ess.js` is shared with the app) and `python3 test/validate/live_validate.py --ess`.
Per-ayah numbers: `results_essentia.json`.

### E-1. Reciter analysis (same 33 ayat, same independent reference)
Variants: **new** = the app's YIN path (v6.9: one small contour change, see below). **ess-melodia** = PredominantPitchMelodia alone (16 kHz, frame 2048, hop 20 ms, 60–1000 Hz;
EqualLoudness is skipped because Essentia only accepts 8/32/44.1/48 kHz there). **ess-pyin** = PitchYinProbabilistic alone (frame 1024). **ess-melodia:blend=40,br=5** = what the app's
«إسنشيا» option runs: YIN decides voicing and octave, and the Melodia pitch (5¢ bins) replaces the YIN value where both agree within ±40¢.

| variant | voiced recall | voiced prec. | median |err| ¢ | >100¢ frames | octave-err frames | arrows confirmed | ref moves found | peak off >100¢ (ayat) | reciter final off qarar line >50¢ (ayat) | median |final on line| ¢ | low-conf ayat | node ms/ayah (median) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| new | 94% | 93% | 5.1 | 0.94% | 0.36% | 98% | 93% | 0/33 | 2/33 | 4 | 3 | 67 |
| ess-melodia | 89% | 85% | 35.9 | 6.96% | 4.28% | 93% | 84% | 7/33 | 5/33 | 6 | 2 | 383 |
| ess-pyin | 74% | 84% | 393.3 | 35.28% | 17.38% | 82% | 70% | 11/33 | 3/33 | 6 | 0 | 255 |
| ess-melodia:blend=40,br=5 | 94% | 93% | 4.5 | 0.96% | 0.36% | 98% | 92% | 0/33 | 2/33 | 2 | 3 | 791 |

Per reciter (median of ayat): voiced recall / precision / median |err| ¢ / p90 |err| ¢ / >100¢ / octave err

| variant | basit | minshawi | husarym |
|---|---|---|---|
| new | 92% / 94% / 3.6 / 18 / 0.3% / 0.00% | 95% / 94% / 4.7 / 23 / 0.6% / 0.00% | 97% / 94% / 9.5 / 33 / 0.5% / 0.00% |
| ess-melodia | 91% / 90% / 4.4 / 18 / 0.0% / 0.00% | 91% / 82% / 5.9 / 25 / 3.2% / 0.89% | 100% / 84% / 4.9 / 20 / 0.0% / 0.00% |
| ess-pyin | 81% / 89% / 15.9 / 41 / 3.1% / 0.00% | 90% / 90% / 22.3 / 344 / 15.0% / 1.28% | 61% / 94% / 136.4 / 1428 / 51.0% / 21.66% |
| ess-melodia:blend=40,br=5 | 92% / 94% / 3.4 / 18 / 0.3% / 0.00% | 95% / 94% / 5.1 / 19 / 0.7% / 0.00% | 97% / 94% / 4.3 / 21 / 0.5% / 0.00% |

Note: the pooled «median |err|» is the frame-weighted mean of per-ayah medians, so one bad ayah (husarym 088020: Melodia 1573¢, pYIN similar) dominates it for the stand-alone variants.

Reading:
- **pYIN in this WASM build is not usable**: octave/fifth errors on 17% of frames, 35% of frames >100¢ off; on clean synthetic tones it also returned 2–4% sharp values and octave jumps
  (e.g. 150 Hz → 303 Hz, 300 Hz → 120 Hz at 16 kHz). Not adopted.
- **Melodia alone** is very precise inside notes (Husary Fatiha median |err| 9.5¢ → 4.9¢, the 32-vs-50 ms window disagreement noted in A) but has **12× more octave-error frames**
  (4.28% vs 0.36%), lower voiced precision (85% vs 93%; it keeps reverb tails) and the «أعلى نغمة» wrong in 7/33 ayat (YIN: 0/33). Not adopted alone.
- **Blend (the «إسنشيا» option)**: same voicing, octave and gross-error rates as YIN (by construction), median |err| 5.1 → 4.5¢, Husary p90 33 → 21¢,
  the drawn line at the reciter's final note 4 → 2¢ (median |final on line|), arrows 98% / ref moves 93% → 92%. A real but small gain, only in fine pitch.
- **Decision: YIN stays the default.** Essentia is not *clearly* better: it does not reduce any gross, octave, arrow or peak error, and it adds a 1.95 MB download.
  It is offered as «خيارات ← محرّك التحليل: الأساسي / إسنشيا (أدق، أبطأ)», with a one-line note that it is a little more precise in fine pitch only.

Speed, desktop Chromium (Playwright, headless, the real MP3s decoded by the browser, Web Worker; `essTrack` timed around the worker round trip and the blend):

| | median per ayah (9.6 s of audio) | max (minshawi 001007, 34.8 s) | per second of audio |
|---|---|---|---|
| YIN (`Pitch.track`, main thread) | 51 ms | 257 ms | ≈ 5 ms |
| Essentia Melodia + blend (worker), *in addition* to YIN | 239 ms | 711 ms | ≈ 22 ms |
| first use: worker start + wasm compile + init | 61–80 ms (localhost; the 0.57 MB gzip download comes on top, once) | | |

Within the budget (≤ 1.5 s per ayah on desktop; ≈ 1–3 s on a phone at 3–4× slower). The worker keeps the page responsive; results are cached per ayah (`tr2e:` key in IndexedDB).

### E-2. Live microphone (weak-mic simulation, 15 ayat × conditions as in B): Essentia per frame instead of the JS YIN, rest of the chain unchanged
low-voice variants: median f0 104 Hz (range 83–210)
| condition | chain | voiced recall | voiced prec. | median |err| ¢ | >100¢ frames | AGC gain | est. SNR dB |
|---|---|---|---|---|---|---|---|
| clean, −20 dBFS | v6.6 (raw) | 63% | 95% | 10.6 | 3.8% | – | – |
| clean, −20 dBFS | v6.7 normal | 90% | 96% | 9.8 | 4.4% | – | 78 |
| clean, −20 dBFS | v6.7 «ميكروفون ضعيف» | 86% | 95% | 8.3 | 2.6% | 1.0× | 77 |
| clean, −20 dBFS | normal, Essentia PitchYinFFT | 91% | 95% | 9.0 | 6.1% | – | 78 |
| clean, −20 dBFS | «ميكروفون ضعيف», Essentia PitchYinFFT | 92% | 92% | 9.6 | 6.1% | 1.0× | 79 |
| clean, −20 dBFS | normal, Essentia PitchYin | 96% | 91% | 76.7 | 10.8% | – | 78 |
| clean, −20 dBFS | «ميكروفون ضعيف», Essentia PitchYin | 95% | 87% | 77.6 | 12.3% | 1.0× | 77 |
| −45 dBFS, noise −30 dB | v6.6 (raw) | 24% | 95% | 13.5 | 6.4% | – | – |
| −45 dBFS, noise −30 dB | v6.7 normal | 52% | 98% | 10.4 | 3.1% | – | 38 |
| −45 dBFS, noise −30 dB | v6.7 «ميكروفون ضعيف» | 85% | 98% | 8.3 | 2.9% | 11.6× | 55 |
| −45 dBFS, noise −30 dB | normal, Essentia PitchYinFFT | 53% | 97% | 64.8 | 6.5% | – | 38 |
| −45 dBFS, noise −30 dB | «ميكروفون ضعيف», Essentia PitchYinFFT | 92% | 94% | 9.6 | 6.0% | 11.6× | 57 |
| −45 dBFS, noise −30 dB | normal, Essentia PitchYin | 54% | 96% | 13.1 | 5.7% | – | 38 |
| −45 dBFS, noise −30 dB | «ميكروفون ضعيف», Essentia PitchYin | 95% | 91% | 77.7 | 13.2% | 11.9× | 58 |
| −45 dBFS, noise −20 dB | v6.6 (raw) | 23% | 95% | 14.4 | 7.7% | – | – |
| −45 dBFS, noise −20 dB | v6.7 normal | 52% | 98% | 10.7 | 4.0% | – | 30 |
| −45 dBFS, noise −20 dB | v6.7 «ميكروفون ضعيف» | 85% | 98% | 8.3 | 3.6% | 11.1× | 45 |
| −45 dBFS, noise −20 dB | normal, Essentia PitchYinFFT | 53% | 97% | 64.8 | 6.4% | – | 30 |
| −45 dBFS, noise −20 dB | «ميكروفون ضعيف», Essentia PitchYinFFT | 91% | 95% | 9.6 | 6.1% | 10.7× | 46 |
| −45 dBFS, noise −20 dB | normal, Essentia PitchYin | 54% | 96% | 13.4 | 6.4% | – | 30 |
| −45 dBFS, noise −20 dB | «ميكروفون ضعيف», Essentia PitchYin | 95% | 91% | 77.6 | 11.1% | 11.8× | 46 |
| −45 dBFS, noise −10 dB | v6.6 (raw) | 14% | 94% | 75.2 | 12.0% | – | – |
| −45 dBFS, noise −10 dB | v6.7 normal | 53% | 98% | 12.2 | 4.6% | – | 21 |
| −45 dBFS, noise −10 dB | v6.7 «ميكروفون ضعيف» | 80% | 98% | 8.1 | 3.2% | 10.2× | 35 |
| −45 dBFS, noise −10 dB | normal, Essentia PitchYinFFT | 53% | 97% | 11.6 | 5.5% | – | 21 |
| −45 dBFS, noise −10 dB | «ميكروفون ضعيف», Essentia PitchYinFFT | 88% | 96% | 9.0 | 5.3% | 10.5× | 36 |
| −45 dBFS, noise −10 dB | normal, Essentia PitchYin | 55% | 96% | 18.0 | 7.4% | – | 21 |
| −45 dBFS, noise −10 dB | «ميكروفون ضعيف», Essentia PitchYin | 92% | 94% | 12.6 | 9.7% | 10.6× | 36 |
| −30 dBFS, noise −10 dB | v6.6 (raw) | 16% | 93% | 21.7 | 6.9% | – | – |
| −30 dBFS, noise −10 dB | v6.7 normal | 84% | 97% | 10.3 | 6.2% | – | 20 |
| −30 dBFS, noise −10 dB | v6.7 «ميكروفون ضعيف» | 84% | 98% | 8.5 | 3.0% | 1.9× | 21 |
| −30 dBFS, noise −10 dB | normal, Essentia PitchYinFFT | 86% | 96% | 9.2 | 5.5% | – | 20 |
| −30 dBFS, noise −10 dB | «ميكروفون ضعيف», Essentia PitchYinFFT | 88% | 96% | 9.4 | 5.8% | 1.9× | 21 |
| −30 dBFS, noise −10 dB | normal, Essentia PitchYin | 92% | 94% | 14.4 | 10.5% | – | 20 |
| −30 dBFS, noise −10 dB | «ميكروفون ضعيف», Essentia PitchYin | 93% | 93% | 13.5 | 10.8% | 1.9× | 22 |
| low voice ~115 Hz, clean | v6.6 (raw) | 65% | 97% | 10.2 | 3.3% | – | – |
| low voice ~115 Hz, clean | v6.7 normal | 89% | 97% | 9.3 | 4.2% | – | 74 |
| low voice ~115 Hz, clean | v6.7 «ميكروفون ضعيف» | 85% | 94% | 8.2 | 2.9% | 1.0× | 73 |
| low voice ~115 Hz, clean | normal, Essentia PitchYinFFT | 56% | 97% | 348.7 | 35.1% | – | 72 |
| low voice ~115 Hz, clean | «ميكروفون ضعيف», Essentia PitchYinFFT | 55% | 97% | 351.3 | 36.7% | 1.0× | 72 |
| low voice ~115 Hz, clean | normal, Essentia PitchYin | 95% | 91% | 11.2 | 5.5% | – | 76 |
| low voice ~115 Hz, clean | «ميكروفون ضعيف», Essentia PitchYin | 95% | 88% | 11.1 | 3.8% | 1.0× | 74 |
| low voice, −45 dBFS, noise −20 dB | v6.6 (raw) | 27% | 97% | 17.1 | 4.7% | – | – |
| low voice, −45 dBFS, noise −20 dB | v6.7 normal | 58% | 98% | 10.7 | 6.8% | – | 32 |
| low voice, −45 dBFS, noise −20 dB | v6.7 «ميكروفون ضعيف» | 84% | 99% | 8.4 | 2.9% | 11.2× | 41 |
| low voice, −45 dBFS, noise −20 dB | normal, Essentia PitchYinFFT | 35% | 99% | 523.2 | 38.4% | – | 32 |
| low voice, −45 dBFS, noise −20 dB | «ميكروفون ضعيف», Essentia PitchYinFFT | 54% | 97% | 420.8 | 37.3% | 9.9× | 37 |
| low voice, −45 dBFS, noise −20 dB | normal, Essentia PitchYin | 60% | 97% | 11.4 | 5.6% | – | 32 |
| low voice, −45 dBFS, noise −20 dB | «ميكروفون ضعيف», Essentia PitchYin | 95% | 92% | 11.1 | 3.7% | 12.2× | 43 |

- **PitchYinFFT** (Hann window, zero-padded to 1024, at 16 kHz): ≈ 1.5–2× the >100¢ frames of the current chain in every condition (5.3–6.5% vs 2.6–4.6%), and it **fails on the low male voice**
  (~104 Hz: 35–38% of frames >100¢, median error 350–520¢ — octave errors), the very case «ميكروفون ضعيف» was built for.
- **PitchYin** (time-domain): more voiced frames but 2–4× the gross errors and median |err| up to 78¢ (it locks onto the 2nd harmonic).
- Cost per 682-sample frame (2048 @ 48 kHz decimated to 16 kHz), node: JS YIN 0.09–0.11 ms, Essentia PitchYinFFT 0.33 ms (p95 0.55), PitchYin 1.36 ms (p95 2.26). Cheap enough, but not more accurate.
- **Decision: live tracking unchanged** (no Essentia on the microphone path; nothing is loaded for live use).

### E-3. Also changed in v6.9 (found while comparing)
- `CT.analyse`: a voiced run is now split at a frame-to-frame jump > 600¢ before the «short run far from the body» (<0.4 s, >700¢) rule. An octave blip glued to the start of a real note
  (minshawi 001003 at 4.0 s) used to survive or not depending on a 2¢ change of the run's median. YIN path: arrows confirmed 96% → 98%, nothing else changed. The drawing-confidence check
  still counts the jumps on the unsplit runs, so its calibration (the same 3 low-confidence ayat) is unchanged.
- `Pitch.liveStep` accepts an alternative estimator (`st.est`) — used only by `live_sim.js` for this comparison; the app never sets it.

### E-4. Licence handling
`vendor/essentia/LICENSE` (AGPL-3.0, copied from the upstream repo), `vendor/essentia/README.md` (source, commit, what was modified, sha256), licence headers left in place, nothing minified.
In the app: «الإعدادات» shows «يستخدم مكتبة إسنشيا لتحليل الصوت — رخصة AGPL-3.0، مجموعة تقنيات الموسيقى، جامعة بومبيو فابرا». The app's full source is public in the same repository.
