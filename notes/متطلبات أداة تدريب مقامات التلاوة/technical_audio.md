# Technical approach: offline single-file maqam synth + voice-recording pitch analysis (mobile, sandboxed iframe, no mic)

Scope note: research done 2026-11-29. Sources fetched this session are cited inline. Items marked **[spec/knowledge, not re-fetched]** are standard Web Audio / DSP facts the researcher is confident about but did not re-verify in this session; items marked **[heuristic]** are engineering recommendations, not sourced facts. Anything version-dependent is flagged.

---

## 1. Synthesis with the Web Audio API (microtonal pitches, oud/nay timbre, drone, unlock rules, iOS silent switch)

### Takeaway
Generate every degree as `f = f_tonic * 2^(cents/1200)` (or via an oscillator's `detune` in cents), shape timbre with `PeriodicWave` + gain/filter envelopes (or a precomputed Karplus-Strong buffer for an oud-like pluck), and play a quiet tonic+octave drone. Create/resume the `AudioContext` inside a tap handler, and on iOS 17+ set `navigator.audioSession.type = "playback"` so the ringer/silent switch does not mute Web Audio; keep a fallback (rendered WAV in an `<audio>` element) for older iOS or if the setting is ignored inside an iframe.

### Cited Findings
- Autoplay: "Create or resume context from inside a user gesture"; "A user gesture has been interpreted to mean a user-initiated event, normally a `click` event." A context created inside a `click` handler should start `running`; one created outside a gesture starts `suspended` and must be `resume()`d after user interaction (code pattern: `if (audioCtx.state === "suspended") audioCtx.resume();` inside the click handler). — [MDN: Web Audio API best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)
- MDN recommends using `AudioParam` scheduling methods (e.g. `gain.setValueAtTime(1, audioCtx.currentTime + 2)`) rather than setting `.value` when timing matters; scheduled methods take precedence over `.value`. — [MDN: Web Audio API best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)
- Chrome's autoplay policy suspends an AudioContext automatically; it resumes when the user has interacted with the page and a source node's `start()` is called, or the developer calls `resume()` after interaction. "iframes can only gain the right to autoplay without user interaction if the parent webpage" extends that right to them; workaround code must run inside the iframe's own content. (Article dates from 2018 / Chrome 71 — behaviour may have evolved.) — [Chrome Developers: Web Audio, Autoplay Policy and Games](https://developer.chrome.com/blog/web-audio-autoplay)
- iOS silent switch: WebKit bug 237322 ("webaudio api is muted when the iOS ringer is muted", reported Mar 2022, iOS 15) — Web Audio output is silenced when the silent switch is on, while `<audio>`/`<video>` playback is not. Status RESOLVED / CONFIGURATION CHANGED. Comment 6 (2024-09-25, Jean-Yves Avenard, Apple): "Since iOS 17, you can set the audio session type to 'playback'"; the default type (`ambient`-like behaviour) mutes audio when the phone is muted. Older workaround: play a looping silent `<audio>` file first to open the media channel (side effect: lock-screen media controls appear, per 2024-04-09 comment). — [WebKit Bug 237322](https://bugs.webkit.org/show_bug.cgi?id=237322)
- `navigator.audioSession.type` values: `"auto"` (default), `"playback"` ("Audio for media playback… exclusive type that will pause other playback audio on the device"), `"transient"`, `"transient-solo"`, `"ambient"` ("can mix with other types of audio"), `"play-and-record"`. MDN marks it experimental / "Limited availability", not Baseline. Example: `navigator.audioSession.type = "playback";`. — [MDN: AudioSession.type](https://developer.mozilla.org/docs/Web/API/AudioSession/type)
- Related WebKit bugs on inconsistent muted-device behaviour exist (e.g. Bug 252746 "Inconsistent audio playback behaviour when device is muted", Feb 2023) — title only seen in search results. — [WebKit Bug 252746](https://bugs.webkit.org/show_bug.cgi?id=252746)

### Inferences
- **Microtonal pitch [spec/knowledge, not re-fetched]:** `OscillatorNode.frequency` (Hz) and `OscillatorNode.detune` (cents, a-rate AudioParam) combine as `f * 2^(detune/1200)`. Simplest robust approach: compute Hz in JS: `hz = tonicHz * Math.pow(2, cents/1200)` and call `osc.frequency.setValueAtTime(hz, t)`. Using `detune` is handy for vibrato (connect an LFO gain node, ±10–15 cents, to `detune`). `AudioBufferSourceNode.playbackRate` / `.detune` work similarly for sample/buffer-based voices.
- **Degree tables (24-TET approximation, cents above tonic) [heuristic; maqam theory is out of this researcher's scope and real intonation varies]:** Rast 0,200,350,500,700,900,1050,1200; Bayati 0,150,300,500,700,800,1000,1200; Hijaz 0,100,400,500,700,800,1000,1200; Saba 0,150,300,400,600(approx.),800,1000; Nahawand 0,200,300,500,700,800,1100(or 1000),1200; Ajam 0,200,400,500,700,900,1100,1200; Sikah/Huzam start on a neutral degree. Store degrees as **cents numbers, not note names**, so regional variants (e.g. a lower or higher neutral third, ~340–360) can be swapped in. Keep separate ascending/descending arrays (e.g. Nahawand's 7th, Rast's descending 7th = 1000).
- **Nay-like voice [heuristic]:** sine or `PeriodicWave` with a strong fundamental and weak harmonics (e.g. real/imag amplitudes [0, 1, 0.12, 0.06, 0.03]), plus breath noise: a short looping white-noise `AudioBuffer` → `BiquadFilterNode` bandpass centred on the note frequency (Q ≈ 2–5) at low gain (≈ −24 dB relative). Envelope: attack 80–150 ms (`linearRampToValueAtTime`), sustain, release 150–300 ms (`setTargetAtTime(0, t, 0.08)`). Delayed vibrato: LFO 4.5–5.5 Hz, depth ramping from 0 to ±10 cents over ~400 ms.
- **Oud-like voice [heuristic]:** option A (cheapest): `PeriodicWave` with harmonics ≈ 1/n (n = 1..12) with slight boost at n = 2–4, fast attack (3–5 ms), exponential decay (`setTargetAtTime(0, t+0.005, 0.35–0.6)`), and a lowpass `BiquadFilterNode` whose cutoff falls from ≈ 3–4 kHz to ≈ 700 Hz over ~0.3 s. Option B (more realistic): **precompute Karplus–Strong in plain JS** into an `AudioBuffer` (delay line length = sampleRate/f with linear/allpass fractional delay; damping 0.994–0.998; ~1.5 s per note = ~72k samples at 48 kHz, negligible cost) and play with `AudioBufferSourceNode`. This avoids `AudioWorklet`, whose `addModule()` needs a module URL (blob URL) — risky in an opaque-origin sandboxed iframe (see §3 Worker findings). For microtones you can render each degree at its exact frequency (fractional delay) or render one note and use `playbackRate = 2^(cents/1200)` (small timbre shift, acceptable within ±1 octave).
- **Drone [heuristic]:** tonic + octave (default) with optional fifth (702 cents). Use two slightly detuned (±2–3 cents) triangle/sine oscillators per pitch through a lowpass (~1.2 kHz) at gain ≈ 0.08–0.15 each, fade in over 0.5–1 s and out over 0.3 s with `setTargetAtTime` to prevent clicks. Default to tonic+octave because some maqamat lack a perfect fifth over the tonic in the first octave (e.g. Saba) and Sikah's tonic is itself a neutral degree — a fifth drone could mislead.
- **Click-free scheduling [spec/knowledge]:** never jump gain 0→peak; always `setValueAtTime(currentValue, t)` then ramp; call `osc.stop(t + release*5)` after the ramp. Schedule scales a little ahead (`t0 = ctx.currentTime + 0.05`).
- **Unlock recipe for iOS + Android [heuristic built on the findings above]:**
  1. Single "Start audio / ابدأ" button; in its `click` (or `touchend`) handler, synchronously: `if ('audioSession' in navigator) try { navigator.audioSession.type = 'playback' } catch {}`; create the AudioContext if not yet created; call `ctx.resume()`; start a 1-sample silent `AudioBufferSourceNode` (warm-up, harmless).
  2. Listen to `ctx.onstatechange`; if state becomes `suspended` or (Safari-specific, **[knowledge, not re-fetched]**) `interrupted` (calls, app switch, lock screen), show a "tap to resume" banner and call `resume()` on the next tap.
  3. Whether `navigator.audioSession` set from inside a **cross-origin sandboxed iframe** affects the page's session is unknown → test on device; if Web Audio is still silent with the switch on, fallback: render the scale/drone via `OfflineAudioContext` to an `AudioBuffer`, encode to 16-bit WAV in JS, and play through an `<audio>` element (media-element channel is not silenced by the switch per bug 237322). Prefer a `data:` URL over a `blob:` URL inside an opaque-origin iframe (blob reading in sandboxed iframes has had WebKit bugs; see §3). Also show a short tip: "If you hear nothing on iPhone, turn off silent mode."
- Android Chrome: a tap inside the iframe on the tool's own button is a user activation in that frame, so `resume()` inside the handler should succeed even without `allow="autoplay"` delegation from the parent (inference — the Chrome article only states the iframe *without-interaction* rule; verify on device).

### Gaps
- Did not verify whether `navigator.audioSession` exists/works in WKWebView or inside a sandboxed cross-origin iframe on iOS 17–26/27; MDN page fetched did not include the browser-compat table.
- No primary source fetched on Safari's non-standard `interrupted` AudioContext state; described from knowledge.
- Did not fetch MDN `OscillatorNode`/`PeriodicWave` pages this session (detune/PeriodicWave semantics stated from spec knowledge).
- The Chrome autoplay article is from 2018; current (2026) Chrome may use Media Engagement Index and user-activation v2 rules differently.

---

## 2. Decoding uploaded recordings (formats per platform, unsupported-format behaviour, `<input type=file accept capture>`)

### Takeaway
Read the file with `File.arrayBuffer()` and decode with `decodeAudioData` (promise form wrapped in try/catch plus a callback fallback and a timeout). M4A/AAC (iOS Voice Memos, most Android recorders), MP3, WAV, FLAC, Ogg Vorbis/Opus (Chrome; Safari only since iOS 18.4) decode; WebM Opus on Safari is partial; AMR/3GP is not in Chrome's supported list; Voice Memos layered `.qta` is untested. `capture="user" accept="audio/*"` is a valid hint but iOS/Android behaviour must be treated as best-effort.

### Cited Findings
- Safari 18.4 (released 2025-03-31; iOS 18.4, iPadOS 18.4, macOS 15.4, visionOS 2.4): "Added support for Ogg Opus and Ogg Vorbis on macOS Sequoia 15.4, iOS 18.4, iPadOS 18.4, and visionOS 2.4." Also "Added WebM support to MediaRecorder." — [Apple: Safari 18.4 Release Notes](https://developer.apple.com/tutorials/data/documentation/safari-release-notes/safari-18_4-release-notes.md)
- WebKit Bug 327697 (reported 2026-10-15, status NEW, P2, against Safari 27): "decodeAudioData refuses Opus WebM in every mapping family but 0"; only the family-0 stereo control decodes, the other 16 test streams (including mono/stereo in families 1, 2, 255) are refused, and "The error callback is invoked with null (no error object, no message)." Chrome 154 decoded all 17. Safari 27's `canPlayType` returns "" for Opus-in-MP4; on iOS 18.7.7 the MP4 Opus stereo control was refused by decodeAudioData. Reproduced by Apple's Alexey Proskuryakov on Safari 26.6.2; rdar://190723601. — [WebKit Bug 327697](https://bugs.webkit.org/show_bug.cgi?id=327697)
- Earlier WebKit history of WebM Opus breakage in Web Audio: Bug 226922 "Safari 15 breaks all Web Audio content using WebM Opus"; Bug 238546 "WebM Opus support still inconsistent in Safari 15.4" (titles from search results). — [WebKit Bug 226922](https://bugs.webkit.org/show_bug.cgi?id=226922); [WebKit Bug 238546](https://bugs.webkit.org/show_bug.cgi?id=238546)
- Chromium supported media: containers "MP4 (QuickTime/ MOV / ISO-BMFF / CMAF)", "Ogg", "WebM", "WAV", "Matroska", "HLS"; audio codecs "FLAC", "MP3", "Opus", PCM (8-bit unsigned, 16-bit LE, 32-bit float LE, μ-law), "Vorbis"; proprietary (Google Chrome only, not plain Chromium builds): "AAC (Main, LC, HE profiles only)", "xHE-AAC (requires native OS support, i.e. Android P+ …)". AMR and 3GP are **not listed**. — [Chromium: Audio/Video](https://www.chromium.org/audio-video/)
- `capture` attribute: "specifies that, optionally, a new file should be captured, and which device should be used to capture that new media of a type defined by the `accept` attribute"; values `user` ("The user-facing camera and/or microphone should be used") and `environment`; was formerly Boolean. MDN's own example is `<input type="file" id="soundFile" capture="user" accept="audio/*" />`. Examples "work better on mobile devices; if your device is a desktop computer, you'll likely get a typical file picker." MDN marks it "Limited availability", not Baseline. — [MDN: HTML attribute capture](https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/capture)
- iOS Voice Memos "layered recording" (iPhone 16 Pro line, Dec 2024) exists, and Apple Community threads report trouble importing "2 layer qta voice memo" files into iMovie — titles seen in search results only, contents not verified. — [Apple Newsroom (Dec 2024)](https://www.apple.com/uk/newsroom/2024/12/voice-memos-update-brings-layered-recording-to-iphone-16-pro-lineup/); [Apple Community thread](https://discussions-jp-prz.apple.com/thread/256094258)

### Inferences
- **Decode pipeline [heuristic + spec knowledge]:**
  ```js
  const buf = await file.arrayBuffer();               // File from <input type=file>
  // decode straight into a low-rate mono-friendly context to save memory/CPU:
  const off = new OfflineAudioContext(1, 1, 16000);   // decodeAudioData resamples to the context rate [spec]
  const audio = await decodeSafe(off, buf);           // see below
  const x = mixToMono(audio);                         // average channels -> Float32Array
  function decodeSafe(ctx, ab){
    return new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('timeout')), 20000);
      const ok = b => { clearTimeout(t); res(b); };
      const ko = e => { clearTimeout(t); rej(e || new Error('decode-failed')); }; // Safari may pass null (bug 327697)
      try { const p = ctx.decodeAudioData(ab, ok, ko); if (p && p.catch) p.catch(ko); } catch(e){ ko(e); }
    });
  }
  ```
  Use `ab.slice(0)` if you might retry with a different context (decodeAudioData detaches the ArrayBuffer **[spec/knowledge]**). If 16 kHz OfflineAudioContext decoding is rejected on some engine, retry with the real `AudioContext` (44.1/48 kHz) and decimate in JS.
- **Expected support matrix (to test, not guaranteed):**
  - iOS Safari / WKWebView: .m4a (AAC; ALAC if Voice Memos "Lossless" is on — both via Apple's AudioToolbox, very likely fine), .mp3, .wav, .aiff/.caf (likely), .ogg/.opus (only iOS ≥ 18.4), .webm Opus (partial; mono often fails per bug 327697), .amr/.3gp (unknown), .qta (unknown — may be multi-track; possibly decodes only first track or fails).
  - Android Chrome: .m4a/.aac/.mp4 (AAC), .mp3, .ogg/.opus (WhatsApp voice notes are Ogg Opus), .webm, .flac, .wav decode; .amr and .3gp-with-AMR are not in Chromium's list → expect failure. Firefox/other Android browsers may differ (not researched).
- **Unsupported format UX:** on rejection show: "This format can't be read on this phone. Please share/export the recording as M4A or MP3 (e.g., in Voice Memos: Share → Save to Files; for .qta layered memos, flatten/export first)." Never assume the error object exists (Safari may give `null`).
- **`accept` value:** `accept="audio/*"` alone may grey out files whose MIME the OS doesn't map to audio (e.g. `.opus`, `.qta`, `.amr`). Use `accept="audio/*,.m4a,.mp3,.wav,.aac,.ogg,.oga,.opus,.webm,.flac,.amr,.3gp,.qta,video/mp4,video/quicktime"` so users can also pick a screen/camera recording (MP4/MOV with AAC audio usually decodes because Chromium lists MP4/MOV containers; WebKit likely similar — verify).
- **`capture` [heuristic, see Gaps]:** offer a second input `<input type=file accept="audio/*" capture="user">` labelled "Record with phone's recorder". On Android it typically hands off to an installed sound-recorder app (if one handles the capture intent) or falls back to a picker; on iOS Safari, capture is generally honoured for camera image/video, and for `audio/*` iOS likely shows the normal picker (Files / possibly camera video). Because this route uses the OS picker/recorder rather than `getUserMedia`, the iframe's lack of microphone permission should not block it (inference). Tell iOS users to record in Voice Memos and then pick the .m4a from Files.
- **Memory [heuristic]:** 3 min mono at 48 kHz Float32 ≈ 8.64 M samples ≈ 35 MB (stereo ≈ 69 MB, plus the compressed file and decoder buffers). Decoding into a 16 kHz context cuts this to ≈ 11.5 MB mono. Cap uploads (e.g. warn > 5 min / > 30 MB).

### Gaps
- No primary source found this session listing exactly which formats `decodeAudioData` accepts on iOS (WebKit doesn't publish a list; it delegates to AudioToolbox/media stack). Need on-device tests: Voice Memos .m4a (AAC and lossless ALAC), .qta, WhatsApp .opus on iOS < 18.4 and ≥ 18.4, Samsung/Xiaomi recorder outputs (.m4a/.amr/.3gp), Telegram .ogg.
- `.qta` structure and decodability: no technical documentation found; only forum titles.
- MDN compatibility table for `capture` (Safari iOS / Chrome Android versions, audio support) didn't load; real behaviour of `capture` with `audio/*` on iOS 26/27 and Android 14–16 is unverified.
- Did not verify whether the promise form of `decodeAudioData` is present in all target WKWebView versions (believed available since Safari 14.1 — knowledge only).

---

## 3. Monophonic pitch detection in JS for singing/recitation (YIN, MPM, autocorrelation; parameters; octave errors; smoothing; performance; Web Worker; libraries)

### Takeaway
Use the McLeod Pitch Method (NSDF + "first key maximum ≥ k·max" peak picking, FFT-based autocorrelation) or YIN (CMNDF + absolute threshold 0.1) on mono audio resampled to 16 kHz, ~40–64 ms frames, 10 ms hop, F0 search 60–1000 Hz, clarity gate ≈ 0.85–0.9 plus an RMS gate, then octave-jump correction and a 5–7-frame median. Inline the ~100-line algorithm (or MIT-licensed pitchy + its FFT) into the HTML; avoid GPL-3.0 pitchfinder. Try a blob-URL Worker with a handshake and fall back to chunked main-thread processing.

### Cited Findings
- **YIN (de Cheveigné & Kawahara 2002)** steps and gross-error rates on a subset: (1) autocorrelation 10.0%; (2) difference function d_t(τ) 1.95%; (3) cumulative mean normalized difference d′_t(τ) 1.69%; (4) absolute threshold 0.1 → 0.78%; (5) parabolic interpolation 0.77%; (6) best local estimate 0.50%. Recommended threshold 0.1 ("the exact value does not critically affect error rates"); integration window 25 ms, which must be at least the largest expected period (search range 40 Hz up to one quarter of the sampling rate); step 6 searches ±Tmax/2 and re-estimates within ±20% of the initial estimate. In the full evaluation YIN averaged 1.03% gross error vs. 3.1% for the best competitor ("additive"); ~99% of estimates within 20% of reference, 94% within 5%, ~60% within 1%. — [de Cheveigné & Kawahara 2002, JASA (PDF)](https://cagnazzo.wp.imt.fr/files/2013/05/2002_JASA_YIN.pdf)
- In step 4, if no dip is below threshold, the global minimum is used; the threshold rule (pick smallest lag below threshold) reduces subharmonic ("too low") errors; step 3 removes the need for an upper frequency limit. — [YIN paper](https://cagnazzo.wp.imt.fr/files/2013/05/2002_JASA_YIN.pdf)
- **pitchy** (Ian Johnson): pure-JS McLeod Pitch Method ("A Smarter Way to Find Pitch", McLeod & Wyvill); MIT license; v4 is **ESM-only** ("can't be used with `require`"); v4 "contains no functional changes" vs v3; README suggests `import { PitchDetector } from "https://esm.sh/pitchy@4"`. API: `PitchDetector.forFloat32Array(inputLength)`, `findPitch(input, sampleRate)` → `[pitchHz, clarity]` (clarity 0–1; low = noise; `[0,0]` when no pitch / below volume); input length must equal the constructor's `inputLength`. Also exports an `Autocorrelator`. — [pitchy README (jsDelivr)](https://cdn.jsdelivr.net/npm/pitchy@4.1.0/README.md)
- pitchy setters (from type declarations): `clarityThreshold` = "the constant `k` from the MPM paper… between 0 (exclusive) and 1 (inclusive), with the most suitable range being between 0.8 and 1"; `minVolumeAbsolute` (RMS; below it `findPitch` returns clarity 0); `minVolumeDecibels` (≤ 0 dB re `maxInputAmplitude`); `maxInputAmplitude`. A private `_fft` field typed `FFT` suggests an FFT dependency (likely fft.js — not confirmed). Defaults not stated in the .d.ts. — [pitchy index.d.ts (unpkg)](https://app.unpkg.com/pitchy@4.1.0/files/index.d.ts)
- **pitchfinder** (Peter Hayes): YIN ("best balance of accuracy and speed", but occasionally "wildly incorrect"), AMDF (slow, ±2%), Dynamic Wavelet (fast, poor at low frequencies); `sampleRate` default 44100; YIN options `threshold`, `probabilityThreshold`; `frequencies()` helper with `tempo` (default 120 BPM) and `quantization` (default 4). **License: GNU v3 (GPL-3.0)** — copyleft. — [pitchfinder on npm](https://npmjs.com/package/pitchfinder)
- Example production parameters for vocal F0 (Iranian vocal study): pYIN via Sonic Annotator with "step size of 256, a block size of 2048" at 44.1 kHz (≈ 5.8 ms hop, 46 ms block); octave errors were corrected manually. Cited benchmark: pYIN 91% raw pitch accuracy vs CREPE 90.5% on iKala (Gómez et al.). — [Shafiei & Hakam 2025, arXiv:2503.11956](https://www.arxiv.org/pdf/2503.11956)
- **Workers in sandboxed iframes:** WebKit Bug 170075 "Cannot read blobs in sandboxed iframes" (2017): the reporter noted "Initializing the Worker with a blob URI doesn't work due to this bug"; root cause: blob URL is like `blob://null/UUID` and considered not trustworthy. Fixed in r273879 (2021-03-04), but a 2021-08-30 comment says it still reproduced on iOS Safari 14.7.1. — [WebKit Bug 170075](https://bugs.webkit.org/show_bug.cgi?id=170075)
- A later WebKit bug, 258443 "Blob can't be read from opaque origined Workers" (June 2023), exists (title only). — [WebKit Bug 258443](https://bugs.webkit.org/show_bug.cgi?id=258443)

### Inferences
- **Recommended algorithm & parameters [heuristic, grounded in the papers above]:**
  - Resample to **16 kHz mono** (decode into a 16 kHz `OfflineAudioContext`, §2). Voice F0 for recitation/singing ≈ 65–1000 Hz (men 75–400, women/children 150–1000) — set `fMin = 60`, `fMax = 1000`.
  - **Frame:** must hold ≥ 2 periods of fMin for MPM (2/60 Hz ≈ 33 ms) and W + τ_max for YIN. At 16 kHz use **1024 samples (64 ms)**; at 44.1 kHz use 2048 (46 ms); at 48 kHz use 2048 (42.7 ms). **Hop: 10 ms** (160 / 441 / 480 samples). 1–3 min → 6,000–18,000 frames.
  - **Voicing gates:** RMS gate relative to the file: compute frame RMS in dBFS after peak-normalising; unvoiced if < (file's 95th-percentile RMS − 35 dB) or < −50 dBFS. MPM clarity ≥ **0.9** = confident, 0.8–0.9 = accept only if continuous with neighbours (recitation is often breathy/nasal; 0.85 is a reasonable single threshold). YIN: threshold **0.10–0.15**, and mark unvoiced if min d′ > ~0.25–0.35.
  - **Octave-error handling:** (a) MPM's k-rule / YIN's first-dip-below-threshold already suppress most; (b) post-pass: for each voiced frame compare to a running median of the previous ~150 ms; if the jump is within ±100 cents of ±1200 (or ±1902 for twelfth/fifth errors) and the segment is short (< 100 ms), fold it back by the octave; (c) optional cheap Viterbi over the top 2–3 candidate peaks per frame with a transition cost proportional to |Δcents| (pYIN-style, heavier but robust).
  - **Smoothing:** convert to cents first (`c = 1200*log2(f/ref)`), then **median filter 5–7 frames (50–70 ms)** over voiced frames only; drop voiced runs shorter than 60–80 ms; don't interpolate across unvoiced gaps > 50 ms.
  - **Performance:** MPM via FFT: per frame one real FFT of 2·N (2048 at 16 kHz) + inverse → 18k frames ≈ well under 1 s on a modern phone in JS (estimate). Naive time-domain YIN at 16 kHz (W = 400, τ_max = 267) ≈ 0.1 M mult-adds/frame ≈ 2 G ops for 3 min → several seconds on phones (estimate) — acceptable with progress UI, but MPM/FFT or FFT-based YIN is preferable. Reuse preallocated Float32Arrays; no per-frame allocation.
- **Core pseudocode — MPM [from McLeod & Wyvill 2005 as summarised by pitchy; formula from knowledge, paper not re-fetched]:**
  ```
  for each frame x[0..N-1] (after removing DC, optional Hann not needed):
    if rms(x) < gate: emit unvoiced; continue
    r[τ] = Σ_{j=0}^{N-1-τ} x[j]·x[j+τ]          // via FFT: zero-pad to 2N, |X|^2, IFFT
    m[τ] = Σ_{j=0}^{N-1-τ} (x[j]^2 + x[j+τ]^2)  // incremental: m[0]=2Σx², m[τ]=m[τ-1]-x[τ-1]²-x[N-τ]²
    n[τ] = 2·r[τ]/m[τ]                          // NSDF in [-1,1]
    τmin = sr/fMax; τmax = sr/fMin
    key maxima: after first negative zero crossing, for each positive lobe (between +ve and -ve crossing) keep its highest peak
    nMax = max over key maxima
    choose first key max with n[τ] ≥ k·nMax   (k = 0.9; pitchy says 0.8–1)
    parabolic interpolation on (τ-1, τ, τ+1) → τ*, peak value → clarity
    f0 = sr/τ*; voiced if clarity ≥ 0.85–0.9
  ```
- **Core pseudocode — YIN [from the 2002 paper]:**
  ```
  W = ceil(0.025*sr) (≥ largest period); τmax = floor(sr/fMin)
  d[τ] = Σ_{j=0}^{W-1} (x[j] - x[j+τ])^2,  τ = 1..τmax      (frame length W+τmax)
  d'[0]=1; d'[τ] = d[τ] / ((1/τ)·Σ_{k=1}^{τ} d[k])           (running sum)
  τ0 = smallest τ ≥ sr/fMax with d'[τ] < 0.10, then walk forward to its local minimum
       (if none: τ0 = argmin d'  and mark low-confidence)
  τ* = parabolic interpolation of d around τ0 (paper: use raw d to avoid bias)
  f0 = sr/τ*; aperiodicity = d'[τ0]; voiced if aperiodicity < ~0.3
  ```
- **Library choice [heuristic]:** Because the tool must work **fully offline in one HTML file**, CDN loading conflicts with the offline requirement → **inline** the code. Prefer a self-written MPM/YIN (≈ 80–120 lines, no license baggage). If using pitchy (MIT), inline v3/v4 source plus its FFT dependency and keep the MIT notice. Do **not** inline pitchfinder unless the whole HTML can be GPL-3.0. If online loading is acceptable as an optional enhancement, jsDelivr's `https://cdn.jsdelivr.net/npm/pitchy@4/+esm` endpoint (ESM bundle) is allowed by the constraints; esm.sh (README's example) is not on the allowed list. [jsDelivr `+esm` behaviour from knowledge, not re-fetched.]
- **Worker strategy [heuristic]:** put the DSP code in a `<script type="text/js-worker">` block → `new Blob([...],{type:'text/javascript'})` → `URL.createObjectURL` → `new Worker(url)`. Wrap in try/catch, send a `ping`, and wait ≤ 1.5 s for `pong`; on failure (opaque-origin sandbox, CSP `worker-src`, old WebKit), run the same function on the main thread in chunks of ~300 frames with `await new Promise(r => setTimeout(r, 0))` between chunks and a progress bar. **Transfer the decoded `Float32Array.buffer` as a transferable** rather than posting a `Blob`/`File` (avoids the "blob can't be read from opaque-origin worker" class of bug). Keep the decode on the main thread (`decodeAudioData` is not available in workers).
- **localStorage [heuristic]:** wrap all `localStorage` access in try/catch (throws `SecurityError` in opaque-origin sandboxed iframes); keep settings in memory as a fallback.

### Gaps
- McLeod & Wyvill (2005) paper not fetched; NSDF formula and recommended k are given from secondary knowledge + pitchy docs.
- pitchy's runtime dependency list (fft.js?) and default `clarityThreshold`/volume defaults not confirmed (would need package.json / source).
- No benchmark found for JS pitch detection speed on phones; performance numbers above are estimates.
- Not verified whether blob-URL Workers work today (iOS 18–27, Android Chrome 14x–15x) inside a sandboxed iframe **without** `allow-same-origin`; also unknown whether the host's CSP restricts `worker-src`/`blob:`.

---

## 4. Scoring intonation (Hz→cents vs tonic, snapping to degrees, tolerances, neutral degrees, vibrato, "time on correct degrees", automatic maqam identification and reliability)

### Takeaway
Convert each voiced frame to cents above the chosen tonic, fold to one octave for degree matching, snap to the nearest degree of the selected maqam, and score the fraction of stable voiced time within a tolerance (≈ ±30 cents beginner, ±20 intermediate, ±12–15 advanced), using note-level medians so vibrato and glides don't penalise. For "which maqam is this?", build a 7.5-cent-resolution, Gaussian-smoothed (≈15 cents) pitch-class distribution and compare to maqam templates with Bhattacharyya distance over all tonic shifts — but present it as a ranked suggestion: published accuracy is far from perfect even for professional recordings, and maqamat sharing the same scale cannot be separated by histograms alone.

### Cited Findings
- Turkish makam MIR uses fine pitch resolution: "a pitch precision of 7.5 cents (≈1/3 Hc) is reported as a suitable pitch precision" (citing Gedik & Bozkurt 2010, *Signal Processing* 90(4), "Pitch-frequency histogram-based music information retrieval for Turkish music"); 1 Holdrian comma ≈ 22.6415 cents. Şentürk et al. build pitch distributions with a Gaussian kernel density estimate of **15-cent** width and compare with **Bhattacharyya distance**, which they say outperforms common L_n distances. Tonic detection by template matching shifts the template distribution against the audio distribution and takes the best-matching shift. — [Şentürk, Gulati & Serra, "Score Informed Tonic Identification for Makam Music of Turkey", ISMIR 2013](https://archives.ismir.net/ismir2013/paper/000185.pdf)
- Reliability: in that study the audio-only template-matching tonic approach (Makam Toolbox) failed on 46 of 152 recordings (≈ 70% success, computed); score-informed methods reached 94.9% (244/257) and ≈ 99.2–99.6%. — [Şentürk et al., ISMIR 2013](https://archives.ismir.net/ismir2013/paper/000185.pdf)
- Arabic maqam classification remains hard: on 97 mainly Egyptian songs across 7 maqams, best macro-F1 was 0.68 (MLP on 36-bin chroma CQT, chosen for quarter-tone resolution); CNN ≈ 0.30 F1. Its review notes prior work estimated tonic from pitch-curve analysis and some studies used the **ending note** as tonic. — [Ahmed et al., "Arabic Music Genre Identification", J. Adv. Res. Appl. Sci. Eng. Tech. 46(1), 2025](https://uhra.herts.ac.uk/id/eprint/11148/2/ARASETV46_N1_PP187_200A.pdf)
- Microtonal intervals vary by performance: in Persian vocal music, neutral seconds "may span anywhere from approximately 120 to 180 cents", koron lowers "by approximately a quarter-tone, though its exact tuning varies", an F–G interval "might be 198 cents in one piece but 210 cents in another"; tuning is "a performance-informed approximation, not a fixed template." — [Shafiei & Hakam 2025](https://www.arxiv.org/pdf/2503.11956)

### Inferences
- **Mapping [heuristic]:** `c = 1200*log2(f0/tonicHz)`; octave index `o = floor(c/1200)`; pitch class `pc = ((c % 1200)+1200) % 1200`. Nearest degree: minimise circular distance `min(|pc-d|, 1200-|pc-d|)` over degrees d (include 1200≡0). Signed deviation `dev` (+ = sharp).
- **Tolerances [heuristic]:** adjacent maqam degrees are ≥ ~90–100 cents apart, so nearest-degree snapping is unambiguous; but the key quarter-tone error is singing a 12-TET neighbour (e.g. 300 or 400 instead of 350), which is only 50 cents away. So tolerance must stay well under 50: **Beginner ±30 cents**, **Intermediate ±20**, **Advanced ±12–15**. For neutral degrees, additionally classify errors: if |dev| > tol and the pitch is within ±20 cents of the 12-TET neighbour, label it "sang E♮ / E♭ instead of E-half-flat" — this is the most pedagogically useful feedback. Allow a per-maqam/regional offset table for neutral degrees (e.g. Sikah ≈ 340–360) since intonation varies (cf. Shafiei & Hakam).
- **Vibrato & glides [heuristic]:** score at **note level**: segment voiced frames into "stable notes" (≥ 120–150 ms where the rolling 100 ms std < ~35 cents, or where a 3 Hz low-pass of the cents curve changes < ~150 cents/s); use each segment's **median** cents for snapping; this absorbs symmetric vibrato (typical rates ~5–7 Hz) and ornament wobbles. Exclude transition frames (slope > ~300–400 cents/s) from the denominator or count them as neutral.
- **Scores [heuristic]:**
  - Time-on-correct-degrees = Σ duration(stable segments with |dev| ≤ tol) / Σ duration(stable segments). Also report coverage = stable voiced time / total voiced time.
  - Per-degree table: mean signed dev, % in tune, time spent — shows systematic sharp/flat tendency on each degree (especially neutral ones).
  - Optional "out-of-maqam" rate: segments whose nearest 24-TET position is not a maqam degree by > tol.
- **Tonic alignment [heuristic]:** singers rarely land exactly on the app's tonic. Offer (a) user-chosen tonic (from the synth), plus (b) "auto-fine-tune": compute the pitch-class distribution and find the global offset in [−100, +100] cents (7.5-cent steps, refine to 1 cent) that maximises Bhattacharyya coefficient with the selected maqam template; report the offset and score relative to the shifted tonic. Also estimate qarar from the **final stable note** of the recording (recitation usually returns to the qarar), cf. Ahmed et al.'s note on ending-note tonic.
- **Maqam identification [heuristic, method from Gedik & Bozkurt / Şentürk]:**
  1. Histogram of stable-segment cents, folded to one octave, 160 bins (7.5 cents), weighted by duration; smooth with a Gaussian σ ≈ 15 cents (circular); normalise to sum 1.
  2. Templates: for each maqam, sum of Gaussians (σ ≈ 15–20 cents) at its degrees, weights e.g. tonic 2.0, ghammaz (dominant) 1.5, others 1.0 (theory-derived; could later be replaced by data-derived templates).
  3. For each maqam and each circular shift s (160 shifts), BC = Σ sqrt(p_i·q_{i+s}); distance D = −ln BC. If the tonic is known, restrict shifts to ±2 bins.
  4. Report top-3 with a confidence = (D2 − D1); call it "uncertain" if the margin is small or if < ~20 s of stable voiced audio.
  5. Known confusions to state in the UI: maqamat with identical first-octave pitch sets (e.g. Bayati vs Husseini/Ushaq-like variants, Rast vs Suznak/Mahur variants, Nahawand vs Kurd if the 2nd degree isn't sung) — histograms ignore melodic path (sayr), so separation needs sequence features. Expect noticeably lower accuracy than the 70–95% tonic figures above for short amateur phone recordings with partial scale coverage.

### Gaps
- Gedik & Bozkurt (2010) and other Bozkurt PDFs could not be fetched (binary/403); their exact recognition accuracies and distance-measure comparisons are not reported here.
- No Arabic-maqam-specific (as opposed to Turkish makam) template-matching accuracy figures found; no Abdoli paper retrieved.
- No source fetched for vocal vibrato rate/extent or for pitch-discrimination thresholds; tolerance values are heuristics that should be tuned with real learner recordings (and checked with a teacher).
- Recitation-specific (tajwid/maqam) intonation statistics were not found.

---

## 5. Estimating comfortable vocal range from a recording and choosing a tonic (qarar)

### Takeaway
Use only stable, confident notes, take duration-weighted percentiles (≈ P5–P10 as comfortable low, P90–P95 as comfortable high) rather than extremes, and pick a tonic so the maqam's main tetrachords (≈ tonic to tonic+octave, ideally +a fourth for jawab) fit inside that band, snapped to a common reference (e.g. nearest quarter tone of A4 = 440 Hz or a traditional "Rast on C/D" list).

### Cited Findings
- Tonic can be taken from the ending note in prior maqam work (review in Ahmed et al.) — [Ahmed et al. 2025](https://uhra.herts.ac.uk/id/eprint/11148/2/ARASETV46_N1_PP187_200A.pdf)
- Vocal F0 tracking in published work still required manual octave-error correction, i.e. range extremes from automatic tracking are unreliable without cleaning. — [Shafiei & Hakam 2025](https://www.arxiv.org/pdf/2503.11956)

### Inferences
- **Algorithm [heuristic]:**
  1. From §3/§4, keep stable segments (≥ 200 ms, clarity ≥ 0.9, std < 30 cents), take each segment's median Hz, weight by duration.
  2. Discard isolated outliers: any segment > 700 cents from its nearest neighbour segment in time, or whose octave-folded value suggests an octave error.
  3. `low = P10`, `high = P90` (duration-weighted). Report "comfortable range" = [low, high] and "extended range" = [P2, P98]. Require ≥ 15–20 s of stable voice, else show "not enough data".
  4. Convert to note names (with quarter-tone half-flat symbol) for display, e.g. "D3 – A4".
  5. **Tonic choice:** target span for a recitation maqam ≈ 1 octave + 4th (qarar to jawab plus a bit). If `high − low ≥ 1700 cents`: tonic = low + 100–200 cents (headroom above the bottom). If narrower: tonic = low + 50 cents and warn that the jawab region may be strained. Snap tonic to a 50-cent grid relative to A4 = 440 Hz (so the synth's tonic is a standard quarter-tone pitch) or to the user's detected final-note qarar if it lies within ±150 cents of this choice.
  6. Present 2–3 options (lower / recommended / higher) and let the user audition each with the drone before analysing again.
- Typical F0 bands to sanity-check results [knowledge, not re-fetched]: adult male speaking/recitation ~85–180 Hz, singing up to ~400–500 Hz; adult female ~165–255 Hz speaking, singing to ~1 kHz.

### Gaps
- No published method found for vocal-range estimation specifically from recitation recordings; the percentile approach is a heuristic.
- No source fetched for traditional qarar pitch choices (e.g. common Rast-on-C vs D standards in recitation practice); likely covered by the music-theory researcher.

---

## 6. Visualising the pitch contour on a phone (canvas, degree lines)

### Takeaway
Draw a single HiDPI `<canvas>`: x = time (scrollable/pinch-zoom), y = cents relative to tonic (log-frequency), horizontal lines per maqam degree across the visible octaves with labelled names (RTL), shaded tolerance bands, and pitch points coloured by in-tune/off; render the static layer once to an offscreen canvas and overlay a playhead synced to an `<audio>` element.

### Cited Findings
- (No external sources fetched for this question; recommendations below are engineering practice.) The 7.5-cent resolution and 15-cent smoothing used in makam analysis (§4) suggest an appropriate visual granularity for degree bands — [Şentürk et al., ISMIR 2013](https://archives.ismir.net/ismir2013/paper/000185.pdf)

### Inferences
- **Canvas setup [heuristic/knowledge]:** `canvas.width = cssW * devicePixelRatio`, `ctx.scale(dpr, dpr)`; redraw on `resize`/orientation change. Portrait phone: ~360–430 CSS px wide, so default view = ~8–12 s window with horizontal swipe (or a slider) and an overview strip of the whole 1–3 min recording below.
- **Y axis:** cents relative to tonic, range auto-fit to the user's P2–P98 range ±100 cents (typically −500…+1700). Draw degree lines for every octave in view; tonic/octave lines thicker; neutral (quarter-tone) degrees dashed or a distinct colour; shade ±tol band around each line (light). Labels at the right edge in Arabic (راست، دوكاه، سيكاه، جهاركاه، نوى …) using `ctx.direction = 'rtl'`, `textAlign = 'right'`.
- **Data:** plot one point per 10 ms frame (≤ 18k points) as small dots or a polyline broken at unvoiced gaps; colour: green |dev| ≤ tol, amber ≤ 2·tol, red beyond; optionally draw the note-segment medians as short thick bars on top. For zoomed-out views, min/max decimation per pixel column.
- **Playback sync:** play the uploaded file with an `<audio>` element (data:/object URL) and draw a vertical playhead each `requestAnimationFrame` from `audio.currentTime`; tap on the canvas to seek. A "play reference" button can sound the snapped degree with the synth at the tapped time.
- **Summary panel:** big % score, per-degree bars (time and mean deviation with arrow ↑ sharp / ↓ flat), detected range, suggested tonic, maqam-guess top-3 with confidence wording.
- **Accessibility:** colour + shape/pattern (not colour alone), ≥ 44 px touch targets, numbers also listed in text.

### Gaps
- No user-testing evidence found for maqam/recitation pitch-feedback visual designs on phones; recommendations are heuristic.
- Blob/object URLs for `<audio>` inside an opaque-origin sandbox may fail on some WebKit versions (see Bug 170075); if so use a `data:` URL (base64 of the original file can be large — ~1.33× size) or play the decoded buffer via Web Audio (subject to the silent-switch issue in §1). Needs device testing.
