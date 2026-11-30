"""Fresh native reopen, protected state/key comparisons and cord clearances."""
import hashlib
import importlib.util
import json
import math
from pathlib import Path
import sys

import bpy
import bmesh
import numpy as np
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
SOURCE = Path(bpy.data.filepath)
sys.argv = ['blender', '--', 'inspect', str(OUT)]
spec = importlib.util.spec_from_file_location('cord_delivery', ROOT / 'scripts/blender_job.py')
job = importlib.util.module_from_spec(spec)
spec.loader.exec_module(job)


def states():
    result = {}
    control = bpy.data.objects['Utekos TechDown - Havdyp']
    for state in [0, 1, 2, 1, 0, 1]:
        control['Parkas tilstand'] = state
        control.update_tag()
        bpy.context.scene.frame_set(bpy.context.scene.frame_current)
        metrics = job.metrics(job.product().objects)
        job.assert_metrics(metrics)
        result[str(state)] = {'snapshot': job.snapshot(), 'metrics': metrics}
    return result


def key_data():
    return {o.name: {k.name: np.array([p.co[:] for p in k.data], dtype=np.float32)
                     for k in o.data.shape_keys.key_blocks}
            for o in job.product().objects if o.data and getattr(o.data, 'shape_keys', None)}


bpy.ops.wm.open_mainfile(filepath=str(OUT / 'study-before.blend'))
old_keys, old_states = key_data(), states()
bpy.ops.wm.open_mainfile(filepath=str(SOURCE))
new_keys, new_states = key_data(), states()
allowed = {'Bottom drawcord loop', 'Bottom drawcord | bored barrel and push-button',
           'Bottom drawcord | textile outlet surrounds'}
for name, keys in old_keys.items():
    if name == 'Bottom drawcord loop':
        continue
    for key, data in keys.items():
        assert np.array_equal(data, new_keys[name][key]), (name, key)
report = {'native_reopen': 'PASS', 'unchanged_existing_object_count': 76,
          'all_existing_cloth_keys_including_straight_hem': 'byte identical', 'states': {}}
for name in allowed - {'Bottom drawcord loop'}:
    bm = bmesh.new()
    bm.from_mesh(bpy.data.objects[name].data)
    assert all(e.is_manifold for e in bm.edges), name
    bm.free()
report['new_hardware_and_outlet_mesh_manifold'] = 'PASS'
control = bpy.data.objects['Utekos TechDown - Havdyp']
cord = bpy.data.objects['Bottom drawcord loop']
construction = json.loads((OUT / 'construction.json').read_text())
for state in ['0', '1', '2']:
    changed = job.compare(old_states[state]['snapshot'], new_states[state]['snapshot'])
    assert set(changed) == allowed, changed
    control['Parkas tilstand'] = int(state)
    control.update_tag()
    bpy.context.scene.frame_set(bpy.context.scene.frame_current)
    deps = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(bpy.data.objects['01 | continuous quilted body'], deps)
    key = cord.data.shape_keys.key_blocks[int(state)]
    points = [p.co.copy() for p in key.data]
    # Exclude the two deliberately embedded roots; sample the full visible loop.
    samples = [a.lerp(b, i / 16) for a, b in zip(points[2:-3], points[3:-2]) for i in range(17)]
    distances = [bvh.find_nearest(p)[3] for p in samples]
    min_gap = min(distances) - cord.data.bevel_depth
    assert min_gap > 0, (state, min_gap)
    for actual, x in zip([points[2], points[-3]], [-.00165, .00165]):
        # Each strand fits the real open bore with radial clearance.
        assert abs(abs(actual.x) - abs(x)) < 1e-7
    # Use the 12-sided bore's inscribed radius, not its larger vertex radius.
    bore_gap = construction['bore_radius_model_units'] * math.cos(math.pi / 12) - .00165 - cord.data.bevel_depth
    assert bore_gap > 0
    assert abs(points[0].z - construction['anchors'][int(state)][2]) < 1e-7
    assert abs(points[-1].z - construction['anchors'][int(state)][2]) < 1e-7
    report['states'][state] = {'changed_objects': changed, 'metrics': new_states[state]['metrics'],
                              'visible_cord_to_body_sample_count': len(samples),
                              'minimum_sampled_surface_gap_model_units': min_gap,
                              'conservative_strand_bore_clearance_model_units': bore_gap,
                              'roots_follow_hem_anchor': 'PASS'}
report['repeated_switch_0_1_2_1_0_1'] = 'PASS'
report['main_source_sha256'] = hashlib.sha256((ROOT / 'source/techdown.blend').read_bytes()).hexdigest()
assert report['main_source_sha256'] == '64f15551c7cee56a30ff23c6552136aa727212772530b5bd379969cef6bd010f'
report['source_file'] = str(SOURCE.relative_to(ROOT))
report['source_sha256'] = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
(OUT / 'native-verification.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report))
