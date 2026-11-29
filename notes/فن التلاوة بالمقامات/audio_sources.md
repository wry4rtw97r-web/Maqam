# Per-ayah Quran audio and text sources for the maqam trainer (researched 2026-11-29)

How this was researched: the sandbox proxy blocked direct curl to every host (everyayah.com, cdn.islamic.network,
api.alquran.cloud, verses.quran.com, mp3quran.net, tanzil.net, api.quran.com). Pages were read through WebFetch,
which returns a model summary and NOT the response headers. So **CORS could not be checked here.**

## 1. Audio sources (per-ayah)

### A. everyayah.com (checked on https://everyayah.com/recitations_ayat.html)
Folder: `https://everyayah.com/data/{FOLDER}/`. Each folder also has `000_versebyverse.zip` and `000_checksum.md5`.
File name: `{SSS}{AAA}.mp3`, surah and ayah each padded to 3 digits (001001.mp3 = 1:1, 112001.mp3 = 112:1).
This naming is the well-known convention; I did not open a single file to check it.

| Reciter | Style | Folder (copied exactly) |
|---|---|---|
| عبد الباسط عبد الصمد | مجوّد | `Abdul_Basit_Mujawwad_128kbps` |
| عبد الباسط عبد الصمد | مرتّل | `Abdul_Basit_Murattal_192kbps`, `Abdul_Basit_Murattal_64kbps` |
| المنشاوي | مجوّد | `Minshawy_Mujawwad_192kbps`, `Minshawy_Mujawwad_64kbps` |
| المنشاوي | مرتّل | `Minshawy_Murattal_128kbps` |
| الحصري | مجوّد | `Husary_128kbps_Mujawwad` (bitrate comes BEFORE "Mujawwad"), `Husary_Mujawwad_64kbps` |
| الحصري | مرتّل / معلّم | `Husary_128kbps`, `Husary_64kbps`, `Husary_Muallim_128kbps` |
| مصطفى إسماعيل | (مجوّد) | `Mustafa_Ismail_48kbps`. The page says **4220 files are missing**; not checked whether 1, 103, 108 and 112-114 are there |
| محمد رفعت | none | not listed |
| العفاسي | مرتّل | `Alafasy_128kbps`, `Alafasy_64kbps` |
| أيمن سويد | مرتّل | `Ayman_Sowaid_64kbps` |
| ماهر المعيقلي | مرتّل | `MaherAlMuaiqly128kbps` (no underscores), `Maher_AlMuaiqly_64kbps` |
| Others | | `Abdullah_Basfar_192kbps`, `Ali_Jaber_64kbps`, `Hudhaify_128kbps` |

There are no terms of use on that page.

### B. cdn.islamic.network / api.alquran.cloud (checked: the edition list and https://alquran.cloud/cdn)
- Per-ayah URL: `https://cdn.islamic.network/quran/audio/{bitrate}/{edition}/{N}.mp3`, where **N is the GLOBAL ayah number, 1 to 6236**.
  The page lists these bitrates: 192, 128, 64, 48, 40, 32. Not every edition has every bitrate.
- Per-surah URL: `https://cdn.islamic.network/quran/audio-surah/{bitrate}/{edition}/{surah}.mp3`
- URLs the API returned for ayah 1 (checked):
  - `https://cdn.islamic.network/quran/audio/128/ar.husarymujawwad/1.mp3` (also 64)
  - `https://cdn.islamic.network/quran/audio/64/ar.minshawimujawwad/1.mp3` (64 only)
  - `https://cdn.islamic.network/quran/audio/64/ar.abdulsamad/1.mp3` (64 only)
- Audio edition identifiers found:
  - Abdul Basit: `ar.abdulsamad` ("Abdul Samad", versebyverse). **It does not say whether this is mujawwad or murattal.**
  - Abdul Basit: `ar.abdulbasitmurattal` (labelled type "translation", which looks like a mislabel), `ar.abdulbasitmujawwad` (surahbysurah only).
  - Minshawi: `ar.minshawimujawwad` (per-ayah, labelled "translation"), `ar.minshawi`, `ar.muhammadsiddiqalminshawimujawwad` (surahbysurah).
  - Husary: `ar.husarymujawwad` and `ar.husarymujawwad-2` (versebyverse), `ar.husary`.
  - Mustafa Ismail: `ar.mustafaismail` (**surahbysurah only**).
  - Murattal: `ar.alafasy`, `ar.mahermuaiqly`, `ar.aymanswoaid`, `ar.abdullahbasfar`, `ar.hudhaify`, `ar.shaatree`, `ar.muhammadayyoub`.
  - None found for Muhammad Rifat or Ali Jaber.
- API with text and audio in one call (checked):
  `https://api.alquran.cloud/v1/surah/{n}/editions/quran-uthmani,ar.husarymujawwad`
