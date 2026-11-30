"""Diagnostic views from the saved source or the reimported delivery."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

out = Path(__file__).resolve().parent
label = sys.argv[sys.argv.index('--') + 1]
if label == 'glb':
    source = out.parents[2] / 'build/techdown.glb'
    product = bpy.data.collections['TechDown | product geometry']
    for obj in list(product.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=str(source))
scene = bpy.context.scene
data = bpy.data.cameras.new('Hood junction diagnostic')
camera = bpy.data.objects.new(data.name, data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = 'ORTHO'
data.ortho_scale = 0.48
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = 900
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.view_settings.exposure = -1.3
for name, position in [('front', (0.30, -1.2, 1.94)), ('back', (0.50, 1.1, 1.98))]:
    camera.location = position
    camera.rotation_euler = (Vector((0, 0, 1.84)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(out / f'{label}-{name}.png')
    bpy.ops.render.render(write_still=True)
