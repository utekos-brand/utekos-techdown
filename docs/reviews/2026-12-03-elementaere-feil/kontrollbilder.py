"""Blender --background FILE --python shots.py -- OUTDIR 'JSON'  ; shots: [{name,frame,pos,target,lens?,res?,props?}]"""
import bpy
import json
import sys
from mathutils import Vector
a = sys.argv[sys.argv.index('--')+1:]
out, shots = a[0], json.loads(open(a[1]).read())
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.render.film_transparent = False
sc.render.image_settings.file_format = 'JPEG'
sc.render.image_settings.quality = 88
sc.view_settings.view_transform = 'Standard'
w = sc.world or bpy.data.worlds.new('w'); sc.world = w
cam_d = bpy.data.cameras.new('shotcam'); cam = bpy.data.objects.new('shotcam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
sun = bpy.data.objects.new('shotsun', bpy.data.lights.new('shotsun','SUN')); sun.data.energy = 2.5; sc.collection.objects.link(sun)
root = bpy.data.objects.get('Utekos TechDown - Havdyp')
for s in shots:
    sc.frame_set(s.get('frame',1))
    for k,v in s.get('props',{}).items(): root[k]=v
    if s.get('props'):
        root.update_tag(refresh={'OBJECT','DATA','TIME'}); bpy.context.view_layer.update()
    for n in s.get('hide',[]):
        for o in bpy.data.objects:
            if o.name.startswith(n): o.hide_render=True
    for cn in s.get('hide_coll',[]):
        for o in bpy.data.collections[cn].objects: o.hide_render=True
    p, t = Vector(s['pos']), Vector(s['target'])
    cam.location = p
    cam.rotation_euler = (t-p).to_track_quat('-Z','Y').to_euler()
    sun.rotation_euler = cam.rotation_euler
    cam_d.lens = s.get('lens',50); cam_d.clip_start=0.01
    rx, ry = s.get('res',[900,900])
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = rx, ry, 100
    sc.render.filepath = f"{out}/{s['name']}.jpg"
    bpy.ops.render.render(write_still=True)
    for cn in s.get('hide_coll',[]):
        for o in bpy.data.collections[cn].objects: o.hide_render=False
    for n in s.get('hide',[]):
        for o in bpy.data.objects:
            if o.name.startswith(n): o.hide_render=False
print('SHOTS_OK')
