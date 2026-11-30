"""Refine only the P3b opening keys and add a length-matched hem cinch."""
import importlib.util
import json
import math
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
SOURCE = ROOT / 'source/studies/techdown-parkas-p3b.blend'
assert Path(bpy.data.filepath) == SOURCE
CONTROL = bpy.data.objects['Utekos TechDown - Havdyp']
PRODUCT = bpy.data.collections['TechDown | product geometry']
BODY = bpy.data.objects['01 | continuous quilted body']
OPEN, LIFT = 'P3b | glidelås åpning', 'P3b | innvendig løft'
CINCH, ACTIVE = 'P3b | snorstramming', 'P3b | aktiv'
assert CINCH not in CONTROL
spec = importlib.util.spec_from_file_location('drape_protection', ROOT / 'scripts/garment_state.py')
gs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gs)
assert not gs.compare(json.loads((OUT / 'before.json').read_text()), gs.snapshot())


def array(points):
    values = np.empty(len(points) * 3, dtype=np.float32)
    points.foreach_get('co', values)
    return values.reshape(-1, 3)


def key_hashes():
    return {o.name: {k.name: gs.coordinates(k.data, 'co', 3) for k in o.data.shape_keys.key_blocks}
            for o in PRODUCT.objects if getattr(o.data, 'shape_keys', None)}


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


before_keys = key_hashes()
(OUT / 'before-keys.json').write_text(json.dumps(before_keys, indent=2) + '\n')
construction = json.loads((ROOT / 'docs/p3/p3b-opening-lift/construction.json').read_text())
edited_keys = set()
for name in construction['opening_objects']:
    obj = bpy.data.objects[name]
    shape = obj.data.shape_keys
    basis = array(shape.key_blocks[0].data)
    old_open = array(shape.key_blocks[f'{OPEN} 16/16'].data)
    moving = np.linalg.norm(old_open - basis, axis=1) > 1e-8
    for j in range(1, 17):
        amount = j / 16
        hinge = 1.735 - (1.735 - .9927679) * amount
        distance = np.maximum(0, basis[:, 2] - hinge)
        samples = np.linspace(0, max(float(distance.max()), .001), 1025)
        # Integrate a smooth tangent field instead of rotating a rigid panel.
        angle = math.radians(150) * smooth(amount) * (1 - np.exp(-(samples / .20) ** 2))
        steps = np.diff(samples)
        y = np.r_[0, np.cumsum(-.5 * (np.sin(angle[1:]) + np.sin(angle[:-1])) * steps)]
        z = np.r_[0, np.cumsum(.5 * (np.cos(angle[1:]) + np.cos(angle[:-1])) * steps)]
        a = np.interp(distance, samples, angle)
        offset = basis[:, 1] + .085
        coords = basis.copy()
        coords[:, 1] = -.085 + np.interp(distance, samples, y) + offset * np.cos(a)
        coords[:, 2] = hinge + np.interp(distance, samples, z) + offset * np.sin(a)
        # A small transverse sag gives the free cloth a soft centre, while
        # the two zipper edges use exactly the same underlying bend.
        width = np.interp(basis[:, 2], [.992, 1.2, 1.5, 1.735], [.166, .155, .112, .075])
        sag = .008 * amount * np.sin(np.pi * np.clip(distance / .75, 0, 1)) ** 2
        coords[:, 2] -= sag * np.maximum(0, 1 - (basis[:, 0] / width) ** 2)
        coords[~moving | (basis[:, 2] <= hinge)] = basis[~moving | (basis[:, 2] <= hinge)]
        key = shape.key_blocks[f'{OPEN} {j:02d}/16']
        key.data.foreach_set('co', coords.ravel())
        edited_keys.add((name, key.name))

CONTROL[CINCH] = 0.
CONTROL.id_properties_ui(CINCH).update(min=0., max=1., soft_min=0., soft_max=1.,
    description='Innvendig originalkant samles, snor trekkes gjennom låsen. Teknisk tolkning.')


def driver(key, expression='c if active else 0.0'):
    d = key.driver_add('value').driver
    for name, prop in [('c', CINCH), ('active', ACTIVE)]:
        v = d.variables.new()
        v.name = name
        v.type = 'SINGLE_PROP'
        v.targets[0].id = CONTROL
        v.targets[0].data_path = f'[{json.dumps(prop, ensure_ascii=False)}]'
    d.expression = expression


def length(points, closed=False):
    q = np.vstack((points, points[0])) if closed else points
    return float(np.linalg.norm(np.diff(q, axis=0), axis=1).sum())


body_basis = array(BODY.data.shape_keys.key_blocks[0].data)
body_end = array(BODY.data.shape_keys.key_blocks[f'{LIFT} 16/16'].data)
hem_ids = np.flatnonzero(body_basis[:, 2] < .061)
hem_ids = hem_ids[np.argsort(np.arctan2(body_basis[hem_ids, 1], body_basis[hem_ids, 0]))]
radial = body_basis[:, :2] / np.linalg.norm(body_basis[:, :2], axis=1)[:, None]
loose_hem = body_end[hem_ids].copy()
loose_hem[:, :2] += radial[hem_ids] * .008
hem_reduction = length(loose_hem, True) - length(body_end[hem_ids], True)
anchors = json.loads((ROOT / 'docs/reviews/2026-11-05-parka-drawcord/construction.json').read_text())['anchors']
anchor0, anchor1 = np.array(anchors[:2])
cord_offset = np.r_[anchor1[:2] / np.linalg.norm(anchor1[:2]) * .008, 0.]
cord = bpy.data.objects['Bottom drawcord loop']
cord_basis = array(cord.data.shape_keys.key_blocks[0].data)
cord_end = array(cord.data.shape_keys.key_blocks[f'{LIFT} 16/16'].data)
feed_weights = smooth((anchor0[2] - cord_basis[:, 2] - .017) / .044)
lo, hi = 0., .08
for _ in range(50):
    amount = (lo + hi) / 2
    points = cord_end.copy()
    points[:, 2] -= amount * feed_weights
    if length(points) - length(cord_end) < hem_reduction:
        lo = amount
    else:
        hi = amount
