"""Check encoded material values independently of presentation lighting and exposure."""
import io
import hashlib
import json
from pathlib import Path
import struct
import sys

from PIL import Image, ImageStat

ROOT = Path(__file__).resolve().parents[1]
ORIGINAL_LOGO_FILE_SHA256 = "1c01eba4582f5273a3f1e8ece0a7f70dee0654148c9f370f7c90b898fb60d67d"


def encode_srgb(value):
    return 12.92 * value if value <= .0031308 else 1.055 * value ** (1 / 2.4) - .055


def verify(path):
    config = json.loads((ROOT / "product.json").read_text())
    target = tuple(bytes.fromhex(config["colors"]["outer_srgb"][1:]))
    logo = tuple(bytes.fromhex(config["colors"]["logo_srgb"][1:]))
    raw = path.read_bytes()
    size, kind = struct.unpack_from("<II", raw, 12)
    if kind != 0x4E4F534A: raise ValueError("Expected GLB JSON chunk")
    doc = json.loads(raw[20:20+size])
    binary = raw[28+size:]

    def texture(pbr):
        tex = doc["textures"][pbr["baseColorTexture"]["index"]]
        im = doc["images"][tex["source"]]
        view = doc["bufferViews"][im["bufferView"]]
        start = view.get("byteOffset", 0)
        return Image.open(io.BytesIO(binary[start:start+view["byteLength"]]))

    expected = ["Havdyp | reference-derived body cloth PBR",
                "Havdyp | reference-derived sleeve cloth PBR",
                "Havdyp | rear pocket cloth | reference panel", "Havdyp | blue nylon PBR"]
    report = {}
    for name in expected:
        mat = next(m for m in doc["materials"] if m["name"].startswith(name))
        pbr = mat["pbrMetallicRoughness"]
        if "baseColorTexture" in pbr:
            rgb = tuple(ImageStat.Stat(texture(pbr).convert("RGB")).median)
            if pbr.get("baseColorFactor", [1,1,1,1]) != [1,1,1,1]:
                raise ValueError("Unexpected color multiplier: " + name)
        else:
            rgb = tuple(round(encode_srgb(v)*255) for v in pbr["baseColorFactor"][:3])
        if max(abs(a-b) for a,b in zip(rgb, target)) > 1:
            raise ValueError(f"Outer color mismatch: {name}: {rgb} != {target}")
        report[name] = {"encoded_rgb_or_texture_median": rgb}
    mat = next(m for m in doc["materials"] if "original orange SVG artwork" in m["name"])
    pbr = mat["pbrMetallicRoughness"]
    if pbr.get("baseColorFactor", [1,1,1,1]) != [1,1,1,1]:
        raise ValueError("Unexpected logo color multiplier")
    rgba = texture(pbr).convert("RGBA")
    opaque = {pixel[:3] for pixel in rgba.get_flattened_data() if pixel[3] == 255}
    if opaque != {logo}: raise ValueError(f"Logo color mismatch: {opaque}")
    if mat.get("alphaMode") != "BLEND": raise ValueError("Logo alpha must retain BLEND")
    original_file = ROOT / "references/utekos-logo-orange.png"
    if hashlib.sha256(original_file.read_bytes()).hexdigest() != ORIGINAL_LOGO_FILE_SHA256:
        raise ValueError("Canonical original logo file changed; explicit artwork review required")
    original = Image.open(original_file).convert("RGBA")
    if rgba.size != original.size:
        raise ValueError(f"Logo artwork resolution changed: {rgba.size} != {original.size}")
    if rgba.tobytes() != original.tobytes():
        raise ValueError("Logo artwork or alpha silhouette changed")
    result = {"status": "PASS", "target_srgb": config["colors"], "materials": report,
              "logo_opaque_rgb": list(logo), "logo_alpha": "BLEND",
              "original_logo_rgba_exact": True, "logo_resolution": list(rgba.size),
              "logo_rgba_sha256": hashlib.sha256(rgba.tobytes()).hexdigest()}
    (path.parent / "color-validation.json").write_text(json.dumps(result, indent=2) + "\n")
    print("Encoded material colors: PASS")


if __name__ == "__main__": verify(Path(sys.argv[1]))
