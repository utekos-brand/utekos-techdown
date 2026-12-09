"""Run inside Blender on the r8f source: build one editable ad scene and save it as a new file.

blender -b <source.blend> -P scripts/ads_scene.py -- <sequence> <out.blend>

Presentation only. The garment's geometry, shaders, textures and animation are not touched; the
source file is opened, never saved. The mannequin gets a separate matte graphite material in the
saved ad scene only, so the garment is the one thing that catches the light.
"""
import hashlib
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import ads_timing  # noqa: E402

SEQUENCE, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
CONFIG = ads_timing.load()
SEQ = CONFIG['sequences'][SEQUENCE]
PRODUCT = json.loads((ROOT / 'product.json').read_text())
SOURCE = Path(bpy.data.filepath)
if SOURCE.resolve() != (ROOT / CONFIG['source']).resolve():
    raise RuntimeError(f'Expected {CONFIG["source"]}, got {SOURCE}')
SOURCE_HASH = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
STUDIO = 'Annonse | studio'

scene = bpy.context.scene
product = bpy.data.collections[PRODUCT['product_collection']]


def is_mannequin(obj):
    return obj.type == 'MESH' and (obj.name.startswith('Mannekeng') or any(
        slot.material and slot.material.name.startswith('Mannekeng') for slot in obj.material_slots))


product_objects = set(product.all_objects)
mannequins = [o for o in scene.objects if is_mannequin(o)]
if not mannequins:
    raise RuntimeError('No mannequin found in the source scene')

# Render only the garment and the figure. Existing studio lights, floors and review cameras stay in the
# file but are switched off for render, as in fidelity_render.configure.
hidden = []
for obj in scene.objects:
    if obj.type in {'LIGHT', 'CAMERA'} or (obj.type in {'MESH', 'CURVE', 'SURFACE', 'META', 'FONT'}
                                           and obj not in product_objects and obj not in mannequins):
        if not obj.hide_render:
            obj.hide_render = True
            hidden.append(obj.name)


def floor_height():
    deps = bpy.context.evaluated_depsgraph_get()
    low = math.inf
    for frame in (1, 273, 520):
        scene.frame_set(frame)
        deps = bpy.context.evaluated_depsgraph_get()
        for obj in mannequins:
            ev = obj.evaluated_get(deps)
            mesh = ev.to_mesh()
            low = min(low, min((ev.matrix_world @ v.co).z for v in mesh.vertices))
            ev.to_mesh_clear()
    scene.frame_set(1)
    return low


FLOOR = floor_height()

# Mannequin: matte graphite, close to the backdrop, so hands and feet recede.
graphite = bpy.data.materials.new('Annonse | mannekeng grafitt')
graphite.use_nodes = True
bsdf = graphite.node_tree.nodes['Principled BSDF']
bsdf.inputs['Base Color'].default_value = (0.010, 0.011, 0.013, 1)
bsdf.inputs['Roughness'].default_value = 0.85
bsdf.inputs['Specular IOR Level'].default_value = 0.2
for obj in mannequins:
    for slot in obj.material_slots:
        slot.link = 'OBJECT'
        slot.material = graphite

studio = bpy.data.collections.new(STUDIO)
scene.collection.children.link(studio)


def backdrop():
    """A seamless sweep: floor, a 1.6 m cove and a back wall, dark charcoal with a soft sheen."""
    radius, wall_y, front_y, half_w, top = 1.6, 4.2, -9.0, 9.0, 7.0
    profile = [(front_y, FLOOR), (wall_y - radius, FLOOR)]
    for i in range(1, 16):
        a = math.pi / 2 * i / 16
        profile.append((wall_y - radius + radius * math.sin(a), FLOOR + radius - radius * math.cos(a)))
    profile += [(wall_y, FLOOR + radius), (wall_y, FLOOR + top)]
    verts = [(x, y, z) for (y, z) in profile for x in (-half_w, half_w)]
    faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(profile) - 1)]
    mesh = bpy.data.meshes.new('Annonse | bakgrunn')
    mesh.from_pydata(verts, [], faces)
    mesh.shade_smooth()
    obj = bpy.data.objects.new('Annonse | bakgrunn', mesh)
    studio.objects.link(obj)
    mat = bpy.data.materials.new('Annonse | bakgrunn mørk')
    mat.use_nodes = True
    p = mat.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (0.010, 0.011, 0.014, 1)
    p.inputs['Roughness'].default_value = 0.78
    p.inputs['Specular IOR Level'].default_value = 0.25
    mesh.materials.append(mat)
    return obj


def light(name, kind, energy, location, target, size=(1, 1), color=(1, 1, 1), product_only=False):
    data = bpy.data.lights.new(name, 'AREA')
    data.shape = kind
    data.size, data.size_y = size
    data.energy = energy
    data.color = color
    obj = bpy.data.objects.new(name, data)
    studio.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat('-Z', 'Y').to_euler()
    obj.visible_camera = False
    if product_only:
        # Light linking (Cycles): the key and rims light only the garment and the figure, like a flagged
        # softbox, so the floor under them never burns out. A narrow spread does the opposite: it
        # concentrates the same energy in a smaller cone.
        obj.light_linking.receiver_collection = receivers
    return obj


