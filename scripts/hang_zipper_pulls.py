"""Let the V-zipper pulls hang outside the cloth in every frame (owner, 14 December 2026).

    Blender -b -Y --factory-startup SOURCE.blend --python scripts/hang_zipper_pulls.py -- OUT.blend [REPORT.json]

In R12 the orange cord, the rubber fob and its symbol are rigid children of the slider carriage
("P3b | original slider carriage ±1"). The carriage follows the zipper path but the cloth under the
pull changes shape, so at rest (frame 1), in parkas (273) and in raised (520) the fob lies 5-10 mm
inside the outer shell. The web viewer hides this at runtime (web/zipper-pull.mjs); the .blend that
Utekos Photo Studio renders did not.

For each frame the three parts are turned together about the point where the cord hangs in the
slider, about the carriage's own X axis (across the zipper), only outwards and only as far as needed
to keep CLEARANCE between every sampled point and the cloth in front of the body: the quilted body,
the zipper tape and teeth and the hand muff, as in web/zipper-clearance.mjs. The swing is keyed on
the three objects. Nothing else in the file is changed; the source file is never written.
"""
import json
import math
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

SCENE = "Utekos TechDown - Maritime Blue - v6"
CLEARANCE = 0.0005           # m, as SLACK in web/zipper-pull.mjs
STEP = math.radians(1.0)     # coarse search step
MAX_SWING = math.radians(35)  # beyond this the fob would stand out from the chest; keep the best angle instead
RAY_START = 0.03             # m in front of each sampled point
# Cloth higher than this above the hinge plane is another layer hanging in front of the pull
# (web/zipper-pull.mjs: 6 mm plus 1.6 mm per mm below the hinge); the pull stays under it.
LAYER = 0.006
LAYER_SLOPE = 1.6
NEAR_HINGE = 0.010           # points this close below the hinge cannot be moved by the swing
TOLERANCE = 0.0005           # m; contact this shallow is invisible and does not trigger a swing
BURIED = 0.001              # m; deeper than this at every angle means the zipper itself is under cloth
SMOOTH = 2                   # frames each side; the result never drops below the frame's own need
COLLIDERS = ["01 | continuous quilted body", "05 | insulated hand muff", "06 | zipper teeth"]


def parts(side):
    return {
        "carriage": bpy.data.objects[f"P3b | original slider carriage {side}"],
        "moving": [bpy.data.objects[f"Orange zipper pull cord {side}"],
                   bpy.data.objects[f"Rubber zipper pull {side}"],
                   bpy.data.objects[f"Zipper pull {side} | original Utekos symbol"]],
        "tape": bpy.data.objects[f"06 | V zipper tape {side}"],
    }


def local_points(obj, carriage, depsgraph, every):
    e = obj.evaluated_get(depsgraph)
    mesh = e.to_mesh()
    inv = carriage.matrix_world.inverted()
    pts = np.array([tuple(inv @ (e.matrix_world @ v.co)) for v in mesh.vertices])
    e.to_mesh_clear()
    return pts[::every]


