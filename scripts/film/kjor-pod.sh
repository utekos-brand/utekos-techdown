#!/usr/bin/env bash
# Rendrer TechDown-bilder og -film på renderpoden med GPU. Kjøres på poden, fra pakkemappen:
#
#   bash scripts/film/kjor-pod.sh <ut-mappe> <studio|skog> <opptak> [valg til techdown_film.py]
#
# Pakkemappen holder scripts/film/, source/master/techdown-master-v3.blend, assets/textures/ og
# polyhaven-cc0/ (CC0-modellene, bare til rendring). Ut-mappen bør ligge på podens egen disk og
# hentes før poden stoppes. Masterfilen lagres aldri.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT="${1:?Bruk: kjor-pod.sh <ut-mappe> <studio|skog> <opptak> [valg]}"
MILJO="${2:?Mangler miljø: studio eller skog}"
SHOT="${3:?Mangler opptak, se toppen av techdown_film.py}"
shift 3
BLENDER="${BLENDER:-/opt/blender/blender}"
MASTER="$ROOT/source/master/techdown-master-v3.blend"
export FILM_DEVICE="${FILM_DEVICE:-OPTIX}"

[ -f "$MASTER" ] || { echo "Mangler $MASTER" >&2; exit 1; }
if [ "$MILJO" = skog ]; then
  [ -d "$ROOT/polyhaven-cc0/fir_tree_01" ] || { echo "Mangler $ROOT/polyhaven-cc0" >&2; exit 1; }
fi

mkdir -p "$OUT/logg"
LOG="$OUT/logg/$SHOT.log"
START=$SECONDS
"$BLENDER" -b --factory-startup --enable-autoexec --python-exit-code 1 "$MASTER" \
  -P "$ROOT/scripts/film/techdown_film.py" -- "$OUT" --miljo "$MILJO" --shot "$SHOT" \
  --assets "$ROOT/polyhaven-cc0" "$@" > "$LOG" 2>&1 || { tail -n 40 "$LOG" >&2; echo "FEIL i $SHOT, se $LOG" >&2; exit 1; }
grep -E '^FILM ' "$LOG" || true
echo "== $SHOT ferdig på $((SECONDS - START)) s"
