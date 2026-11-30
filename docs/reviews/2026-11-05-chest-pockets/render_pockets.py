"""Matched native and actual reimported GLB chest-pocket views."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
label = sys.argv[sys.argv.index('--') + 1]
scene = bpy.context.scene
if label.startswith('glb'):
    for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / 'build/techdown.glb'))
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.view_settings.exposure = -1.3
data = bpy.data.cameras.new('Chest pocket review')
camera = bpy.data.objects.new('Chest pocket review', data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = 'ORTHO'
data.clip_start = .001
views = [
    ('front', (0, -3, 1.55), (0, 0, 1.50), .68, (1100, 1000)),
    ('right', (.80, -1.4, 1.57), (.145, -.08, 1.46), .31, (1000, 1100)),
    ('left', (-.80, -1.4, 1.57), (-.145, -.08, 1.46), .31, (1000, 1100)),
    ('whole', (0, -3.5, 1.2), (0, 0, 1.02), 2.25, (900, 1100)),
]
if label == 'study':
    views = [views[0], views[3]]
if label == 'glb-pocket':
    views = [('rear-pocket', (0, 1.5, .23), (0, .09, .23), .53, (900, 900))]
for name, location, target, scale, size in views:
    camera.location = location
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    data.ortho_scale = scale
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(OUT / f'{label}-{name}.png')
    bpy.ops.render.render(write_still=True)
