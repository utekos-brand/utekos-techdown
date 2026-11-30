"""Actual native endpoint views; no deformation is inferred from image processing."""
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
label = sys.argv[sys.argv.index('--') + 1]
scene = bpy.context.scene
controller = bpy.data.objects['Utekos TechDown - Havdyp']
controller['Parkas tilstand'] = 2 if label == 'shorter' else 0 if label == 'long' else 1
controller.update_tag()
scene.frame_set(scene.frame_current)
if label == 'glb':
    for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / '.deliveries/p3a-standard-review/techdown.glb'))
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.view_settings.exposure = -1.3
scene.render.film_transparent = True
data = bpy.data.cameras.new('P3a endpoint review')
camera = bpy.data.objects.new('P3a endpoint review', data)
scene.collection.objects.link(camera)
scene.camera = camera
data.type = 'ORTHO'
views = [
    ('front', (0, -3.5, 1.35), (0, 0, 1.26), 1.85, (900, 1100)),
    ('back', (0, 3.5, 1.35), (0, 0, 1.26), 1.85, (900, 1100)),
    ('side', (3.5, -.15, 1.35), (0, 0, 1.26), 1.85, (900, 1100)),
    ('three-quarter', (2.3, -3.5, 1.6), (0, 0, 1.26), 1.85, (900, 1100)),
    ('inside-hem', (.5, -.9, .15), (0, 0, .70), .76, (1000, 1000)),
]
if label == 'shorter':
    views = [views[0]]
if label == 'long':
    views = [('front', (0, -3.5, 1.10), (0, 0, 1.03), 2.28, (900, 1100))]
if label == 'section':
    deps = bpy.context.evaluated_depsgraph_get()
    for obj in list(bpy.data.collections['TechDown | product geometry'].objects):
        obj.hide_render = True
        if obj.type not in {'MESH', 'CURVE'}:
            continue
        if not (obj.name.startswith(('01 |', '10 |', 'Body seam')) or obj.name in
                {'Hem lining | open underside', 'Bottom drawcord loop'}):
            continue
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(deps), depsgraph=deps)
        mesh.transform(obj.matrix_world)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces),
                              plane_co=(0, 0, 0), plane_no=(1, 0, 0),
                              clear_outer=True, clear_inner=False, dist=1e-6)
        bm.to_mesh(mesh)
        bm.free()
        copy = bpy.data.objects.new('Diagnostic half section | ' + obj.name, mesh)
        scene.collection.objects.link(copy)
    light_data = bpy.data.lights.new('Diagnostic interior fill', 'AREA')
    light_data.energy = 70
    light_data.shape = 'DISK'
    light_data.size = 1.5
    light = bpy.data.objects.new('Diagnostic interior fill', light_data)
    scene.collection.objects.link(light)
    light.location = (1, -.6, 1.1)
    light.rotation_euler = (Vector((0, 0, .75)) - light.location).to_track_quat('-Z', 'Y').to_euler()
    views = [('inside', (1.5, -1.7, .9), (0, 0, .77), 1.12, (1000, 1000))]
for name, position, target, scale, size in views:
    data.ortho_scale = scale
    camera.location = position
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(OUT / f'{label}-{name}.png')
    bpy.ops.render.render(write_still=True)
