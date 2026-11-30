"""Use the previous two camera directions and studio for a closer lining review."""
from pathlib import Path
import sys
import bpy
from mathutils import Vector

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parents[2]/"scripts"))
from fidelity_render import configure

stage=sys.argv[-1]
if stage=="glb":
    bpy.data.collections["TechDown | product geometry"].hide_render=True
    bpy.ops.import_scene.gltf(filepath=str(HERE/"leveranse/techdown.glb"))
scene=bpy.context.scene
configure(scene)
scene.cycles.samples=32
scene.cycles.use_denoising=True
cam=scene.camera.copy()
cam.data=cam.data.copy()
scene.collection.objects.link(cam)
scene.camera=cam
cam.data.type="ORTHO"
scene.render.resolution_x,scene.render.resolution_y=640,640
for label,eye,at in [
    ("front",(0,-4,1.84),(0,0,1.785)),
    ("trekvart",(-1.85,-3.6,1.99),(0,0,1.78)),
]:
    direction=Vector(eye)-Vector(at)
    cam.location=Vector((0,-.014,1.878))+direction
    cam.rotation_euler=(-direction).to_track_quat("-Z","Y").to_euler()
    cam.data.ortho_scale=.347
    scene.render.filepath=str(HERE/f"{stage}-{label}.png")
    bpy.ops.render.render(write_still=True)
