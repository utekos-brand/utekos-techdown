#!/usr/bin/env bash
# Baker hytteterrassen på renderpoden med GPU. Kjøres på poden, fra pakkemappen som er overført dit:
#
#   bash scripts/hytte/kjor-pod.sh <ut-mappe> [ute|stue|pano|alt]
#
# Pakkemappen holder scripts/hytte/, lib/ (Komponenter/ og BlenderKit/, bare til rendring) og
# substance/ (kart-*/ med basecolor.png, roughness.png og normal.png). Ut-mappen bør ligge på
# podens egen disk; den er raskere enn /workspace, men slettes når poden stoppes. Hent derfor
# resultatet før stopp. Rådata (.npy, .exr) blir liggende i ut-mappen og skal ikke inn i repoet.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT="${1:?Bruk: kjor-pod.sh <ut-mappe> [ute|stue|pano|alt]}"
WHAT="${2:-alt}"
BLENDER="${BLENDER:-/opt/blender/blender}"
DEPS="${HYTTE_DEPS:-/root/hytte-deps}"
LIGHT="${HYTTE_LIGHT:-4096}"
SAMPLES="${HYTTE_SAMPLES:-256}"
PANO_SAMPLES="${HYTTE_PANO_SAMPLES:-192}"

export HYTTE_DEVICE="${HYTTE_DEVICE:-OPTIX}"
export HYTTE_LIB="${HYTTE_LIB:-$ROOT/lib}"
export HYTTE_SUBSTANCE="${HYTTE_SUBSTANCE:-$ROOT/substance}"

for need in "$HYTTE_LIB/Komponenter" "$HYTTE_LIB/BlenderKit" "$HYTTE_SUBSTANCE"; do
  [ -d "$need" ] || { echo "Mangler $need" >&2; exit 1; }
done

"$BLENDER" --version | head -1
nvidia-smi --query-gpu=name,memory.total --format=csv,noheader || true

# Skriptene trenger Pillow, OpenCV og Open Image Denoise i Blenders egen Python. De legges i en
# egen mappe, uten avhengigheter, så Blenders numpy ikke byttes ut.
PY="$("$BLENDER" -b --factory-startup --python-expr 'import sys; print("PYBIN", sys.executable)' | awk '/^PYBIN/ {print $2}')"
[ -x "$PY" ] || { echo "Fant ikke Blenders Python" >&2; exit 1; }
if [ ! -d "$DEPS/cv2" ] || [ ! -d "$DEPS/PIL" ] || [ ! -d "$DEPS/oidn" ]; then
  "$PY" -m pip --version >/dev/null 2>&1 || "$PY" -m ensurepip
  "$PY" -m pip install --quiet --disable-pip-version-check --no-deps --target "$DEPS" pillow opencv-python-headless oidn
fi
export PYTHONPATH="$DEPS"

run() {
  local script="$1"; shift
  "$BLENDER" -b --factory-startup --python-use-system-env --python-exit-code 1 -P "$ROOT/scripts/hytte/$script" -- "$@"
}

mkdir -p "$OUT/bake" "$OUT/pano" "$OUT/logg"
step() {
  local name="$1"; shift
  local start=$SECONDS log="$OUT/logg/$name.log"
  echo "== $name (følg med: tail -f $log)"
  if ! "$@" > "$log" 2>&1; then
    tail -n 40 "$log" >&2
    echo "FEIL i $name, se $log" >&2
    exit 1
  fi
  grep -E '^\[[0-9:]+\]|DEVICES|ferdig|pakket' "$log" || true
  echo "== $name ferdig på $((SECONDS - start)) s"
}

case "$WHAT" in ute|alt)  step ute  run bake.py "$OUT/bake" --scene ute  --light "$LIGHT" --samples "$SAMPLES" --lib "$HYTTE_LIB" ;; esac
case "$WHAT" in stue|alt) step stue run bake.py "$OUT/bake" --scene stue --light "$LIGHT" --samples "$SAMPLES" ;; esac
case "$WHAT" in pano|alt) step pano run landskap.py "$OUT/pano" --lib "$HYTTE_LIB" --samples "$PANO_SAMPLES" ;; esac

du -sh "$OUT/bake" "$OUT/pano"
echo "FERDIG $WHAT"
