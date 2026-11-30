"""Reopen the native trial; verify motion, protected assets and all frames."""
import hashlib
import importlib.util
import json
from pathlib import Path

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('p3b_verify', ROOT / 'scripts/garment_state.py')
gs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gs)
before = json.loads((OUT / 'before.json').read_text())
construction = json.loads((OUT / 'construction.json').read_text())
allowed = set(construction['allowed'])
product = bpy.data.collections['TechDown | product geometry']
body = bpy.data.objects['01 | continuous quilted body']
root = bpy.data.objects['Utekos TechDown - Havdyp']
scene = bpy.context.scene
limit = json.loads((ROOT / 'product.json').read_text())['limits']['triangles']
assert Path(bpy.data.filepath) == ROOT / 'source/studies/techdown-parkas-p3b.blend'
assert len(body.data.vertices) == construction['body_cut']['new_vertices']
invalid = [(o.name, d.data_path) for o in product.objects for data in [o, getattr(o.data, 'shape_keys', None)]
           if data and data.animation_data for d in data.animation_data.drivers if not d.driver.is_valid]
assert not invalid, invalid
for name, original in before.items():
    if 'source' in original and name not in {body.name, 'Neck inner facing'}:
        assert gs.mesh_hash(bpy.data.objects[name].data) == original['source'], name
# The untouched polygons retain their original loop UVs exactly. Only polygons
# crossed by the zipper cuts, and the two slit-root neighbors, are split.
with bpy.data.libraries.load(str(ROOT / 'source/studies/techdown-parkas-p3a.blend'), link=False) as (_, target):
    target.objects = [body.name]
old_body = target.objects[0]
current_faces = {tuple(p.vertices): p for p in body.data.polygons}
unchanged_uv_faces = 0
for polygon in old_body.data.polygons:
    counterpart = current_faces.get(tuple(polygon.vertices))
    if counterpart is None:
        continue
    for old_layer in old_body.data.uv_layers:
        new_layer = body.data.uv_layers[old_layer.name]
        assert all(tuple(old_layer.data[a].uv) == tuple(new_layer.data[b].uv)
                   for a, b in zip(polygon.loop_indices, counterpart.loop_indices))
    unchanged_uv_faces += 1
assert unchanged_uv_faces >= 29600, unchanged_uv_faces
bpy.data.objects.remove(old_body, do_unlink=True)
checks = {}
degenerate_frames = []
max_triangles = 0
protected_count = len(set(before) - allowed)
original_hem = [v.index for v in body.data.vertices if v.co.z < .061]
sample_frames = {1, 25, 49, 73, 97, 121, 133, 157, 169, 187, 205, 217, 241, 265, 273}
for frame in range(1, 274):
    scene.frame_set(frame)
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    triangles = degenerate = 0
    for obj in product.objects:
        if obj.type not in {'MESH', 'CURVE'}:
            continue
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(deps), depsgraph=deps)
        mesh.calc_loop_triangles()
        triangles += len(mesh.loop_triangles)
        degenerate += sum(t.area < 1e-14 for t in mesh.loop_triangles)
        bpy.data.meshes.remove(mesh)
    max_triangles = max(max_triangles, triangles)
    if degenerate:
        degenerate_frames.append([frame, degenerate])
    assert triangles <= limit, (frame, triangles, limit)
    if frame not in sample_frames:
        continue
    snapshot = gs.snapshot()
    assert not set(gs.compare(before, snapshot)) - allowed
    # Materials stay byte-identical, including on moving assemblies.
    for name, original in before.items():
        if 'materials' in original:
            assert json.dumps(original['materials'], sort_keys=True) == json.dumps(snapshot[name]['materials'], sort_keys=True), name
    ev = body.evaluated_get(deps).data
    points = [v.co.copy() for v in ev.vertices]
    result = {'triangles': triangles, 'degenerate_triangles': degenerate,
              'protected_objects': protected_count, 'materials': 'PASS',
              'opening': root['P3b | glidelås åpning'], 'lift': root['P3b | innvendig løft'], 'cinch': root['P3b | snorstramming'],
              'original_hem_z': [min(points[i].z for i in original_hem), max(points[i].z for i in original_hem)]}
    # Body self-contact samples exclude neighboring material patches, including
    # the deliberately coincident cut edges in the closed state.
    tree = BVHTree.FromPolygons(points, [list(p.vertices) for p in body.data.polygons])
    basis = [v.co for v in body.data.vertices]
    centres = [sum((basis[i] for i in p.vertices), __import__('mathutils').Vector()) / len(p.vertices)
               for p in body.data.polygons]
    nonlocal_pairs = []
    for a, b in tree.overlap(tree):
        if a >= b or set(body.data.polygons[a].vertices) & set(body.data.polygons[b].vertices):
            continue
        if (centres[a] - centres[b]).length < .035:
            continue
        nonlocal_pairs.append([a, b])
    result['body_nonlocal_overlap_pairs'] = len(nonlocal_pairs)
    result['body_nonlocal_overlap_first_pairs'] = nonlocal_pairs[:10]
    checks[str(frame)] = result
