"""Straighten the two folded hems without cutting or changing the long basis."""
import bisect
import importlib.util
import json
import math
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
BODY = bpy.data.objects['01 | continuous quilted body']
RADIUS = .020
HIP = .925
OUTER_BLEND = .045
INNER_BLEND = .060
OLD = json.loads((OUT / 'keys-before.json').read_text())
rows = {}
for point in OLD[BODY.name]['Basis | original langform']:
    x, y, z = point
    rows.setdefault(round(z, 7), []).append((math.atan2(y, x), math.hypot(x, y)))
levels = sorted(rows)
profiles = []
for z in levels:
    ring = sorted(rows[z])
    profiles.append((np.array([ring[-1][0] - math.tau] + [p[0] for p in ring] + [ring[0][0] + math.tau]),
                     np.array([ring[-1][1]] + [p[1] for p in ring] + [ring[0][1]])))


def surface_radius(theta, z):
    i = max(0, min(len(levels) - 2, bisect.bisect_right(levels, z) - 1))
    t = max(0, min(1, (z - levels[i]) / (levels[i + 1] - levels[i])))
    return float((1 - t) * np.interp(theta, *profiles[i]) + t * np.interp(theta, *profiles[i + 1]))


def smootherstep(t):
    t = max(0, min(1, t))
    return t * t * t * (t * (t * 6 - 15) + 10)


def ellipse_at(z):
    angles = np.linspace(-math.pi, math.pi, 256, endpoint=False)
    radius = np.array([surface_radius(t, z) for t in angles])
    design = np.stack([np.cos(angles) ** 2, np.sin(angles) ** 2], axis=1)
    inverse_axes, *_ = np.linalg.lstsq(design, radius ** -2, rcond=None)
    assert np.all(inverse_axes > 0)
    return tuple(float(1 / math.sqrt(v)) for v in inverse_axes)


def hem_point(point, start, axes):
    x, y, z = point
    theta = math.atan2(y, x)
    a, b = axes
    radius = 1 / math.sqrt((math.cos(theta) / a) ** 2 + (math.sin(theta) / b) ** 2)
    rim = Vector((radius * math.cos(theta), radius * math.sin(theta), 0))
    outward = Vector((rim.x / a ** 2, rim.y / b ** 2, 0)).normalized()
    trim_offset = math.hypot(x, y) - surface_radius(theta, z)
    s = start - z
    arc = math.pi * RADIUS
    if s < 0:
        weight = 1 - smootherstep(-s / OUTER_BLEND)
        result = rim + outward * trim_offset
        result.z = z
    elif s <= arc:
        weight = 1
        angle = s / RADIUS
        result = rim + outward * (trim_offset * math.cos(angle) - RADIUS * (1 - math.cos(angle)))
        result.z = start - RADIUS * math.sin(angle)
    else:
        weight = 1 - smootherstep((s - arc) / INNER_BLEND)
        result = rim - outward * (2 * RADIUS + trim_offset)
        t = (s - arc) / (start - .060 - arc)
        result.z = start + (HIP - start) * t
    return result, weight


spec = importlib.util.spec_from_file_location('hem_state', ROOT / 'scripts/garment_state.py')
gs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gs)
before = json.loads((OUT / 'study-before.json').read_text())
current = gs.snapshot()
previous = json.loads((OUT / 'after.json').read_text()) if (OUT / 'after.json').exists() else before
assert not gs.compare(before, current) or not gs.compare(previous, current), 'Unexpected study edits'
report = {}
for name, start in [('Parkas | standard', .535), ('Parkas | kortere', .610)]:
    # Keep the return inside the narrowest adjacent cloth section; otherwise
    # a fold beginning at a quilt crown makes a flared, rolled-looking hem.
    samples = [ellipse_at(start + OUTER_BLEND * i / 8) for i in range(9)]
    axes = tuple(min(axes[i] for axes in samples) for i in range(2))
    changed = 0
    maximum = 0
    for obj_name in [BODY.name, 'Body seam 0.500']:
        obj = bpy.data.objects[obj_name]
        basis = obj.data.shape_keys.key_blocks['Basis | original langform']
        key = obj.data.shape_keys.key_blocks[name]
        for i, point in enumerate(basis.data):
            old = Vector(OLD[obj_name][name][i])
            target, weight = hem_point(point.co, start, axes)
            key.data[i].co = old.lerp(target, weight)
            displacement = (key.data[i].co - old).length
            if displacement > 1e-8:
                changed += 1
                maximum = max(maximum, displacement)
            if old.z >= .70:
                assert displacement == 0, (obj_name, i)
    body_key = BODY.data.shape_keys.key_blocks[name]
    rings = {}
    for source, result in zip(BODY.data.vertices, body_key.data):
        rings.setdefault(round(source.co.z, 7), []).append(result.co.z)
    lowest_ring = min(rings, key=lambda z: min(rings[z]))
    values = rings[lowest_ring]
    report[name] = {'ellipse_axes_model_units': axes, 'changed_key_points': changed,
                    'max_displacement_model_units': maximum, 'lowest_ring_source_z': lowest_ring,
                    'hem_z': min(values), 'hem_ring_height_spread': max(values) - min(values),
                    'all_original_key_points_z_gte_0_70_unchanged': True}
bpy.context.view_layer.update()
after = gs.snapshot()
changed = gs.compare(before, after)
assert set(changed) <= {BODY.name, 'Body seam 0.500'}, changed
report['changed_evaluated_objects'] = changed
report['protected_objects'] = len(before) - 2
report['long_basis_uv_materials'] = 'unchanged'
(OUT / 'construction.json').write_text(json.dumps(report, indent=2) + '\n')
(OUT / 'after.json').write_text(json.dumps(after))
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'source/studies/techdown-parka-hem-candidate.blend'))
print(json.dumps(report))
