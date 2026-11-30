"""Render actual source or reimported GLB under the existing neutral studio."""
import sys
from pathlib import Path
import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[2]
label = sys.argv[sys.argv.index('--') + 1]
if label == 'glb':
    for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / 'build/techdown.glb'))
scene = bpy.context.scene
data = bpy.data.cameras.new('Quilt seam diagnostic')
camera = bpy.data.objects.new(data.name, data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = 'ORTHO'
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = 900
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.view_settings.exposure = -1.3
for name, position, target, scale in [
    ('front', (.30,-1.4,1.35), (0,-.04,1.13), .52),
    ('back', (.28,1.4,.64), (0,.03,.56), .54),
    ('left-shoulder', (.62,-.45,1.98), (.18,-.005,1.58), .29),
    ('right-shoulder', (-.62,-.45,1.98), (-.18,-.005,1.58), .29),
    ('pocket', (0,1.5,.23), (0,.09,.23), .53),
]:
    data.ortho_scale = scale
    camera.location = position
    camera.rotation_euler = (Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath = str(OUT / f'{label}-{name}.png')
    bpy.ops.render.render(write_still=True)
