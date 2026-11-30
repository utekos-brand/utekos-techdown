"""Repeat identical product views with native or reimported geometry."""
from pathlib import Path
import sys
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / "scripts"))
from fidelity_render import configure

stage = sys.argv[-1]
scene = bpy.context.scene
if stage == "glb":
    bpy.data.collections["TechDown | product geometry"].hide_render = True
    bpy.ops.import_scene.gltf(filepath=str(HERE / "leveranse/techdown.glb"))
configure(scene)
scene.cycles.samples = 20
scene.cycles.use_denoising = True
camera = scene.camera.copy()
camera.data = camera.data.copy()
scene.collection.objects.link(camera)
scene.camera = camera
camera.data.type = "ORTHO"
for label, position, target, scale, dimensions in [
    ("front", (0,-4,1.84), (0,0,1.785), .68, (680,640)),
    ("trekvart", (-1.85,-3.6,1.99), (0,0,1.78), .68, (680,640)),
    ("bak", (1.7,3.6,2.04), (0,0,1.78), .68, (510,480)),
]:
    camera.location = position
    camera.rotation_euler = (Vector(target)-camera.location).to_track_quat("-Z","Y").to_euler()
    camera.data.ortho_scale = scale
    scene.render.resolution_x, scene.render.resolution_y = dimensions
    scene.render.filepath = str(HERE / f"{stage}-{label}.png")
    bpy.ops.render.render(write_still=True)
