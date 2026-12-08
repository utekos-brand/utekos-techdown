"""Teksturbudsjett for Snapchat Lens: skalerer innebygde PNG-er i en GLB ned til en største sidelengde.

Snap avviser Lenser over 8 MB og anbefaler under 2 MB
(https://docs.lensstudio.com/publish/performance-and-optimization/texture-optimization, lest 8. desember 2026).
Lens Studio komprimerer teksturene selv ved pakking (Performance Compression), og størrelsen der følger
pikselantallet, så oppløsningen må ned i kilden. Regler:
  * Utekos-merket (navn utekos-logo*) er én flat farge med alfamaske. Bare alfakanalen skaleres (BOX, ingen
    overshoot); RGB settes tilbake til merkefargen, så ingen nye farger oppstår.
  * Normalkart skaleres med LANCZOS og normaliseres per piksel etterpå.
  * Øvrige teksturer skaleres med LANCZOS. Bilder som allerede er innenfor grensen kopieres uendret.
  * Komprimerte bufferViews (EXT_meshopt_compression) avvises: Lens Studio leser dem ikke.
Bruk: uv run --locked python scripts/lens_textures.py <inn.glb> <ut.glb> --max-side 768
"""
import argparse
import io
import json
import math
from pathlib import Path
import re
import struct
import sys

from PIL import Image


def flat(image):
    # Pillow 12.3 deprecated getdata(); get_flattened_data() is its replacement.
    return image.get_flattened_data() if hasattr(image, "get_flattened_data") else image.getdata()

LOGO = re.compile(r"^utekos-logo")
GLB_MAGIC, JSON_CHUNK, BIN_CHUNK = 0x46546C67, 0x4E4F534A, 0x004E4942


def read_glb(data):
    magic, version, _ = struct.unpack_from("<III", data, 0)
    if magic != GLB_MAGIC or version != 2: raise ValueError("Ikke en GLB 2.0-fil")
    json_length, kind = struct.unpack_from("<II", data, 12)
    if kind != JSON_CHUNK: raise ValueError("Første blokk er ikke JSON")
    doc = json.loads(data[20:20 + json_length])
    offset = 20 + json_length
    bin_length, kind = struct.unpack_from("<II", data, offset)
    if kind != BIN_CHUNK: raise ValueError("Andre blokk er ikke BIN")
    return doc, data[offset + 8:offset + 8 + bin_length]


def write_glb(doc, views):
    body = bytearray()
    for view, payload in zip(doc["bufferViews"], views):
        body.extend(b"\x00" * (-len(body) % 4))
        view["byteOffset"], view["byteLength"] = len(body), len(payload)
        body.extend(payload)
    body.extend(b"\x00" * (-len(body) % 4))
    doc["buffers"][0]["byteLength"] = len(body)
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = 12 + 8 + len(text) + 8 + len(body)
    return (struct.pack("<III", GLB_MAGIC, 2, total) + struct.pack("<II", len(text), JSON_CHUNK) + text
            + struct.pack("<II", len(body), BIN_CHUNK) + bytes(body))


def target_size(size, max_side):
    width, height = size
    scale = max_side / max(width, height)
    if scale >= 1: return None
    return max(1, round(width * scale)), max(1, round(height * scale))


def resize_logo(image, size):
    rgba = image.convert("RGBA")
    colors = {rgb for rgb, a in zip(flat(rgba.convert("RGB")), flat(rgba.getchannel("A"))) if a == 255}
    if len(colors) != 1: raise ValueError(f"Merket har ikke én opak farge: {sorted(colors)[:4]}")
    alpha = rgba.getchannel("A").resize(size, Image.Resampling.BOX)
    out = Image.new("RGBA", size, (*colors.pop(), 0))
    out.putalpha(alpha)
    return out


def resize_normal(image, size):
    rgb = image.convert("RGB").resize(size, Image.Resampling.LANCZOS)
    pixels = []
    for r, g, b in flat(rgb):
        x, y, z = r / 127.5 - 1, g / 127.5 - 1, b / 127.5 - 1
        length = math.sqrt(x * x + y * y + z * z) or 1
        pixels.append(tuple(max(0, min(255, round((c / length + 1) * 127.5))) for c in (x, y, z)))
    rgb.putdata(pixels)
    return rgb


def shrink(data, max_side):
    doc, binary = read_glb(data)
    views = doc["bufferViews"]
    if any("EXT_meshopt_compression" in v.get("extensions", {}) for v in views):
        raise ValueError("EXT_meshopt_compression er ikke støttet av Lens Studio")
    if any(b.get("uri") for b in doc["buffers"]) or len(doc["buffers"]) != 1:
        raise ValueError("Forventet én innebygd buffer")
    payloads = [bytes(binary[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]]) for v in views]
    normal_images = {doc["textures"][m["normalTexture"]["index"]]["source"]
                     for m in doc.get("materials", []) if "normalTexture" in m}
    report = []
    for index, image in enumerate(doc.get("images", [])):
        if image.get("mimeType") != "image/png": raise ValueError(f"{image.get('name')}: bare PNG støttes")
        view = image["bufferView"]
        if sum(1 for other in doc["images"] if other["bufferView"] == view) != 1:
            raise ValueError(f"{image.get('name')}: delt bufferView")
        source = Image.open(io.BytesIO(payloads[view]))
        source.load()
        size = target_size(source.size, max_side)
        entry = {"image": index, "name": image.get("name"), "from": list(source.size), "bytesBefore": len(payloads[view])}
        if size is None:
            entry.update(to=list(source.size), bytesAfter=len(payloads[view]), kind="uendret")
        else:
            name = image.get("name") or ""
            if LOGO.match(name): resized, kind = resize_logo(source, size), "merke-alfa"
            elif index in normal_images: resized, kind = resize_normal(source, size), "normalkart"
            else: resized, kind = source.resize(size, Image.Resampling.LANCZOS), "lanczos"
            stream = io.BytesIO()
            resized.save(stream, format="PNG", optimize=True)
            payloads[view] = stream.getvalue()
            entry.update(to=list(size), bytesAfter=len(payloads[view]), kind=kind)
        report.append(entry)
    return write_glb(doc, payloads), report


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--max-side", type=int, default=768)
    args = parser.parse_args(argv)
    if args.max_side < 16: parser.error("--max-side må være minst 16")
    out, report = shrink(args.input.read_bytes(), args.max_side)
    args.output.write_bytes(out)
    json.dump({"maxSide": args.max_side, "images": report, "bytes": len(out)}, sys.stdout, ensure_ascii=False)
    print()


if __name__ == "__main__":
    main()