receivers = bpy.data.collections.new('Annonse | lysmottakere')
# The figure is left out: under the key its legs read light grey and pull the eye down.
for obj in product_objects:
    if obj.name not in receivers.objects:
        receivers.objects.link(obj)

backdrop()
centre = (0, 0, FLOOR + 1.05)
LIGHTS = [
    ('Annonse | hovedlys', 'RECTANGLE', 230, (-3.0, -3.3, FLOOR + 3.2), centre, (1.6, 2.2), (1.0, 0.97, 0.93), True),
    ('Annonse | fyll', 'RECTANGLE', 22, (3.2, -3.6, FLOOR + 1.3), centre, (2.0, 2.0), (0.92, 0.95, 1.0), False),
    ('Annonse | kant venstre', 'RECTANGLE', 420, (-2.3, 2.3, FLOOR + 2.0), centre, (0.35, 2.4), (0.9, 0.95, 1.0), True),
    ('Annonse | kant høyre', 'RECTANGLE', 500, (2.4, 2.1, FLOOR + 2.2), centre, (0.35, 2.4), (0.9, 0.95, 1.0), True),
    # A large, weak top light on the set only: a soft contact shadow under the garment and feet,
    # and a floor that falls off into the dark instead of a hard horizon.
    ('Annonse | topplys gulv', 'RECTANGLE', 90, (0, -0.6, FLOOR + 4.5), (0, -0.6, FLOOR), (3.5, 3.5), (0.92, 0.95, 1.0), False),
    ('Annonse | bakgrunnsglød', 'DISK', 70, (0, 2.0, FLOOR + 0.4), (0, 4.2, FLOOR + 2.4), (2.4, 2.4), (0.85, 0.9, 1.0), False),
]
for spec in LIGHTS:
    light(*spec)

world = bpy.data.worlds.new('Annonse | verden')
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (0.006, 0.007, 0.009, 1)
bg.inputs['Strength'].default_value = 1.0
scene.world = world

scene.render.engine = 'CYCLES'
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.01
scene.cycles.samples = 256
scene.render.film_transparent = False
scene.render.fps, scene.render.fps_base = 24, 1  # the source animation's own rate; ads_render retimes
scene.view_settings.view_transform = PRODUCT['presentation']['blender_view_transform']
scene.view_settings.look = 'None'
scene.view_settings.exposure = PRODUCT['presentation']['blender_exposure']
scene.view_settings.gamma = 1

for fmt, size in CONFIG['formats'].items():
    cam_data = bpy.data.cameras.new(f'Annonse | kamera {fmt}')
    cam_data.sensor_fit = 'AUTO'
    cam_data.sensor_width = 36
    cam_data.clip_start, cam_data.clip_end = 0.1, 60
    cam = bpy.data.objects.new(f'Annonse | kamera {fmt}', cam_data)
    studio.objects.link(cam)
    pose = ads_timing.camera(SEQ, fmt, 0.0)
    cam.location = pose['location']
    cam.rotation_euler = (Vector(pose['target']) - Vector(pose['location'])).to_track_quat('-Z', 'Y').to_euler()
    cam_data.lens = pose['focal']
    cam['ad_format'] = fmt
scene.camera = bpy.data.objects['Annonse | kamera 9x16']
scene.render.resolution_x, scene.render.resolution_y = CONFIG['formats']['9x16']['width'], CONFIG['formats']['9x16']['height']
scene.render.resolution_percentage = 100
scene.frame_set(round(ads_timing.source_frame(SEQ, 0.0)))

record = {'sequence': SEQUENCE, 'config': SEQ, 'source': CONFIG['source'], 'source_sha256': SOURCE_HASH,
          'floor_z': FLOOR, 'hidden_for_render': hidden, 'mannequins': [o.name for o in mannequins],
          'note': 'Edit ads/sequences.json and rebuild; the camera path and retiming are applied per frame by scripts/ads_render.py.'}
text = bpy.data.texts.new('Annonse | sekvens.json')
text.write(json.dumps(record, indent=2, ensure_ascii=False))
scene['ad_sequence'] = SEQUENCE

Path(OUT).parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(Path(OUT).resolve()), copy=True, compress=True)
if hashlib.sha256(SOURCE.read_bytes()).hexdigest() != SOURCE_HASH:
    raise RuntimeError('Source file changed during the scene build')
Path(OUT).with_suffix('.json').write_text(json.dumps(record, indent=2, ensure_ascii=False) + '\n')
print('AD_SCENE_OK', json.dumps({'out': OUT, 'floor_z': FLOOR, 'hidden': len(hidden), 'mannequins': record['mannequins']}))
