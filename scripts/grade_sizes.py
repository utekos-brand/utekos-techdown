"""Graderer Liten-eksporten til Middels, Stor og Større etter prosjekteiers plaggmål.

Midlertidige størrelsesmodeller til prøverommet til hver størrelse har sin egen konstruksjon. Plagget deformeres med
én kontinuerlig funksjon av høyden (y), lik for alle primitiver, så sømmer mellom kropp, erme og hette henger sammen:

  vertikalt, målt fra hettesømmen midt bak (A = 1,745 m):
    over A          hettehøyde B5           (hetta)
    A → mansjett    armlengde fra midt bak A3   (overkropp og ermer)
    mansjett → kant resten, slik at rygglengden for modusen (A5 langform, A6 parkas) treffes eksakt
  horisontalt (x og z):
    over mansjetten brystvidde A1, lineært ned til bunnvidde B9 ved nederkanten

Mål med uregelmessigheter i skjemaet brukes ikke: skulderbredde B2 (49/59/59/64) og armlengde fra armhule A4
(Middels–Større er kopier av gammelt størrelsesskjema). Mannekengen fjernes fra resultatet.
Fyllvekt, muffehøyde og deler med fast størrelse er oppgitte krav i rapporten.
Den midlertidige graderingen skalerer fortsatt alle plaggdeler med kroppsstoffet.
Bruk: uv run --locked python scripts/grade_sizes.py <liten.glb> <modus: full|parka> <utmappe>
"""
import argparse
import hashlib
import json
from pathlib import Path
from array import array
import math
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from lens_strip import join_glb, split_glb, strip  # noqa: E402

ANCHOR = 1.745  # hettesømmen midt bak, liten-eksporten (utviklingsplanen 28. nov.)
CUFF = 1.045    # mansjettens ytterkant, laveste punkt i Liten-eksporten
BODY = "Havdyp | reference-derived body cloth"
# A5/A6 måles midt bak (som masteren og web/fittingroom/grade.mjs centreBackHem): toppunktene i midtsømmen bak,
# |x| < 0,1 mm på baksiden (z < -4 cm). I parkas henger sidene lavere enn midt bak, så laveste punkt er ikke nedkanten.
CENTRE_BACK_X, CENTRE_BACK_Z = 1e-4, -0.04

PRODUCT = json.loads((ROOT / "product.json").read_text(encoding="utf-8"))
SPEC = json.loads((ROOT / PRODUCT["size_specification"]).read_text(encoding="utf-8"))
SIZES = {code: values["plaggmaal_cm"] for code, values in SPEC["storrelser"].items()}
MODE_KEY = {"full": "A5", "parka": "A6"}


def grading(size, mode, hem_y):
    """Returnerer (yfunc, slope, sx, forhold) for størrelsen. hem_y er Liten-geometriens nederkant midt bak."""
    L, S = SIZES["liten"], SIZES[size]
    r_hood, r_arm = S["B5"] / L["B5"], S["A3"] / L["A3"]
    upper = ANCHOR - CUFF
    target = S[MODE_KEY[mode]] / 100
    r_low = (target - upper * r_arm) / (CUFF - hem_y)
    r_chest, r_hem = S["A1"] / L["A1"], S["B9"] / L["B9"]
    cuff_new = ANCHOR - upper * r_arm

    def yfunc(y):
        if y >= ANCHOR: return ANCHOR + (y - ANCHOR) * r_hood
        if y >= CUFF: return ANCHOR - (ANCHOR - y) * r_arm
        return cuff_new - (CUFF - y) * r_low

    def slope(y):
        return r_hood if y >= ANCHOR else r_arm if y >= CUFF else r_low

    def sx(y):
        t = min(1.0, max(0.0, (CUFF - y) / (CUFF - hem_y)))
        return r_chest + (r_hem - r_chest) * t

    return yfunc, slope, sx, {"hood": r_hood, "arm": r_arm, "low": r_low, "chest": r_chest, "hem": r_hem}


def _view(doc, accessor):
    acc = doc["accessors"][accessor]
    bv = doc["bufferViews"][acc["bufferView"]]
    width = {"VEC3": 3, "VEC4": 4}[acc["type"]]
    if acc["componentType"] != 5126 or bv.get("byteStride", width * 4) != width * 4:
        raise ValueError(f"Accessor {accessor} er ikke tette float32-data")
    return bv.get("byteOffset", 0) + acc.get("byteOffset", 0), acc["count"], width


