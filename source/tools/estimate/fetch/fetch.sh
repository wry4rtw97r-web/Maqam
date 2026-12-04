#!/bin/bash
# fetch.sh <list.tsv> <dest_root> : ينزّل كل سطر (url \t dest ...) إن لم يكن موجوداً؛ ٤ معاً
list="$1"; root="$2"
cut -f1,2 "$list" | while IFS=$'\t' read -r url dest; do printf '%s\t%s\n' "$url" "$root/$dest"; done | \
xargs -P 4 -d '\n' -n 1 bash -c 'IFS=$'"'"'\t'"'"' read -r u d <<< "$0"; [ -s "$d" ] && exit 0; mkdir -p "$(dirname "$d")"; curl -sSL --retry 4 --retry-all-errors -m 900 -o "$d.part" "$u" && mv "$d.part" "$d" || echo "FAIL $u" >&2'
