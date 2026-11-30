"""Repeatable native/actual GLB zipper views with unchanged studio lighting."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
label = sys.argv[sys.argv.index('--') + 1]
selected = sys.argv[sys.argv.index('--') + 2:]
scene = bpy.context.scene
if label == 'glb':
    for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / 'build/techdown.glb'))
data = bpy.data.cameras.new('P2 review')
camera = bpy.data.objects.new('P2 review', data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = 'ORTHO'
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.view_settings.exposure = -1.3
for name, position, target, scale, size in [
    ('front', (.9, -3.5, 1.55), (0, 0, 1.05), 2.36, (800, 1000)),
    ('right-top', (.085, -1.0, 1.68), (.085, -.08, 1.68), .105, (1000, 1000)),
    ('left-top', (-.085, -1.0, 1.68), (-.085, -.08, 1.68), .105, (1000, 1000)),
    ('middle', (.43, -.65, 1.36), (.133, -.10, 1.34), .17, (1000, 1000)),
    ('lower', (.17, -.8, 1.03), (.165, -.07, 1.03), .14, (1000, 1000)),
]:
    if selected and name not in selected:
        continue
    data.ortho_scale = scale
    scene.render.resolution_x, scene.render.resolution_y = size
    camera.location = position
    camera.rotation_euler = (Vector(target)-camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(OUT / f'{label}-{name}.png')
    bpy.ops.render.render(write_still=True)
