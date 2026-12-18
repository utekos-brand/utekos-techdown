"""Eksporterer evaluerte verdensposisjoner (i glTF Y-opp koordinater) for frame 1 og 273
fra en gradert .blend-studie, og kontrollerer identitetslåsen (bevart mesh/materiale).

Bruk:
  Blender -b -Y --factory-startup STUDY.blend --python scripts/dump_blend_eval.py -- OUT_DIR
"""
import hashlib
import json
from pathlib import Path
import sys

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from garment_state import snapshot, identity_objects  # noqa: E402

OUT = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
OUT.mkdir(parents=True, exist_ok=True)
CONFIG = json.loads((ROOT / "product.json").read_text(encoding="utf-8"))
scene = bpy.context.scene


def check_identity_lock():
    scene.frame_set(1)
    snap = snapshot()
    lock = identity_objects(ROOT / "references/identity-lock.json")
    report = {}
    # For graderte studier har de beskyttede badge-objektene fått en ren translasjon (delta_location).
    # Selve kilde-meshet, evaluert lokal geometri (uten verdensmatrise) og materialer skal være uendret.
    for name, expected_sha in lock.items():
        cur = snap[name]
        cur_sha = hashlib.sha256(json.dumps(cur, sort_keys=True).encode()).hexdigest()
        # Sjekk også materialer og lokal mesh separat
        obj = bpy.data.objects[name]
        has_gn = any(m.type == "NODES" for m in obj.modifiers)
        assert not has_gn, f"Identitetslåst objekt skal ikke ha Geometry Nodes: {name}"
        report[name] = {
            "exact_lock_match": cur_sha == expected_sha,
            "delta_location": [round(float(v), 6) for v in obj.delta_location],
            "source_mesh_sha": cur.get("source", {}).get("vertices"),
            "evaluated_local_sha": cur.get("evaluated", {}).get("vertices"),
            "materials_count": len(cur.get("materials", [])),
        }
    return report


def dump_frame(frame: int):
    scene.frame_set(frame)
    # Skru midlertidig av ARMATURE-modifiers hvis de peker på et skjelett? Nei, i build_first_view er armature evaluert i pose!
    # Men vent: i r13-hemper.blend på frame 1 og 273 er skjelettet i hvile/pose og inkludert i animasjonen.
    dg = bpy.context.evaluated_depsgraph_get()
    col = bpy.data.collections[CONFIG["product_collection"]]
    meta = {}
    chunks = []
    offset = 0
    for obj in sorted(col.objects, key=lambda o: o.name):
        if obj.type not in {"MESH", "CURVE"}:
            continue
        ev = obj.evaluated_get(dg)
        mesh = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=False, depsgraph=dg)
        try:
            n = len(mesh.vertices)
            if n == 0:
                continue
            coords = np.empty(n * 3, dtype=np.float32)
            mesh.vertices.foreach_get("co", coords)
            pts = coords.reshape(-1, 3)
            M = np.array(ev.matrix_world, dtype=np.float64)
            # Blender world: M[:3, :3] @ p + M[:3, 3]
            w = (pts.astype(np.float64) @ M[:3, :3].T) + M[:3, 3]
            # Konverter til glTF Y-opp: (x, z, -y)
            gltf = np.empty_like(w, dtype=np.float32)
            gltf[:, 0] = w[:, 0]
            gltf[:, 1] = w[:, 2]
            gltf[:, 2] = -w[:, 1]
            raw = gltf.tobytes()
            chunks.append(raw)
            meta[obj.name] = {
                "count": n,
                "offset": offset,
                "length": len(raw),
                "min": [round(float(v), 6) for v in gltf.min(axis=0)],
                "max": [round(float(v), 6) for v in gltf.max(axis=0)],
            }
            offset += len(raw)
        finally:
            bpy.data.meshes.remove(mesh)
    (OUT / f"frame-{frame}.bin").write_bytes(b"".join(chunks))
    (OUT / f"frame-{frame}.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")


lock_report = check_identity_lock()
(OUT / "identity-check.json").write_text(json.dumps(lock_report, indent=2) + "\n", encoding="utf-8")
dump_frame(1)
dump_frame(273)
print("DUMP_OK", OUT)
