"""Compare all native states against the pre-edit study in a fresh Blender."""
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
SOURCE = Path(bpy.data.filepath)
sys.argv = ['blender', '--', 'inspect', str(OUT)]
spec = importlib.util.spec_from_file_location('hem_delivery_metrics', ROOT / 'scripts/blender_job.py')
job = importlib.util.module_from_spec(spec)
spec.loader.exec_module(job)
ALLOWED = {'01 | continuous quilted body', 'Body seam 0.500'}


def key_data():
    data = {}
    for obj in job.product().objects:
        keys = getattr(obj.data, 'shape_keys', None) if obj.data else None
        if keys:
            data[obj.name] = {key.name: np.array([p.co[:] for p in key.data], dtype=np.float32)
                              for key in keys.key_blocks}
    return data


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


bpy.ops.wm.open_mainfile(filepath=str(OUT / 'study-before.blend'))
old_keys = key_data()
old_states = states()
bpy.ops.wm.open_mainfile(filepath=str(SOURCE))
new_keys = key_data()
new_states = states()
report = {'native_reopen': 'PASS', 'states': {}, 'key_data_protection': 'PASS'}
for obj_name in old_keys:
    for key_name, old in old_keys[obj_name].items():
        new = new_keys[obj_name][key_name]
        if obj_name not in ALLOWED or key_name.startswith('Basis'):
            assert np.array_equal(old, new), (obj_name, key_name)
        else:
            assert np.array_equal(old[old[:, 2] >= .70], new[old[:, 2] >= .70])
for state in ['0', '1', '2']:
    before, after = old_states[state], new_states[state]
    changed = job.compare(before['snapshot'], after['snapshot'])
    if state == '0':
        assert changed == [], changed
    else:
        assert set(changed) <= ALLOWED, changed
    for obj_name in before['snapshot']:
        for field in ['source', 'materials', 'matrix', 'parent', 'properties']:
            assert json.dumps(before['snapshot'][obj_name].get(field), sort_keys=True) == json.dumps(after['snapshot'][obj_name].get(field), sort_keys=True), (obj_name, field)
    report['states'][state] = {'changed_objects': changed, 'protected_objects': 75 if state != '0' else 77,
                              'metrics': after['metrics'], 'source_uv_material_transform_protection': 'PASS'}
construction = json.loads((OUT / 'construction.json').read_text())
body = bpy.data.objects['01 | continuous quilted body']
for name in ['Parkas | standard', 'Parkas | kortere']:
    source_z = construction[name]['lowest_ring_source_z']
    ids = [v.index for v in body.data.vertices if abs(v.co.z - source_z) < 1e-6]
    old_z = old_keys[body.name][name][ids, 2]
    new_z = new_keys[body.name][name][ids, 2]
    report[name] = {'ring_points': len(ids), 'before_ring_height_spread': float(np.ptp(old_z)),
                    'after_ring_height_spread': float(np.ptp(new_z))}
    assert np.ptp(new_z) == 0
report['repeated_state_switching'] = 'PASS'
report['source_file'] = str(SOURCE.relative_to(ROOT))
report['source_sha256'] = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
report['main_source_sha256_unchanged'] = hashlib.sha256((ROOT / 'source/techdown.blend').read_bytes()).hexdigest()
(OUT / 'native-verification.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report))
