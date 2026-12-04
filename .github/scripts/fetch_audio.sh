#!/usr/bin/env bash
# يجلب تلاوات القرّاء إلى audio/{id}/{SSSAAA}.mp3 مع توقيتات الكلمات audio/{id}/segments_{SSS}.json
# المصدر المفضّل Quran.com (الصوت والتوقيتات من التسجيل نفسه)، وإلا everyayah (بلا توقيتات).
# مصدر كل قارئ يُحفظ في audio/{id}/SOURCE، فإن تغيّر استُبدلت ملفاته. التشغيل مرة ثانية لا يغيّر شيئاً.
# الاستعمال (من جذر المستودع): bash .github/scripts/fetch_audio.sh audio_manifest.txt
# للاختبار: QC_FIXTURES=مجلد (بدل الشبكة للـAPI)، QC_FAKE_DL=1 (يكتب الرابط بدل التنزيل)
set -u
MAN=${1:-audio_manifest.txt}
DIR=$(cd "$(dirname "$0")" && pwd)
API=${QC_API:-https://api.quran.com/api/v4}
ROOT=${QC_ROOT:-.}
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

get() {
  if [ -n "${QC_FIXTURES:-}" ]; then
    local f="$QC_FIXTURES/$(printf '%s' "${1#"$API"/}" | tr '/?&=' '____')"
    [ -f "$f" ] && cat "$f"
  else
    curl -fsSL --retry 3 --retry-delay 3 --max-time 60 -H 'Accept: application/json' "$1" < /dev/null
  fi
}
dl() { # url file
  if [ -n "${QC_FAKE_DL:-}" ]; then printf '%s' "$1" > "$2"
  else curl -fsSL --retry 3 --retry-delay 3 --max-time 120 -o "$2" "$1" < /dev/null; fi
}

apiok=1
if ! get "$API/resources/recitations?language=en" > "$WORK/recitations.json" || ! jq -e '.recitations | type == "array"' "$WORK/recitations.json" > /dev/null 2>&1; then
  apiok=0; echo "::warning::Quran.com recitations list unavailable; keeping current sources"
fi

ok=0; skip=0; fail=0
for id in $(awk '!/^#/ && NF >= 3 {print $1}' "$MAN" | sort -u); do
  folder=$(awk -v id="$id" '$1 == id {n = split($3, p, "/"); print p[n-1]; exit}' "$MAN")
  chapters=$(awk -v id="$id" '$1 == id {print substr($2, 1, 3)}' "$MAN" | sort -u)
  line=$(awk -F '\t' -v id="$id" '$1 == id' "$DIR/reciters.tsv" 2>/dev/null | head -1)
  rid=""; qcok=0
  if [ -n "$line" ] && [ "$apiok" = 1 ]; then
    name=$(printf '%s' "$line" | cut -f2); style=$(printf '%s' "$line" | cut -f3)
    rid=$(jq -r --arg name "$name" --arg style "$style" -f "$DIR/recitation_id.jq" "$WORK/recitations.json" 2>/dev/null)
  fi
  : > "$WORK/$id.urls"
  if [ -n "$rid" ]; then
    qcok=1; mkdir -p "$WORK/seg/$id"
    for ch in $chapters; do
      chn=$((10#$ch)); page=1; : > "$WORK/pages"
      while :; do
        if ! get "$API/recitations/$rid/by_chapter/$chn?per_page=50&page=$page" > "$WORK/p.json" || ! jq -e '.audio_files | type == "array"' "$WORK/p.json" > /dev/null 2>&1; then
          qcok=0; echo "::warning::Quran.com by_chapter $rid/$chn page $page failed"; break
        fi
        jq -c -f "$DIR/entries.jq" "$WORK/p.json" >> "$WORK/pages"
        next=$(jq -r '.pagination.next_page // empty' "$WORK/p.json")
        [ -z "$next" ] || [ "$next" = null ] || [ "$next" -le "$page" ] 2>/dev/null && break
        page=$next
      done
      [ "$qcok" = 1 ] || break
      jq -s -c 'add // []' "$WORK/pages" > "$WORK/all.json"
      # إن خلت الصفحات من التوقيتات: جرّب شكل verses/by_chapter?audio= (فيه audio.segments لكل آية)
      if [ "$(jq '[.[] | select(.segs | length > 0)] | length' "$WORK/all.json")" = 0 ] && \
         get "$API/verses/by_chapter/$chn?audio=$rid&per_page=50&words=false" > "$WORK/v.json" && \
         [ "$(jq -c -f "$DIR/entries.jq" "$WORK/v.json" 2>/dev/null | jq '[.[] | select(.segs | length > 0)] | length' 2>/dev/null)" -gt 0 ] 2>/dev/null; then
        jq -c -f "$DIR/entries.jq" "$WORK/v.json" > "$WORK/all.json"
      fi
      jq -r '.[] | "\(.key) \(.url)"' "$WORK/all.json" >> "$WORK/$id.urls"
      jq -S -c 'map(select(.segs | length > 0) | {(.key): .segs}) | add // {}' "$WORK/all.json" > "$WORK/seg/$id/segments_$ch.json"
    done
  fi
  cur=""
  if [ -f "$ROOT/audio/$id/SOURCE" ]; then cur=$(cat "$ROOT/audio/$id/SOURCE")
  elif ls "$ROOT/audio/$id"/*.mp3 > /dev/null 2>&1; then cur="everyayah:$folder"; fi
  if [ -n "$rid" ] && [ "$qcok" = 1 ]; then want="qurancom:$rid"
  elif [ "$apiok" = 0 ] || { [ -n "$rid" ] && [ "$qcok" = 0 ]; }; then
    # الـAPI لا يجيب الآن: لا نبدّل المصدر؛ ونجلب الناقص من everyayah فقط إن كان هو المصدر الحالي
    case "$cur" in qurancom:*) echo "::warning::$id: Quran.com unavailable, skipping"; continue ;; esac
    want="everyayah:$folder"
  else want="everyayah:$folder"; fi
  mkdir -p "$ROOT/audio/$id"
  if [ -n "$cur" ] && [ "$cur" != "$want" ]; then
    echo "$id: source $cur -> $want, replacing files"
    rm -f "$ROOT/audio/$id"/*.mp3 "$ROOT/audio/$id"/segments_*.json "$ROOT/audio/$id"/words_*.json # ٨٫٤: محاذاة الكلمات الآلية تخصّ الملفات القديمة
  fi
  printf '%s\n' "$want" > "$ROOT/audio/$id/SOURCE"
  case "$want" in
    qurancom:*) for f in "$WORK/seg/$id"/segments_*.json; do
        [ -f "$f" ] || continue; b=$(basename "$f")
        if [ "$(cat "$f")" = "{}" ]; then rm -f "$ROOT/audio/$id/$b"; else cmp -s "$f" "$ROOT/audio/$id/$b" || cp "$f" "$ROOT/audio/$id/$b"; fi
      done ;;
    *) rm -f "$ROOT/audio/$id"/segments_*.json ;;
  esac
  while read -r mid key url; do
    [ "$mid" = "$id" ] || continue
    f="$ROOT/audio/$id/$key.mp3"
    if [ -s "$f" ]; then skip=$((skip+1)); continue; fi
    src=$(awk -v k="$key" '$1 == k {print $2; exit}' "$WORK/$id.urls")
    [ -n "$src" ] || src="$url"
    if dl "$src" "$f.part"; then mv "$f.part" "$f"; ok=$((ok+1))
    else rm -f "$f.part"; fail=$((fail+1)); echo "::warning::failed $src"; fi
  done < <(awk '!/^#/ && NF >= 3' "$MAN")
done
echo "downloaded=$ok existing=$skip failed=$fail"
