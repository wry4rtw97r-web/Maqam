# الصوت البشري للنغمات — المصدر والرخصة

**ليس من تلاوة القرآن ولا مقتطعاً من آية.** الملف `singer_m_a.wav` تسجيلات مغنٍّ يمدّ حرف «آ» (aa) على نغمات ثابتة، ويستعمله التطبيق ليُسمع درجات المقام ونغمة القرار وانزلاق الإحماء بصوت إنسان.

## المصدر

- المجموعة: **The Berklee Sampling Archive** (كلية بيركلي للموسيقى، بوسطن)، ضمن مكتبة عيّنات الصوت التي أُهديت لمشروع OLPC عام ٢٠٠٨: http://wiki.laptop.org/go/Sound_samples
- أُخذت الملفات من مستودع **Tonejs/audio** على GitHub، مجلد `berklee/`، الإيداع `efd8296360f9526e379bfbe5c1698ff54d6a1d34`:

| الملف الأصلي | الطبقة المقيسة |
|---|---|
| `berklee/malevoice_aa_A3.mp3` | نحو ٢١٨ هرتز |
| `berklee/malevoice_aa_C#4.mp3` | نحو ٢٧٤ هرتز |
| `berklee/malevoice_aa_F4.mp3` | نحو ٣٤٥ هرتز |
| `berklee/malevoice_aa_Ab4.mp3` | نحو ٤١٣ هرتز |

- لم تُستعمل `malevoice_aa_A2` و`malevoice_aa_C3` (فيهما خشونة لا تصلح للنقل)، ولا ملفات `malevoices_*` (جماعة لا صوت منفرد).

## الرخصة

- **Creative Commons Attribution 3.0 (CC BY 3.0)**: https://creativecommons.org/licenses/by/3.0/
- ملف `berklee/README.md` في المستودع المذكور ينص على أنها «Files from the OLPC Berklee Sound Library» وأنها «Licensed under CC BY 3.0».
- وبيان كلية بيركلي عند الإهداء (college.berklee.edu/node/1030448) يذكر أن المكتبات أُتيحت لكل الموسيقيين برخصة المشاع الإبداعي «نَسب المصنَّف».
- سطر النسبة: «Voice samples from the Berklee Sampling Archive (Berklee College of Music), OLPC sound samples library, CC BY 3.0, via github.com/Tonejs/audio — modified».
- لا يعني ذلك أن كلية بيركلي أو أصحاب التسجيلات يقرّون هذا المشروع أو لهم صلة به.

## ما عُدّل

1. اقتُطع من كل تسجيل الجزء الثابت من المدّ فقط (حتى ثانيتين)، وحُوّل إلى ٢٢٠٥٠ هرتز، قناة واحدة، ١٦ بت.
2. سُوّي مستوى الصوت داخل كل مقطع (كي لا يعلو ويخفت في النغمة الطويلة)، وضُبطت القمة على −٣ ديسيبل، مع تلاشٍ ٨ م ث في الطرفين.
3. جُمعت المقاطع الأربعة في ملف واحد يفصل بينها ربع ثانية من الصمت الرقمي (التطبيق يقسّم الملف عند هذا الصمت).
4. داخل التطبيق تُنقل طبقة أقرب مقطع رقمياً (TD-PSOLA) إلى الدرجة المطلوبة مع بقاء طابع الصوت؛ فالدرجات المسموعة ليست غناء المغنّي الأصلي.

## إعادة البناء

```
# تحويل الأصول إلى wav في مجلد مستقل
ffmpeg -i malevoice_aa_A3.mp3 -ac 1 wav/malevoice_aa_A3.wav      # وهكذا للبقية
# قياس كل تسجيل (الطبقة، الثبات، المستوى)
python3 -I source/tools/voice/analyze.py wav
# بناء الملف
MAXLEN=2.0 FLAT=1 python3 -I source/tools/voice/build_bank.py wav voice/singer_m_a.wav \
  malevoice_aa_A3.wav "malevoice_aa_C#4.wav" malevoice_aa_F4.wav malevoice_aa_Ab4.wav
```

## قاعدة المشروع

لا تؤخذ نغمات السلالم والمقامات من مقاطع مقتطعة من تلاوة القرآن مطلقاً (قرار صاحب المشروع، ٣ ديسمبر ٢٠٢٦). أي صوت يُضاف هنا يجب أن يكون تسجيلاً بشرياً من غير القرآن وبرخصة تسمح بإعادة النشر.
