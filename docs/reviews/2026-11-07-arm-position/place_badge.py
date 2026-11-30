"""Rigidly relocate the complete original badge to the outer upper arm."""
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
NAMES = ['07 | original SVG logo decal',
         '07 | oval sleeve badge | ORIGINAL logo and wordmark', 'Badge sewn edge']
spec = importlib.util.spec_from_file_location('badge_garment_state', ROOT / 'scripts/garment_state.py')
gs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gs)


def apply(label):
    assert not bpy.data.is_dirty, 'Preserve unexpected unsaved work before any edit'
    source = Path(bpy.data.filepath)
    assert source.is_relative_to(ROOT / 'source')
    shutil.copy2(source, OUT / f'{label}-before.blend')
    before = gs.snapshot()
    (OUT / f'{label}-before.json').write_text(json.dumps(before))
    deps = bpy.context.evaluated_depsgraph_get()
    sleeve = bpy.data.objects['02 | Left | badge arm quilted sleeve']
    mesh = bpy.data.meshes.new_from_object(sleeve.evaluated_get(deps), depsgraph=deps)
    points = [sleeve.matrix_world @ v.co for v in mesh.vertices]
    tree = BVHTree.FromPolygons(points, [list(p.vertices) for p in mesh.polygons])
    bpy.data.meshes.remove(mesh)
    logo = bpy.data.objects[NAMES[0]]
    coords = np.array([tuple(logo.matrix_world @ v.co) for v in logo.data.vertices])
    centre = Vector(coords.mean(axis=0))
    _, vectors = np.linalg.eigh(np.cov(coords.T))
    old_normal = Vector(vectors[:, 0])
    if old_normal.x < 0:
        old_normal.negate()
    section = np.array([tuple(p) for p in points if abs(p.z - centre.z) < .008])
    mid_y = float((section[:, 1].min() + section[:, 1].max()) / 2)
    hit, normal, _, _ = tree.ray_cast(Vector((.4, mid_y, centre.z)), Vector((-1, 0, 0)))
    assert hit is not None and normal.x > .9
    rotation = old_normal.rotation_difference(normal).to_matrix().to_4x4()
    transform = Matrix.Translation(hit + normal * .0015) @ rotation @ Matrix.Translation(-centre)
    for name in NAMES:
        obj = bpy.data.objects[name]
        obj.matrix_world = transform @ obj.matrix_world
    bpy.context.view_layer.update()
    badge = bpy.data.objects[NAMES[1]]
    badge_mesh = bpy.data.meshes.new_from_object(badge.evaluated_get(deps), depsgraph=deps)
    gaps = []
    for v in badge_mesh.vertices:
        p = badge.matrix_world @ v.co
        loc, _, _, distance = tree.ray_cast(p + normal * .03, -normal)
        assert loc is not None, 'Badge must remain on the sleeve surface'
        gaps.append(distance - .03)
    bpy.data.meshes.remove(badge_mesh)
    offset = max(0, .00025 - min(gaps))
    for name in NAMES:
        obj = bpy.data.objects[name]
        obj.matrix_world = Matrix.Translation(normal * offset) @ obj.matrix_world
    bpy.context.view_layer.update()
    after = gs.snapshot()
    changed = gs.compare(before, after)
    assert set(changed) == set(NAMES), changed
    for name in NAMES:
        for field in set(before[name]) - {'matrix'}:
            assert json.dumps(before[name][field], sort_keys=True) == json.dumps(after[name][field], sort_keys=True), (name, field)
    report = {'source': str(source.relative_to(ROOT)), 'changed_objects': changed,
              'only_world_matrices_changed': True, 'graphic_uv_material_geometry_unchanged': True,
              'old_artwork_center': list(centre), 'new_artwork_center': list(bpy.data.objects[NAMES[0]].matrix_world @ Vector(coords.mean(axis=0))),
              'sleeve_front_back_midpoint_y': mid_y, 'outward_normal': list(normal),
              'rotation_degrees': float(np.degrees(old_normal.angle(normal))),
              'badge_cloth_normal_gap_min': min(gaps) + offset,
              'badge_cloth_normal_gap_max': max(gaps) + offset,
              'protected_product_objects': len(before) - 3,
              'limit': 'Position fitted to current sleeve geometry; dimensions remain provisional.'}
    (OUT / f'{label}-after.json').write_text(json.dumps(after))
    (OUT / f'{label}-placement.json').write_text(json.dumps(report, indent=2) + '\n')
    bpy.ops.wm.save_as_mainfile(filepath=str(source), compress=True)
    report['source_sha256'] = hashlib.sha256(source.read_bytes()).hexdigest()
    (OUT / f'{label}-placement.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report, indent=2))
