# Graph Report - maqam  (2026-12-05)

## Corpus Check
- 162 files · ~302,496 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 16 file(s) not represented in the graph (top: (none) 7, .jq 4, .wasm 2)

## Summary
- 1852 nodes · 3351 edges · 109 communities (100 shown, 9 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 226 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c9f29ea5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- src/app.js
- source/vendor/essentia/essentia-wasm.web.js
- vendor/essentia/essentia-wasm.web.js
- qariResult
- analyse.js
- est.py
- The 8 core maqamat of Quran recitation (مقامات التلاوة الأساسية): music-theory data for synthesis and beginner teaching
- Teaching Quran recitation maqamat (مقامات التلاوة) to beginners: curriculum, exercises, voice range, and the religious limits a training tool must respect
- data_build.js
- common.py
- dgRender
- stopSession
- sys
- mlib.py
- collections
- steps
- Technical approach: offline single-file maqam synth + voice-recording pitch analysis (mobile, sandboxed iframe, no mic)
- ref.js
- draw
- validate.py
- numpy
- init
- dsGo
- plan_tests.js
- throwBindingError
- throwBindingError
- 1. Which apps and sites exist, and are they current in 2026?
- Branches (فروع / الفصائل / المقامات الفرعية) of the 8 Quran-recitation maqamat — implementation-grade catalog
- openMaqam
- v65_tests.js
- v66_tests.js
- v67_tests.js
- live_sim.js
- فن التلاوة بالمقامات: العناصر والضوابط (ملاحظات بحث لتطبيق تدريب على الجوال)
- v69_tests.js
- ref_fs
- v64_tests.js
- live_validate.py
- ref_child_process
- v63_tests.js
- os
- indep.js
- v82_tests.js
- run_concat.js
- __emval_register
- readLatin1String
- __emval_register
- readLatin1String
- plan_gen.js
- final_eval.py
- v81_tests.js
- renderLessons
- v66_workflow_test.js
- run_openclose.js
- مقدِّر المقام ٨٫١: القرار والمقام معاً، ببوابة عرض مقيسة (٤ ديسمبر ٢٠٢٦، بعد المراجعة المستقلة)
- ref_path
- contour.js
- التجويد زمناً وصوتاً لتطبيق «مدرّب المقامات» — حفص عن عاصم من الشاطبية
- ux.js
- run_est.js
- _strftime
- createWasm
- attachFinalizer
- _strftime
- createWasm
- attachFinalizer
- مدرّب المقامات ٦٫٧ — التحقق من خط اللحن على تلاوات القرّاء الحقيقية، والميكروفون الضعيف
- تسليم المشروع — مدرّب مقامات التلاوة
- فن التلاوة ومعايير تحكيمها: ما يلزم «مدرّب المقامات»
- 1. Audio sources (per-ayah)
- v72_tests.js
- v78_tests.js
- __embind_register_class
- __embind_register_class
- maqamEst
- المقامات من أهلها: القفلة والاستهلال والسير والتحويل، والترنّم الماليزي، والضبط
- export_tracks.js
- A. Summary (all 33 ayat, before = v6.6, after = v6.7)
- deadbtn.js
- v83_tests.js
- run_check.js
- callRuntimeCallbacks
- makeClassHandle
- callRuntimeCallbacks
- makeClassHandle
- جرد التطبيق الحالي (الإصدار ٥) — «مدرّب المقامات»
- قياس درجات المقامات الثمانية من تلاوات القرّاء (٨٫٠، ٣ ديسمبر ٢٠٢٦)
- سلسلة «تعليم المقامات الموسيقية» — المبتهل أحمد شفيق (يوتيوب)
- الفنون الصوتية لـ«مدرّب المقامات»: التدريب والصحة والقياس
- run_user3.js
- run_user.js
- intArrayFromString
- intArrayFromString
- الصوت البشري للنغمات — المصدر والرخصة
- analyse
- لكل قارئ ولكل طول مقطع (أرقام خام داخل القارئ، لا متوازنة)
- مدرّب المقامات
- MAQAMAT
- github/scripts/fetch_audio.sh
- Pitch
- vad_noise.js
- fetch.sh
- source/vendor/essentia/README.md
- vendor/essentia/README.md

## God Nodes (most connected - your core abstractions)
1. `throwBindingError()` - 21 edges
2. `throwBindingError()` - 21 edges
3. `qariResult()` - 19 edges
4. `stopSession()` - 18 edges
5. `liveFrame()` - 17 edges
6. `renderLessons()` - 16 edges
7. `readLatin1String()` - 16 edges
8. `readLatin1String()` - 16 edges
9. `dsGo()` - 14 edges
10. `_strftime()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `Cited Findings` --references--> `resume()`  [INFERRED]
  notes/متطلبات أداة تدريب مقامات التلاوة/technical_audio.md → source/src/app.js
- `Inferences` --references--> `resume()`  [INFERRED]
  notes/متطلبات أداة تدريب مقامات التلاوة/technical_audio.md → source/src/app.js
- `١. أخطاء يجب تصحيحها` --references--> `exNotes()`  [INFERRED]
  notes/استقراء شامل/plan.md → source/src/app.js
- `١. أخطاء يجب تصحيحها` --references--> `liveFrame()`  [INFERRED]
  notes/استقراء شامل/plan.md → source/src/app.js
- `١٠) حارس انجراف القرار (٨٫٢)` --references--> `runEst()`  [INFERRED]
  notes/استقراء شامل/maqam_estimate.md → source/src/app.js

## Import Cycles
- None detected.

## Communities (109 total, 9 thin omitted)

### Community 0 - "src/app.js"
Cohesion: 0.04
Nodes (43): auto(), ayahHTML(), ayahText(), biq(), biquadLP(), buffer(), buildTargets(), cols() (+35 more)

### Community 1 - "source/vendor/essentia/essentia-wasm.web.js"
Cohesion: 0.04
Nodes (36): abort(), _abort(), alignUp(), assert(), ___assert_fail(), demangle(), demangleAll(), doCallback() (+28 more)

### Community 2 - "vendor/essentia/essentia-wasm.web.js"
Cohesion: 0.04
Nodes (36): abort(), _abort(), alignUp(), assert(), ___assert_fail(), demangle(), demangleAll(), doCallback() (+28 more)

### Community 3 - "qariResult"
Cohesion: 0.09
Nodes (44): alignTargets(), breathResult(), descOf(), exNotes(), finishLive(), foldNear(), isVoiced(), jjOK() (+36 more)

### Community 4 - "analyse.js"
Cohesion: 0.08
Nodes (32): all8fit(), fileGuess(), fs, LENS, path, qari(), r1(), r3() (+24 more)

### Community 5 - "est.py"
Cohesion: 0.09
Nodes (19): below(), clip_hist(), cue_prior(), decide(), learn_templates(), logo(), norm_scores(), roll_rows() (+11 more)

### Community 6 - "The 8 core maqamat of Quran recitation (مقامات التلاوة الأساسية): music-theory data for synthesis and beginner teaching"
Cohesion: 0.05
Nodes (36): Cited Findings, Cited Findings, Cited Findings, Cited Findings, Cited Findings, Cited Findings, Cited Findings, Gaps (+28 more)

### Community 7 - "Teaching Quran recitation maqamat (مقامات التلاوة) to beginners: curriculum, exercises, voice range, and the religious limits a training tool must respect"
Cohesion: 0.05
Nodes (36): 1. In what order are the maqamat taught to beginners, and what does a lesson contain?, 2. Concrete exercises, and which ayat or surahs are used for practice, 3. Finding one's vocal range and choosing the starting pitch (القرار / الطبقة), 4. Common beginner mistakes and how teachers correct them, 5. Tajweed takes priority over maqam (المقام خادم للتجويد), and the scholarly positions on the ruling, 6. Famous reciters associated with maqam mastery, and verifiable recording-to-maqam examples, 7. Healthy vocal practice: warm-up, breath, daily practice duration, Cited Findings (+28 more)

### Community 8 - "data_build.js"
Cohesion: 0.06
Nodes (28): أ: ضروري, ب: مهم, ج: تحسين, قائمة التنفيذ — «مدرّب المقامات» الإصدار ٦, ١. أخطاء يجب تصحيحها, ٢. إضافات لازمة, ٣. ما لا يُدّعى, ٤. قائمة التحقق النهائية (+20 more)

### Community 9 - "common.py"
Cohesion: 0.08
Nodes (15): cell_weights(), confusion(), feats(), fin_hist(), gauss_kernel(), load_all(), load_tracks(), metrics() (+7 more)

### Community 10 - "dgRender"
Cohesion: 0.11
Nodes (34): addVoiced(), badges(), dgAct(), dgAuto(), dgBody(), dgCopy(), dgFetch(), dgGo() (+26 more)

### Community 11 - "stopSession"
Cohesion: 0.10
Nodes (33): applyPrep(), ayahUrls(), ctView(), essCall(), essTrack(), extUrls(), fetchAyah(), fillTo() (+25 more)

### Community 12 - "sys"
Cohesion: 0.09
Nodes (8): pool(), prob(), verify(), verify(), cellw(), load(), metrics(), table()

### Community 13 - "mlib.py"
Cohesion: 0.10
Nodes (18): pooled(), one(), est(), pooled_peak(), align(), analyse(), cents(), circ() (+10 more)

### Community 14 - "collections"
Cohesion: 0.11
Nodes (15): boot(), boot(), boot_macro(), breakdown(), confusion(), frac(), headline(), length_table() (+7 more)

### Community 15 - "steps"
Cohesion: 0.08
Nodes (25): dl(), get(), fetch_audio.sh script, concurrency, cancel-in-progress, group, GH_TOKEN, runs-on (+17 more)

### Community 16 - "Technical approach: offline single-file maqam synth + voice-recording pitch analysis (mobile, sandboxed iframe, no mic)"
Cohesion: 0.07
Nodes (26): 2. Decoding uploaded recordings (formats per platform, unsupported-format behaviour, `<input type=file accept capture>`), 3. Monophonic pitch detection in JS for singing/recitation (YIN, MPM, autocorrelation; parameters; octave errors; smoothing; performance; Web Worker; libraries), 4. Scoring intonation (Hz→cents vs tonic, snapping to degrees, tolerances, neutral degrees, vibrato, "time on correct degrees", automatic maqam identification and reliability), 5. Estimating comfortable vocal range from a recording and choosing a tonic (qarar), 6. Visualising the pitch contour on a phone (canvas, degree lines), Cited Findings, Cited Findings, Cited Findings (+18 more)

### Community 17 - "ref.js"
Cohesion: 0.09
Nodes (13): { chromium }, { chromium }, { chromium }, { chromium }, { chromium }, { chromium }, { chromium }, align() (+5 more)

### Community 18 - "draw"
Cohesion: 0.11
Nodes (26): activeT(), arrow(), axisNow(), buildStrip(), colors(), ctUI(), draw(), drawLabels() (+18 more)

### Community 19 - "validate.py"
Cohesion: 0.14
Nodes (18): data(), f32(), fit(), fmt(), hist(), holds(), holds_e(), main() (+10 more)

### Community 20 - "numpy"
Cohesion: 0.14
Nodes (13): abs_hist(), cue_prior_abs(), decide(), init_tonic(), learn(), score(), win(), xcorr() (+5 more)

### Community 21 - "init"
Cohesion: 0.14
Nodes (23): 1. Synthesis with the Web Audio API (microtonal pitches, oud/nay timbre, drone, unlock rules, iOS silent switch), Cited Findings, Gaps, Inferences, Takeaway, build(), bus(), changed() (+15 more)

### Community 22 - "dsGo"
Cohesion: 0.15
Nodes (23): askTeacher(), clearPreview(), closeSheet(), comfortHz(), coolCheck(), dsBar(), dsFinish(), dsGo() (+15 more)

### Community 23 - "plan_tests.js"
Cohesion: 0.11
Nodes (16): BASE, { chromium }, DIST, { execSync }, fs, imitate(), launch(), live() (+8 more)

### Community 24 - "throwBindingError"
Cohesion: 0.18
Nodes (21): constNoSmartPtrRawPointerToWireType(), craftInvokerFunction(), __embind_register_class_constructor(), __embind_register_class_function(), unboundTypesHandler(), __embind_register_class_property(), __embind_register_function(), _embind_repr() (+13 more)

### Community 25 - "throwBindingError"
Cohesion: 0.18
Nodes (21): constNoSmartPtrRawPointerToWireType(), craftInvokerFunction(), __embind_register_class_constructor(), __embind_register_class_function(), unboundTypesHandler(), __embind_register_class_property(), __embind_register_function(), _embind_repr() (+13 more)

### Community 26 - "1. Which apps and sites exist, and are they current in 2026?"
Cohesion: 0.09
Nodes (21): 1. Which apps and sites exist, and are they current in 2026?, 2. Features, pricing, ratings, and what reviews praise or criticise, 3. Must-haves versus differentiators, and what beginners find missing or confusing, 4. How content is presented: note names, notation, ajnas diagrams, keyboard and oud views, Cited Findings, Cited Findings, Cited Findings, Cited Findings (+13 more)

### Community 27 - "Branches (فروع / الفصائل / المقامات الفرعية) of the 8 Quran-recitation maqamat — implementation-grade catalog"
Cohesion: 0.09
Nodes (21): Branches (فروع / الفصائل / المقامات الفرعية) of the 8 Quran-recitation maqamat — implementation-grade catalog, Cited Findings, Cited Findings, Cited Findings, Cited Findings, Gaps, Gaps, Gaps (+13 more)

### Community 28 - "openMaqam"
Cohesion: 0.11
Nodes (22): analyseFile(), decodeFile(), degChips(), degName(), drawSide(), hzName(), ladderSVG(), measBox() (+14 more)

### Community 29 - "v65_tests.js"
Cohesion: 0.09
Nodes (13): BASE, BAYATI, { chromium }, fs, LONG, MELODY, path, REC (+5 more)

### Community 30 - "v66_tests.js"
Cohesion: 0.09
Nodes (12): BASE, { chromium }, FAT, FAT_SEG, FAT_WAV, fs, GH_SEG, GH_W (+4 more)

### Community 31 - "v67_tests.js"
Cohesion: 0.09
Nodes (13): BASE, BAY, BAY_WAV, { chromium }, FAT_SEG, fs, path, QUIET (+5 more)

### Community 32 - "live_sim.js"
Cohesion: 0.12
Nodes (17): C, essInit(), fs, path, r1(), run(), [variant, jobsF, outF], essEst() (+9 more)

### Community 33 - "فن التلاوة بالمقامات: العناصر والضوابط (ملاحظات بحث لتطبيق تدريب على الجوال)"
Cohesion: 0.10
Nodes (19): 1. المراجع المعتمدة وما يغطيه كل منها, 2. العناصر البنائية للمقام في التلاوة, 3.1 قواعد حاكمة، متفق عليها عند المجيزين, 3.2 مقادير المدود لحفص عن عاصم، بالحركات, 3.3 ترجمة الضوابط إلى كود, 3.4 تمارين تطبيق الضوابط الواردة في المصادر, 3. الضوابط التجويدية على اللحن, 4.1 المتطلبات السابقة وطريقة التعلم (R5، ويتفق معه R6 في تقديم التجويد) (+11 more)

### Community 34 - "v69_tests.js"
Cohesion: 0.10
Nodes (7): BASE, BAY, BAY_WAV, { chromium }, fs, path, WD

### Community 35 - "ref_fs"
Cohesion: 0.11
Nodes (12): { chromium }, fs, { chromium }, fs, dn, fs, g, saba (+4 more)

### Community 36 - "v64_tests.js"
Cohesion: 0.11
Nodes (9): BASE, { chromium }, fs, MELODY, path, REC, USER, USER_LATE (+1 more)

### Community 37 - "live_validate.py"
Cohesion: 0.21
Nodes (9): active_rms(), main(), make(), noise(), score(), decode(), track(), add() (+1 more)

### Community 38 - "ref_child_process"
Cohesion: 0.12
Nodes (11): { chromium }, cp, fs, NVID, path, SOLFEGE, { chromium }, cp (+3 more)

### Community 39 - "v63_tests.js"
Cohesion: 0.12
Nodes (10): BASE, { chromium }, FIELDS, fs, NOISE, path, QUIET, SIL (+2 more)

### Community 40 - "os"
Cohesion: 0.23
Nodes (6): load(), analyse(), main(), read_wav(), yin(), sustained()

### Community 41 - "indep.js"
Cohesion: 0.15
Nodes (11): BASE, { chromium }, fs, launch(), liveEx(), only, out, path (+3 more)

### Community 42 - "v82_tests.js"
Cohesion: 0.12
Nodes (9): AUD, { chromium }, cp, cr, fs, os, path, ROOT (+1 more)

### Community 43 - "run_concat.js"
Cohesion: 0.12
Nodes (10): by, E, fs, LONG, out, path, rows, split (+2 more)

### Community 44 - "__emval_register"
Cohesion: 0.18
Nodes (16): craftEmvalAllocator(), __emval_as(), __emval_call_void_method(), emval_get_global(), __emval_get_global(), __emval_get_module_property(), __emval_get_property(), __emval_new() (+8 more)

### Community 45 - "readLatin1String"
Cohesion: 0.22
Nodes (16): __embind_register_bool(), __embind_register_emval(), __embind_register_float(), __embind_register_integer(), __embind_register_memory_view(), __embind_register_std_string(), __embind_register_std_wstring(), __embind_register_void() (+8 more)

### Community 46 - "__emval_register"
Cohesion: 0.18
Nodes (16): craftEmvalAllocator(), __emval_as(), __emval_call_void_method(), emval_get_global(), __emval_get_global(), __emval_get_module_property(), __emval_get_property(), __emval_new() (+8 more)

### Community 47 - "readLatin1String"
Cohesion: 0.22
Nodes (16): __embind_register_bool(), __embind_register_emval(), __embind_register_float(), __embind_register_integer(), __embind_register_memory_view(), __embind_register_std_string(), __embind_register_std_wstring(), __embind_register_void() (+8 more)

### Community 48 - "plan_gen.js"
Cohesion: 0.17
Nodes (14): BAY, BS, DIR, fs, holds(), MEL, path, rangeWav() (+6 more)

### Community 49 - "final_eval.py"
Cohesion: 0.17
Nodes (7): base_tables(), conf_md(), mk(), prob(), report(), short(), stat()

### Community 50 - "v81_tests.js"
Cohesion: 0.16
Nodes (9): AUD, { chromium }, fs, os, path, SRC, synthNotes(), synthPts() (+1 more)

### Community 51 - "renderLessons"
Cohesion: 0.21
Nodes (14): dsBtn(), dsLesson(), dsPick(), dsStart(), dsToday(), lessonDone(), lessonList(), lessonOpen() (+6 more)

### Community 52 - "v66_workflow_test.js"
Cohesion: 0.14
Nodes (10): { execFileSync, spawnSync }, exp, fs, FX, j1, js, os, P1 (+2 more)

### Community 53 - "run_openclose.js"
Cohesion: 0.14
Nodes (11): by, cache, E, fs, groups, out, path, rows (+3 more)

### Community 54 - "مقدِّر المقام ٨٫١: القرار والمقام معاً، ببوابة عرض مقيسة (٤ ديسمبر ٢٠٢٦، بعد المراجعة المستقلة)"
Cohesion: 0.15
Nodes (12): أزواج متتالية مضمومة (٦٠ ث، مسار ضمّ الآيات) (n=433 من 13 مادة), المقطع ١: قارئ خليجي واحد يؤدّي المقامات الثمانية (١٠–١٥ ث لكلٍّ، وسمها القارئ نفسه على الشاشة), المقطع ٢: ثمانية مقاطع لقرّاء مصريين قدامى (٢٢–٩٩ ث، وسمها صانع المقطع على الشاشة), المقطع ٣: تجميع «مقام النهاوند» من محافل مصرية حيّة لقرّاء متعددين (٢٩ دقيقة، 18 مقطعاً بحسب قطعات الفيديو؛ الوسم من عنوان المقطع كله), قطع ٣٠ ث مفردة (n=877 من 15 مادة), مقدِّر المقام ٨٫١: القرار والمقام معاً، ببوابة عرض مقيسة (٤ ديسمبر ٢٠٢٦، بعد المراجعة المستقلة), ٢) البيانات, ٣) التقسيم والتقييمات (بترتيبها الزمني) (+4 more)

### Community 55 - "ref_path"
Cohesion: 0.15
Nodes (8): AUD, { chromium }, fs, path, AUD, { chromium }, fs, path

### Community 56 - "contour.js"
Cohesion: 0.26
Nodes (11): CT, EST, EST_DRIFT, estFeat(), estFold(), estNotes(), holdsOf(), median() (+3 more)

### Community 57 - "التجويد زمناً وصوتاً لتطبيق «مدرّب المقامات» — حفص عن عاصم من الشاطبية"
Cohesion: 0.17
Nodes (11): (أ) المراجع وتصنيفها, التجويد زمناً وصوتاً لتطبيق «مدرّب المقامات» — حفص عن عاصم من الشاطبية, (ب) الأحكام الزمنية والصوتية, (ج) القياس الصوتي بالأرقام وحدوده, (د) متطلبات للتطبيق, (هـ) مواضع الخلاف, (و) الفجوات, ١. جدول المقادير (١ = حركة) (+3 more)

### Community 58 - "ux.js"
Cohesion: 0.20
Nodes (10): BASE, { chromium }, fs, launch(), layout(), path, report, SCENES (+2 more)

### Community 59 - "run_est.js"
Cohesion: 0.18
Nodes (11): E, fs, LENS, one(), out, path, r3(), rows (+3 more)

### Community 60 - "_strftime"
Cohesion: 0.24
Nodes (11): __addDays(), __arraySum(), __isLeapYear(), _strftime(), compareByDay(), getFirstWeekStartDate(), getWeekBasedYear(), _strftime_l() (+3 more)

### Community 61 - "createWasm"
Cohesion: 0.20
Nodes (12): addRunDependency(), createWasm(), instantiateSync(), receiveInstance(), getBinary(), hasPrefix(), intArrayFromBase64(), isDataURI() (+4 more)

### Community 62 - "attachFinalizer"
Cohesion: 0.18
Nodes (11): attachFinalizer(), ClassHandle_clone(), ClassHandle_delete(), ClassHandle_deleteLater(), detachFinalizer(), flushPendingDeletes(), releaseClassHandle(), runDestructor() (+3 more)

### Community 63 - "_strftime"
Cohesion: 0.24
Nodes (11): __addDays(), __arraySum(), __isLeapYear(), _strftime(), compareByDay(), getFirstWeekStartDate(), getWeekBasedYear(), _strftime_l() (+3 more)

### Community 64 - "createWasm"
Cohesion: 0.20
Nodes (12): addRunDependency(), createWasm(), instantiateSync(), receiveInstance(), getBinary(), hasPrefix(), intArrayFromBase64(), isDataURI() (+4 more)

### Community 65 - "attachFinalizer"
Cohesion: 0.18
Nodes (11): attachFinalizer(), ClassHandle_clone(), ClassHandle_delete(), ClassHandle_deleteLater(), detachFinalizer(), flushPendingDeletes(), releaseClassHandle(), runDestructor() (+3 more)

### Community 66 - "مدرّب المقامات ٦٫٧ — التحقق من خط اللحن على تلاوات القرّاء الحقيقية، والميكروفون الضعيف"
Cohesion: 0.18
Nodes (10): A-2. Closest maqam (on the reference pitch, independent implementation of the same method), A-3. Cross-check of our maqam data against DiArMaqAr (AUB Music Intelligence Lab, commit f058039, 2026-11-20), B. Weak / iPhone microphone (offline simulation of the same JavaScript code), Caveats, E-2. Live microphone (weak-mic simulation, 15 ayat × conditions as in B): Essentia per frame instead of the JS YIN, rest of the chain unchanged, E-3. Also changed in v6.9 (found while comparing), E-4. Licence handling, E. Essentia.js (v6.9) — tested, kept optional; YIN stays the default (+2 more)

### Community 67 - "تسليم المشروع — مدرّب مقامات التلاوة"
Cohesion: 0.20
Nodes (9): البناء والاختبار, المستخدم, الملفات, النشر, تسليم المشروع — مدرّب مقامات التلاوة, قرارات ثابتة, ما بُني, ما بقي (+1 more)

### Community 68 - "فن التلاوة ومعايير تحكيمها: ما يلزم «مدرّب المقامات»"
Cohesion: 0.20
Nodes (9): (أ) المراجع وتصنيفها, الروابط, الميزان, (ب) العناصر والضوابط, (ج) معايير التحكيم بأوزانها, (د) متطلبات للتطبيق ومعايير قبولها, فن التلاوة ومعايير تحكيمها: ما يلزم «مدرّب المقامات», (هـ) مواضع الخلاف (+1 more)

### Community 69 - "1. Audio sources (per-ayah)"
Cohesion: 0.20
Nodes (9): 1. Audio sources (per-ayah), 2. CORS — UNVERIFIED for all hosts, 3. Global ayah numbers (checked from the API "number" field), 4. Text: alquran.cloud `quran-uthmani` (Tanzil Uthmani). Copied through WebFetch, so check again on the device., A. everyayah.com (checked on https://everyayah.com/recitations_ayat.html), B. cdn.islamic.network / api.alquran.cloud (checked: the edition list and https://alquran.cloud/cdn), C. verses.quran.com (Quran.com) — NOT checked, from memory, D. mp3quran.net — NOT checked, from memory (+1 more)

### Community 70 - "v72_tests.js"
Cohesion: 0.20
Nodes (7): AUD, BY, { chromium }, fs, LINES, path, TXT

### Community 71 - "v78_tests.js"
Cohesion: 0.20
Nodes (7): { chromium }, cp, fs, GONE, MAIN, path, ROOT

### Community 72 - "__embind_register_class"
Cohesion: 0.24
Nodes (10): createNamedFunction(), __embind_register_class(), __emval_addMethodCaller(), __emval_get_method_caller(), __emval_lookupTypes(), extendError(), makeLegalFunctionName(), new_() (+2 more)

### Community 73 - "__embind_register_class"
Cohesion: 0.24
Nodes (10): createNamedFunction(), __embind_register_class(), __emval_addMethodCaller(), __emval_get_method_caller(), __emval_lookupTypes(), extendError(), makeLegalFunctionName(), new_() (+2 more)

### Community 74 - "maqamEst"
Cohesion: 0.44
Nodes (9): ١٠) حارس انجراف القرار (٨٫٢), ٤) الطريقة (`source/src/contour.js`: `maqamEst`), estJoin(), estProb(), estRun(), estSd(), estSurf(), estTheo() (+1 more)

### Community 75 - "المقامات من أهلها: القفلة والاستهلال والسير والتحويل، والترنّم الماليزي، والضبط"
Cohesion: 0.22
Nodes (8): (أ) المراجع وتصنيفها, المقامات من أهلها: القفلة والاستهلال والسير والتحويل، والترنّم الماليزي، والضبط, (ب) القفلة والاستهلال والسير والتحويلات, (ج) الترنّم الماليزي (Taranum al-Quran), (د) الضبط والسماحية, (ز) الخلاف والفجوات, (هـ) أخطاء التطبيق, (و) متطلبات للتطبيق ومعايير القبول

### Community 76 - "export_tracks.js"
Cohesion: 0.22
Nodes (7): fc, fe, fs, idx, [man, pre], path, rows

### Community 77 - "A. Summary (all 33 ayat, before = v6.6, after = v6.7)"
Cohesion: 0.22
Nodes (9): confOf(), A. Summary (all 33 ayat, before = v6.6, after = v6.7), baseline, Bugs found and fixed (all measured on the real recordings), Drawing confidence («ثقة الرسم منخفضة في هذه الآية» — low drawing confidence in this ayah), new, Per ayah — after (v6.7), Per ayah — before (v6.6) (+1 more)

### Community 78 - "deadbtn.js"
Cohesion: 0.25
Nodes (7): { chromium }, fs, newPage(), path, SCREENS, SEED, W()

### Community 79 - "v83_tests.js"
Cohesion: 0.22
Nodes (7): AUD, { chromium }, cp, fs, path, ROOT, SRC

### Community 80 - "run_check.js"
Cohesion: 0.22
Nodes (7): E, fs, out, path, rows, { spawnSync }, trk

### Community 81 - "callRuntimeCallbacks"
Cohesion: 0.31
Nodes (9): addOnPostRun(), addOnPreRun(), callRuntimeCallbacks(), initRuntime(), postRun(), preMain(), preRun(), run() (+1 more)

### Community 82 - "makeClassHandle"
Cohesion: 0.25
Nodes (9): downcastPointer(), getBasestPointer(), getInheritedInstance(), makeClassHandle(), RegisteredPointer_fromWireType(), makeDefaultHandle(), replacePublicSymbol(), throwInternalError() (+1 more)

### Community 83 - "callRuntimeCallbacks"
Cohesion: 0.31
Nodes (9): addOnPostRun(), addOnPreRun(), callRuntimeCallbacks(), initRuntime(), postRun(), preMain(), preRun(), run() (+1 more)

### Community 84 - "makeClassHandle"
Cohesion: 0.25
Nodes (9): downcastPointer(), getBasestPointer(), getInheritedInstance(), makeClassHandle(), RegisteredPointer_fromWireType(), makeDefaultHandle(), replacePublicSymbol(), throwInternalError() (+1 more)

### Community 85 - "جرد التطبيق الحالي (الإصدار ٥) — «مدرّب المقامات»"
Cohesion: 0.25
Nodes (7): أخرى, الأذن, التدريب, الدروس (١٤), المحتوى, جرد التطبيق الحالي (الإصدار ٥) — «مدرّب المقامات», ما لا يوجد حالياً (للعلم)

### Community 86 - "قياس درجات المقامات الثمانية من تلاوات القرّاء (٨٫٠، ٣ ديسمبر ٢٠٢٦)"
Cohesion: 0.25
Nodes (7): قياس درجات المقامات الثمانية من تلاوات القرّاء (٨٫٠، ٣ ديسمبر ٢٠٢٦), ١) التسجيلات المقيسة: ١٥٠٨ تسجيلاً لنحو ثلاثين قارئاً, ٢) الطريقة (بعد المراجعة المستقلة), ٣) المعيار الواحد (`source/tools/measure/decide.py`)، مطبَّقاً على كل درجات الثمانية, ٤) النتيجة, ٥) ما تغيّر في التطبيق (٨٫٠), ٦) المراجعة المستقلة

### Community 87 - "سلسلة «تعليم المقامات الموسيقية» — المبتهل أحمد شفيق (يوتيوب)"
Cohesion: 0.25
Nodes (7): إضافة ٤ ديسمبر ٢٠٢٦ (A21): الزتونة وسلّم التدريب في «شرح مرئي لهذا المقام», سلسلة «تعليم المقامات الموسيقية» — المبتهل أحمد شفيق (يوتيوب), ١. ما الذي أمكن الوصول إليه وما الذي لم يمكن, ٢. حلقات الشرح (العناوين ي), ٣. أمثلة مسموعة عنونها الشيخ بمقام (العناوين ي؛ كون التسجيل بذلك المقام قولُ معلّم واحد: ظ), ٤. ما استُفيد من السلسلة, ٥. ما بقي معلّقاً (يحتاج سماع الحلقات)

### Community 88 - "الفنون الصوتية لـ«مدرّب المقامات»: التدريب والصحة والقياس"
Cohesion: 0.25
Nodes (7): (أ) المراجع وتصنيفها, الفنون الصوتية لـ«مدرّب المقامات»: التدريب والصحة والقياس, (ب) العناصر الضرورية مع الأرقام, (ج) برنامج مقترح, (د) المؤشرات القابلة للقياس وحدودها, (هـ) متطلبات ومعايير قبول, (و) الخلاف والفجوات

### Community 89 - "run_user3.js"
Cohesion: 0.25
Nodes (6): fs, out, path, rows, { spawnSync }, trk

### Community 90 - "run_user.js"
Cohesion: 0.25
Nodes (6): fs, out, path, rows, { spawnSync }, trk

### Community 91 - "intArrayFromString"
Cohesion: 0.25
Nodes (5): intArrayFromString(), LazyUint8Array(), lengthBytesUTF8(), stringToUTF8(), stringToUTF8Array()

### Community 92 - "intArrayFromString"
Cohesion: 0.25
Nodes (5): intArrayFromString(), LazyUint8Array(), lengthBytesUTF8(), stringToUTF8(), stringToUTF8Array()

### Community 93 - "الصوت البشري للنغمات — المصدر والرخصة"
Cohesion: 0.29
Nodes (6): إعادة البناء, الرخصة, الصوت البشري للنغمات — المصدر والرخصة, المصدر, قاعدة المشروع, ما عُدّل

### Community 94 - "analyse"
Cohesion: 0.33
Nodes (3): Ess, analyse(), Ess

### Community 95 - "لكل قارئ ولكل طول مقطع (أرقام خام داخل القارئ، لا متوازنة)"
Cohesion: 0.40
Nodes (5): التطوير (ترك-القارئ-خارجاً) — الأول مُجبَراً، ثم (المعروض بالبوابة النهائية: الصحيح/المعروض), المقفلة — الأول مُجبَراً، ثم (المعروض بالبوابة النهائية: الصحيح/المعروض), لكل قارئ ولكل طول مقطع (أرقام خام داخل القارئ، لا متوازنة), مصفوفة الالتباس — المقدِّر الجديد، المجموعة المقفلة (أعداد المقاطع؛ الصف الموسوم والعمود المقدَّر), ٧) المجموعة المقفلة (التقييم الأول، بحدّ العرض القديم p ≥ ٠٫٧٥ الذي لم يعد مستعملاً)

### Community 96 - "مدرّب المقامات"
Cohesion: 0.40
Nodes (4): تنبيه مهم لكل من يطّلع على هذا المستودع أو يأخذ منه, عن المشروع, مدرّب المقامات, مصادر مأخوذة من غير المشروع

### Community 97 - "MAQAMAT"
Cohesion: 0.67
Nodes (4): ١) لماذا, guessMaqam(), MAQAMAT(), maqamFit()

### Community 98 - "github/scripts/fetch_audio.sh"
Cohesion: 0.83
Nodes (3): dl(), get(), fetch_audio.sh script

### Community 100 - "vad_noise.js"
Cohesion: 0.67
Nodes (3): { chromium }, run(), W()

## Knowledge Gaps
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `mode()` connect `draw` to `src/app.js`, `run_concat.js`?**
  _High betweenness centrality (0.111) - this node is a cross-community bridge._
- **Should `src/app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.04381846635367762 - nodes in this community are weakly interconnected._
- **Why does `__embind_register_memory_view()` connect `readLatin1String` to `src/app.js`, `vendor/essentia/essentia-wasm.web.js`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Should `source/vendor/essentia/essentia-wasm.web.js` be split into smaller, more focused modules?**
  _Cohesion score 0.04057971014492753 - nodes in this community are weakly interconnected._
- **Should `vendor/essentia/essentia-wasm.web.js` be split into smaller, more focused modules?**
  _Cohesion score 0.04057971014492753 - nodes in this community are weakly interconnected._
- **Should `qariResult` be split into smaller, more focused modules?**
  _Cohesion score 0.08879492600422834 - nodes in this community are weakly interconnected._
- **Should `analyse.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08362369337979095 - nodes in this community are weakly interconnected._