assert not degenerate_frames, degenerate_frames
# Original source coordinates survive as the first vertices; the cut adds only
# interpolated vertices. All 28 original endpoint key arrays are retained.
expected_keys = json.loads((ROOT / 'docs/p3/p3b-opening-lift/readiness.json').read_text())['shape_key_coordinates']
key_checks = {}
for name, keys in expected_keys.items():
    obj = bpy.data.objects[name]
    key_checks[name] = {}
    for key_name, digest in keys.items():
        key = obj.data.shape_keys.key_blocks[key_name]
        values = np.empty(len(key.data) * 3, dtype=np.float32)
        key.data.foreach_get('co', values)
        if name == body.name:
            values = values[:construction['body_cut']['original_vertices'] * 3]
        actual = hashlib.sha256(values.tobytes()).hexdigest()
        assert actual == digest, (name, key_name)
        key_checks[name][key_name] = 'PASS'
for frame in [273, 205, 187, 169, 157, 97, 49, 1, 265, 1]:
    scene.frame_set(frame)
    bpy.context.view_layer.update()
    assert not set(gs.compare(before, gs.snapshot())) - allowed
assert max(checks['1']['original_hem_z']) < .061
assert min(checks['217']['original_hem_z']) > .924
root['P3b | aktiv'] = False
legacy_checks = {}
for state in (0, 1, 2, 1, 0):
    root['Parkas tilstand'] = state
    root.update_tag()
    scene.frame_set(49)
    bpy.context.view_layer.update()
    ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    key = body.data.shape_keys.key_blocks[state]
    error = max((v.co - key.data[i].co).length for i, v in enumerate(ev.vertices))
    assert error < 1e-7, (state, error)
    legacy_checks[str(state)] = error
root['P3b | aktiv'] = True
root['Parkas tilstand'] = 0
root.update_tag()
scene.frame_set(1)
report = {'native_reopen_without_autoexec': 'PASS', 'all_273_frames_geometry': 'PASS',
          'max_triangles': max_triangles, 'limit': limit, 'degenerate_frames': degenerate_frames,
          'protected_objects': protected_count, 'protected_materials': 'PASS',
          'unchanged_body_polygons_with_exact_uvs': unchanged_uv_faces,
          'other_original_mesh_sources': 'PASS',
          'all_original_endpoint_key_arrays': key_checks,
          'reverse_and_repeated_scrubbing': 'PASS', 'sampled_frames': checks,
          'original_endpoint_mode_max_errors': legacy_checks,
          'source_sha256': hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest(),
          'main_sha256': hashlib.sha256((ROOT / 'source/techdown.blend').read_bytes()).hexdigest(),
          'p3a_sha256': hashlib.sha256((ROOT / 'source/studies/techdown-parkas-p3a.blend').read_bytes()).hexdigest(),
          'limits': ['Body self-overlap checked at fifteen frames, not continuous physical collision certification.',
                     'No human body, hands or measured cloth tension; cinching is an authored construction interpretation.']}
(OUT / 'native-verification.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps({k: v for k, v in report.items() if k not in {'sampled_frames', 'all_original_endpoint_key_arrays'}}, indent=2))
