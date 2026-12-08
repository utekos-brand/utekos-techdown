"""Fjerner mannekengen fra en bakt GLB før Lens-pakkingen, slik at bare plagget vises i Snapchat Lensen.

Mannekengen er egne primitiver med materialet «Mannekeng | …». Primitivene fjernes fra meshene; en mesh som
blir tom, kobles fra nodene sine. BIN-blokken beholdes uendret: data som ikke lenger brukes, fjernes av
gltfpack i neste steg (lens_studio.mjs). Skriptet feiler hvis ingen primitiv matcher, så et omdøpt materiale
ikke gir en stille variant med mannekeng.
Bruk: uv run --locked python scripts/lens_strip.py <inn.glb> <ut.glb>
"""
import argparse
import json
from pathlib import Path
import re
import struct
import sys

MANNEQUIN = re.compile(r"^Mannekeng\b")
GLB_MAGIC, JSON_CHUNK, BIN_CHUNK = 0x46546C67, 0x4E4F534A, 0x004E4942


def split_glb(data):
    magic, version, _ = struct.unpack_from("<III", data, 0)
    if magic != GLB_MAGIC or version != 2: raise ValueError("Ikke en GLB 2.0-fil")
    json_length, kind = struct.unpack_from("<II", data, 12)
    if kind != JSON_CHUNK: raise ValueError("Første blokk er ikke JSON")
    return json.loads(data[20:20 + json_length]), bytes(data[20 + json_length:])


def join_glb(doc, rest):
    text = json.dumps(doc, separators=(",", ":"), ensure_ascii=False).encode()
    text += b" " * (-len(text) % 4)
    total = 12 + 8 + len(text) + len(rest)
    return struct.pack("<III", GLB_MAGIC, 2, total) + struct.pack("<II", len(text), JSON_CHUNK) + text + rest


def strip(data, pattern=MANNEQUIN):
    doc, rest = split_glb(data)
    targets = {i for i, m in enumerate(doc.get("materials", [])) if pattern.search(m.get("name", ""))}
    removed, emptied = [], set()
    for index, mesh in enumerate(doc.get("meshes", [])):
        keep = [p for p in mesh["primitives"] if p.get("material") not in targets]
        for p in mesh["primitives"]:
            if p.get("material") in targets:
                removed.append({"mesh": index, "meshName": mesh.get("name"),
                                "material": doc["materials"][p["material"]]["name"]})
        if keep: mesh["primitives"] = keep
        else: emptied.add(index)
    if not removed: raise ValueError(f"Fant ingen primitiv med materiale som matcher {pattern.pattern}")
    nodes = []
    for index, node in enumerate(doc.get("nodes", [])):
        if node.get("mesh") in emptied:
            nodes.append({"node": index, "name": node.get("name")})
            del node["mesh"]
    return join_glb(doc, rest), {"primitives": removed, "detachedNodes": nodes}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args(argv)
    out, report = strip(args.input.read_bytes())
    args.output.write_bytes(out)
    json.dump(report, sys.stdout, ensure_ascii=False)
    print()


if __name__ == "__main__":
    main()
