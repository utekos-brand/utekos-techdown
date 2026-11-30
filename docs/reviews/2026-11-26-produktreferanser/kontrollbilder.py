"""Render the source, the saved study, or the actual exported GLB with shared lights."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / "scripts"))
from fidelity_render import configure

kind = sys.argv[-1]
scene = bpy.context.scene
if kind == "glb":
    # Keep the studio/world from the native scene for a matched comparison.
    product = bpy.data.collections["TechDown | product geometry"]
    product.hide_render = True
    bpy.ops.import_scene.gltf(filepath=str(HERE / "leveranse/techdown.glb"))
configure(scene)
scene.cycles.samples = 16
scene.cycles.use_denoising = True
cam = scene.camera.copy()
cam.data = cam.data.copy()
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.type = "ORTHO"

def still(label, position, target, scale, size):
    cam.location = position
    cam.rotation_euler = (Vector(target)-cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.ortho_scale = scale
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = str(HERE / f"{kind}-{label}.png")
    bpy.ops.render.render(write_still=True)

still("detalj", (.32,-3.4,.48), (0,0,.46), .85, (470, 700))
if kind != "for":
    still("helfigur", (.60,-4.5,1.33), (0,0,1.06), 2.21, (560, 800))
