"""Matched side placement and sharp unchanged artwork from actual geometry."""
import sys
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'scripts'))
from fidelity_render import configure, badge_view, render_views  # noqa: E402

label = sys.argv[sys.argv.index('--')+1]
scene = bpy.context.scene
if label == 'glb':
    for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
        bpy.data.objects.remove(obj,do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'build/techdown.glb'))
logo = next(o for o in scene.objects if o.type=='MESH' and
            (o.get('source_object') == '07 | original SVG logo decal' if label=='glb' else o.name=='07 | original SVG logo decal'))
data = bpy.data.cameras.new('Arm position review')
camera = bpy.data.objects.new(data.name,data)
scene.collection.objects.link(camera)
scene.camera=camera
data.type,data.clip_start='ORTHO',.001
configure(scene)
views=[('side',(2,-.008,1.43),(.19,-.008,1.42),.33,(1600,2000)),
       ('front',(0,-2,1.43),(.19,-.008,1.42),.33,(1600,2000))]
if label!='before':views.append(badge_view(logo))
render_views(scene,camera,views,OUT,label,logo)
