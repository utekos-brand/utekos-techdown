"""Run through Blender MCP in the protected P3a study, never in main source."""
import importlib.util
import json
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
PRODUCT = bpy.data.collections['TechDown | product geometry']
CONTROL = bpy.data.objects['Utekos TechDown - Havdyp']
BODY = bpy.data.objects['01 | continuous quilted body']
CORD = bpy.data.objects['Bottom drawcord loop']
HARDWARE = bpy.data.materials['Zippers and hardware | graphite']
LINING = bpy.data.materials['Hood lining | dark navy']
KEYS = ['Basis | original langform', 'Parkas | standard', 'Parkas | kortere']

spec = importlib.util.spec_from_file_location('cord_protection', ROOT / 'scripts/garment_state.py')
gs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gs)
before = json.loads((OUT / 'before.json').read_text())
assert not gs.compare(before, gs.snapshot()), 'Unexpected edits since protected checkpoint'
assert Path(bpy.data.filepath) == ROOT / 'source/studies/techdown-parkas-p3a.blend'

# Anchor to the same original hem material coordinates in every end state.
rings = {}
for v in BODY.data.vertices:
    if .059 < v.co.z < .077 and v.co.y < 0:
        z = round(v.co.z, 7)
        if z not in rings or abs(v.co.x) < abs(BODY.data.vertices[rings[z]].co.x):
            rings[z] = v.index
levels = sorted(rings)
weight = (.064 - levels[0]) / (levels[1] - levels[0])
anchors = [key.data[rings[levels[0]]].co.lerp(key.data[rings[levels[1]]].co, weight)
           for key in BODY.data.shape_keys.key_blocks]


def world(point, state):
    x, outward, down = point
    # The cord settles downward under gravity after the cloth turns inward.
    radial = -1 if state == 0 else 1
    return anchors[state] + Vector((-radial * x, radial * outward, -down))


def drive(key, state):
    driver = key.driver_add('value').driver
    variable = driver.variables.new()
    variable.name = 'state'
    variable.type = 'SINGLE_PROP'
    variable.targets[0].id = CONTROL
    variable.targets[0].data_path = '["Parkas tilstand"]'
    driver.expression = f'1.0 if state == {state} else 0.0'


def mesh_object(name, vertices, faces, material):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([world(v, 0) for v in vertices], [], faces)
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    PRODUCT.objects.link(obj)
    obj.parent = CONTROL
    mesh.materials.append(material)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    obj.shape_key_add(name=KEYS[0])
    for state in [1, 2]:
        key = obj.shape_key_add(name=KEYS[state])
        for target, local in zip(key.data, vertices):
            target.co = world(local, state)
        drive(key, state)
    return obj


def annular_profile(vertices, faces, profile, segments=12):
    """Closed revolved wall with a real axial bore, including its end annuli."""
    offset = len(vertices)
    for x_radius, y_radius, down in profile:
        for i in range(segments):
            angle = math.tau * i / segments
            vertices.append((x_radius * math.cos(angle), .010 + y_radius * math.sin(angle), down))
    for ring in range(len(profile)):
        next_ring = (ring + 1) % len(profile)
        for i in range(segments):
            j = (i + 1) % segments
            faces.append(tuple(offset + r * segments + k for r, k in
                               [(ring, i), (ring, j), (next_ring, j), (next_ring, i)]))


# A rounded black barrel and slightly recessed push-button share one open bore.
# Photographs support this visible form; internal spring internals are not invented.
vertices, faces = [], []
annular_profile(vertices, faces, [
    (.0047, .0038, .0040), (.0058, .0048, .0052),
    (.0058, .0048, .0125), (.0048, .0039, .0138),
    (.00325, .00325, .0138), (.00325, .00325, .0040),
])
annular_profile(vertices, faces, [
    (.0042, .0035, .0142), (.0045, .0038, .0147),
    (.0045, .0038, .0162), (.0040, .0034, .0168),
    (.00325, .00325, .0168), (.00325, .00325, .0142),
])
toggle = mesh_object('Bottom drawcord | bored barrel and push-button', vertices, faces, HARDWARE)

