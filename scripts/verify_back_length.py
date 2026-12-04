"""Measure the browser's selected poses independently on the reopened native study."""
import json
from pathlib import Path
import sys

import bpy
import numpy as np

folder = Path(sys.argv[sys.argv.index('--') + 1])
report = folder / 'back-length-validation.json'
samples = json.loads(report.read_text())
bpy.ops.wm.open_mainfile(filepath=str(folder / 'techdown.blend'), load_ui=False, use_scripts=False)
scene = bpy.context.scene
# Rygglengden er plaggets mål i oppreist holdning: kroppens bevegelse (skjelettet) holdes utenfor målingen.
for name in ('04 | hood outer shell', '01 | continuous quilted body'):
    for modifier in bpy.data.objects[name].modifiers:
        if modifier.type == 'ARMATURE':
            modifier.show_viewport = False


def lowest_back(name):
    obj = bpy.data.objects[name].evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = obj.to_mesh()
    try:
        xyz = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
        mesh.vertices.foreach_get('co', xyz)
        matrix = np.asarray(obj.matrix_world)
        world = xyz.reshape(-1, 3) @ matrix[:3, :3].T + matrix[:3, 3]
        return world[(abs(world[:, 0]) < .0001) & (world[:, 1] > .04), 2].min()
    finally:
        obj.to_mesh_clear()


def back_length_at(frame):
    scene.frame_set(int(frame), subframe=frame % 1)
    return 100 * (lowest_back('04 | hood outer shell') - lowest_back('01 | continuous quilted body'))


for sample in samples:
    frame = max(1, sample['frame'])
    cm = back_length_at(frame)
    sample['native_at_export_frame_cm'] = float(cm)
    target = sample['cm']
    # Native drivers evaluate between keyframes. glTF interpolates the baked
    # poses. Verify the same displayed cm, then locate the exact native pose.
    assert round(cm) == target, sample
    if abs(cm - target) >= .005:
        lo, hi = (61, 157) if target > 103 else (273, 345)
        for _ in range(18):
            frame = (lo + hi) / 2
            cm = back_length_at(frame)
            if abs(cm - target) < .005:
                break
            if cm > target:
                lo = frame
            else:
                hi = frame
    sample['native_frame'] = frame
    sample['native_cm'] = float(cm)
    assert abs(cm - target) < .01, sample
assert [s['cm'] for s in samples] == list(range(80, 153))
report.write_text(json.dumps(samples, indent=2) + '\n')
