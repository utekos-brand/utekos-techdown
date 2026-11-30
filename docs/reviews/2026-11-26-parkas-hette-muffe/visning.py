"""Fixed upper-body view and tracking detail of the entrance on the badge side."""
import sys
from pathlib import Path
import bpy
from mathutils import Vector,Matrix
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parents[2]/'scripts'))
from fidelity_render import configure
scene=bpy.context.scene
configure(scene)
cam=scene.camera.copy()
cam.data=cam.data.copy()
scene.collection.objects.link(cam)
scene.camera=cam
cam.data.type='ORTHO'
scene.cycles.samples=12
scene.cycles.adaptive_min_samples=4
scene.cycles.use_denoising=True
scene.render.use_persistent_data=True
lip=bpy.data.objects['Muff side opening 1']
for n,f in [('lukket',1),('aapen',49),('lukking',240),('parkas',273)]:
    scene.frame_set(f)
    mesh=lip.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    v=[p.co.copy() for p in mesh.vertices]
    for zoom in ('hel','detalj'):
        if zoom=='hel':
            target=Vector((0,0,1.48))
            back=Vector((1.8,-4,.37)).normalized()
            up=Vector((0,0,1))
            cam.data.ortho_scale=1.31
            dims=(430,590)
        else:
            target=(v[0]+v[-1]+v[len(v)//2]*2)/4
            up=(v[-1]-v[0]).normalized()
            normal=Vector((1,0,0)).cross(up).normalized()
            back=(normal*.85+Vector((.52,0,0))+.07*up).normalized()
            cam.data.ortho_scale=.29
            dims=(400,420)
        right=up.cross(back).normalized()
        cam.location=target+4*back
        cam.rotation_euler=Matrix((right,back.cross(right),back)).transposed().to_euler()
        scene.render.resolution_x,scene.render.resolution_y=dims
        scene.render.filepath=str(HERE/f'{n}-{zoom}.png')
        bpy.ops.render.render(write_still=True)
