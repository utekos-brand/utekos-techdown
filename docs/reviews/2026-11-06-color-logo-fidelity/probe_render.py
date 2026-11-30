"""Compare actual saved color/artwork under controlled presentation only."""
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

OUT = Path(__file__).resolve().parent
label = sys.argv[sys.argv.index('--') + 1]
scene = bpy.context.scene
scene.frame_set(265)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 96
scene.cycles.use_denoising = False
scene.render.film_transparent = True
scene.render.resolution_percentage = 100
if label != 'before':
    for obj in bpy.data.objects:
        if obj.type == 'LIGHT':
            obj.data.color = (1, 1, 1)
            if obj.data.type == 'POINT':
                obj.hide_render = True
    scene.view_settings.view_transform = 'AgX' if label == 'neutral-agx' else 'Standard'
    scene.view_settings.look = 'None'
scene.view_settings.exposure = -1.3
data = bpy.data.cameras.new('Color/logo fidelity probe')
camera = bpy.data.objects.new(data.name, data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = 'ORTHO'
data.clip_start = .001
logo = bpy.data.objects['07 | original SVG logo decal']
points = np.array([v.co[:] for v in logo.data.vertices])
centre = points.mean(axis=0)
_, directions = np.linalg.eigh(np.cov(points.T))
normal = Vector(directions[:, 0])
if normal.y > 0:
    normal.negate()
target = Vector((.232, -.067, 1.414))
views = [('badge', target + normal, target, .083, (1200, 1400)),
         ('whole', Vector((1.5, -3, 1.35)), Vector((0, -.1, 1.25)), 1.85, (800, 1000))]
for name, location, target, scale, size in views:
    data.ortho_scale = scale
    camera.location = location
    camera.rotation_euler = (target - camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = str(OUT / f'{label}-{name}.png')
    bpy.ops.render.render(write_still=True)
