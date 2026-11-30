"""Compare muff/zipper clearance from front, both sides and below."""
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
data = bpy.data.cameras.new('Muff clearance review')
camera = bpy.data.objects.new('Muff clearance review', data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = 'ORTHO'
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.view_settings.exposure = -1.3
for name, position, target, scale, size in [
    ('front', (.9, -3.5, 1.55), (0, 0, 1.05), 2.36, (800, 1000)),
    ('right', (.43, -.65, 1.36), (.145, -.10, 1.18), .33, (900, 900)),
    ('left', (-.43, -.65, 1.36), (-.145, -.10, 1.18), .33, (900, 900)),
    ('below', (.28, -.55, .94), (.145, -.10, 1.14), .32, (900, 900)),
]:
    data.ortho_scale = scale
    scene.render.resolution_x, scene.render.resolution_y = size
    camera.location = position
    camera.rotation_euler = (Vector(target)-camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(OUT / f'{label}-{name}.png')
    bpy.ops.render.render(write_still=True)