def rot_x(angle):
    c, s = math.cos(angle), math.sin(angle)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out_path = argv[0]
    report_path = argv[1] if len(argv) > 1 else None
    scene = bpy.data.scenes[SCENE]
    if bpy.context.window:
        bpy.context.window.scene = scene
    t0 = time.time()

    # Rest geometry, in carriage space, from the authored (unkeyed) frame 1 pose.
    scene.frame_set(scene.frame_start)
    dg = bpy.context.evaluated_depsgraph_get()
    rigs = {}
    for side in ("1", "-1"):
        p = parts(side)
        car = p["carriage"]
        if any(o.animation_data and o.animation_data.action for o in p["moving"]):
            raise RuntimeError(f"Pull {side} is already animated; refusing to overwrite")
        cord = local_points(p["moving"][0], car, dg, 1)
        top = cord[cord[:, 2] > cord[:, 2].max() - 0.0008]
        hinge = top.mean(axis=0)
        samples = np.vstack([local_points(p["moving"][1], car, dg, 2),
                             local_points(p["moving"][2], car, dg, 3),
                             cord[::2]])
        samples = samples[samples[:, 2] < hinge[2] - NEAR_HINGE]
        rigs[side] = {**p, "hinge": hinge, "samples": samples - hinge,
                      "rest": {o.name: (o.matrix_parent_inverse.copy(), o.matrix_basis.copy()) for o in p["moving"]}}

    swings = {side: [] for side in rigs}
    unresolved = []
    frames = range(scene.frame_start, scene.frame_end + 1)
    for frame in frames:
        scene.frame_set(frame)
        dg = bpy.context.evaluated_depsgraph_get()
        trees = [BVHTree.FromObject(bpy.data.objects[n], dg) for n in COLLIDERS if n in bpy.data.objects]
        for side, rig in rigs.items():
            trees_side = trees + [BVHTree.FromObject(rig["tape"], dg)]
            mc = rig["carriage"].matrix_world
            rot3 = np.array(mc.to_3x3())
            origin = np.array(mc.translation) + rot3 @ rig["hinge"]
            out = -rot3[:, 1] / np.linalg.norm(rot3[:, 1])   # carriage -Y points away from the body

            down = -rot3[:, 2] / np.linalg.norm(rot3[:, 2])

            def cloth_under(q):
                """Outermost cloth behind q along -out, skipping layers that hang in front."""
                below = max(0.0, float((q - origin) @ down))
                ceiling = LAYER + LAYER_SLOPE * below
                best = None
                for tree in trees_side:
                    start = Vector(q + out * RAY_START)
                    travelled = 0.0
                    while travelled < RAY_START + 0.02:
                        hit = tree.ray_cast(start, Vector(-out), RAY_START + 0.02 - travelled)
                        if hit[0] is None:
                            break
                        travelled += hit[3]
                        height = float((np.array(hit[0]) - origin) @ out)
                        if height <= ceiling:
                            if best is None or travelled < best:
                                best = travelled
                            break
                        start = hit[0] - Vector(out) * 1e-5
                        travelled += 1e-5
                return best

            def worst_gap(angle, early=True):
                pts = (rot3 @ (rot_x(-angle) @ rig["samples"].T)).T + origin
                worst = math.inf
                for q in pts:
                    nearest = cloth_under(q)
                    gap = (nearest - RAY_START) if nearest is not None else 0.02
                    worst = min(worst, gap)
                    if early and worst < CLEARANCE and angle > 0:
                        return worst  # early exit while searching
                return worst

            angle = 0.0
            rest_gap = worst_gap(0.0, early=False)
            if rest_gap < -TOLERANCE:
                lo, hi = 0.0, None
                a = STEP
                while a <= MAX_SWING:
                    if worst_gap(a) >= CLEARANCE:
                        hi = a
                        break
                    lo, a = a, a + STEP
                if hi is None:
                    candidates = [k * STEP for k in range(int(MAX_SWING / STEP) + 1)]
                    gaps = [worst_gap(a, early=False) for a in candidates]
                    best = max(gaps)
                    if best - rest_gap < TOLERANCE:
                        angle = 0.0  # swinging cannot improve contact visibly; do not twitch
                        kind = "no-gain"
                    elif best >= -BURIED:
                        # Smallest angle that does as well as any (contact held by the hands, < 1 mm).
                        angle = next(a for a, g in zip(candidates, gaps) if g >= best - 0.0001)
                        kind = "residual"
                    else:
                        # The zipper itself lies under bulging cloth here (cross-body motion); no swing
                        # can bring the pull out, so keep the previous frame's angle instead of flicking it.
                        angle = swings[side][-1] if swings[side] else 0.0
                        kind = "buried"
                    unresolved.append({"frame": frame, "side": side, "kind": kind, "angle_deg": round(math.degrees(angle), 1),
                                       "best_gap_mm": round(best * 1000, 2)})
                else:
                    for _ in range(6):
                        mid = (lo + hi) / 2
                        lo, hi = (mid, hi) if worst_gap(mid) < CLEARANCE else (lo, mid)
                    angle = hi
            swings[side].append(angle)
        if frame % 50 == 0:
            print(f"frame {frame}: " + ", ".join(f"{s} {math.degrees(v[-1]):.1f}°" for s, v in swings.items()), flush=True)

    # Temporal smoothing: running max over +-SMOOTH, then running mean over the same window.
    # Each mean includes only maxima whose window contains the frame, so it never undercuts it.
    need = {side: list(v) for side, v in swings.items()}
    for side, v in swings.items():
        a = np.array(v)
        n = len(a)
        mx = np.array([a[max(0, i - SMOOTH):i + SMOOTH + 1].max() for i in range(n)])
        swings[side] = [float(mx[max(0, i - SMOOTH):i + SMOOTH + 1].mean()) for i in range(n)]
        assert all(s >= r - 1e-9 for s, r in zip(swings[side], v))

    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    # Key the swing: new local = T(h) Rx(-a) T(-h) (parent_inverse @ basis0), back to basis.
    for side, rig in rigs.items():
        h = Vector(rig["hinge"])
        for obj in rig["moving"]:
            pinv, basis0 = rig["rest"][obj.name]
            local0 = pinv @ basis0
            prev = None
            for frame, angle in zip(frames, swings[side]):
                m = Matrix.Translation(h) @ Matrix.Rotation(-angle, 4, "X") @ Matrix.Translation(-h) @ local0
                basis = pinv.inverted() @ m
                loc, rot, scale = basis.decompose()
                eul = rot.to_euler(obj.rotation_mode, prev) if prev else rot.to_euler(obj.rotation_mode)
                prev = eul
                obj.location = loc
                obj.rotation_euler = eul
                obj.keyframe_insert("location", frame=frame, group="Hang outside cloth")
                obj.keyframe_insert("rotation_euler", frame=frame, group="Hang outside cloth")

    bpy.ops.wm.save_as_mainfile(filepath=out_path, copy=True)
    summary = {
        "source": bpy.data.filepath, "output": out_path, "clearance_m": CLEARANCE, "colliders": COLLIDERS + ["06 | V zipper tape ±1"],
        "frames": [scene.frame_start, scene.frame_end], "seconds": round(time.time() - t0, 1),
        "swing_deg": {side: {"max": round(math.degrees(max(v)), 2), "frames_swung": int(sum(a > 0 for a in v)),
                             "per_frame": [round(math.degrees(a), 3) for a in v],
                             "needed_per_frame": [round(math.degrees(a), 3) for a in need[side]]} for side, v in swings.items()},
        "unresolved": unresolved,
    }
    if report_path:
        with open(report_path, "w") as fh:
            json.dump(summary, fh, indent=1)
    print("SUMMARY", json.dumps({k: v for k, v in summary.items() if k != "swing_deg"}),
          {s: (d["max"], d["frames_swung"]) for s, d in summary["swing_deg"].items()})


main()
