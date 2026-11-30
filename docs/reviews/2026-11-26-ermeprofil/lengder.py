"""Render the authored parkas sequence and the shorter native end state at one scale."""
import bpy
import json
import sys
from pathlib import Path
from mathutils import Vector
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parents[2]/'scripts'))
from fidelity_render import configure

scene=bpy.context.scene
configure(scene)
scene.cycles.samples=8
scene.cycles.adaptive_min_samples=2
scene.cycles.use_denoising=True
scene.render.resolution_x,scene.render.resolution_y=460,690
scene.render.image_settings.file_format='PNG'
scene.render.film_transparent=True
cam=scene.camera.copy()
cam.data=cam.data.copy()
scene.collection.objects.link(cam)
scene.camera=cam
target=Vector((0,0,1.024))
cam.location=target+Vector((1.05,-4,.18))
cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=2.22
scene.render.use_persistent_data=True
ctrl=bpy.data.objects['Utekos TechDown - Havdyp']
body=bpy.data.objects['01 | continuous quilted body']
def hem():
    q=body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    return min(v.co.z for v in q.data.vertices)
def render(path):
    scene.render.filepath=str(path)
    bpy.ops.render.render(write_still=True)
frames=Path(sys.argv[-1])
frames.mkdir(exist_ok=True,parents=True)
states={}
# Individual pictures and motion frames all use this fixed camera.
for label,frame,short in [('langform',1,False),('parkas',273,False),('kortere-parkas',273,True)]:
    scene.frame_set(frame)
    if short:
        ctrl['P3b | aktiv']=False
        ctrl['Parkas tilstand']=2
        ctrl.update_tag()
        bpy.context.view_layer.update()
    states[label]=hem()
    render(HERE/f'{label}.png')
assert states['langform']<states['parkas']-.25 and states['parkas']<states['kortere-parkas']-.025,states
(HERE/'lengder.json').write_text(json.dumps(states,indent=2)+'\n')
ctrl['P3b | aktiv']=True
ctrl['Parkas tilstand']=0
ctrl.update_tag()
for n,frame in enumerate(range(1,274,3)):
    scene.frame_set(frame)
    render(frames/f'{n:03}.png')
