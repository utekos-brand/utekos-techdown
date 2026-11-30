"""Test neutral, directional studio light without touching product materials."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

label = sys.argv[sys.argv.index('--') + 1]
scene = bpy.context.scene
scene.frame_set(265)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.cycles.use_denoising = False
scene.render.film_transparent = True
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
scene.view_settings.exposure = 0
for obj in bpy.data.objects:
    if obj.type == 'LIGHT':
        obj.hide_render = True
background = next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND')
background.inputs['Color'].default_value = (.65, .65, .65, 1)
background.inputs['Strength'].default_value = .05
for name, energy, size, position in [
    ('Neutral key', 180, 2.4, (-2.3, -3.3, 3.2)),
    ('Neutral fill', 35, 1.8, (2.5, -2, 1.7)),
    ('Neutral rim', 100, 1.6, (1.8, 1.3, 2.7)),
]:
    data = bpy.data.lights.new(name, 'AREA')
    data.energy, data.size = energy, size
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = position
    obj.rotation_euler = (Vector((0, 0, 1.2)) - obj.location).to_track_quat('-Z', 'Y').to_euler()
data = bpy.data.cameras.new('Neutral studio probe')
camera = bpy.data.objects.new(data.name, data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type, data.ortho_scale = 'ORTHO', 1.85
camera.location = (1.5, -3, 1.35)
camera.rotation_euler = (Vector((0, -.1, 1.25)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.resolution_x, scene.render.resolution_y = 800, 1000
scene.render.resolution_percentage = 100
scene.render.filepath = str(Path(__file__).resolve().parent / f'{label}-whole.png')
bpy.ops.render.render(write_still=True)
