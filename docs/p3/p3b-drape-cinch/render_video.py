"""Render the real native sequence and a separate interior cinching clip."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parent
mode = sys.argv[sys.argv.index('--') + 1]
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 8
scene.cycles.use_denoising = True
scene.view_settings.exposure = -1.3
scene.render.film_transparent = False
scene.render.resolution_x, scene.render.resolution_y = 640, 800
scene.render.resolution_percentage = 100
data = bpy.data.cameras.new('P3b | refined review video')
camera = bpy.data.objects.new(data.name, data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = 'ORTHO'
data.clip_start = .001
data.ortho_scale = 2.25
camera.location = (1.5, -3, 1.35)
target = Vector((0, -.10, 1.02))
if mode == 'cinch':
    scene.frame_start, scene.frame_end = 157, 217
    data.ortho_scale = .15
    camera.location = (0, .035, 1.12)
    target = Vector((0, -.06, .89))
    light_data = bpy.data.lights.new('Interior review fill', 'AREA')
    light_data.energy, light_data.size = 1.5, .10
    light = bpy.data.objects.new(light_data.name, light_data)
    scene.collection.objects.link(light)
    light.location = (0, .01, 1.04)
    light.rotation_euler = (Vector((0, -.07, .91)) - light.location).to_track_quat('-Z', 'Y').to_euler()
camera.rotation_euler = (target - camera.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.image_settings.media_type = 'VIDEO'
scene.render.image_settings.file_format = 'FFMPEG'
scene.render.ffmpeg.format = 'MPEG4'
scene.render.ffmpeg.codec = 'H264'
scene.render.ffmpeg.constant_rate_factor = 'HIGH'
scene.render.filepath = str(OUT / f'p3b-{mode}.mp4')
bpy.ops.render.render(animation=True)
