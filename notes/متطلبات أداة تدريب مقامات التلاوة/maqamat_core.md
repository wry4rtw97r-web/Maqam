# The 8 core maqamat of Quran recitation (مقامات التلاوة الأساسية): music-theory data for synthesis and beginner teaching

Scope note: Egyptian/Arabic school, as used by qurra. "24-TET" means the 24 equal quarter-tone grid (1 unit = 50 cents). The quarter-tone counts and cents values below are worked out by arithmetic from note names given in cited sources. These derived numbers are marked "(derived)" and are not measurements. Every "practical intonation" claim carries its own source. Where no source gave a number, that is listed under Gaps and no number is made up.

A note on source independence: the English-language data mostly comes from one school, Johnny Farraj and Sami Abu Shumays (maqamworld.com, maqamlessons.com, *Inside Arabic Music*, and the Ableton tunings by Abu Shumays). English Wikipedia's maqam pages cite the same authors (Farraj and maqamworld for Bayati; *Inside Arabic Music* page numbers for Saba). Treat these as **one** lineage, not several independent confirmations. The truly independent voices here are Touma (1996), the U. Alberta Canadian Centre for Ethnomusicology wiki, the 2026 Rast Musicology Journal study, and the Arabic tilawa sources (al-Musawi on al-Kafeel forum; Mawdoo3).

---

## Q1. Conventional tonic (القرار / درجة الركوز) and note naming

### Takeaway
Standard theory places the tonics at: Bayati, Saba, Hijaz and Kurd on D (دوكاه); Rast and Nahawand on C (رست); Sikah on E-half-flat (سيكاه); Ajam on B-flat (عجم عشيران); and Jiharkah/Jaharkah on F (جهاركاه). In recitation, the qari sets the absolute pitch to suit his voice. These are notational conventions, not fixed frequencies.

