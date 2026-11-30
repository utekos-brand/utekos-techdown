"""Render the real exported GLB in the same neutral studio and cameras."""
import sys
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'scripts'))
from fidelity_render import configure, badge_view, render_views  # noqa: E402

scene = bpy.context.scene
for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
    bpy.data.objects.remove(obj, do_unlink=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT / 'build/techdown.glb'))
logo = next(o for o in scene.objects if o.type == 'MESH' and
            o.get('source_object') == '07 | original SVG logo decal')
data = bpy.data.cameras.new('Actual GLB fidelity review')
camera = bpy.data.objects.new(data.name, data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type, data.clip_start = 'ORTHO', .001
configure(scene)
views = [
    ('front', (1.5, -3.5, 1.55), (0, 0, 1.05), 2.36, (3200, 4000)),
    badge_view(logo),
]
render_views(scene, camera, views, OUT, 'glb', logo)
