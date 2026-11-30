"""Matched native full views and honest interior drawcord close-ups."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
scene = bpy.context.scene
label = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'native'
scene.render.engine = 'CYCLES'
if label == 'eevee':
    scene.render.engine = 'BLENDER_EEVEE'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.view_settings.exposure = -1.3
scene.render.film_transparent = True
camera_data = bpy.data.cameras.new('P3b | drape and cinch review')
camera = bpy.data.objects.new(camera_data.name, camera_data)
scene.collection.objects.link(camera)
scene.camera = camera
camera_data.type = 'ORTHO'
camera_data.clip_start = .001
scene.render.resolution_x, scene.render.resolution_y = 900, 1100
scene.render.resolution_percentage = 100
views = [
    (49, 'soft-hang', (1.5, -3, 1.35), (0, -.1, 1.02), 2.25),
    (97, 'lift', (2.1, -1.8, 1.25), (0, -.1, 1.05), 2.1),
    (169, 'cord-loose', (0, .035, 1.12), (0, -.06, .89), .15),
    (187, 'cord-pulling', (0, .035, 1.12), (0, -.06, .89), .15),
    (205, 'cord-tight', (0, .035, 1.12), (0, -.06, .89), .15),
    (265, 'parka', (1.5, -3, 1.35), (0, 0, 1.25), 1.85),
]
if label.startswith('glb'):
    for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    folder = 'p3b-drape-open' if label == 'glb-open' else 'p3b-drape-final'
    bpy.ops.import_scene.gltf(filepath=str(ROOT / '.deliveries' / folder / 'techdown.glb'))
    views = [views[-2] if label == 'glb-cinch' else views[0] if label == 'glb-open' else views[-1]]
fill_data = bpy.data.lights.new('Diagnostic interior fill | render only', 'AREA')
fill_data.energy = 1.5
fill_data.shape = 'DISK'
fill_data.size = .10
fill = bpy.data.objects.new(fill_data.name, fill_data)
scene.collection.objects.link(fill)
fill.location = (0, .01, 1.04)
fill.rotation_euler = (Vector((0, -.07, .91)) - fill.location).to_track_quat('-Z', 'Y').to_euler()
for frame, name, location, target, scale in views:
    if label == 'eevee' and name != 'soft-hang':
        continue
    if label == 'cord' and not name.startswith('cord-'):
        continue
    scene.frame_set(frame)
    fill.hide_render = not name.startswith('cord-')
    camera.location = location
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera_data.ortho_scale = scale
    scene.render.filepath = str(OUT / f'{label}-{name}.png')
    bpy.ops.render.render(write_still=True)
