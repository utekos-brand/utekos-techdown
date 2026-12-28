#!/usr/bin/env bash
# Klipper sammen bildene fra film-15s.sh til én film. Trenger bare ffmpeg, ikke Blender.
#
#   bash scripts/film/klipp.sh <mappe-med-klipp> <ut.mp4>
#
# Klippene tas i nummerrekkefølge (01-..., 02-...). Harde klipp, 24 bilder per sekund, uten lyd.
set -euo pipefail

SRC="${1:?Bruk: klipp.sh <mappe-med-klipp> <ut.mp4>}"
DST="${2:?Mangler ut-fil}"
LIST="$(mktemp)"
trap 'rm -f "$LIST"' EXIT

count=0
for dir in "$SRC"/[0-9][0-9]-*/; do
  case "$dir" in *-prove/) continue ;; esac
  for f in "$dir"*.png; do
    [ -f "$f" ] || continue
    printf "file '%s'\nduration %s\n" "$(cd "$(dirname "$f")" && pwd)/$(basename "$f")" "0.0416666667" >> "$LIST"
    count=$((count + 1))
  done
done
[ "$count" -gt 0 ] || { echo "Fant ingen bilder i $SRC" >&2; exit 1; }

ffmpeg -loglevel error -y -f concat -safe 0 -i "$LIST" -r 24 -c:v libx264 -preset slow -crf 14 \
  -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart "$DST"
echo "FERDIG $DST: $count bilder, $(awk -v n="$count" 'BEGIN {printf "%.2f", n / 24}') s"