feed = (lo + hi) / 2
cinch_objects = []
for name in ['01 | continuous quilted body', 'Body seam 0.060', 'Hem lining | open underside',
             'Bottom drawcord loop', 'Bottom drawcord | bored barrel and push-button',
             'Bottom drawcord | textile outlet surrounds']:
    obj = bpy.data.objects[name]
    shape = obj.data.shape_keys
    basis = array(shape.key_blocks[0].data)
    if name.startswith('Bottom drawcord'):
        loose_delta = np.tile(cord_offset, (len(basis), 1))
    else:
        weight = 1 - smooth((basis[:, 2] - .061) / .115)
        direction = basis[:, :2] / np.linalg.norm(basis[:, :2], axis=1)[:, None]
        loose_delta = np.c_[direction * (.008 * weight[:, None]), np.zeros(len(basis))]
    for j in range(1, 17):
        key = shape.key_blocks[f'{LIFT} {j:02d}/16']
        coords = array(key.data) + (j / 16) ** 4 * loose_delta
        key.data.foreach_set('co', coords.ravel())
        edited_keys.add((name, key.name))
    key = obj.shape_key_add(name=CINCH)
    coords = basis - loose_delta
    if name == cord.name:
        coords[:, 2] -= feed * feed_weights
    key.data.foreach_set('co', coords.ravel())
    driver(key)
    cinch_objects.append(name)

button = bpy.data.objects['Bottom drawcord | bored barrel and push-button']
key = button.shape_key_add(name='P3b | strammerknapp trykkes inn')
coords = array(key.data)
assert len(coords) == 144
coords[72:, 2] += .002
key.data.foreach_set('co', coords.ravel())
driver(key, 'max(0,min(1,10*c,10*(1-c))) if active else 0.0')

assert not CONTROL.animation_data.drivers
CONTROL.animation_data.action = None
for prop, keys in [
    (OPEN, [(1, 0.), (49, 1.), (217, 1.), (265, 0.), (273, 0.)]),
    (LIFT, [(1, 0.), (61, 0.), (157, 1.), (273, 1.)]),
    (CINCH, [(1, 0.), (169, 0.), (205, 1.), (273, 1.)]),
]:
    for frame, value in keys:
        CONTROL[prop] = value
        CONTROL.keyframe_insert(data_path=f'[{json.dumps(prop, ensure_ascii=False)}]', frame=frame,
                                group='P3b | heng, løft og snorstramming')
scene = bpy.context.scene
scene.frame_end = 273
for marker in list(scene.timeline_markers):
    scene.timeline_markers.remove(marker)
for frame, label in [(1, 'Langform'), (49, 'Åpne glidelåser og mykt heng'),
                     (61, 'Løft starter'), (157, 'Originalkant ved hoften'),
                     (169, 'Trykk lås og trekk snor'), (205, 'Snor strammet'),
                     (217, 'Lukking starter'), (265, 'Parkas')]:
    scene.timeline_markers.new(label, frame=frame)
CONTROL.update_tag()
for obj in PRODUCT.objects:
    shape = getattr(obj.data, 'shape_keys', None)
    if shape and shape.animation_data:
        for fc in shape.animation_data.drivers:
            fc.driver.expression = fc.driver.expression.rstrip() + ' '
scene.frame_set(1)
bpy.context.view_layer.update()
after_keys = key_hashes()
for name, keys in before_keys.items():
    for key_name, digest in keys.items():
        assert (name, key_name) in edited_keys or after_keys[name][key_name] == digest, (name, key_name)
changed = gs.compare(json.loads((OUT / 'before.json').read_text()), gs.snapshot())
assert set(changed) <= {CONTROL.name}, changed
report = {'opening_objects': construction['opening_objects'], 'cinch_objects': cinch_objects,
          'modified_existing_keys': sorted(edited_keys), 'all_other_key_coordinates': 'PASS',
          'source_meshes_uvs_materials_and_start_geometry': 'PASS',
          'hem_radial_release_model_units': .008, 'hem_circumference_taken_up': hem_reduction,
          'loop_downward_feed': feed, 'cord_paid_out': hem_reduction,
          'button_travel': .002, 'timeline_frames': 273, 'fps': 24,
          'limits': ['Authored soft-curve drape, not a measured cloth simulation.',
                     'Bore/button and internal cinch are provisional construction interpretations.',
                     'Cord/hem length balance is in provisional model units, not production dimensions.']}
(OUT / 'construction.json').write_text(json.dumps(report, indent=2) + '\n')
(OUT / 'after-keys.json').write_text(json.dumps(after_keys, indent=2) + '\n')
(OUT / 'after.json').write_text(json.dumps(gs.snapshot()))
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE))
print(json.dumps({k: v for k, v in report.items() if k != 'modified_existing_keys'}, indent=2))
