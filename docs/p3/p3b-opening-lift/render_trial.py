"""Render real native motion samples, plus an optional actual static GLB."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
scene = bpy.context.scene
label = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'native'
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.view_settings.exposure = -1.3
data = bpy.data.cameras.new('P3b | motion review')
camera = bpy.data.objects.new(data.name, data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = 'ORTHO'
data.clip_start = .001
scene.render.resolution_x, scene.render.resolution_y = 900, 1100
scene.render.resolution_percentage = 100
views = [
    (1, 'long', (.85, -3, 1.35), (0, -.08, 1.02), 2.25),
    (25, 'opening-half', (.85, -3, 1.55), (0, -.12, 1.32), 1.4),
    (49, 'open-front', (.85, -3, 1.40), (0, -.12, 1.02), 2.25),
    (97, 'lift-half', (2.1, -1.8, 1.25), (0, -.1, .95), 2.25),
    (133, 'lift-late', (2.1, -1.8, 1.25), (0, -.1, 1.1), 1.9),
    (157, 'inside', (1.8, -2.2, 1.7), (0, -.1, 1.05), 1.9),
    (217, 'parka', (.85, -3, 1.40), (0, 0, 1.25), 1.85),
]
final_views = [views[-1],
    (217, 'back', (1.6, 2.8, 1.35), (0, 0, 1.25), 1.85),
    (217, 'hem-below', (.6, -.9, .2), (0, 0, .73), .78),
]
if label == 'native-final':
    views = final_views
if label.startswith('glb'):
    for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    folder = 'p3b-open-review' if label == 'glb-open' else 'p3b-trial-review'
    bpy.ops.import_scene.gltf(filepath=str(ROOT / '.deliveries' / folder / 'techdown.glb'))
    views = [views[2]] if label == 'glb-open' else final_views
for frame, name, location, target, scale in views:
    scene.frame_set(frame)
    camera.location = location
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    data.ortho_scale = scale
    scene.render.filepath = str(OUT / f'{label}-{name}.png')
    bpy.ops.render.render(write_still=True)