- Terms (https://alquran.cloud/terms-and-conditions):
  - "You may stream, embed and download the recitations for personal and educational use."
  - Free, no key needed.
  - "Translations and recitations remain the copyright of their translators and reciters."
  - In a commercial product, "the reciters may ask you to remove them."
  - "Please cache audio on your side."
  - There is a soft per-IP limit on requests per second.
  - The Quran text must be kept "exactly as it is", and its source should be credited.
- Forum answer from the maintainer (meezaan): "Most of the audio files are completely public domain", many were "taken from everyayah.com".
  Redistribution: "Yes", but "where possible one must always attribute".
  Source: https://community.islamic.network/d/231-clarification-on-licensing-and-usage-rights-for-quran-recitation-api

### C. verses.quran.com (Quran.com) — NOT checked, from memory
- The pattern is believed to be `https://verses.quran.com/AbdulBaset/Mujawwad/mp3/001001.mp3`.
- Believed recitation ids: 1 = AbdulBaset Mujawwad, 2 = AbdulBaset Murattal, 6 = Husary, 7 = Alafasy, 8 = Minshawi Mujawwad, 9 = Minshawi Murattal, 12 = Husary Muallim.
- The API listing could not be fetched (permission timeout).
- The Quran Foundation API now uses tokens; see https://api-docs.quran.foundation/legal/developer-terms/

### D. mp3quran.net — NOT checked, from memory
Mostly full-surah files rather than per-ayah ones. It may carry Muhammad Rifat at surah level. It is not useful for per-ayah audio.

## 2. CORS — UNVERIFIED for all hosts
- Headers could not be read: curl was blocked, and the header-checker URL needed a permission that timed out.
- No developer report was found either way. The CDN docs do not mention CORS.
- Test it on the phone from the app: `fetch(url).then(r=>r.arrayBuffer())`. If that throws a TypeError, CORS is missing.
- In iPhone Safari without CORS:
  - `<audio src>` still plays.
  - `fetch()`/`decodeAudioData` fail.
  - `createMediaElementSource` on a cross-origin `<audio>` gives silence.
- Fallback that always works: put the ~28 MP3 files needed into the GitHub Pages repo itself (same origin, so CORS is not needed).
  This is allowed for personal/educational use, with attribution.

## 3. Global ayah numbers (checked from the API "number" field)
| Surah | ayat | global numbers | offset (global = offset + ayah) |
|---|---|---|---|
| 1 الفاتحة | 7 | 1–7 | 0 |
| 103 العصر | 3 | 6177–6179 | 6176 |
| 108 الكوثر | 3 | 6205–6207 | 6204 |
| 112 الإخلاص | 4 | 6222–6225 | 6221 |
| 113 الفلق | 5 | 6226–6230 | 6225 |
| 114 الناس | 6 | 6231–6236 | 6230 |

## 4. Text: alquran.cloud `quran-uthmani` (Tanzil Uthmani). Copied through WebFetch, so check again on the device.
Quirks:
- Ayah 1 of every surah except 1 (and 9) has "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ " added in front. Remove it.
- 1:1 starts with a BOM character (U+FEFF). Remove it.

The texts below have the basmala prefix already removed.

الاستعاذة (not Quran text, so it is in no API. Written in Uthmani spelling from the words of 16:98 and 113:1; not fetched):
أَعُوذُ بِٱللَّهِ مِنَ ٱلشَّيْطَٰنِ ٱلرَّجِيمِ

البسملة: بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ

الفاتحة:
1 بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
2 ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ
3 ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
4 مَٰلِكِ يَوْمِ ٱلدِّينِ
5 إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ
6 ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ
7 صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ

العصر:
1 وَٱلْعَصْرِ
2 إِنَّ ٱلْإِنسَٰنَ لَفِى خُسْرٍ
3 إِلَّا ٱلَّذِينَ ءَامَنُوا۟ وَعَمِلُوا۟ ٱلصَّٰلِحَٰتِ وَتَوَاصَوْا۟ بِٱلْحَقِّ وَتَوَاصَوْا۟ بِٱلصَّبْرِ

الكوثر:
1 إِنَّآ أَعْطَيْنَٰكَ ٱلْكَوْثَرَ
2 فَصَلِّ لِرَبِّكَ وَٱنْحَرْ
3 إِنَّ شَانِئَكَ هُوَ ٱلْأَبْتَرُ

الإخلاص:
1 قُلْ هُوَ ٱللَّهُ أَحَدٌ
2 ٱللَّهُ ٱلصَّمَدُ
3 لَمْ يَلِدْ وَلَمْ يُولَدْ
4 وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ

الفلق:
1 قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ
2 مِن شَرِّ مَا خَلَقَ
3 وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ
4 وَمِن شَرِّ ٱلنَّفَّٰثَٰتِ فِى ٱلْعُقَدِ
5 وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ

الناس:
1 قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ
2 مَلِكِ ٱلنَّاسِ
3 إِلَٰهِ ٱلنَّاسِ
4 مِن شَرِّ ٱلْوَسْوَاسِ ٱلْخَنَّاسِ
5 ٱلَّذِى يُوَسْوِسُ فِى صُدُورِ ٱلنَّاسِ
6 مِنَ ٱلْجِنَّةِ وَٱلنَّاسِ
