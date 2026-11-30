"""Author the bounded P3b trial through live MCP in its separate source."""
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
DESTINATION = ROOT / 'source/studies/techdown-parkas-p3b.blend'
assert Path(bpy.data.filepath) == DESTINATION
PRODUCT = bpy.data.collections['TechDown | product geometry']
CONTROL = bpy.data.objects['Utekos TechDown - Havdyp']
BODY = bpy.data.objects['01 | continuous quilted body']
BASE = .9927679
TOP = 1.735
STEPS = 16
OPEN = 'P3b | glidelås åpning'
LIFT = 'P3b | innvendig løft'
ACTIVE = 'P3b | aktiv'
assert OPEN not in CONTROL, 'Trial already authored; reopen its untouched checkpoint to retry'

spec = importlib.util.spec_from_file_location('p3b_protection', ROOT / 'scripts/garment_state.py')
gs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gs)
before = gs.snapshot()
assert not gs.compare(json.loads((OUT / 'live-before.json').read_text()), before)


def array(points):
    values = np.empty(len(points) * 3, dtype=np.float32)
    points.foreach_get('co', values)
    return values.reshape(-1, 3)


def smooth(t):
    t = max(0., min(1., t))
    return t * t * (3 - 2 * t)


paths = {}
for side in (-1, 1):
    obj = bpy.data.objects[f'06 | V zipper tape {side}']
    v = [obj.matrix_world @ p.co for p in obj.data.vertices]
    p = [(v[j * 4 + 2] + v[(181 + j) * 4 + 2]) * .5 for j in range(181)]
    paths[side] = sorted(p, key=lambda q: q.z)


def path(side, z):
    points = paths[side]
    return Vector(tuple(float(np.interp(z, [p.z for p in points], [p[a] for p in points]))
                        for a in range(3)))


def central(p):
    return p[1] < 0 and path(-1, p[2]).x - 1e-7 <= p[0] <= path(1, p[2]).x + 1e-7


def opening(p, amount):
    if amount == 0 or p[2] <= BASE:
        return np.asarray(p)
    hinge = TOP - (TOP - BASE) * amount
    bend = smooth((p[2] - hinge) / .08)
    angle = math.radians(38) * amount * bend
    y, z = p[1] + .085, p[2] - hinge
    return np.array((p[0], -.085 + y * math.cos(angle) - z * math.sin(angle),
                     hinge + y * math.sin(angle) + z * math.cos(angle)))


def gated_driver(key, prop, index):
    driver = key.driver_add('value').driver
    for name, data_path in [('p', prop), ('active', ACTIVE)]:
        variable = driver.variables.new()
        variable.name = name
        variable.type = 'SINGLE_PROP'
        variable.targets[0].id = CONTROL
        variable.targets[0].data_path = f'[{json.dumps(data_path, ensure_ascii=False)}]'
    driver.expression = f'max(0.0, 1.0-abs(p*{STEPS}-{index})) if active else 0.0'


def add_keys(obj, prop, function, flags=None):
    basis = obj.data.shape_keys.key_blocks[0] if obj.data.shape_keys else obj.shape_key_add(name='Basis')
    coordinates = array(basis.data)
    for j in range(1, STEPS + 1):
        key = obj.shape_key_add(name=f'{prop} {j:02d}/{STEPS}')
        points = np.array([function(p, j / STEPS, i) if flags is None or flags[i] else p
                           for i, p in enumerate(coordinates)], dtype=np.float32)
        key.data.foreach_set('co', points.ravel())
        gated_driver(key, prop, j)