# The existing six-point loop had sharp corners and no lock. Keep its object,
# material and parent, replace only its spline, and attach its two roots to cloth.
cord_data = bpy.data.curves.new('Bottom drawcord | smooth routed loop', 'CURVE')
cord_data.dimensions = '3D'
cord_data.bevel_depth = .0009
cord_data.bevel_resolution = 1
cord_data.resolution_u = 1
cord_data.use_fill_caps = True


def bezier(a, b, c, d, count):
    return [tuple((1 - t) ** 3 * a[j] + 3 * (1 - t) ** 2 * t * b[j]
                  + 3 * (1 - t) * t ** 2 * c[j] + t ** 3 * d[j]
                  for j in range(3)) for t in [i / count for i in range(count)]]


route = [(-.0022, -.0010, 0), (-.0022, .0020, .0005),
         (-.00165, .010, .004), (-.00165, .010, .017)]
route += bezier(route[-1], (-.007, .016, .036), (-.009, .018, .060), (0, .018, .061), 14)[1:]
route += bezier((0, .018, .061), (.009, .018, .060), (.006, .016, .033), (.00165, .010, .017), 14)
route += [(.00165, .010, .017), (.00165, .010, .004),
          (.0022, .0020, .0005), (.0022, -.0010, 0)]
spline = cord_data.splines.new('POLY')
spline.points.add(len(route) - 1)
for point, local in zip(spline.points, route):
    point.co = (*world(local, 0), 1)
cord_data.materials.append(HARDWARE)
CORD.data = cord_data
CORD.shape_key_add(name=KEYS[0])
for state in [1, 2]:
    key = CORD.shape_key_add(name=KEYS[state])
    for point, local in zip(key.data, route):
        point.co = world(local, state)
    drive(key, state)

# Small dark textile outlet surrounds, tangent to the hem, cover the embedded
# cord roots. They are cloth reinforcement, not unsupported metal eyelets.
vertices, faces = [], []
for x in [-.0022, .0022]:
    offset = len(vertices)
    for i in range(8):
        a = math.tau * i / 8
        for j in range(3):
            b = math.tau * j / 3
            radius = .0013 + .00027 * math.cos(b)
            vertices.append((x + radius * math.cos(a), .00010 + .00027 * math.sin(b),
                             radius * math.sin(a)))
    for i in range(8):
        for j in range(3):
            faces.append(tuple(offset + a * 3 + b for a, b in
                               [(i, j), ((i + 1) % 8, j), ((i + 1) % 8, (j + 1) % 3), (i, (j + 1) % 3)]))
outlets = mesh_object('Bottom drawcord | textile outlet surrounds', vertices, faces, LINING)

CONTROL['Parkas tilstand'] = 1
CONTROL.update_tag()
bpy.context.scene.frame_set(bpy.context.scene.frame_current)
after = gs.snapshot()
allowed = {CORD.name, toggle.name, outlets.name}
changed = gs.compare(before, after)
assert set(changed) <= allowed, changed
report = {'changed_objects': changed, 'protected_existing_objects': len(before) - 1,
          'body_all_keys_and_straight_folded_hem': 'unchanged',
          'existing_side_waist_adjuster': 'unchanged',
          'anchor_source_z_model_units': .064, 'anchors': [list(p) for p in anchors],
          'cord_radius_model_units': .0009, 'bore_radius_model_units': .00325,
          'cord_strands_in_bore_x': [-.00165, .00165], 'spline_points': len(route),
          'facts': ['Owner describes original hem lifted inside to hip and held with drawcord.',
                    'Original front/diagonal photographs show a bottom cord loop and rounded black lock.'],
          'interpretation': ['Exact bore, button and sewn outlet construction are provisional.',
                             'Free loop settles downward inside in both parka states.',
                             'No physical spring, friction, garment fit or cinch simulation is claimed.']}
(OUT / 'construction.json').write_text(json.dumps(report, indent=2) + '\n')
(OUT / 'after.json').write_text(json.dumps(after))
note = bpy.data.texts.new('P3a drawcord connection - evidence and limits')
note.write(json.dumps(report, indent=2))
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'source/studies/techdown-parka-drawcord-candidate.blend'))
print(json.dumps(report))