### Cited Findings
- Bayati: "Jins Bayati ... is notated here with its tonic on D and its ghammaz on G." — [MaqamWorld, Jins Bayati](https://www.maqamworld.com/en/jins/bayati.php)
- Hijaz: tonic D, ghammaz G. — [MaqamWorld, Jins Hijaz](https://www.maqamworld.com/en/jins/hijaz.php)
- Saba: tonic D, with two ghammaz possibilities (3rd degree F, or 6th degree B-flat). — [MaqamWorld, Jins Saba](https://www.maqamworld.com/en/jins/saba.php)
- Rast: "notated here with its tonic on C and its ghammaz on G." — [MaqamWorld, Jins Rast](https://www.maqamworld.com/en/jins/rast.php)
- Sikah: "Jins Sikah is a 3-note jins ... notated here with its tonic on E [half-flat]", ghammaz G. — [MaqamWorld, Jins Sikah](https://www.maqamworld.com/en/jins/sikah.php)
- Starting notes of the basic ajnas: 'Ajam on B-flat (trichord), Bayati on D, Hijaz on D, Kurd on D, Nahawand on C, Nikriz on C, Rast on C, Saba on D, Sikah on E (half-flat; trichord). — [Wikipedia, Arabic maqam](https://en.wikipedia.org/wiki/Arabic_maqam)
- An Arabic tilawa teacher gives Rast's first degree (القرار) as the note Do (C), "the resting point by which the maqam is known." — [al-Musawi, دروس في فن التلاوة وعلم المقامات (al-Kafeel forum)](https://forums.alkafeel.net/node/21929)
- In the Arab tone system, Yakah (يكاه) is "the lowest tone, determined by the singer's lowest pitch", and Nawa (نوا) is the next octave up. In other words, absolute pitch is set relative to the voice. — [Wikipedia, Arab tone system](https://en.wikipedia.org/wiki/Arab_tone_system)
- The U. Alberta CCE presentation is described as "close to that of Egypt's conservatories". — [U. Alberta CCE wiki, Introducing maqamat](https://www.artsrn.ualberta.ca/ccewiki/index.php/Introducing_maqamat)

### Inferences
- Tonic map in Western notation: Bayati D, Saba D, Hijaz D, Kurd D, Rast C, Nahawand C, Sikah E-half-flat, Ajam B-flat. All of these are the standard notational tonics in the sources above.
- For the app, store each maqam as cents relative to the tonic, plus a user-adjustable tonic frequency, using f = f_tonic × 2^(cents/1200). Western 12-TET references at A4 = 440 Hz: D4 ≈ 293.66 Hz, C4 ≈ 261.63 Hz, B-flat3 ≈ 233.08 Hz. A transposable tonic is needed because reciters choose the pitch that fits their voice (see the Yakah definition above).

### Gaps
- **Arabic note-name table (أسماء النغمات), provisional and not verified in any fetched source this session.** The standard Egyptian nomenclature is given below from background knowledge and should be checked against an Arabic theory text (for example a conservatory textbook or Arabic Wikipedia) before shipping:
  - Main ("diatonic") degrees, G3 to G5: يكاه Yakah G · عشيران ʿUshayran A · عراق ʿIraq B-half-flat · رست Rast C · دوكاه Dukah D · سيكاه Sikah E-half-flat · جهاركاه Jaharkah F · نوا Nawa G · حسيني Husayni A · أوج Awj B-half-flat · كردان Kardan C · محير Muhayyar D · بزرك Buzurk E-half-flat · ماهوران Mahuran F · رمل توتي Ramal Tuti G.
  - Chromatic "in-between" names: قرار حصار G-sharp/A-flat (low) · عجم عشيران B-flat (low) · كوشت B natural (low) · زيركولاه C-sharp/D-flat · كرد Kurd E-flat · بوسليك Busalik E natural · حجاز Hijaz F-sharp (in 24-TET notation also used for Saba's G-flat) · حصار Hisar G-sharp/A-flat · عجم ʿAjam B-flat · ماهور Mahur B natural · شهناز Shahnaz C-sharp/D-flat (upper) · سنبلة Sunbula E-flat (upper).
  - Uncertain: the name used for Saba's 4th degree (G-flat). Some books call it حجاز and some use a separate name. I found no source.
- No fetched source gave the Arabic note names (Wikipedia "Arab tone system" names only Yakah, Nawa and Tuti).

---

## Q2. Full one-octave scales, ascending and descending, with intervals (24-TET units and cents)

### Takeaway
All eight scales can be built from the jins combinations MaqamWorld gives. Rast changes its 7th degree on the way down (B-half-flat becomes B-flat, i.e. Nahawand on G). Nahawand alternates B natural (Hijaz on G) and B-flat (Kurd on G). Saba does not repeat at the octave. Its upper part (Ajam or Nikriz on the 6th degree) does not reproduce the lower jins an octave higher, and with Nikriz the 8th degree is D-flat. The 24-TET step patterns below are derived.

### Cited Findings
- **Bayati:** "D, E half-flat, F, G, A, B flat, C". Formed of jins Bayati on D (D, E-half-flat, F, G), then either jins Nahawand on G (G, A, B-flat) or jins Rast on G (G, A, B-half-flat, C, D). — [Wikipedia, Bayati (maqam)](https://en.wikipedia.org/wiki/Bayati_(maqam)) (it cites MaqamWorld); also [MaqamWorld, Maqam Bayati](https://www.maqamworld.com/en/maqam/bayati.php): "either Jins Nahawand or Jins Rast on the 4th degree."
- **Saba:** starts with Jins Saba on the tonic, "overlapped by" Jins Hijaz on the 3rd degree, "followed by either Jins 'Ajam or Jins Nikriz on the 6th degree." Saba is "not part of a maqam family." — [MaqamWorld, Maqam Saba](https://www.maqamworld.com/en/maqam/saba.php)
- Saba's first four notes are D, E-half-flat, F, G-flat. "the first three steps above the tonic of Saba are all rather small". The 4th is "noticeably less than a perfect fourth above the tonic." With Nikriz on the 6th, the overall 8th and 9th degrees do not form perfect octaves with the lower pitches. — [Wikipedia, Arabic maqam](https://en.wikipedia.org/wiki/Arabic_maqam); [Wikipedia, Saba (maqam)](https://en.wikipedia.org/wiki/Saba_(maqam))
- Abu Shumays notes in general that "numerous other maqamat in practice do not display octave equivalence" (fn. 4). — [Abu Shumays, "Maqam Analysis: A Primer" (Music Theory Spectrum 2013), p. 235](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf)
- **Hijaz:** Jins Hijaz on the tonic (D), "followed by either Jins Nahawand or Jins Rast on the 4th degree." — [MaqamWorld, Maqam Hijaz](https://www.maqamworld.com/en/maqam/hijaz.php)
- **Nahawand:** Jins Nahawand on the tonic, then "Jins Hijaz or Jins Kurd on the 5th degree." Farahfaza is Nahawand transposed to G. — [MaqamWorld, Maqam Nahawand](https://www.maqamworld.com/en/maqam/nahawand.php)
- **Rast:** Jins Rast on the tonic, then on the 5th degree either "Jins Upper Rast" (whose tonic is the 8th degree) or Jins Nahawand. — [MaqamWorld, Maqam Rast](https://www.maqamworld.com/en/maqam/rast.php). Abu Shumays gives a Rast scale on G as "G, A, B-half-flat, C, D, E-natural, F-half-sharp, G" (p. 239) and notes that "the B-flat of m. 3 leads to Jins Nahawand on G" (in Rast on C), which is the descending B-flat behaviour. — [Abu Shumays 2013, pp. 239–240](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf)
- **Sikah:** Jins Sikah on the tonic, "Jins Upper Rast on the 3rd degree, with its tonic on the 6th degree," and Jins Rast on the 6th degree as a "secondary ghammaz." — [MaqamWorld, Maqam Sikah](https://www.maqamworld.com/en/maqam/sikah.php). Jins Sikah is the first jins of Maqam Sikah, Huzam, 'Iraq and Bastanikar. — [MaqamWorld, Jins Sikah](https://www.maqamworld.com/en/jins/sikah.php)
- **Ajam ("Egyptian 'Ajam"):** root Jins 'Ajam on the tonic, then either "Jins Upper 'Ajam on the 5th degree, with its tonic up on the 8th degree," or Jins Nahawand on the 5th degree. — [MaqamWorld, Maqam 'Ajam](https://www.maqamworld.com/en/maqam/ajam.php)
- **Kurd:** "Its scale starts with the root Jins Kurd on the tonic," followed by Jins Nahawand on the 4th degree. — [MaqamWorld, Maqam Kurd](https://www.maqamworld.com/en/maqam/kurd.php). Kurd jins = D, E-flat, F, G. — [U. Alberta CCE wiki](https://www.artsrn.ualberta.ca/ccewiki/index.php/Introducing_maqamat)
- The quarter tone (50 c) is never itself a melodic step. Steps are the semitone, the tone, 1.5 tones and 3/4 tone. — [U. Alberta CCE wiki](https://www.artsrn.ualberta.ca/ccewiki/index.php/Introducing_maqamat); Touma 1996 p. 23 via [Wikipedia, Arab tone system](https://en.wikipedia.org/wiki/Arab_tone_system)
- In Arab practice "24edo" is "the typical tuning", and Bayati's step pattern is 4433442 (a rotation of the D-based 3-3-4-4-2-4-4). — [Xenharmonic wiki, Bayati](https://en.xen.wiki/w/Bayati)

### Inferences — per-maqam data blocks (24-TET, derived)
Format: degree, Arabic name (provisional names per Q1 Gaps), Western name, cents from tonic. Steps are in quarter-tone units (q). 1 q = 50 c.

**1. Bayati بياتي, tonic D دوكاه**
- Ascending, common form (Nahawand on G): D دوكاه 0 · E-half-flat سيكاه 150 · F جهاركاه 300 · G نوا 500 · A حسيني 700 · B-flat عجم 800 · C كردان 1000 · D محير 1200
  - Steps: 3-3-4-4-2-4-4 q = 150-150-200-200-100-200-200 c
- Alternative upper jins, Rast on G: … G 500 · A 700 · B-half-flat أوج 850 · C 1000 · D 1200
  - Steps: 3-3-4-4-3-3-4 q
- Descending: normally the same as ascending with B-flat. Abu Shumays describes Ajam on the 6th degree (B-flat) "leading down to Nahawand on the 4th scale degree." A B-half-flat (Rast on G) colour appears in ascending/Muhayyar contexts (see Q5).

**2. Saba صبا, tonic D دوكاه**
- Lower part: D 0 · E-half-flat 150 · F 300 · G-flat 400 · A 700 · B-flat 800 · C 1000
  - Steps: 3-3-2-6-2-4 q
  - Hijaz on F (F G-flat A B-flat) overlaps the Saba jins.
- Upper option (a), Nikriz on B-flat (B-flat C D-flat E F): … B-flat 800 · C 1000 · D-flat 1100 · E 1400 · F 1500
  - The "octave" note is D-flat (1100 c, i.e. 100 c short of 1200).
  - The 9th is E natural, not E-half-flat.
- Upper option (b), 'Ajam on B-flat: … B-flat 800 · C 1000 · D 1200
  - Here the 8th degree is the real octave, but Jins Saba still does not recur above it.
- Practical-intonation alternative for the lower jins (sourced in Q3): about 160 + 140 + 95 c, so the 4th sits at about 395 c (order of the two neutral steps unconfirmed).
- No separate descending form was found. Phrases resolve downward to the tonic (Q5).

**3. Hijaz حجاز, tonic D دوكاه**
- Common form (Nahawand on G): D 0 · E-flat كرد 100 · F-sharp حجاز 400 · G نوا 500 · A حسيني 700 · B-flat عجم 800 · C كردان 1000 · D 1200
  - Steps: 2-6-2-4-2-4-4 q
- Alternative (Rast on G): … A 700 · B-half-flat 850 · C 1000 · D 1200
  - Steps: 2-6-2-4-3-3-4 q
- No source assigned one form to ascending and the other to descending (Gap).

**4. Nahawand نهاوند, tonic C رست**
- Hijaz on G form: C 0 · D دوكاه 200 · E-flat كرد 300 · F جهاركاه 500 · G نوا 700 · A-flat حصار 800 · B ماهور 1100 · C كردان 1200
  - Steps: 4-2-4-4-2-6-2 q
  - This is the Western "harmonic minor" shape.
- Kurd on G form: … A-flat 800 · B-flat عجم 1000 · C 1200
  - Steps: 4-2-4-4-2-4-4 q
  - This is the "natural minor" shape.
- The usual teaching is B natural going up and B-flat coming down. That is the general pattern, but MaqamWorld only says "either" (Gap).

**5. Rast رست, tonic C رست**
- Ascending: C 0 · D دوكاه 200 · E-half-flat سيكاه 350 · F جهاركاه 500 · G نوا 700 · A حسيني 900 · B-half-flat أوج 1050 · C كردان 1200
  - Steps: 4-3-3-4-4-3-3 q
- Descending (Nahawand on G): C 1200 · B-flat عجم 1000 · A 900 · G 700 · F 500 · E-half-flat 350 · D 200 · C 0
  - Steps going down: 4-2-4-4-3-3-4 q

**6. Sikah سيكاه, tonic E-half-flat سيكاه**
- Scale: E-half-flat 0 · F جهاركاه 150 · G نوا 350 · A حسيني 550 · B-half-flat أوج 700 · C كردان 850 · D محير 1050 · E-half-flat بزرك 1200
  - Steps: 3-4-4-3-3-4-3 q = 150-200-200-150-150-200-150 c
  - G is the ghammaz. C (6th degree) is the secondary ghammaz (Rast on C).
- No separate descending form was found.
- Family member to know for tilawa: **Huzam هزام**, Sikah with Hijaz on G: E-half-flat F G A-flat B C … This is from MaqamWorld's list of Sikah-family maqamat. Its upper-jins details were not fetched (Gap).

**7. 'Ajam عجم, tonic B-flat عجم عشيران**
- Ascending: B-flat 0 · C رست 200 · D دوكاه 400 · E-flat كرد 500 · F جهاركاه 700 · G نوا 900 · A حسيني 1100 · B-flat عجم 1200
  - Steps: 4-4-2-4-4-4-2 q
  - This is the Western major-scale shape.
- Nahawand-on-F variant: … G 900 · A-flat 1000 · B-flat 1200
  - The 7th is lowered.
- Jaharkah relation: see Q4/Q5. Maqam Jiharkah is a separate 'Ajam-family maqam on F جهاركاه. It is not just 'Ajam transposed, because its 3rd is lowered (Q3).

**8. Kurd كرد, tonic D دوكاه**
- Scale: D 0 · E-flat كرد 100 · F جهاركاه 300 · G نوا 500 · A حسيني 700 · B-flat عجم 800 · C كردان 1000 · D محير 1200
  - Steps: 2-4-4-4-2-4-4 q
  - This is the Phrygian shape.
- No separate descending form was found.

### Gaps
- No source fetched this session gave explicit ascending vs descending rules for Hijaz, Nahawand, Sikah or Kurd. The MaqamWorld pages give the scales only as images, and the text says "either X or Y."
- The exact notes of Jins 'Ajam above B-flat in Saba option (b) (is it a trichord B-flat C D, or does it continue to E-flat?) were not confirmed. Wikipedia lists 'Ajam as a trichord.
- Huzam's and Jiharkah's full scales were not fetched.

---

## Q3. Practical intonation vs 24-TET (Egyptian / Levantine performers and qurra)

### Takeaway
Specialist sources agree that the "half-flat" notes are not fixed at 50-cent positions. They vary by maqam, by melodic direction and context, and by region (Syria is higher than Egypt), and they have drifted over the 20th century. Almost no published cents values exist for Arabic (as opposed to Turkish) practice. The only concrete Arabic figures found are about 160/140/95 c for Jins Saba (Wikipedia), plus historical ratios. No study measuring intonation in Quran recitation specifically was found. Practical approach: use 24-TET as the default and expose a per-maqam "practical" offset only where a source supports one.

### Cited Findings
- "'E-half-flat' is a note roughly halfway between E-flat and E-natural" … "This does not mean that I am claiming that Arabic music uses an equal-tempered 24-tone schema" … "the intonation of the so-called 'quarter-tones' differs from scale to scale, being higher in some scales than in others" … "the apparently 'normal' notes (E-flat, F-sharp) also differ in intonation from scale to scale" … "the precise intonation of the notes so represented must be learned by ear." — [Abu Shumays 2013, p. 236](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf)
- Abu Shumays finds "at least 12 notes between my lowest e-flat and my highest e-natural" in his (Egyptian-trained) practice: "low-e-flat in Bayati on G, e-flat in Nahawand on C, e-flat in Kurd on D, e-flat in Hijaz on D, e-half-flat in Saba on D, e-half-flat in Bayati on D, e-half-flat in Rast on C, e-half-flat in Sikah on e-half-flat, e-half-flat in Sikah Beladi on C, low-e-natural in Jiharkah on C, e-natural in Hijaz on C, e-natural in Ajam on C". **The text does not say this list is ordered by pitch**, although it starts at the "lowest" and ends at the "highest". — [Abu Shumays, "The Fuzzy Boundaries of Intonation in Maqam" (SEM 2009)](https://maqamlessons.com/analysis/media/FuzzyBoundaries_MaqamIntonation2009.pdf)
- Regional differences: "some of those same notes are tuned higher in Syria than in Egypt, in particular the notes identified as e-half-flat". The Syrian Rast E-half-flat is "slightly higher than the E-half-flat in maqam rast as played in Egypt". Syrian teachers told him his microtones were "too low", while Egyptians found Syrian intonation "too high". — [Abu Shumays 2009](https://maqamlessons.com/analysis/media/FuzzyBoundaries_MaqamIntonation2009.pdf)
- Turkey vs Egypt: in Turkish Rast the third, "which in an Egyptian maqam rast is a quarter-flat, has been raised almost to natural". The Rast neutral third "differs among the Egyptians, the Syrians, the Iraqis, and the Turks". It "has shifted within Egypt itself over the course of the twentieth century", coming down from a more Turkish-sounding intonation in the early 1900s. — [Abu Shumays 2009](https://maqamlessons.com/analysis/media/FuzzyBoundaries_MaqamIntonation2009.pdf)
- Citing Scott Marcus: many, though not all, Egyptian musicians "use slightly different intonations for their microtones depending on the maqam in which they occur." — [Abu Shumays 2009](https://maqamlessons.com/analysis/media/FuzzyBoundaries_MaqamIntonation2009.pdf) (secondary citation; Marcus's original was not fetched)
- Cairo Congress 1932: theorists tuned a qanun to 24 equal divisions. Musicians found it out of tune and retuned it, and "the theorists at the conference accepted this fact as a disproof of the 24-equal-divisions hypothesis." — [Abu Shumays 2009](https://maqamlessons.com/analysis/media/FuzzyBoundaries_MaqamIntonation2009.pdf)
- Historical ratio: Zalzal (8th century) proposed a neutral third of 27/22, with 11/9 as its complement within the fifth. — [Abu Shumays 2009](https://maqamlessons.com/analysis/media/FuzzyBoundaries_MaqamIntonation2009.pdf)
- Abu Shumays rejects every equal-division schema (24, 17, 22, 53/54): "an equal-divisions schema doesn't make sense as the explanation for intonation in an oral tradition". Practising musicians think in "three broad categories ... flat, half-flat, and natural". — [Abu Shumays 2009](https://maqamlessons.com/analysis/media/FuzzyBoundaries_MaqamIntonation2009.pdf)
- "in practice musicians don't play the 'microtones' at exactly the 50 cent mark". They vary a microtone by maqam and melodic context. — [U. Alberta CCE wiki](https://www.artsrn.ualberta.ca/ccewiki/index.php/Introducing_maqamat) (an independent source)
- Touma: the "three-quarter tone or neutral second should be considered the characteristic interval". As of 1996, performance practice "has not been investigated using electronic measurements" (Touma 1996, p. 18). — [Wikipedia, Arab tone system](https://en.wikipedia.org/wiki/Arab_tone_system)
- **Saba, the only concrete Arabic cents found:** Jins Saba D, E-half-flat, F, G-flat consists of two medium seconds of about 160 c and about 140 c, then a minor second of about 95 c. "The exact intonation of every maqam changes with the historical period, as well as the geographical region." — [Wikipedia, Arabic maqam](https://en.wikipedia.org/wiki/Arabic_maqam). The order of 160 vs 140 is not clear from the fetched text.
- Hijaz: the augmented 2nd is usually played smaller than notated, by "raising the 2nd a little and lowering the 3rd a little". No cents were given. — [MaqamWorld, Jins Hijaz](https://www.maqamworld.com/en/jins/hijaz.php)
- Turkish practice, for contrast only: the Beyati quarter tone is "played slightly less flat than the 'darker' Ussak tone". "Quartertone intervals are not fixed" and tend to be less flat in ascending phrases. In Turkish Saba the 4th (Hicaz) is "played somewhat sharper than notated". — [Wikipedia, Bayati (maqam)](https://en.wikipedia.org/wiki/Bayati_(maqam)); [Wikipedia, Saba (maqam)](https://en.wikipedia.org/wiki/Saba_(maqam))
- The one recent measurement study: Al-Derbi & Al Matani (2026), a single qanun player recorded three times per tone, analysed in Praat. They found that "Râst, Bayâtî, Sîkâh, and Hijâz contain substantial deviations from equal-tempered reference points", while "ʿAjam and Nahawand align more closely". Their comparison is against **12-TET**, not 24-TET. The numbers are in the full PDF, which I did not get. — [Rast Musicology Journal 14(2), 2026, DOI 10.12975/rastmd.20261425](https://dergipark.org.tr/en/pub/rastmd/article/1932527)
- Ableton's Live tuning library has Arabic maqam tunings "developed by Sami Abu Shumays" (Bayati 1/2, Hijaz 1–3, Rast 1–6, Saba, Jiharkah, plus 24-EDO versions). The cents were not readable (JavaScript embed). — [Ableton Tuning, Bayati 1](https://tuning.ableton.com/arabic-maqam/bayati-1)

### Inferences
- Zalzal's ratios in cents (derived): 27/22 ≈ 354.5 c and 11/9 ≈ 347.4 c. Both are within about 5 c of the 24-TET neutral third (350 c). So for Rast's 3rd, 24-TET is a defensible Egyptian default.
- Saba lower jins, practical option (derived from the Wikipedia figures): D 0, E-half-flat about 160 (or about 140), F about 300, G-flat about 395. That is close to 24-TET (0/150/300/400), with the 4th about 5 c lower. The notion of a "lowered 4th" in Saba refers to the diminished 4th itself (about 400 c instead of a 500 c perfect 4th), not a big deviation from 24-TET.
- Taken as directions only, the relative trends in these sources are:
  - Syrian half-flats are higher than Egyptian ones.
  - The Turkish Rast 3rd is higher still.
  - Hijaz's augmented 2nd is narrower than 300 c (so the E-flat is raised and the F-sharp lowered).
  - Jiharkah's 3rd is a "low" natural.
  - For a beginner trainer, implement 24-TET as the canonical pitches, and optionally offer an "Egyptian practice" mode that only applies source-supported directional tweaks: a narrower Hijaz 2nd, a low Jiharkah 3rd, and the Saba ≈160/140/95 figures. Each tweak should be labelled approximate.

### Gaps
- No published cents values were found for Egyptian/Levantine Bayati, Rast, Sikah or Hijaz practice, and none at all for Quran recitation (the Malaysian QURANICA 2026 article fetched measures loudness and duration, not pitch: [link](https://mojes.um.edu.my/index.php/quranica/article/download/72159/20144/202411)). Candidate primary sources to fetch: Scott Marcus, "The Interface between Theory and Practice: Intonation in Arab Music," *Asian Music* 24/2 (1993); Marcus's 1989 UCLA dissertation; the full Al-Derbi & Al Matani PDF; the 1932 Cairo Congress *Recueil des travaux*; the Ableton .ascl files (which hold Abu Shumays's cents).
- The pitch ordering of Abu Shumays's 12 E's is not explicit, so do not rely on it for "Saba < Bayati < Rast < Sikah" without confirmation.
- The order of Saba's 160/140 c steps is unconfirmed.

---

## Q4. Ajnas (أجناس), ghammaz (الغماز), and alternative upper ajnas

### Takeaway
Each maqam is a root jins on the tonic plus an upper jins on the ghammaz. The ghammaz is usually the 4th or 5th degree. The exceptions are Sikah (G = 3rd degree), Saba (3rd degree F or 6th degree B-flat), and Rast/'Ajam, whose upper jins "starts" on the 5th but is named from the octave.

### Cited Findings
- A jins is a set of consecutive notes ("gender" or "kind"), usually a tetrachord but sometimes a trichord or pentachord. The upper jins starts on the last note of the lower jins or the next one, and "the starting note of the upper jins is the dominant". — [Wikipedia, Arabic maqam](https://en.wikipedia.org/wiki/Arabic_maqam)
- Each maqam centres on a lower jins rooted at the tonic (which gives the maqam its name) and an upper jins rooted at the dominant. Related maqamat that share the lower jins form a family. — [U. Alberta CCE wiki](https://www.artsrn.ualberta.ca/ccewiki/index.php/Introducing_maqamat)
- Abu Shumays sizes ajnas (3, 4 or 5 notes) by the degree of the expected secondary tonic, and defines a jins as "a tonicization with a specific set of intervallic relationships both above and below the tonic". — [Abu Shumays 2013, pp. 237, 239](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf)
- Per maqam (MaqamWorld):
  - **Bayati:** Bayati on D, ghammaz G. Upper jins Nahawand or Rast on G. ([jins](https://www.maqamworld.com/en/jins/bayati.php), [maqam](https://www.maqamworld.com/en/maqam/bayati.php))
  - **Saba:** Saba on D, ghammaz F (3rd) or B-flat (6th). Hijaz on F overlaps. Upper jins 'Ajam or Nikriz on B-flat. ([jins](https://www.maqamworld.com/en/jins/saba.php), [maqam](https://www.maqamworld.com/en/maqam/saba.php))
  - **Hijaz:** Hijaz on D, ghammaz G. Upper jins Nahawand or Rast on G. ([jins](https://www.maqamworld.com/en/jins/hijaz.php), [maqam](https://www.maqamworld.com/en/maqam/hijaz.php))
  - **Nahawand:** Nahawand on C. Upper jins Hijaz or Kurd on G (5th). ([maqam](https://www.maqamworld.com/en/maqam/nahawand.php)) Abu Shumays: Nahawand's "most important secondary tonic occurs on the 5th rather than the 4th scale degree" ([2013, p. 237](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf)).
  - **Rast:** Rast on C, ghammaz G. Upper jins Upper Rast (tonic on 8th) or Nahawand on G. ([jins](https://www.maqamworld.com/en/jins/rast.php), [maqam](https://www.maqamworld.com/en/maqam/rast.php))
  - **Sikah:** Sikah trichord on E-half-flat, ghammaz G. Upper Rast on the 3rd degree. Rast on C (6th) is the secondary ghammaz. ([jins](https://www.maqamworld.com/en/jins/sikah.php), [maqam](https://www.maqamworld.com/en/maqam/sikah.php))
  - **'Ajam:** 'Ajam on B-flat. Upper jins Upper 'Ajam (tonic on 8th) or Nahawand on F. ([maqam](https://www.maqamworld.com/en/maqam/ajam.php))
  - **Kurd:** Kurd on D. Upper jins Nahawand on G (4th). ([maqam](https://www.maqamworld.com/en/maqam/kurd.php))
- Family relations useful for tilawa:
  - Bayati family: Bayati Shuri, Husayni, Bayatayn, Nahfat, Husayni 'Ushayran.
  - Hijaz family: Hijazkar, Shadd 'Araban, Shahnaz, Suzidil, Zanjaran.
  - Sikah family: Huzam, 'Iraq, Musta'ar, Rahat al-Arwah, Sikah Baladi.
  - 'Ajam family: **Jiharkah**, Shawq Afza, 'Ajam 'Ushayran.
  - Nahawand family: Farahfaza, Nahawand Murassa', 'Ushaq Masri, Sultani Yakah.
  - Kurd family: Hijazkar Kurd, Lami.
  - Saba family: Saba Zamzam.
  - — [Wikipedia, Arabic maqam](https://en.wikipedia.org/wiki/Arabic_maqam)
- Bayati Shuri differs from Bayati only in its upper jins, which is converted to Hijaz. — [U. Alberta CCE wiki](https://www.artsrn.ualberta.ca/ccewiki/index.php/Introducing_maqamat)
- 'Ajam 'Ushayran "has its principal secondary tonics on its 3rd and 6th scale degrees", unlike 'Ajam, whose main secondary tonic is the 5th. — [Abu Shumays 2013, p. 249 fn. 35](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf)

### Inferences
- **'Ajam vs Jaharkah:** both sit in the 'Ajam family (Wikipedia, MaqamWorld index). Jiharkah is centred on F (جهاركاه) and, per Abu Shumays's list, has a characteristically "low" 3rd. So a trainer should not model Jaharkah simply as 'Ajam transposed to F unless it explicitly chooses the simplified tilawa-teacher view (see Q7). The tilawa teacher al-Musawi lists جهاركا as a "branch" (فرع) without naming its parent.
- Ghammaz in Arabic note names (provisional names): Bayati, Hijaz and Kurd → نوا (G). Rast → نوا (G). Nahawand → نوا (G, 5th). Sikah → نوا (G, 3rd degree). Saba → جهاركاه (F) or عجم (B-flat). 'Ajam on B-flat → جهاركاه (F, 5th).

### Gaps
- The full scale and upper jins of Maqam Jiharkah (on F) were not fetched. Neither was the exact size of its "low" 3rd.

---

## Q5. Characteristic melodic path (السير), emphasized notes, resolution, modulations

### Takeaway
Detailed sayr descriptions in English sources are sparse and mostly from Abu Shumays. Most maqamat begin low and centre on the root jins, explore the ghammaz, and resolve back down to the tonic. Typical moves:
- **Bayati:** Rast or Hijaz on the 4th, 'Ajam on the 6th falling to Nahawand on the 4th.
- **Rast:** Nahawand, Hijaz, Bayati or Saba on the 5th, and Sikah on the 3rd.
- **Saba:** emphasis on the 3rd, with modulation from the 6th.
- **Nahawand:** secondary tonic on the 5th.

I found no source documenting the specific modulation paths of Egyptian qurra.

### Cited Findings
- Sayr is the "melodic pathway", a "series of tonal milestones". Each maqam has opening and closing formulas, points of repose and tension, and ascending vs descending forms. Three modulation types: changing the lower jins (keeping the tonic and dominant), changing the upper jins, or moving the tonic to the root of the upper jins. — [U. Alberta CCE wiki](https://www.artsrn.ualberta.ca/ccewiki/index.php/Introducing_maqamat)
- **Bayati:**
  - Maqam Bayati "makes very common use of Jins Rast on the 4th scale degree" (p. 237 fn. 11).
  - Ajam on the flat 6th, "leading down to Nahawand on the 4th scale degree" (p. 248).
  - Bayati Shuri opens with "Jins Hijaz on the 4th scale degree" (p. 244).
  - Root Bayati often appears "only in a cadential motion" (p. 245).
  - Jins Bayati "has the greatest number of connections" (p. 248).
  - — [Abu Shumays 2013](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf)
- **Muhayyar** (a Bayati variant) starts its sayr on the octave note (محير), often uses Jins Rast on the 4th to ascend, emphasizes Jins Bayati on the octave, then descends through the usual Bayati ajnas. — [MaqamWorld, Maqam Bayati](https://www.maqamworld.com/en/maqam/bayati.php)
- **Rast:**
  - Starts on Jins Rast, then Nahawand on G and Hijaz on G.
  - Common emphases: "Jins Bayati on the 5th scale degree, Jins Saba on the 5th scale degree, and Jins Sikah on the 3rd scale degree" (p. 243).
  - Musicians "move almost instinctually to ajnas such as Hijaz and Bayati on the 5th scale degree" (p. 245).
  - — [Abu Shumays 2013](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf)
- **Saba:**
  - "the most prominent secondary tonal center for actual modulation is the 6th scale degree" (p. 248 fn. 33). — [Abu Shumays 2013](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf)
  - Pitch 3 is the secondary centre of melodic emphasis, and pitch 6 is the pivot for modulating to other ajnas. Pieces "usually end by resolving down to the Saba tonic". Saba "often replaces" Jins Bayati "as a colorful alteration". — [Wikipedia, Saba (maqam)](https://en.wikipedia.org/wiki/Saba_(maqam))
- **Hijaz:** "its most common modulations occur on its 4th scale degree". When secondary, it "tonicizes the 5th scale degree above the root". — [Abu Shumays 2013, p. 246](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf)
- **Nahawand:** the secondary tonic is on the 5th (p. 237). It uses "the raising of the minor third to a major third as a leading tone to the 4th scale degree" (p. 244 fn. 23). — [Abu Shumays 2013](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf)
- **Sikah:** secondary Rast has "a prominent place in Maqam Sikah". — [Abu Shumays 2013, p. 241](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf). Rast on C (6th) is the secondary ghammaz. — [MaqamWorld, Maqam Sikah](https://www.maqamworld.com/en/maqam/sikah.php)
- **'Ajam:** the main secondary tonic is the 5th, but 'Ajam 'Ushayran uses the 3rd and 6th. — [Abu Shumays 2013, p. 249](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf)
- **Kurd:** 'Ajam and Nahawand relate "as the 4th and 6th scale degrees of both Maqam Bayati and Maqam Kurd". — [Abu Shumays 2013, p. 249 fn. 31](https://music.arts.uci.edu/abauer/6.2/readings/Maqam_analysis.pdf)
- Tilawa practice (an Arabic source): Bayati "يُبدأ به القراءة ويُختم به", i.e. recitation begins and ends in Bayati. — [al-Musawi, al-Kafeel forum](https://forums.alkafeel.net/node/21929)
- The Iraqi (Baghdadi) tilawa school uses a different, Iraqi-maqam structure: تحرير (opening), قطع وأوصال, جلسة, ميانات (high section), تسليم (return). Egyptian recitation is described as "easier and more widespread". This is out of scope, but relevant if the app ever covers Iraqi style. — [Ali Najm Abdullah, مجلة فنون جميلة 2025 (Univ. of Basra)](https://iasj.rdd.edu.iq/journals/uploads/2025/05/27/c9026e1d3e94ad7fbf6dfabafbc4b48c.pdf)

### Inferences
- Beginner-friendly sayr model per maqam (synthesized from the above; the qurra specifics are unverified):
  - **Bayati:** start on or near D, move inside D–G, lean on G (نوا), optionally rise to D' via Rast on G (B-half-flat) or touch Hijaz on G, and descend through B-flat to settle on D.
  - **Rast:** move inside C–G, lean on G, colour the 5th with Bayati, Hijaz or Saba on G, use B-flat on the way down, and settle on C.
  - **Saba:** circle D–F, emphasize F (3rd), touch G-flat as a sigh-like tension, open up to A/B-flat (Hijaz on F), modulate from B-flat, and end by falling to D.
  - **Sikah:** start on the E-half-flat tonic, press on G (ghammaz), open up to C (Rast on the 6th), and return to E-half-flat.
- Typical qurra modulation chains, such as Bayati → Saba → Hijaz → Rast/Nahawand → Bayati, are widely taught but **unsourced here**. Do not present them as documented.

### Gaps
- No source fetched this session documented the modulation paths or phrase openings used by named Egyptian qurra (e.g. Mustafa Ismail, Abdul Basit, al-Minshawi). Candidates: Kristina Nelson, *The Art of Reciting the Qur'an* (1985); Michael Frishkopf's work on Egyptian recitation; Arabic tilawa-maqam books.
- No MaqamWorld text was found on the sayr of Hijaz, Nahawand, Kurd or 'Ajam, beyond the scale descriptions.

---

## Q6. Traditional emotional character / usage in recitation (traditional description, not fact)

### Takeaway
Arabic tilawa sources attach conventional moods and verse-themes to each maqam. These are teaching conventions, not empirical findings. The descriptions disagree in coverage, and some maqamat (Sikah, 'Ajam, Kurd) get almost no description.

### Cited Findings
- **Bayati:**
  - Al-Musawi: "سهل ممتنع", calm, characterised by khushu' (خشوع). Recitation starts and ends with it. Called "أم النغمات" for its range and many branches. Used for general themes such as Hajj, prayer, fasting and jihad. — [al-Musawi, al-Kafeel forum](https://forums.alkafeel.net/node/21929)
  - Mawdoo3: evokes khushu' and reflection. — [Mawdoo3](https://mawdoo3.com/تعريف_المقامات_القرآنية)
  - Bayati is "the favored maqam for the adhan in Medina". — [Wikipedia, Bayati (maqam)](https://en.wikipedia.org/wiki/Bayati_(maqam))
- **Saba:**
  - Al-Musawi: Eastern and emotional, carrying sadness and complaint (الحزن والشكوى). Suits verses on the Day of Judgment, punishment, and elegies. Said to have been called "بكاء الرجال" in the Abbasid era (an unverified historical claim). — [al-Kafeel](https://forums.alkafeel.net/node/21929)
  - Mawdoo3: "a light breeze", spirituality and emotion. — [Mawdoo3](https://mawdoo3.com/تعريف_المقامات_القرآنية)
  - Wikipedia: "often associated with troubled, distressed, or yearning emotions". — [Wikipedia, Saba (maqam)](https://en.wikipedia.org/wiki/Saba_(maqam))
- **Rast:**
  - Mawdoo3: a Persian word meaning "straightness" (استقامة). Used mostly for legislative (تشريعي) or narrative (قصصي) verses. — [Mawdoo3](https://mawdoo3.com/تعريف_المقامات_القرآنية)
  - Al-Musawi: you should not use Rast for a lament (لا يُلحَّن رثاء بمقام الرست). — [al-Kafeel](https://forums.alkafeel.net/node/21929)
- **Nahawand:**
  - Mawdoo3: named after the Iranian city of Nahavand. Delicacy and sweetness (الرقة والعذوبة). — [Mawdoo3](https://mawdoo3.com/تعريف_المقامات_القرآنية)
  - Al-Musawi gives the same city origin. — [al-Kafeel](https://forums.alkafeel.net/node/21929)
- **Sikah:** Mawdoo3 says it is Persian, meaning "three stages", and is applied to slow reading. — [Mawdoo3](https://mawdoo3.com/تعريف_المقامات_القرآنية)
- **Hijaz:**
  - Mawdoo3: named after the Hijaz, and one of the most khushu'-inducing maqamat. — [Mawdoo3](https://mawdoo3.com/تعريف_المقامات_القرآنية)
  - Al-Musawi: the people of Hijaz's own known melody for Quran reading. — [al-Kafeel](https://forums.alkafeel.net/node/21929)
- **'Ajam and Kurd:** al-Musawi gives no character description, and Mawdoo3 does not list them. — [al-Kafeel](https://forums.alkafeel.net/node/21929); [Mawdoo3](https://mawdoo3.com/تعريف_المقامات_القرآنية)

### Inferences
- The app should label all of these "وصف تقليدي / traditional description". Associations differ between teachers: for example, Mawdoo3 reads Sikah's name as "three stages", while the music-theory sources treat "Sikah" as the note name for E-half-flat (the 3rd degree from Rast). That is consistent with the Persian "se-gah" = "third place", although no fetched source said this explicitly.

### Gaps
- I found no reliable traditional description of 'Ajam/Jaharkah or Kurd in tilawa in the fetched sources.
- Etymologies (e.g. Sikah = "third place") are not confirmed by a fetched source.

---

## Q7. Mnemonic orderings and whether Kurd counts as "main"

### Takeaway
The standard mnemonic is **«صُنِع بسحر»**, which encodes 7 maqamat: صبا، نهاوند، عجم، بيات، سيكاه، حجاز، رست. Kurd is **not** in it. Tilawa teachers treat Kurd (and Jaharkah) as branches (فروع). Sources disagree on the core count: 7 in al-Musawi, 6 in Mawdoo3 (no 'Ajam). The user's set of 8 (with Kurd) reflects a broader teaching convention I could not source.

### Cited Findings
- «صنع بسحر»: ص = الصبا، ن = النهاوند، ع = العجم، ب = البيات، س = السيكا، ح = الحجاز، ر = الرست. There is a disagreement over whether ن stands for النوى or النهاوند. "The majority view is that Nahawand is the main maqam". — [al-Musawi, دروس في فن التلاوة وعلم المقامات والنغم القرآنية (al-Kafeel forum)](https://forums.alkafeel.net/node/21929)
- The same author lists the branches (فروع) as including الجهاركا، الكرد، الشوري، النكريز "and others". Bayati's branches are اللامي، الحسيني، الشوري، محير، بيات النوا. — [al-Kafeel](https://forums.alkafeel.net/node/21929)
- Suggested learning order: Bayati → Rast → Sikah → Saba → 'Ajam → Nahawand → Hijaz. The author says this order need not be followed strictly, and the student may start with the maqam his ear likes. — [al-Kafeel](https://forums.alkafeel.net/node/21929)
- Prerequisites the same author stresses: mastering tajwid and makharij first. Then choose a reciter whose vocal range is close to the student's, imitate his tartil, then his tahqiq/mujawwad. — [al-Kafeel](https://forums.alkafeel.net/node/21929)
- Mawdoo3 lists **six** main maqamat (Bayati, Rast, Nahawand, Sikah, Saba, Hijaz), attributes the division to "people of music and singing", and gives no mnemonic, no 'Ajam and no Kurd. — [Mawdoo3](https://mawdoo3.com/تعريف_المقامات_القرآنية)
- In general Arab theory (not tilawa-specific), Kurd is a full family with its own root jins (Kurd family: Hijazkar Kurd, Lami). — [Wikipedia, Arabic maqam](https://en.wikipedia.org/wiki/Arabic_maqam); [MaqamWorld, Maqam Kurd](https://www.maqamworld.com/en/maqam/kurd.php)

### Inferences
- For the app: present «صنع بسحر» as the canonical 7, with Kurd as an 8th "commonly taught additional maqam" (فرع شائع). In MaqamWorld's general theory Kurd is a family head, but in the tilawa-teacher framing it is a فرع. Present 'Ajam and Jaharkah as one tilawa slot ("عجم/جهاركاه"), and note that Arabic theory separates them (Q4).
- A sequence such as Bayati → Rast → Sikah → Saba → 'Ajam → Nahawand → Hijaz → (Kurd), per al-Musawi, is a sourced beginner curriculum order.

### Gaps
- Variant mnemonics that add Kurd (e.g. «صنع بسحرك») could not be confirmed. A search returned nothing relevant, so treat them as unverified.
- Only two Arabic tilawa sources were actually read (al-Kafeel/al-Musawi, an Iraqi Shia forum lesson; Mawdoo3, a general site). Egyptian-school tilawa textbooks were not reached, so the "Egyptian school" view on 7 vs 8 is not independently confirmed.
- Note on the al-Kafeel source: it is a forum post, but it names its author and gives a structured lesson. It is moderately reliable for teaching conventions, not for music theory.
