"""Reopen both sources; verify protected data, exact artwork and native states."""
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
sys.argv = ['blender', '--', 'inspect', str(OUT)]
spec = importlib.util.spec_from_file_location('chest_metrics', ROOT / 'scripts/blender_job.py')
job = importlib.util.module_from_spec(spec)
spec.loader.exec_module(job)
names = json.loads((OUT / 'construction.json').read_text())['added']


def keys():
    return {o.name: {k.name: np.array([p.co[:] for p in k.data], dtype=np.float32)
                     for k in o.data.shape_keys.key_blocks}
            for o in job.product().objects if o.data and getattr(o.data, 'shape_keys', None)}


def state_snapshots():
    control = bpy.data.objects['Utekos TechDown - Havdyp']
    result = {}
    for state in [0, 1, 2, 1, 0, 1]:
        control['Parkas tilstand'] = state
        control.update_tag()
        bpy.context.scene.frame_set(bpy.context.scene.frame_current)
        metrics = job.metrics(job.product().objects)
        job.assert_metrics(metrics)
        result[str(state)] = {'snapshot': job.snapshot(), 'metrics': metrics}
    return result


report = {'native_reopen': 'PASS', 'new_components': names, 'sources': {}}
for label, before_file, after_file in [
    ('main', OUT / 'main-before.blend', ROOT / 'source/techdown.blend'),
    ('p3a', OUT / 'p3a-before.blend', ROOT / 'source/studies/techdown-parkas-p3a.blend'),
]:
    bpy.ops.wm.open_mainfile(filepath=str(before_file))
    old_keys = keys()
    old = state_snapshots() if label == 'p3a' else {'long': {'snapshot': job.snapshot()}}
    bpy.ops.wm.open_mainfile(filepath=str(after_file))
    new_keys = keys()
    for name, data in old_keys.items():
        for key, array in data.items():
            assert np.array_equal(array, new_keys[name][key]), (name, key)
    new = state_snapshots() if label == 'p3a' else {'long': {'snapshot': job.snapshot(), 'metrics': job.metrics(job.product().objects)}}
    for state in old:
        before, after = old[state]['snapshot'], new[state]['snapshot']
        assert not job.compare(before, {n: v for n, v in after.items() if n in before})
        assert set(after) - set(before) == set(names)
        job.assert_metrics(new[state]['metrics'])
    for name in names:
        obj = bpy.data.objects[name]
        assert obj.matrix_world.to_3x3().determinant() > 0
        if 'source_assembly' in obj:
            original = bpy.data.objects[obj['source_assembly']]
            assert obj.data is original.data, name
            assert obj.data.materials[:] == original.data.materials[:], name
    # Projection gaps test the freely hanging grips against the front shell.
    body = bpy.data.objects['01 | continuous quilted body']
    deps = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(body, deps)
    gaps = {}
    for name in names:
        obj = bpy.data.objects[name]
        if 'source_assembly' not in obj or obj['source_assembly'].startswith('Zipper slider'):
            continue
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(deps))
        samples = []
        for vertex in mesh.vertices:
            point = obj.matrix_world @ vertex.co
            hit, _, _, _ = bvh.ray_cast(Vector((point.x, -1, point.z)), Vector((0, 1, 0)), 2)
            if hit is not None:
                samples.append(hit.y - point.y)
        bpy.data.meshes.remove(mesh)
        assert samples, name
        gaps[name] = min(samples)
        assert min(samples) > -.001, (name, min(samples))
    report['sources'][label] = {'file': str(after_file.relative_to(ROOT)),
        'sha256': hashlib.sha256(after_file.read_bytes()).hexdigest(),
        'protected_existing_objects': len(next(iter(old.values()))['snapshot']),
        'protected_comparison': 'PASS', 'all_previous_shape_keys': 'byte identical',
        'assembly_data_and_materials_shared_exactly': 'PASS', 'no_mirrored_artwork': 'PASS',
        'states': {k: v['metrics'] for k, v in new.items()},
        'free_grip_front_projection_min_gaps_model_units': gaps}
(OUT / 'native-verification.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report))
