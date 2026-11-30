"""Compare the front panel and the logo-side entrance in the same neutral light."""
from pathlib import Path
import sys
import bpy
from mathutils import Vector

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parents[2]/"scripts"))
from fidelity_render import configure

stage=sys.argv[-1]
s=bpy.context.scene
if stage=="glb":
    bpy.data.collections["TechDown | product geometry"].hide_render=True
    bpy.ops.import_scene.gltf(filepath=str(HERE/"leveranse/techdown.glb"))
configure(s)
s.cycles.samples=28
s.cycles.use_denoising=True
cam=s.camera.copy()
cam.data=cam.data.copy()
s.collection.objects.link(cam)
s.camera=cam
cam.data.type="ORTHO"
s.render.resolution_x,s.render.resolution_y=660,530
for name,offset,scale in [("front",(0,-4,.12),.42),("side",(2,-3.6,.12),.42)]:
    target=Vector((0,-.07,1.13))
    cam.location=target+Vector(offset)
    cam.rotation_euler=(-Vector(offset)).to_track_quat("-Z","Y").to_euler()
    cam.data.ortho_scale=scale
    s.render.filepath=str(HERE/f"{stage}-{name}.png")
    bpy.ops.render.render(write_still=True)
