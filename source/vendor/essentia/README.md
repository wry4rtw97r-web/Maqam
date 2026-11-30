# Essentia.js — third-party library (AGPL-3.0)

Essentia.js / Essentia 2.1-beta6-dev, by the Music Technology Group (MTG), Universitat Pompeu Fabra, Barcelona.
Source: https://github.com/MTG/essentia.js (master, commit 819c00e, July 2022), file `examples/starter-code/autotagging/lib/essentia-wasm.module.js`
(the prebuilt WebAssembly build; the repository's `dist/` is not committed and npm/CDN are not reachable from the build machine).

Licence: GNU Affero General Public License v3 (full text in `LICENSE`). This app's source is public in the same repository, which satisfies the AGPL's source-offer requirement.

Files:
- `essentia-wasm.wasm` — the WebAssembly binary, byte-identical to the base64 binary embedded in the upstream file (sha256 4cea650a19ac019d0b22f6d42430674b31fc71cbb0053c4b66a8d9d0c4fe9584).
- `essentia-wasm.web.js` — the upstream Emscripten glue, **modified** only to load the binary above instead of the embedded base64 copy (a notice at the top says so). Licence headers kept; not minified further.

Used by `ess-worker.js` (built from `src/ess.js` + `src/ess_worker.js`) only when the user selects «محرّك التحليل: إسنشيا» and a reciter recitation is analysed. Never loaded at app start.
Algorithm used: PredominantPitchMelodia (Salamon & Gómez 2012), blended with the app's own YIN track (YIN decides voicing and octave).
