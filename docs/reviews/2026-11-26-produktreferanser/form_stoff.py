"""Run against the saved long-form master to author a reversible static study."""
import hashlib
import json
import math
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from garment_state import compare, snapshot

SOURCE = ROOT / "source/techdown.blend"
DEST = ROOT / "source/studies/techdown-langform-stoffolder.blend"
BODY = "01 | continuous quilted body"
KEY = "Stoffolder | front under delesøm"
# Fold widths, lean and spacing vary along the gathers in C069 and IMG_0035.
# Artist-fit stations in model coordinates, from hem upwards.
STATIONS = (.06, .20, .35, .50, .665, .855)
STARTS = (
    (-.151, -.117, -.067, -.031, .046, .094, .137),
    (-.139, -.085, -.044, .008, .081, .118, .153),
    (-.155, -.113, -.073, .017, .049, .107, .146),
    (-.149, -.092, -.047, -.013, .061, .096, .148),
    (-.158, -.120, -.060, .009, .075, .122, .151),
)


def ease(t):
    t = min(1.0, max(0.0, t))
    return t*t*(3.0-2.0*t)


def fold_depth(x, y, z):
    if y >= -.050 or z <= .130 or z >= .842:
        return 0.0
    band = next(i for i, high in enumerate(STATIONS[1:]) if z < high)
    low, high = STATIONS[band:band+2]
    # Keep the stitch seats and the hem facing at their original coordinates.
    envelope = (ease((z-low-.006)/.015) * ease((high-z-.006)/.015)
                * ease((z-.130)/.023) * ease((.842-z)/.015)
                * ease((-y-.050)/.035))
    if not envelope:
        return 0.0
    total = 0.0
    for k, root in enumerate(STARTS[band]):
        upper = (band+k) % 4 != 1
        distance = high-z if upper else z-low
        reach = .042 + .031*(.5+.5*math.sin(8.7*k+band))
        strength = math.exp(-(distance/reach)**2)
        lean = .30*math.sin(1.86*k+.94*band)
        center = root + lean*distance + .004*math.sin(distance*24+k)-.004*math.sin(k)
        width = .0085 + .003*(.5+.5*math.cos(2.2*k-band)) + .024*distance
        s = (x-center)/width
        # A compressed trough and a softer shoulder catch the light differently.
        profile = math.exp(-s*s) - .54*math.exp(-((s-1.28)/1.35)**2)
        total += strength*profile*(.006+.003*(.5+.5*math.sin(k+2*band)))
    return total*envelope


if Path(bpy.data.filepath).resolve() != SOURCE or DEST.exists():
    raise RuntimeError("Expected the long-form source and a new study path")
before = snapshot()
body = bpy.data.objects[BODY]
if body.data.users != 1 or body.data.shape_keys or body.modifiers:
    raise RuntimeError("Inspect the changed body construction before rerunning this study")
body.shape_key_add(name="Basis")
key = body.shape_key_add(name=KEY)
depths = []
for vertex, point in zip(body.data.vertices, key.data):
    x, y, z = vertex.co
    delta = fold_depth(x, y, z)
    if delta:
        point.co.y += delta
        depths.append(point.co.y-y)
key.value = 1.0
bpy.context.view_layer.update()
after = snapshot()
changed = compare(before, after)
if changed != [BODY]:
    raise RuntimeError(f"Unexpected evaluated difference: {changed}")
for field in before[BODY]:
    if field != "evaluated" and before[BODY][field] != after[BODY][field]:
        raise RuntimeError(f"Body source changed: {field}")
for field in before[BODY]["evaluated"]:
    if field != "vertices" and before[BODY]["evaluated"][field] != after[BODY]["evaluated"][field]:
        raise RuntimeError(f"Body topology or UV changed: {field}")
key.value = 0.0
bpy.context.view_layer.update()
if compare(before, snapshot()):
    raise RuntimeError("Zero strength must reproduce the entire original product")
key.value = 1.0
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(DEST), compress=True)
(HERE / "geometri.json").write_text(json.dumps({
    "source_sha256": hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
    "study_sha256": hashlib.sha256(DEST.read_bytes()).hexdigest(),
    "changed_object": BODY, "protected_objects": len(before)-1, "shape_key": KEY,
    "changed_vertices": sum(d != 0 for d in depths), "body_vertices": len(key.data),
    "min_max_y_delta_model_units": [min(depths), max(depths)],
    "original_at_zero": True, "body_basis_topology_uv_materials_identical": True,
}, indent=2)+"\n")
