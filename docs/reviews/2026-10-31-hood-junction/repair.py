"""Run once in the inspected live Blender; preserve the upper hood and body."""
import bisect
import json
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

import garment_state

ROOT = Path(bpy.data.filepath).parent.parent
OUT = ROOT / 'docs/reviews/2026-10-31-hood-junction'
CUT = 1.78
EDITABLE = {'04 | hood outer shell', '04 | hood dark inner lining', 'Neck inner facing'}
before = json.loads((OUT / 'before.json').read_text())
assert not garment_state.compare(before, garment_state.snapshot()), 'Live source changed'


def angle(p):
    return math.atan2(p.x, -p.y) % math.tau


body = bpy.data.objects['01 | continuous quilted body']
collar = sorted([v.co.copy() for v in body.data.vertices if abs(v.co.z - 1.745) < 1e-6], key=angle)
assert len(collar) == 128
angles = [angle(p) for p in collar]


def collar_at(a, inset=0.0, drop=0.0):
    i = bisect.bisect_right(angles, a)
    lo, hi = (i - 1) % len(collar), i % len(collar)
    a0, a1 = angles[lo], angles[hi]
    if a1 <= a0:
        a1 += math.tau
    if a < a0:
        a += math.tau
    p = collar[lo].lerp(collar[hi], (a - a0) / (a1 - a0))
    p.x *= 1 - inset
    p.y *= 1 - inset
    p.z -= drop
    return p


reports = {}
for name in ['04 | hood outer shell', '04 | hood dark inner lining']:
    obj = bpy.data.objects[name]
    inner = 'lining' in name
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv = bm.loops.layers.uv.active
    bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces),
                           dist=1e-7, plane_co=(0, 0, CUT), plane_no=(0, 0, 1),
                           clear_inner=True, clear_outer=False)
    top = sorted([v for v in bm.verts if abs(v.co.z - CUT) < 1e-6], key=lambda v: angle(v.co))
    assert len(top) > 60
    top_angles = [angle(v.co) for v in top]
    first = min(range(len(collar)), key=lambda i: abs(angles[i] - top_angles[0]))
    last = min(range(len(collar)), key=lambda i: abs(angles[i] - top_angles[-1]))
    root_angles = angles[first:last + 1]
    assert len(root_angles) > 70
    inset, drop = (0.035, 0.012) if inner else (0.0, 0.0)
    lower = [bm.verts.new(collar_at(a, inset, drop)) for a in root_angles]
    # New UVs extend the existing cut boundary; untouched upper face loops survive.
    top_uv = [v.link_loops[0][uv].uv.copy() for v in top]
    added = []

    def face(verts, uvs):
        f = bm.faces.new(verts)
        f.smooth = True
        for loop, coord in zip(f.loops, uvs):
            loop[uv].uv = coord
        added.append(f)

    previous = lower
    previous_angles = root_angles
    previous_uv = [Vector(((a - top_angles[0]) / math.tau, 0.0)) for a in root_angles]
    for step in range(1, 6):
        t = step / 5
        row = top if step == 5 else []
        row_uv = []
        for i, (v, a) in enumerate(zip(top, top_angles)):
            a_root = root_angles[0] + (a - top_angles[0]) / (top_angles[-1] - top_angles[0]) * (root_angles[-1] - root_angles[0])
            p = collar_at(a_root, inset, drop).lerp(v.co, t)
            # Mild fullness vanishes at both sewn interfaces.
            fullness = 0.0008 * math.sin(math.pi * t) ** 2
            p.x += math.sin(a) * fullness
            p.y -= math.cos(a) * fullness
            if step != 5:
                row.append(bm.verts.new(p))
            row_uv.append(top_uv[i] + Vector((0, -(1 - t) * 0.055)))
        # Triangulated zipper strip supports the differing native loop counts.
        pa = [(a - previous_angles[0]) / (previous_angles[-1] - previous_angles[0]) for a in previous_angles]
        ta = [(a - top_angles[0]) / (top_angles[-1] - top_angles[0]) for a in top_angles]
        i = j = 0
        while i < len(previous) - 1 or j < len(row) - 1:
            if j == len(row) - 1 or (i < len(previous) - 1 and pa[i + 1] < ta[j + 1]):
                face([previous[i], previous[i + 1], row[j]], [previous_uv[i], previous_uv[i + 1], row_uv[j]])
                i += 1
            else:
                face([previous[i], row[j + 1], row[j]], [previous_uv[i], row_uv[j + 1], row_uv[j]])
                j += 1
        previous, previous_angles, previous_uv = row, top_angles, row_uv
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if inner:
        # Lining is viewed from the garment interior.
        outward = sum(f.normal.dot(Vector((f.calc_center_median().x, f.calc_center_median().y, f.calc_center_median().z - 1.88))) for f in bm.faces)
        if outward > 0:
            bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    bm.to_mesh(obj.data)
    obj.data.update()
    reports[name] = {'cut_z': CUT, 'root_vertices': len(lower), 'cut_vertices': len(top),
                     'new_faces': len(added), 'body_root_inset_fraction': inset, 'body_root_drop': drop}
    bm.free()

# Turn the existing facing into a folded lip following the actual collar,
# including the front arc where there is deliberately no hood surface.
obj = bpy.data.objects['Neck inner facing']
verts = []
for inset, drop in [(0, 0), (0.018, 0.0015), (0.035, 0.004), (0.035, 0.012), (0.035, 0.025)]:
    verts.extend(tuple(collar_at(a, inset, drop)) for a in angles)
faces = []
for row in range(4):
    for i in range(128):
        j = (i + 1) % 128
        faces.append((row * 128 + i, row * 128 + j, (row + 1) * 128 + j, (row + 1) * 128 + i))
materials = list(obj.data.materials)
mesh = bpy.data.meshes.new('Neck facing | fitted folded return')
mesh.from_pydata(verts, [], faces)
for material in materials:
    mesh.materials.append(material)
for polygon in mesh.polygons:
    polygon.use_smooth = True
obj.data = mesh
bpy.context.view_layer.update()
after = garment_state.snapshot()
changed = garment_state.compare(before, after)
assert set(changed) == EDITABLE, changed
(OUT / 'after.json').write_text(json.dumps(after, indent=2))
(OUT / 'geometry-check.json').write_text(json.dumps({'changed': changed, 'protected_objects': len(before) - len(EDITABLE),
    'protected_comparison': 'PASS', 'hidden_construction': 'interpretation from existing geometry, not a verified sewing pattern',
    'repair': reports}, indent=2))
print(json.dumps({'changed': changed, 'repair': reports}, indent=2))
