"""Write a comparable snapshot of every object (world matrix, evaluated mesh hash, materials) at given frames.

    Blender -b -Y --factory-startup FILE.blend --python scripts/snapshot_scene.py -- OUT.json [FRAME ...]

Used to show that a scoped edit (e.g. scripts/hang_zipper_pulls.py) changed nothing outside its scope.
"""
import hashlib
import json
import sys

import bpy
import numpy as np

SCENE = "Utekos TechDown - Maritime Blue - v6"


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out = argv[0]
    frames = [int(f) for f in argv[1:]] or [1, 273, 520]
    scene = bpy.data.scenes[SCENE]
    snap = {"file": bpy.data.filepath, "frames": {}, "materials": {}}
    for mat in bpy.data.materials:
        nodes = sorted(f"{n.bl_idname}:{n.name}" for n in mat.node_tree.nodes) if mat.node_tree else []
        snap["materials"][mat.name] = hashlib.sha1(json.dumps([list(mat.diffuse_color), nodes]).encode()).hexdigest()[:12]
    for frame in frames:
        scene.frame_set(frame)
        dg = bpy.context.evaluated_depsgraph_get()
        rows = {}
        for obj in scene.objects:
            e = obj.evaluated_get(dg)
            row = {"m": np.round(np.array(e.matrix_world), 6).tolist(), "mats": [s.material.name if s.material else None for s in obj.material_slots]}
            if obj.type == "MESH":
                mesh = e.to_mesh()
                co = np.empty(len(mesh.vertices) * 3)
                mesh.vertices.foreach_get("co", co)
                row["mesh"] = hashlib.sha1(np.round(co, 6).tobytes()).hexdigest()[:12]
                row["n"] = len(mesh.vertices)
                e.to_mesh_clear()
            rows[obj.name] = row
        snap["frames"][str(frame)] = rows
    with open(out, "w") as fh:
        json.dump(snap, fh)
    print("SNAPSHOT", out, len(rows), "objects", frames)


main()
