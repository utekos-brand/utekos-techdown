#!/usr/bin/env bash
# Rendrer alle klippene til 15-sekundersfilmen på renderpoden. Kjøres på poden, fra pakkemappen:
#
#   bash scripts/film/film-15s.sh <ut-mappe> [prøve]
#
# Hvert klipp får sin egen mappe, <nr>-<opptak>/, med ett bilde per filmbilde (24 per sekund).
# «prøve» rendrer bare første, midterste og siste bilde av hvert klipp i halv oppløsning, så
# utsnitt og lys kan ses før hele filmen kjøres. Et avbrutt løp kan startes på nytt: bilder som
# finnes fra før hoppes over. Klippes sammen etterpå med scripts/film/klipp.sh.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="${1:?Bruk: film-15s.sh <ut-mappe> [prøve]}"
MODE="${2:-full}"
SAMPLES="${FILM_SAMPLES:-192}"
LYS="${FILM_LYS:-.3}"

# nr  miljø   opptak        bilder  finhet
KLIPP=(
  "01 skog   miljo-sti     48 1"
  "02 skog   miljo-bregne  30 1"
  "03 skog   skog-lav      48 1"
  "04 studio kamre         36 2"
  "05 studio merke         30 2"
  "06 skog   skog-halv     54 1"
  "07 studio glidelas      30 2"
  "08 studio hette         30 1"
  "09 skog   skog-hel      54 1"
)

total=0
for rad in "${KLIPP[@]}"; do
  read -r nr miljo shot n sub <<< "$rad"
  total=$((total + n))
  dir="$OUT/$nr-$shot"
  if [ "$MODE" = "prøve" ]; then
    for i in 1 $(((n + 1) / 2)) "$n"; do
      bash "$HERE/kjor-pod.sh" "$dir-prove" "$miljo" "$shot" --bilder "$n" --fra "$i" --til "$i" \
        --w 960 --h 540 --samples 64 --lys "$LYS" --sub "$sub"
    done
  else
    bash "$HERE/kjor-pod.sh" "$dir" "$miljo" "$shot" --bilder "$n" \
      --w 1920 --h 1080 --samples "$SAMPLES" --lys "$LYS" --sub "$sub"
  fi
done
echo "FERDIG $MODE: $total bilder i ${#KLIPP[@]} klipp ($((total / 24)) s)"
