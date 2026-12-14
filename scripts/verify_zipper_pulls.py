"""Measure how far the V-zipper pull parts lie inside the cloth, frame by frame.

    Blender -b -Y --factory-startup FILE.blend --python scripts/verify_zipper_pulls.py -- REPORT.json [STEP]

Independent of scripts/hang_zipper_pulls.py (which casts rays along the carriage's outward axis):
here every vertex of the cord, the rubber fob and its symbol is compared with the nearest point of
each cloth surface, and counted as inside when it lies behind that surface's normal. The sleeves are
reported separately as distance only, to see that a swung pull does not hit an arm.
"""
import json
import sys

import bpy
from mathutils.bvhtree import BVHTree

SCENE = "Utekos TechDown - Maritime Blue - v6"
CLOTH = ["01 | continuous quilted body", "05 | insulated hand muff"]
REACH = 0.012  # only cloth within 12 mm counts, so the far side of a fold is ignored


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out = argv[0]
    step = int(argv[1]) if len(argv) > 1 else 1
    scene = bpy.data.scenes[SCENE]
    sleeves = [o.name for o in bpy.data.objects if o.type == "MESH" and "sleeve" in o.name.lower()
               and not o.hide_render and any(c.name == "TechDown | product geometry" for c in o.users_collection)]
    frames = []
    for frame in range(scene.frame_start, scene.frame_end + 1, step):
        scene.frame_set(frame)
        dg = bpy.context.evaluated_depsgraph_get()
        cloth = {n: BVHTree.FromObject(bpy.data.objects[n], dg) for n in CLOTH}
        arms = [BVHTree.FromObject(bpy.data.objects[n], dg) for n in sleeves]
        row = {"frame": frame}
        for side in ("1", "-1"):
            names = [f"Orange zipper pull cord {side}", f"Rubber zipper pull {side}", f"Zipper pull {side} | original Utekos symbol"]
            inside_mm, inside_n, arm_mm = 0.0, 0, 1e9
            for name in names:
                e = bpy.data.objects[name].evaluated_get(dg)
                mesh = e.to_mesh()
                m = e.matrix_world
                for v in mesh.vertices:
                    p = m @ v.co
                    for tree in cloth.values():
                        loc, nor, _, dist = tree.find_nearest(p, REACH)
                        if loc is not None and (p - loc).dot(nor) < -1e-5:
                            inside_n += 1
                            inside_mm = max(inside_mm, -(p - loc).dot(nor) * 1000)
                    for tree in arms:
                        hit = tree.find_nearest(p, 0.05)
                        if hit[0] is not None:
                            arm_mm = min(arm_mm, hit[3] * 1000)
                e.to_mesh_clear()
            row[side] = {"inside_points": inside_n, "inside_max_mm": round(inside_mm, 2),
                         "nearest_sleeve_mm": round(arm_mm, 1) if arm_mm < 1e9 else None}
        frames.append(row)
    worst = {s: max(frames, key=lambda r: r[s]["inside_max_mm"]) for s in ("1", "-1")}
    summary = {"file": bpy.data.filepath, "step": step, "cloth": CLOTH, "sleeves": sleeves,
               "frames_with_inside": {s: sum(r[s]["inside_points"] > 0 for r in frames) for s in ("1", "-1")},
               "worst": {s: {"frame": w["frame"], **w[s]} for s, w in worst.items()},
               "states": [r for r in frames if r["frame"] in (1, 273, 520)], "frames": frames}
    with open(out, "w") as fh:
        json.dump(summary, fh, indent=1)
    print("SUMMARY", json.dumps({k: summary[k] for k in ("frames_with_inside", "worst")}))
    for r in summary["states"]:
        print("STATE", json.dumps(r))


main()
