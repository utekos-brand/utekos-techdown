"""Seat the existing hood trim on the repaired local junction."""
import json
import math
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import garment_state

OUT = Path(bpy.data.filepath).parent.parent / 'docs/reviews/2026-10-31-hood-junction'
outer = bpy.data.objects['04 | hood outer shell']
roots = sorted([v.co.copy() for v in outer.data.vertices if abs(v.co.z - 1.745) < 1e-6], key=lambda p: math.atan2(p.x, -p.y) % math.tau)
body_ring = sorted([v.co.copy() for v in bpy.data.objects['01 | continuous quilted body'].data.vertices if abs(v.co.z - 1.745) < 1e-6], key=lambda p: math.atan2(p.x, -p.y) % math.tau)


def ring_at(a):
    a %= math.tau
    angles = [math.atan2(p.x, -p.y) % math.tau for p in body_ring]
    for i, lo in enumerate(angles):
        hi = angles[(i + 1) % len(angles)]
        if hi < lo:
            hi += math.tau
        test = a + math.tau if a < lo else a
        if lo <= test <= hi:
            return body_ring[i].lerp(body_ring[(i + 1) % len(angles)], (test - lo) / (hi - lo))
    raise RuntimeError('No collar interval')


trim = bpy.data.objects['Hood opening | bound fabric edge']
points = trim.data.splines[0].points
low = [i for i, p in enumerate(points) if p.co.z < 1.78]
start, end = low[0] - 1, low[-1] + 1
a, b = Vector(points[start].co[:3]), Vector(points[end].co[:3])
right, left = roots[0], roots[-1]
right_angle = math.atan2(right.x, -right.y)
left_angle = math.atan2(left.x, -left.y)
for i in low:
    t = (i - start) / (end - start)
    if t < 0.24:
        p = a.lerp(right, t / 0.24)
    elif t > 0.76:
        p = left.lerp(b, (t - 0.76) / 0.24)
    else:
        p = ring_at(right_angle + (left_angle - right_angle) * (t - 0.24) / 0.52)
    points[i].co = (*p, 1)

bpy.context.view_layer.update()
tree = BVHTree.FromObject(outer, bpy.context.evaluated_depsgraph_get())
for name in ['Hood panel stitch -0.038', 'Hood panel stitch 0.038']:
    obj = bpy.data.objects[name]
    points = obj.data.splines[0].points
    minimum = min(p.co.z for p in points)
    for point in points:
        if point.co.z >= 1.78:
            continue
        z = 1.7454 + (point.co.z - minimum) / (1.78 - minimum) * (1.78 - 1.7454)
        hit, normal, _, _ = tree.ray_cast(Vector((point.co.x, 0.3, z)), Vector((0, -1, 0)))
        assert hit is not None, (name, z)
        point.co = (*(hit + normal * 0.00025), 1)

bpy.context.view_layer.update()
before = json.loads((OUT / 'before.json').read_text())
after = garment_state.snapshot()
changed = garment_state.compare(before, after)
expected = {'04 | hood dark inner lining', '04 | hood outer shell', 'Neck inner facing',
            'Hood opening | bound fabric edge', 'Hood panel stitch -0.038', 'Hood panel stitch 0.038'}
assert set(changed) == expected, changed
(OUT / 'after.json').write_text(json.dumps(after, indent=2))
report = json.loads((OUT / 'geometry-check.json').read_text())
report.update(changed=changed, protected_objects=len(before) - len(expected),
              trim='Existing lower hood binding and stitch tails seated on repaired surface; upper coordinates preserved')
(OUT / 'geometry-check.json').write_text(json.dumps(report, indent=2))
print(json.dumps({'changed': changed, 'protected': len(before) - len(expected)}, indent=2))
