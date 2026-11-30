"""Matched native and real animated-GLB keyframes in the fidelity studio."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

ROOT=Path(__file__).resolve().parents[3]
OUT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'scripts'))
from fidelity_render import configure,render_views  # noqa: E402

label=sys.argv[sys.argv.index('--')+1]
scene=bpy.context.scene
if label=='glb':
    for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
        bpy.data.objects.remove(obj,do_unlink=True)
    scene.render.fps=24
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'animation/techdown.glb'))
logo=next(o for o in scene.objects if o.type=='MESH' and
          (o.get('source_object')=='07 | original SVG logo decal' if label=='glb' else o.name=='07 | original SVG logo decal'))
data=bpy.data.cameras.new('P3c keyframe review')
camera=bpy.data.objects.new(data.name,data)
scene.collection.objects.link(camera)
scene.camera=camera
data.type,data.clip_start='ORTHO',.001
configure(scene)
reports={}
for frame,name,position,target,scale in [
    (1,'long',(1.5,-3,1.1),(0,0,1.03),2.36),
    (97,'lift',(1.6,-2.7,1.4),(0,-.05,1.15),2.1),
    (273,'parka',(1.5,-3,1.4),(0,0,1.45),1.5),
]:
    scene.frame_set(frame)
    bpy.context.view_layer.update()
    deps=bpy.context.evaluated_depsgraph_get()
    product=[o for o in scene.objects if o.type in {'MESH','CURVE'} and
             (o.get('source_object') if label=='glb' else o.name in bpy.data.collections['TechDown | product geometry'].objects)]
    points=[]
    for obj in product:
        evaluated=obj.evaluated_get(deps)
        mesh=evaluated.to_mesh()
        points.extend(evaluated.matrix_world@v.co for v in mesh.vertices)
        evaluated.to_mesh_clear()
    center=Vector(tuple((min(p[i] for p in points)+max(p[i] for p in points))/2 for i in range(3)))
    rotation=(Vector(target)-Vector(position)).to_track_quat('-Z','Y')
    local=[rotation.inverted()@(p-center) for p in points]
    # Frame the evaluated pose, rather than reusing a long-form camera crop.
    scale=max(max(p.y for p in local)-min(p.y for p in local),
              (max(p.x for p in local)-min(p.x for p in local))*2000/1600)*1.12
    position=center+rotation@Vector((0,0,4))
    target=center
    render_views(scene,camera,[(name,position,target,scale,(1600,2000))],OUT,label,logo)
    projected=[world_to_camera_view(scene,camera,p) for p in points]
    assert all(0<=p.x<=1 and 0<=p.y<=1 and p.z>0 for p in projected), (label,name,'cropped pose')
    reports[name]={'frame':frame,'whole_product_in_frame':True,'position':list(position),
                   'target':list(target),'scale':scale}
import json
(OUT/f'{label}-keyframes.json').write_text(json.dumps(reports,indent=2)+'\n')
