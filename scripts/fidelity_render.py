"""Shared neutral presentation and projected artwork checks, inside Blender."""
import json
from pathlib import Path

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector


def configure(scene):
    """Presentation only: never change product geometry, shaders or textures."""
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 96
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = .025
    scene.cycles.adaptive_min_samples = 16
    scene.cycles.use_denoising = False
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    presentation = json.loads((Path(__file__).resolve().parents[1] / 'product.json').read_text())['presentation']
    scene.view_settings.view_transform = presentation['blender_view_transform']
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = presentation['blender_exposure']
    scene.view_settings.gamma = 1
    for obj in scene.objects:
        if obj.type == 'LIGHT':
            obj.hide_render = True
    # A private world prevents a render-only adjustment affecting other scenes.
    scene.world = scene.world.copy()
    background = next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND')
    background.inputs['Color'].default_value = (.65, .65, .65, 1)
    background.inputs['Strength'].default_value = .05
    for name, energy, size, position in [
        ('Fidelity key', 180, 2.4, (-2.3, -3.3, 3.2)),
        ('Fidelity fill', 35, 1.8, (2.5, -2, 1.7)),
        ('Fidelity rim', 100, 1.6, (1.8, 1.3, 2.7)),
    ]:
        data = bpy.data.lights.new(name, 'AREA')
        data.energy, data.size = energy, size
        obj = bpy.data.objects.new(name, data)
        scene.collection.objects.link(obj)
        obj.location = position
        obj.rotation_euler = (Vector((0, 0, 1.2)) - obj.location).to_track_quat('-Z', 'Y').to_euler()


def badge_view(logo):
    points = np.array([tuple(logo.matrix_world @ v.co) for v in logo.data.vertices])
    _, directions = np.linalg.eigh(np.cov(points.T))
    normal = Vector(directions[:, 0])
    if normal.x < 0:
        normal.negate()
    target = Vector(points.mean(axis=0))
    return ('badge', target + normal, target, .083, (1200, 1400))


def artwork_projection(scene, camera, logo, *, identity_detail=False):
    """Measure real artwork projection; never enlarge the product logo to pass."""
    bpy.context.view_layer.update()
    points = [world_to_camera_view(scene, camera, logo.matrix_world @ v.co)
              for v in logo.data.vertices]
    width = (max(p.x for p in points) - min(p.x for p in points)) * scene.render.resolution_x
    height = (max(p.y for p in points) - min(p.y for p in points)) * scene.render.resolution_y
    visible = all(0 <= p.x <= 1 and 0 <= p.y <= 1 and p.z > 0 for p in points)
    result = {'artwork_width_px': width, 'artwork_height_px': height,
              'in_frame': visible, 'identity_detail': identity_detail,
              'resolution': [scene.render.resolution_x, scene.render.resolution_y]}
    if identity_detail and (not visible or width < 256 or height < 256):
        raise RuntimeError('Logo detail lacks projected resolution: ' + json.dumps(result))
    return result


def render_views(scene, camera, views, out, prefix, logo):
    report = {}
    for name, position, target, scale, size in views:
        camera.data.ortho_scale = scale
        camera.location = position
        camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
        scene.render.resolution_x, scene.render.resolution_y = size
        report[name] = artwork_projection(scene, camera, logo, identity_detail=name == 'badge')
        scene.render.filepath = str(out / f'{prefix}-{name}.png')
        bpy.ops.render.render(write_still=True)
    (out / f'{prefix}-presentation.json').write_text(json.dumps({
        'view_transform': scene.view_settings.view_transform,
        'exposure': scene.view_settings.exposure,
        'samples': scene.cycles.samples, 'denoising': scene.cycles.use_denoising,
        'neutral_lighting': True, 'views': report,
        'limit': 'Projected size does not establish visibility, physical color calibration or owner approval.',
    }, indent=2) + '\n')
