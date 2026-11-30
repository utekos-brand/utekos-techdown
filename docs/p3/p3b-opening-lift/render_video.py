"""Render the native 225-frame mechanism trial directly to an MP4 review."""
from pathlib import Path

import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parent
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.view_settings.exposure = -1.3
scene.render.film_transparent = False
scene.render.resolution_x, scene.render.resolution_y = 640, 800
scene.render.resolution_percentage = 100
data = bpy.data.cameras.new('P3b | fixed mechanism review')
camera = bpy.data.objects.new(data.name, data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = 'ORTHO'
data.ortho_scale = 2.25
camera.location = (1.5, -3, 1.35)
camera.rotation_euler = (Vector((0, -.10, 1.02)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.image_settings.media_type = 'VIDEO'
scene.render.image_settings.file_format = 'FFMPEG'
scene.render.ffmpeg.format = 'MPEG4'
scene.render.ffmpeg.codec = 'H264'
scene.render.ffmpeg.constant_rate_factor = 'HIGH'
scene.render.filepath = str(OUT / 'p3b-mechanism-trial.mp4')
bpy.ops.render.render(animation=True)
