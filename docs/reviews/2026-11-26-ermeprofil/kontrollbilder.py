from pathlib import Path
import sys
import bpy
from mathutils import Vector
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parents[2]/'scripts'))
from fidelity_render import configure
scene=bpy.context.scene
stage=sys.argv[-1]
if stage=='glb':
    bpy.data.collections['TechDown | product geometry'].hide_render=True
    bpy.ops.import_scene.gltf(filepath=str(HERE/'leveranse/techdown.glb'))
configure(scene)
scene.cycles.samples=22
scene.cycles.use_denoising=True
cam=scene.camera.copy()
cam.data=cam.data.copy()
scene.collection.objects.link(cam)
scene.camera=cam
cam.data.type='ORTHO'
for name,offset in [('front',(0,-4,.045)),('side',(2.5,-3.5,.085))]:
    target=Vector((.193,-.007,1.134))
    cam.location=target+Vector(offset)
    cam.rotation_euler=(-Vector(offset)).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=.595
    scene.render.resolution_x,scene.render.resolution_y=350,600
    scene.render.filepath=str(HERE/f'{stage}-{name}.png')
    bpy.ops.render.render(write_still=True)
