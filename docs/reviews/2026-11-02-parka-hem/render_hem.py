"""Matched native and reimported GLB views of the folded bottom hem."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
label = sys.argv[sys.argv.index('--') + 1]
scene = bpy.context.scene
if label == 'shorter':
    control = bpy.data.objects['Utekos TechDown - Havdyp']
    control['Parkas tilstand'] = 2
    control.update_tag()
    scene.frame_set(scene.frame_current)
if label == 'glb':
    for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / '.deliveries/p3a-hem-review/techdown.glb'))
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.view_settings.exposure = -1.3
data = bpy.data.cameras.new('Hem review')
camera = bpy.data.objects.new('Hem review', data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = 'ORTHO'
views = [
    ('front', (0, -3.5, 1.35), (0, 0, 1.26), 1.85, (900, 1100)),
    ('hem-front', (0, -2.5, .57), (0, 0, .61), .67, (1000, 800)),
    ('hem-back', (0, 2.5, .57), (0, 0, .61), .67, (1000, 800)),
    ('hem-side', (2.5, -.1, .56), (0, 0, .61), .67, (1000, 800)),
    ('hem-below', (.45, -.9, .13), (0, 0, .60), .62, (1000, 900)),
]
if label == 'shorter':
    views = [views[1]]
for name, location, target, scale, size in views:
    camera.location = location
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    data.ortho_scale = scale
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(OUT / f'{label}-{name}.png')
    bpy.ops.render.render(write_still=True)