def cut_mesh(obj, weld_base=False):
    """Split quads on the actual chain, interpolate every old key and loop UV."""
    old = obj.data
    original = array(old.vertices)
    old_keys = {k.name: array(k.data) for k in old.shape_keys.key_blocks} if old.shape_keys else {}
    weights = [{i: 1.} for i in range(len(original))]
    coords = [p.copy() for p in original]
    flags = [central(p) and p[2] > BASE + 1e-6 for p in original]
    tokens = {}
    faces, face_uvs, materials, smoothing = [], [], [], []
    uv_layers = list(old.uv_layers)

    def co(w):
        return sum((original[i] * v for i, v in w.items()), np.zeros(3))

    def distance(w, side):
        p = co(w)
        return p[0] - path(side, p[2]).x

    def mix(a, b, t):
        result = {i: (1 - t) * w for i, w in a.items()}
        for i, w in b.items():
            result[i] = result.get(i, 0) + t * w
        return {i: w for i, w in result.items() if w > 1e-9}

    def clip(poly, side, sign):
        result = []
        for a, b in zip(poly, poly[1:] + poly[:1]):
            da, db = sign * distance(a, side), sign * distance(b, side)
            if da >= -1e-9:
                result.append(a)
            if (da > 1e-9 and db < -1e-9) or (da < -1e-9 and db > 1e-9):
                result.append(mix(a, b, da / (da - db)))
        return result

    def vertex(w, front):
        if len(w) == 1:
            return next(iter(w))
        p = co(w)
        label = front if not weld_base or p[2] > BASE + 1e-6 else False
        token = (tuple((i, round(v, 8)) for i, v in sorted(w.items())), label)
        if token not in tokens:
            tokens[token] = len(coords)
            coords.append(p)
            weights.append(w)
            flags.append(bool(label))
        return tokens[token]

    modified_faces = 0
    for polygon in old.polygons:
        poly = [{i: 1.} for i in polygon.vertices]
        points = original[list(polygon.vertices)]
        split = max(points[:, 1]) < 0 and min(points[:, 2]) >= BASE - 1e-6
        if split:
            parts = [(clip(poly, -1, -1), False),
                     (clip(clip(poly, -1, 1), 1, -1), True),
                     (clip(poly, 1, 1), False)]
            parts = [(p, f) for p, f in parts if len(p) >= 3]
            modified_faces += len(parts) > 1
        else:
            # Insert the new slit-root vertex in the adjacent lower face too.
            if weld_base and max(points[:, 2]) >= BASE - 1e-6 and min(points[:, 2]) < BASE - 1e-6:
                expanded = []
                for a, b in zip(poly, poly[1:] + poly[:1]):
                    expanded.append(a)
                    if abs(co(a)[2] - BASE) < 1e-6 and abs(co(b)[2] - BASE) < 1e-6 and co(a)[1] < 0 and co(b)[1] < 0:
                        crossings = []
                        for side in (-1, 1):
                            da, db = distance(a, side), distance(b, side)
                            if da * db < 0:
                                t = da / (da - db)
                                crossings.append((t, mix(a, b, t)))
                        expanded.extend(w for _, w in sorted(crossings))
                poly = expanded
            parts = [(poly, False)]
        per_layer = [{i: layer.data[loop].uv.copy() for i, loop in zip(polygon.vertices, polygon.loop_indices)}
                     for layer in uv_layers]
        for points, front in parts:
            ids = [vertex(w, front) for w in points]
            assert len(set(ids)) == len(ids), (obj.name, ids)
            faces.append(ids)
            materials.append(polygon.material_index)
            smoothing.append(polygon.use_smooth)
            face_uvs.append([[sum((source[i] * v for i, v in w.items()), Vector((0, 0)))
                              for w in points] for source in per_layer])
    mesh = bpy.data.meshes.new(old.name + ' | P3b split on chain')
    mesh.from_pydata(coords, [], faces)
    mesh.update()
    for material in old.materials:
        mesh.materials.append(material)
    for p, material, smooth_face in zip(mesh.polygons, materials, smoothing):
        p.material_index = material
        p.use_smooth = smooth_face
    for layer_index, old_layer in enumerate(uv_layers):
        layer = mesh.uv_layers.new(name=old_layer.name)
        for polygon, layers in zip(mesh.polygons, face_uvs):
            for loop, uv in zip(polygon.loop_indices, layers[layer_index]):
                layer.data[loop].uv = uv
    obj.data = mesh
    for name, values in old_keys.items():
        key = obj.shape_key_add(name=name)
        key.data.foreach_set('co', np.array([sum((values[i] * v for i, v in w.items()), np.zeros(3))
                                            for w in weights], dtype=np.float32).ravel())
    return np.array(flags), weights, {'original_vertices': len(original), 'new_vertices': len(coords),
                                      'split_faces': modified_faces, 'original_polygons': len(old.polygons),
                                      'new_polygons': len(faces)}


body_flags, body_weights, body_cut = cut_mesh(BODY, weld_base=True)
facing = bpy.data.objects['Neck inner facing']
facing_flags, _, facing_cut = cut_mesh(facing)
for obj in (BODY, facing):
    if any(len(p.vertices) > 4 for p in obj.data.polygons):
        modifier = obj.modifiers.new('P3b | tangent-safe cut faces', 'TRIANGULATE')
        modifier.min_vertices = 5

