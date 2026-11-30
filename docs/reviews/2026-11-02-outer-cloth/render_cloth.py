"""Repeatable native/GLB cloth review; never save the review scene."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
label = sys.argv[sys.argv.index('--') + 1]
scene = bpy.context.scene
if label == 'glb':
    for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / 'build/techdown.glb'))

data = bpy.data.cameras.new('P1 review camera')
camera = bpy.data.objects.new('P1 review camera', data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = 'ORTHO'
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.view_settings.exposure = -1.3
if 'neutral' in label:
    for obj in bpy.data.objects:
        if obj.type == 'LIGHT':
            obj.data.color = (1, 1, 1)
    scene.view_settings.exposure = -.4

views = [
    ('front', (.9, -3.5, 1.55), (0, 0, 1.05), 2.36, (800, 1000)),
    ('cloth', (.08, -1.5, 1.27), (0, -.06, 1.24), .55, (1000, 1000)),
    ('grazing', (.8, -.8, 1.42), (.11, -.04, 1.32), .47, (1000, 1000)),
    ('shoulder', (.62, -.45, 1.98), (.18, -.005, 1.58), .29, (900, 900)),
    ('pocket', (0, 1.5, .23), (0, .09, .23), .53, (900, 900)),
]
for name, position, target, scale, size in views:
    if 'neutral' in label and name not in {'cloth', 'grazing'}:
        continue
    data.ortho_scale = scale
    scene.render.resolution_x, scene.render.resolution_y = size
    camera.location = position
    camera.rotation_euler = (Vector(target)-camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(OUT / f'{label}-{name}.png')
    bpy.ops.render.render(write_still=True)
