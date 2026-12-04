# صفحة من Quran.com (recitations/{id}/by_chapter/{ch} أو verses/by_chapter/{ch}?audio={id})
# ← [{key:"SSSAAA", url:"https://...", segs:[[رقم الكلمة من ١، بداية م ث، نهاية م ث], ...]}]
# ٨٫٣: المقطع في Quran.com رباعي [ترتيب المقطع، رقم الكلمة، بداية، نهاية]؛ رقم الكلمة هو الثالث من الآخر لا الأول
def pad3: tostring | ("000" + .)[-3:];
def full: if test("^https?://") then . elif startswith("//") then "https:" + . else "https://verses.quran.com/" + ltrimstr("/") end;
def key6: if (.verse_key | type) == "string" and (.verse_key | test("^[0-9]+:[0-9]+$"))
  then (.verse_key | split(":") | map(pad3) | add)
  else ((.url | capture("(?<k>[0-9]{6})\\.mp3") | .k) // null) end;
def segs: [ (if type == "array" then . else [] end)[]
    | select(type == "array" and length >= 3 and all(.[]; type == "number"))
    | [.[-3], .[-2], .[-1]] | map(floor)
    | select(.[0] >= 0 and .[1] >= 0 and .[2] > .[1]) ]
  | (if any(.[]; .[0] == 0) then map(.[0] += 1) else . end)
  | group_by(.[0]) | map([.[0][0], (map(.[1]) | min), (map(.[2]) | max)]) | sort_by(.[1]);
[ ((.audio_files // []) | if type == "array" then .[] else empty end),
  ((.verses // []) | if type == "array" then .[] else empty end | select(.audio | type == "object") | .audio + {verse_key: .verse_key}) ]
| map(select(type == "object" and (.url | type) == "string" and (.url | length) > 0))
| map({key: key6, url: (.url | full), segs: (.segments | segs)})
| map(select(.key != null))
