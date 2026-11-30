"""Render the current saved long form for a front and back silhouette review."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / "scripts"))
from fidelity_render import configure

scene = bpy.context.scene
configure(scene)
scene.cycles.samples = 24
scene.cycles.use_denoising = True
camera = scene.camera.copy()
camera.data = camera.data.copy()
scene.collection.objects.link(camera)
scene.camera = camera
camera.data.type = "ORTHO"
camera.data.ortho_scale = 2.22
scene.render.resolution_x, scene.render.resolution_y = 580, 1000
target = Vector((0, 0, 1.02))
for label, offset in [("front", (0, -4, 0)), ("bak", (0, 4, 0)), ("trekvart", (1.72,-3.65,.22))]:
    camera.location = target + Vector(offset)
    camera.rotation_euler = (-Vector(offset)).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str(HERE / f"modell-{label}.png")
    bpy.ops.render.render(write_still=True)
