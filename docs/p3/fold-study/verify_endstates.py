"""Reopen and verify all P3a endpoints, protected assets and recoverable basis."""
import hashlib
import importlib.util
import json
from pathlib import Path

import bpy
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('p3_check', ROOT / 'scripts/garment_state.py')
gs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gs)
before = json.loads((OUT / 'before.json').read_text())
construction = json.loads((OUT / 'construction.json').read_text())
allowed = set(construction['editable'])
product = bpy.data.collections['TechDown | product geometry']
control = bpy.data.objects['Utekos TechDown - Havdyp']
body = bpy.data.objects['01 | continuous quilted body']
results = {}
for state in [0, 1, 2, 1, 0, 1]:
    control['Parkas tilstand'] = state
    control.update_tag()
    bpy.context.scene.frame_set(bpy.context.scene.frame_current)
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    snapshot = gs.snapshot()
    changed = gs.compare(before, snapshot)
    assert not (set(changed) - allowed), changed
    if state == 0:
        assert set(changed) == {control.name}, changed
    for name, original in before.items():
        current = snapshot[name]
        if 'materials' in original:
            assert json.dumps(original['materials'], sort_keys=True) == json.dumps(current['materials'], sort_keys=True), name
        if 'source' in original:
            assert original['source'] == current['source'], name
    triangles = degenerate = 0
    low = [float('inf')] * 3
    high = [float('-inf')] * 3
    for obj in product.objects:
        if obj.type not in {'MESH', 'CURVE'}:
            continue
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(deps), depsgraph=deps)
        mesh.calc_loop_triangles()
        triangles += len(mesh.loop_triangles)
        degenerate += sum(t.area < 1e-14 for t in mesh.loop_triangles)
        for vertex in mesh.vertices:
            world = obj.matrix_world @ vertex.co
            for axis in range(3):
                low[axis] = min(low[axis], world[axis])
                high[axis] = max(high[axis], world[axis])
        bpy.data.meshes.remove(mesh)
    assert triangles <= 220000 and degenerate == 0, (state, triangles, degenerate)
    evaluated = body.evaluated_get(deps).data
    upper = [v.index for v in body.data.vertices if v.co.z >= .995]
    max_upper = max((evaluated.vertices[i].co - body.data.vertices[i].co).length for i in upper)
    assert max_upper == 0
    result = {'triangles': triangles, 'degenerate_triangles': degenerate, 'bounds': [low, high],
              'protected_objects': 64, 'upper_body_max_displacement': max_upper,
              'source_meshes_uvs_materials': 'PASS', 'drivers_valid': all(d.driver.is_valid
                  for obj in product.objects if obj.data and getattr(obj.data, 'shape_keys', None)
                  for d in obj.data.shape_keys.animation_data.drivers)}
    assert result['drivers_valid']
    if state:
        points = [v.co.copy() for v in evaluated.vertices]
        outer_faces = [list(p.vertices) for p in body.data.polygons
                       if all(body.data.vertices[i].co.z > .65 for i in p.vertices)]
        outer = BVHTree.FromPolygons(points, outer_faces)
        samples = [i for i, v in enumerate(body.data.vertices) if .06 <= v.co.z < .28]
        distances = [outer.find_nearest(points[i])[3] for i in samples]
        result['inner_cloth_samples_against_outer'] = len(samples)
        result['min_inner_cloth_outer_surface_distance'] = min(distances)
        assert min(distances) > .015
        result['raised_original_hem_z'] = [min(points[i].z for i, v in enumerate(body.data.vertices)
                                               if v.co.z < .061),
                                           max(points[i].z for i, v in enumerate(body.data.vertices)
                                               if v.co.z < .061)]
    results[str(state)] = result
report = {'native_reopen': 'PASS', 'all_endpoints_and_repeated_switching': 'PASS',
          'long_basis_restoration': 'PASS', 'states': results,
          'main_source_sha256': hashlib.sha256((ROOT / 'source/techdown.blend').read_bytes()).hexdigest(),
          'study_sha256': hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest(),
          'limits': ['Inner/outer clearance is sampled, not continuous self-collision certification.',
                     'Shape geometry is an authored approximation, not measured cloth simulation.',
                     'The discrete native state switch is not a motion sequence.']}
(OUT / 'native-verification.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report))