def centre_back_hem(doc, binary, body):
    """Laveste y blant kroppsstoffets toppunkter midt bak (nedkanten midt bak)."""
    hem = math.inf
    for p in body:
        start, count, _ = _view(doc, p["attributes"]["POSITION"])
        pos = _read(binary, start, count * 3)
        for i in range(count):
            x, y, z = pos[i * 3:i * 3 + 3]
            if abs(x) < CENTRE_BACK_X and z < CENTRE_BACK_Z:
                hem = min(hem, y)
    if hem == math.inf:
        raise ValueError("Fant ingen toppunkter midt bak i kroppsstoffet")
    return hem


def _read(binary, start, n):
    a = array("f"); a.frombytes(bytes(binary[start:start + n * 4])); return a


def grade(data, size, mode):
    doc, rest = split_glb(data)
    if doc.get("extensionsRequired"):
        raise ValueError(f"Komprimert GLB støttes ikke: {doc['extensionsRequired']}")
    if any(set(n) - {"mesh", "name"} for n in doc["nodes"]):
        raise ValueError("Nodene har transformasjoner; forventer gltfpack-utdata med identitetsnoder")
    binary = bytearray(rest[8:])
    mats = [m.get("name", "") for m in doc.get("materials", [])]
    prims = [p for m in doc["meshes"] for p in m["primitives"]]
    body = [p for p in prims if mats[p["material"]].startswith(BODY)]
    if not body: raise ValueError("Fant ikke kroppsstoffet")
    hem_y = centre_back_hem(doc, binary, body)
    yfunc, slope, sx, ratios = grading(size, mode, hem_y)
    done = set()
    for p in prims:
        a = p["attributes"]
        if mats[p["material"]].startswith("Mannekeng") or a["POSITION"] in done:
            continue
        done.add(a["POSITION"])
        start, count, _ = _view(doc, a["POSITION"])
        pos = _read(binary, start, count * 3)
        ys = [pos[i * 3 + 1] for i in range(count)]
        factors = [(sx(y), slope(y)) for y in ys]
        for i, (s, _) in enumerate(factors):
            pos[i * 3] *= s; pos[i * 3 + 1] = yfunc(ys[i]); pos[i * 3 + 2] *= s
        binary[start:start + count * 12] = pos.tobytes()
        acc = doc["accessors"][a["POSITION"]]
        acc["min"] = [min(pos[i::3]) for i in range(3)]
        acc["max"] = [max(pos[i::3]) for i in range(3)]
        for name, inverse in (("NORMAL", True), ("TANGENT", False)):
            if name not in a: continue
            st, cnt, w = _view(doc, a[name])
            vec = _read(binary, st, cnt * w)
            for i, (s, k) in enumerate(factors):
                j = i * w
                if inverse: x, y, z = vec[j] / s, vec[j + 1] / k, vec[j + 2] / s
                else: x, y, z = vec[j] * s, vec[j + 1] * k, vec[j + 2] * s
                n = math.sqrt(x * x + y * y + z * z) or 1.0
                vec[j], vec[j + 1], vec[j + 2] = x / n, y / n, z / n
            binary[st:st + cnt * w * 4] = vec.tobytes()
    graded, _ = strip(join_glb(doc, rest[:8] + bytes(binary)))
    reference = SPEC["storrelser"][size]
    return graded, {
        "size": size,
        "mode": mode,
        "litenHemY": round(hem_y, 4),
        "ratios": {k: round(v, 4) for k, v in ratios.items()},
        "targetBackLengthCm": SIZES[size][MODE_KEY[mode]],
        "ownerTargets": {
            "fillWeightG": reference["fyll_g"],
            "frontMuffHeightAlongSeamCm": reference["muffehoyde_langs_som_cm"],
            "fixedSizeComponents": SPEC["fast_storrelse"].copy(),
        },
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("mode", choices=sorted(MODE_KEY))
    ap.add_argument("outdir")
    args = ap.parse_args()
    data = Path(args.source).read_bytes()
    out = Path(args.outdir)
    out.mkdir(parents=True, exist_ok=True)
    report = []
    for size in ("middels", "stor", "storre"):
        glb, info = grade(data, size, args.mode)
        name = f"techdown-{size}-gradert-{args.mode}-{hashlib.sha256(glb).hexdigest()[:12]}.glb"
        (out / name).write_bytes(glb)
        info["file"] = name
        report.append(info)
    print(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