# Rebuild only seam portions hidden by the two zipper tapes; no floating bridge.
seam_flags = {}
for name in [f'Body seam {z:.3f}' for z in (1.155, 1.315, 1.465, 1.595, 1.745)]:
    obj = bpy.data.objects[name]
    old = obj.data
    source = [Vector(p.co[:3]) for p in old.splines[0].points]
    pieces, piece = [], []
    for a, b in zip(source, source[1:] + source[:1]):
        cuts = [0., 1.]
        for side in (-1, 1):
            for margin in (-.005, .005):
                da, db = a.x - path(side, a.z).x - margin, b.x - path(side, b.z).x - margin
                if da * db < 0 and max(a.y, b.y) < 0:
                    cuts.append(da / (da - db))
        cuts.sort()
        for lo, hi in zip(cuts, cuts[1:]):
            mid = a.lerp(b, (lo + hi) / 2)
            hidden = mid.y < 0 and any(abs(mid.x - path(side, mid.z).x) < .005001 for side in (-1, 1))
            if hidden:
                if piece:
                    pieces.append(piece)
                    piece = []
            else:
                start, end = a.lerp(b, lo), a.lerp(b, hi)
                if not piece:
                    piece.append(start)
                piece.append(end)
    if piece:
        pieces.append(piece)
    if len(pieces) > 1 and (pieces[0][0] - pieces[-1][-1]).length < 1e-7:
        pieces[0] = pieces[-1][:-1] + pieces[0]
        pieces.pop()
    curve = bpy.data.curves.new(old.name + ' | stops beneath tapes', 'CURVE')
    for attr in ('dimensions', 'bevel_depth', 'bevel_resolution', 'resolution_u', 'use_fill_caps'):
        setattr(curve, attr, getattr(old, attr))
    for material in old.materials:
        curve.materials.append(material)
    for points in pieces:
        spline = curve.splines.new('POLY')
        spline.points.add(len(points) - 1)
        for p, co in zip(spline.points, points):
            p.co = (*co, 1)
    obj.data = curve
    seam_flags[name] = [central(p) for points in pieces for p in points]

CONTROL[OPEN], CONTROL[LIFT], CONTROL[ACTIVE] = 0., 0., True
CONTROL['Parkas tilstand'] = 0
for name in (OPEN, LIFT):
    CONTROL.id_properties_ui(name).update(min=0., max=1., soft_min=0., soft_max=1.,
        description='Avgrenset P3b-prøve. Native bevegelse, ikke animert GLB eller fysisk simulering.')

# Old P3a coordinates remain available under the original state switch.
for obj in PRODUCT.objects:
    shape = getattr(obj.data, 'shape_keys', None)
    if not shape:
        continue
    for i, name in enumerate(('Parkas | standard', 'Parkas | kortere'), start=1):
        key = shape.key_blocks.get(name)
        if not key:
            continue
        try:
            key.driver_remove('value')
        except TypeError:
            pass
        driver = key.driver_add('value').driver
        for variable_name, prop in [('state', 'Parkas tilstand'), ('active', ACTIVE)]:
            variable = driver.variables.new()
            variable.name = variable_name
            variable.type = 'SINGLE_PROP'
            variable.targets[0].id = CONTROL
            variable.targets[0].data_path = f'[{json.dumps(prop, ensure_ascii=False)}]'
        driver.expression = f'1.0 if state == {i} and not active else 0.0'

opening_objects = {BODY.name: body_flags, facing.name: facing_flags}
opening_objects.update(seam_flags)
for obj in PRODUCT.objects:
    if obj.name == '05 | insulated hand muff' or obj.name.startswith('Muff '):
        n = len(obj.data.vertices) if obj.type == 'MESH' else sum(len(s.points) for s in obj.data.splines)
        opening_objects[obj.name] = [True] * n
for side in (-1, 1):
    name = f'06 | V zipper tape {side}'
    # The inner tape is +X on the left chain, -X on the right chain.
    opening_objects[name] = [side == 1] * 724 + [side == -1] * 724
teeth = bpy.data.objects['06 | zipper teeth']
assert len(teeth.data.vertices) % 6 == 0
tooth_flags = []
for start in range(0, len(teeth.data.vertices), 6):
    centroid = sum((teeth.data.vertices[i].co for i in range(start, start + 6)), Vector()) / 6
    side = -1 if centroid.x < 0 else 1
    inner = side * (centroid.x - path(side, centroid.z).x) < 0
    tooth_flags.extend([inner] * 6)
