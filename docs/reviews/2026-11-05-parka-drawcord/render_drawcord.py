"""Actual native/GLB interior detail views; no saved geometry is cut or hidden."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
label = sys.argv[sys.argv.index('--') + 1]
scene = bpy.context.scene
control = bpy.data.objects['Utekos TechDown - Havdyp']
state = 2 if label == 'shorter' else 0 if label == 'long' else 1
control['Parkas tilstand'] = state
control.update_tag()
scene.frame_set(scene.frame_current)
if label == 'glb':
    for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / '.deliveries/p3a-drawcord-review/techdown.glb'))
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.view_settings.exposure = -1.3
data = bpy.data.cameras.new('Drawcord review')
camera = bpy.data.objects.new('Drawcord review', data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = 'ORTHO'
data.clip_start = .001


def render(name, location, target, scale, size):
    camera.location = location
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    data.ortho_scale = scale
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(OUT / f'{label}-{name}.png')
    bpy.ops.render.render(write_still=True)


if label == 'long':
    lamp_data = bpy.data.lights.new('Long hem inspection fill', 'AREA')
    lamp = bpy.data.objects.new('Long hem inspection fill', lamp_data)
    scene.collection.objects.link(lamp)
    lamp.location = (.025, -.20, .12)
    lamp.rotation_euler = (Vector((0, -.115, .04)) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    lamp_data.energy = .8
    lamp_data.size = .08
    render('connection', (.025, -.35, .051), (0, -.115, .033), .085, (900, 1000))
else:
    z = .921312 if state == 1 else .922483
    lamp_data = bpy.data.lights.new('Interior inspection fill', 'AREA')
    lamp = bpy.data.objects.new('Interior inspection fill', lamp_data)
    scene.collection.objects.link(lamp)
    lamp.location = (.025, .010, .98)
    lamp.rotation_euler = (Vector((0, -.065, .90)) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    lamp_data.energy = 1.5
    lamp_data.shape = 'DISK'
    lamp_data.size = .09
    render('inside-connection', (.016, .040, z + .012), (0, -.063, z - .026), .095, (1000, 1100))
    if label != 'shorter':
        render('inside-side', (.085, .005, z + .008), (0, -.060, z - .021), .095, (1000, 1100))
    lamp.hide_render = True
    if label != 'shorter':
        render('front', (0, -3.5, 1.35), (0, 0, 1.26), 1.85, (900, 1100))
