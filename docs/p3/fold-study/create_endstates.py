"""Run in the native P3 study: preserve basis and turn the lower cloth inward."""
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
PRODUCT = bpy.data.collections['TechDown | product geometry']
BODY = bpy.data.objects['01 | continuous quilted body']
CONTROL = bpy.data.objects['Utekos TechDown - Havdyp']
RADIUS = 0.020
HEM = 0.060
HIP = 0.925
STATES = [('Parkas | standard', 0.535), ('Parkas | kortere', 0.610)]

spec = importlib.util.spec_from_file_location('p3_protection', ROOT / 'scripts/garment_state.py')
gs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gs)
before = json.loads((OUT / 'before.json').read_text())
assert not gs.compare(before, gs.snapshot()), 'Study differs from its protected checkpoint'

sections = {}
for vertex in BODY.data.vertices:
    p = BODY.matrix_world @ vertex.co
    sections.setdefault(round(p.z, 7), []).append((math.atan2(p.y, p.x), math.hypot(p.x, p.y)))
levels = sorted(sections)
profiles = []
for level in levels:
    ring = sorted(sections[level])
    profiles.append((np.array([ring[-1][0] - math.tau] + [p[0] for p in ring] + [ring[0][0] + math.tau]),
                     np.array([ring[-1][1]] + [p[1] for p in ring] + [ring[0][1]])))


def surface_radius(theta, z):
    index = max(0, min(len(levels) - 2, bisect.bisect_right(levels, z) - 1))
    weight = max(0, min(1, (z - levels[index]) / (levels[index + 1] - levels[index])))
    return (1 - weight) * np.interp(theta, *profiles[index]) + weight * np.interp(theta, *profiles[index + 1])


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def fold(point, start):
    x, y, z = point
    theta = math.atan2(y, x)
    start += 0.005 * math.sin(3 * theta + .6) + 0.002 * math.sin(7 * theta - 1)
    if z >= start:
        return point.copy()
    s = start - z
    arc = math.pi * RADIUS
    angle = min(math.pi, s / RADIUS)
    offset = math.hypot(x, y) - surface_radius(theta, z)
    if s <= arc:
        new_z = start - RADIUS * math.sin(angle)
        inset = RADIUS * (1 - math.cos(angle))
        radius = surface_radius(theta, new_z) - inset + offset * math.cos(angle)
    else:
        t = (s - arc) / (start - HEM - arc)
        # Fixed hip opening, with more gathered inner cloth at the shorter setting.
        new_z = start + (HIP - start) * t
        gather = math.sin(math.pi * max(0, min(1, t))) ** 2
        ripple = .003 * math.sin(19 * theta + 7 * t) + .002 * math.sin(31 * theta - 11 * t)
        radius = surface_radius(theta, new_z) - 2 * RADIUS - offset + gather * ripple
        radius -= .006 * smooth((t - .78) / .22)
    return Vector((radius * math.cos(theta), radius * math.sin(theta), new_z))


editable = []
for obj in PRODUCT.objects:
    if obj.type not in {'MESH', 'CURVE'}:
        continue
    if obj.name == BODY.name or obj.name.startswith('10 | rear pocket') or obj.name in {
        'Body seam 0.060', 'Body seam 0.200', 'Body seam 0.350', 'Body seam 0.500',
        'Hem lining | open underside', 'Bottom drawcord loop',
    }:
        editable.append(obj)

CONTROL['Parkas tilstand'] = 1
CONTROL.id_properties_ui('Parkas tilstand').update(min=0, max=2,
    description='P3a endestillinger: 0 lang, 1 standard, 2 kortere. Ikke en animasjon.')

for obj in editable:
    assert obj.data.shape_keys is None, obj.name
    if obj.type == 'CURVE':
        assert all(s.type == 'POLY' for s in obj.data.splines), obj.name
    basis = obj.shape_key_add(name='Basis | original langform')
    inverse = obj.matrix_world.inverted()
    for index, (name, start) in enumerate(STATES, start=1):
        key = obj.shape_key_add(name=name)
        for source, target in zip(basis.data, key.data):
            world = obj.matrix_world @ source.co
            target.co = inverse @ fold(world, start)
        driver = key.driver_add('value').driver
        variable = driver.variables.new()
        variable.name = 'state'
        variable.type = 'SINGLE_PROP'
        variable.targets[0].id = CONTROL
        variable.targets[0].data_path = '["Parkas tilstand"]'
        driver.expression = f'1.0 if state == {index} else 0.0'

bpy.context.view_layer.update()
after = gs.snapshot()
allowed = {obj.name for obj in editable} | {CONTROL.name}
changed = gs.compare(before, after)
assert not (set(changed) - allowed), changed
upper = [v.index for v in BODY.data.vertices if v.co.z >= .995]
assert all((key.data[i].co - BODY.data.vertices[i].co).length == 0
           for key in BODY.data.shape_keys.key_blocks for i in upper)
assert gs.mesh_hash(BODY.data) == before[BODY.name]['source']

# Pack the new original photographs as references, outside the exported collection.
refs = bpy.data.collections.get('P3a | original parkas references | NOT A VERIFIED FOLD')
if refs:
    refs.name = 'P3a | original references | mechanism described by owner'
    for index, filename in enumerate(['front-photo.png', 'back-photo.png', 'side-motion-photo.png']):
        image = bpy.data.images.load(str(ROOT / 'references/parkas/user-2026-11-02' / filename), check_existing=True)
        image.pack()
        obj = bpy.data.objects.new('P3a reference | ' + filename, None)
        refs.objects.link(obj)
        obj.empty_display_type = 'IMAGE'
        obj.data = image
        obj.empty_display_size = 1.6
        obj.location = (1.6 + index * .8, .35, 1.05)
        obj.rotation_euler.x = math.pi / 2
        obj.hide_render = True

report = {'changed': changed, 'editable': sorted(allowed), 'protected_objects': len(before) - len(allowed),
          'protected_comparison': 'PASS', 'body_basis_topology_uv': 'PASS',
          'upper_body_vertices_protected': len(upper), 'upper_body_max_displacement': 0,
          'shape_key_objects': len(editable), 'controller': CONTROL.name + ' [Parkas tilstand]',
          'states': {'0': 'Original long basis', '1': 'Standard inward fold', '2': 'Shorter inward fold'},
          'model_units': {'inner_hem_hip_z': HIP, 'turn_radius': RADIUS, 'standard_turn_start_z': STATES[0][1],
                          'shorter_turn_start_z': STATES[1][1]},
          'limits': ['Reference-led end states; no physical cloth simulation or material-length calibration.',
                     'Endpoint switch only; interpolation is not the lift sequence.',
                     'Existing drawcord and toggle details still need reference verification.']}
(OUT / 'construction.json').write_text(json.dumps(report, indent=2) + '\n')
(OUT / 'after.json').write_text(json.dumps(after))
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'source/studies/techdown-parkas-p3a.blend'))
print(json.dumps(report))