opening_objects[teeth.name] = tooth_flags
for name, flags in opening_objects.items():
    add_keys(bpy.data.objects[name], OPEN, lambda p, t, i: opening(p, t), flags)

# Move complete, unmodified original slider assemblies rigidly down each chain.
rigs = []
for side in (-1, 1):
    names = [f'Zipper slider {side}', f'Orange zipper pull cord {side}',
             f'Rubber zipper pull {side}', f'Zipper pull {side} | original Utekos symbol']
    slider = bpy.data.objects[names[0]]
    corners = [slider.matrix_world @ Vector(p) for p in slider.bound_box]
    origin = sum(corners, Vector()) / 8
    rig = bpy.data.objects.new(f'P3b | original slider carriage {side}', None)
    PRODUCT.objects.link(rig)
    rig.parent = CONTROL
    rig.location = origin
    rig.empty_display_size = .012
    bpy.context.view_layer.update()
    for name in names:
        obj = bpy.data.objects[name]
        matrix = obj.matrix_world.copy()
        obj.parent = rig
        obj.matrix_parent_inverse = rig.matrix_world.inverted()
        obj.matrix_basis = matrix
    delta = origin - path(side, origin.z)
    samples = [path(side, origin.z + (BASE + .006 - origin.z) * j / STEPS) + delta
               for j in range(STEPS + 1)]
    guides = bpy.data.collections.get('P3b | motion guides | excluded from GLB')
    if guides is None:
        guides = bpy.data.collections.new('P3b | motion guides | excluded from GLB')
        bpy.context.scene.collection.children.link(guides)
    curve = bpy.data.curves.new(f'P3b | original zipper path {side}', 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 1
    curve.use_path = True
    spline = curve.splines.new('POLY')
    spline.points.add(len(samples) - 1)
    for point, co in zip(spline.points, samples):
        point.co = (*co, 1)
    guide = bpy.data.objects.new(curve.name, curve)
    guides.objects.link(guide)
    guide.hide_render = True
    rig.location = (0, 0, 0)
    follow = rig.constraints.new('FOLLOW_PATH')
    follow.name = 'Original complete assembly follows zipper chain'
    follow.target = guide
    follow.use_fixed_location = True
    follow.use_curve_follow = False
    driver = follow.driver_add('offset_factor').driver
    variable = driver.variables.new()
    variable.name = 'p'
    variable.type = 'SINGLE_PROP'
    variable.targets[0].id = CONTROL
    variable.targets[0].data_path = f'[{json.dumps(OPEN, ensure_ascii=False)}]'
    variable = driver.variables.new()
    variable.name = 'active'
    variable.type = 'SINGLE_PROP'
    variable.targets[0].id = CONTROL
    variable.targets[0].data_path = f'[{json.dumps(ACTIVE, ensure_ascii=False)}]'
    driver.expression = 'p if active else 0.0'
    rigs.append(rig.name)

# A moving rounded turn transports material inward; it is not a linear blend
# between the full-length garment and the finished P3a endpoint.
source_body = array(BODY.data.shape_keys.key_blocks[0].data)
original_body = source_body[:body_cut['original_vertices']]
sections = {}
for p in original_body:
    sections.setdefault(round(float(p[2]), 7), []).append((math.atan2(p[1], p[0]), math.hypot(p[0], p[1])))
levels = sorted(sections)
profiles = []
for z in levels:
    ring = sorted(sections[z])
    profiles.append((np.array([ring[-1][0] - math.tau] + [p[0] for p in ring] + [ring[0][0] + math.tau]),
                     np.array([ring[-1][1]] + [p[1] for p in ring] + [ring[0][1]])))


def radius(theta, z):
    i = max(0, min(len(levels) - 2, bisect.bisect_right(levels, z) - 1))
    t = max(0., min(1., (z - levels[i]) / (levels[i + 1] - levels[i])))
    return (1 - t) * np.interp(theta, *profiles[i]) + t * np.interp(theta, *profiles[i + 1])


def turn(p, progress):
    if progress == 0:
        return np.asarray(p)
    x, y, z = p
    theta = math.atan2(y, x)
    start = .06 + (.535 - .06) * progress
    if z >= start:
        return np.asarray(p)
    r = min(.020, (start - .06) / math.pi)
    s = start - z
    angle = min(math.pi, s / r)
    offset = math.hypot(x, y) - radius(theta, z)
    if s <= math.pi * r:
        new_z = start - r * math.sin(angle)
        rho = radius(theta, new_z) - r * (1 - math.cos(angle)) + offset * math.cos(angle)
    else:
        new_z = start + (s - math.pi * r) * .9462
        rho = radius(theta, new_z) - 2 * r - offset
    return np.array((rho * math.cos(theta), rho * math.sin(theta), new_z))


anchor_report = json.loads((ROOT / 'docs/reviews/2026-11-05-parka-drawcord/construction.json').read_text())
anchor0, anchor1 = np.array(anchor_report['anchors'][:2])
lift_names = [obj.name for obj in PRODUCT.objects if getattr(obj.data, 'shape_keys', None)
              and obj.data.shape_keys.key_blocks.get('Parkas | standard')]
for name in lift_names:
    obj = bpy.data.objects[name]
    basis = array(obj.data.shape_keys.key_blocks[0].data)
    target = array(obj.data.shape_keys.key_blocks['Parkas | standard'].data)
    correction = np.array([target[i] - turn(p, 1.) for i, p in enumerate(basis)])
    cord = name.startswith('Bottom drawcord')

    def lift(p, t, i):
        if cord:
            anchor = turn(anchor0, t) + t ** 4 * (anchor1 - turn(anchor0, 1.))
            local = p - anchor0
            a = math.pi * smooth(t)
            rotated = np.array((local[0] * math.cos(a) - local[1] * math.sin(a),
                                local[0] * math.sin(a) + local[1] * math.cos(a), local[2]))
            return target[i] if t == 1 else anchor + rotated
        return turn(p, t) + t ** 4 * correction[i]

    add_keys(obj, LIFT, lift)

scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start, scene.frame_end = 1, 225
for prop, keys in [(OPEN, [(1, 0.), (49, 1.), (169, 1.), (217, 0.), (225, 0.)]),
                   (LIFT, [(1, 0.), (61, 0.), (157, 1.), (225, 1.)])]:
    for frame, value in keys:
        CONTROL[prop] = value
        CONTROL.keyframe_insert(data_path=f'[{json.dumps(prop, ensure_ascii=False)}]', frame=frame,
                                group='P3b | avgrenset mekanismeprøve')
for frame, label in [(1, 'Langform'), (49, 'Glidelåser åpne'), (61, 'Løft starter'),
                     (157, 'Original nederkant innvendig'), (169, 'Lukking starter'), (217, 'Parkas endestilling')]:
    scene.timeline_markers.new(label, frame=frame)
scene.frame_set(1)
CONTROL.update_tag()
# Recompile after introducing the custom properties and their animation.
for obj in PRODUCT.objects:
    shape = getattr(obj.data, 'shape_keys', None)
    if shape and shape.animation_data:
        for fcurve in shape.animation_data.drivers:
            fcurve.driver.expression = fcurve.driver.expression.rstrip() + ' '
    if obj.animation_data:
        for fcurve in obj.animation_data.drivers:
            fcurve.driver.expression = fcurve.driver.expression.rstrip() + ' '
bpy.context.view_layer.update()
after = gs.snapshot()
allowed = set(opening_objects) | set(lift_names) | {CONTROL.name, *rigs}
allowed |= {name for side in (-1, 1) for name in
            [f'Zipper slider {side}', f'Orange zipper pull cord {side}', f'Rubber zipper pull {side}',
             f'Zipper pull {side} | original Utekos symbol']}
changed = gs.compare(before, after)
assert not set(changed) - allowed, changed
report = {'body_cut': body_cut, 'facing_cut': facing_cut,
          'opening_objects': sorted(opening_objects), 'lift_objects': sorted(lift_names),
          'allowed': sorted(allowed), 'protected_objects': len(set(before) - allowed),
          'protected_comparison': 'PASS', 'changed_objects': changed,
          'slider_carriages': rigs, 'curve_seam_openings': list(seam_flags),
          'controls': [OPEN, LIFT, ACTIVE], 'sample_targets_per_motion': STEPS,
          'timeline': {'fps': 24, 'start': 1, 'end': 225},
          'limits': ['Authored native technical trial, not physical cloth simulation.',
                     'No hand contact or explicit cinching action; these remain a separate refinement.',
                     'Static GLB pipeline is unchanged; no animated web export.']}
(OUT / 'construction.json').write_text(json.dumps(report, indent=2) + '\n')
(OUT / 'after.json').write_text(json.dumps(after))
bpy.ops.wm.save_as_mainfile(filepath=str(DESTINATION))
print(json.dumps(report, indent=2))
