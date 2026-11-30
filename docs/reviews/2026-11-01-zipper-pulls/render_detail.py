"""Render both real pull assemblies from the source or reimported GLB."""
import sys
from pathlib import Path
import bpy
from mathutils import Vector
OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[2]
label=sys.argv[sys.argv.index('--')+1]
if label=='glb':
    for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
        bpy.data.objects.remove(obj,do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'build/techdown.glb'))
scene=bpy.context.scene
data=bpy.data.cameras.new('Zipper pull diagnostic')
camera=bpy.data.objects.new(data.name,data);scene.collection.objects.link(camera)
scene.camera=camera;data.type='ORTHO'
scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=True
scene.render.resolution_x=scene.render.resolution_y=1000
scene.render.resolution_percentage=100;scene.render.film_transparent=True
scene.view_settings.exposure=-1.3
for name,pos,target,scale in [
    ('right-front',(.08254,-.7,1.685),(.08254,-.087,1.685),.061),
    ('left-front',(-.08254,-.7,1.685),(-.08254,-.087,1.685),.061),
    ('right-quarter',(.24,-.55,1.75),(.08254,-.087,1.682),.061),
    ('both',(.0,-1.2,1.75),(0,-.087,1.69),.23),
]:
    data.ortho_scale=scale;camera.location=pos
    camera.rotation_euler=(Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=str(OUT/f'{label}-{name}.png');bpy.ops.render.render(write_still=True)
