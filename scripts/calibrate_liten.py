"""Create the separate Liten back-length study from the short-pocket study in Blender."""
from pathlib import Path
import sys

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'source/studies/techdown-parkas-liten-korte-brystlommer.blend'
DEST = ROOT / 'source/studies/techdown-parkas-liten-rygglengde.blend'
if Path(bpy.data.filepath) != SOURCE or DEST.exists():
    raise RuntimeError('Open the short-pocket study and specify a fresh calibration destination')
sys.path.insert(0, str(ROOT / 'scripts'))
from garment_state import snapshot  # noqa: E402

scene = bpy.context.scene
scene.frame_set(1)
before = snapshot()
body = bpy.data.objects['01 | continuous quilted body']
hood = bpy.data.objects['04 | hood outer shell']
group = bpy.data.collections['TechDown | product geometry'].objects


def back_heights(obj):
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.to_mesh()
    try:
        points = np.array([evaluated.matrix_world @ v.co for v in mesh.vertices])
        return points[(abs(points[:, 0]) < .0001) & (points[:, 1] > .04), 2]
    finally:
        evaluated.to_mesh_clear()


neck = back_heights(hood).min()
assert abs(neck - back_heights(body).max()) < .0001
long_hem = back_heights(body).min()
scene.frame_set(273)
parka_hem = back_heights(body).min()
assert long_hem < parka_hem < .99
long_shift = neck - 1.52 - long_hem
parka_shift = neck - 1.03 - parka_hem


def coordinates(key):
    return np.array([p.co[:3] for p in key.data])


def write(key, xyz):
    key.data.foreach_set('co', xyz.astype('f').ravel())


def extra_fold(points, hem, radius=.018):
    """Turn the lower parkas fabric inward around a rounded horizontal fold."""
    xyz = points.copy()
    depth = np.maximum(0, hem + radius - points[:, 2])
    angle = np.minimum(depth / radius, np.pi)
    inside = radius * (1 - np.cos(angle))
    radial = points[:, :2]
    xyz[:, :2] -= radial * (inside / np.maximum(np.linalg.norm(radial, axis=1), .001))[:, None]
    xyz[:, 2] += depth - radius * np.sin(angle) + .8 * np.maximum(0, depth - np.pi * radius)
    return xyz


def calibrated_object(obj):
    return obj == body or obj.name.startswith(('Body seam 0.', 'Hem lining', '10 | rear pocket',
        'Lower section joining seam', 'Side hem drawcord', 'Side drawcord toggle', 'Bottom drawcord'))


# Keep the neck, front panel, sleeve assemblies, artwork and main zipper assembly intact.
selected = [o for o in group if calibrated_object(o) and o.name != 'Body seam 0.995']
scene.frame_end = 345
jacket_frames = [291, 309, 327, 345]
for obj in selected:
    assert np.allclose(np.array(obj.matrix_world)[:3, :3], np.eye(3), atol=1e-6), obj.name
    offset = np.array(obj.matrix_world.translation)
    if obj.data.shape_keys is None:
        obj.shape_key_add(name='Basis')
    keys = obj.data.shape_keys.key_blocks
    base = coordinates(keys[0]) + offset
    movable = base[:, 2] < .99
    for key in list(keys):
        xyz = coordinates(key) + offset
        xyz[movable, 2] += np.interp(xyz[movable, 2], [long_hem, parka_hem, .99],
                                     [long_shift, parka_shift, 0])
        write(key, xyz - offset)
    base = coordinates(keys[0])
    # Relative keys store displacements from the basis. Include the closed parkas
    # fold and its cinch before adding the separate, deeper jacket folds.
    parka = base.copy()
    for key in list(keys)[1:]:
        if key.value:
            parka += key.value * (coordinates(key) - coordinates(key.relative_key))
    parka += offset
    for i, frame in enumerate(jacket_frames, start=1):
        hem = neck - 1.03 + .23 * i / len(jacket_frames)
        folded = extra_fold(parka, hem)
        delta = folded - parka
        # The rear pocket stitch lines are separate two-point dashes. Move each
        # one with its cloth midpoint so a turning fold cannot collapse a dash.
        if obj.type == 'CURVE' and all(len(s.points) == 2 for s in obj.data.splines):
            pairs = delta.reshape(-1, 2, 3)
            pairs[:] = pairs.mean(axis=1, keepdims=True)
        if obj.name == 'Side drawcord toggle':
            delta[:] = delta.mean(axis=0)
        delta[~movable] = 0
        if np.max(abs(delta)) < 1e-8:
            continue
        key = obj.shape_key_add(name=f'Liten | jakkebrett {i}', from_mix=False)
        write(key, base + delta)
        # Safe built-in expression, including when opening Blender with scripts disabled.
        key.driver_add('value').driver.expression = f'max(0,1-abs((frame-{frame})/18))'
    obj.data.update_tag()
scene.frame_set(1)
after = snapshot()
excluded = {o.name for o in selected}
assert all(after[n] == v for n, v in before.items() if n not in excluded)
assert abs((neck - back_heights(body).min()) * 100 - 152) < .02
scene.frame_set(273)
assert abs((neck - back_heights(body).min()) * 100 - 103) < .02
scene.frame_set(345)
assert abs((neck - back_heights(body).min()) * 100 - 80) < .1
scene.frame_set(1)
scene['liten_back_length'] = True
bpy.ops.wm.save_as_mainfile(filepath=str(DEST), compress=True)
