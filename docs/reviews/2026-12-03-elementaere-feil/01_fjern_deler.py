"""Revisjon 2, trinn 1: fjern deler som ikke finnes på plagget.

  Blender --background --factory-startup source/studies/techdown-parkas-liten-rygglengde.blend \
    --python docs/reviews/2026-12-03-elementaere-feil/01_fjern_deler.py -- DEST.blend RAPPORT.json

Grunnlag:
- «Hood panel stitch ±0.038»: prosjekteier 2. desember («to halvsirkulære gjenstander på hver side av
  borrelåsen. Disse finnes ikke»). Sømmene står fritt ut fra hetta ved nakken (målt under). Fit Studio
  GM6-03: plagget har rund krone, ikke midtstripe.
- «Upper-arm pocket zipper» og «Upper-arm orange pull»: Fit Studio GM5-01, prosjekteiers måling
  2. desember («finnes ikke»).
Alle andre produktobjekter skal være uendret. Kilden lagres ikke.
"""
import json
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'scripts'))
from garment_state import snapshot, compare  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:]
DEST, REPORT = Path(ARGS[0]).resolve(), Path(ARGS[1]).resolve()
SOURCE = ROOT / 'source/studies/techdown-parkas-liten-rygglengde.blend'
if Path(bpy.data.filepath).resolve() != SOURCE.resolve():
    raise RuntimeError('Åpne techdown-parkas-liten-rygglengde.blend før bygging')
if DEST.exists():
    raise RuntimeError(f'DEST finnes allerede: {DEST}')
REMOVE = ['Hood panel stitch -0.038', 'Hood panel stitch 0.038', 'Upper-arm pocket zipper', 'Upper-arm orange pull']
LOCKED = set(json.loads((ROOT / 'references/identity-lock.json').read_text())['objects'])
assert not LOCKED & set(REMOVE)
scene = bpy.context.scene
scene.frame_set(1)
dg = bpy.context.evaluated_depsgraph_get()


def world_points(obj):
    e = obj.evaluated_get(dg)
    m = e.to_mesh()
    A = np.array([e.matrix_world @ v.co for v in m.vertices])
    e.to_mesh_clear()
    return A


# Hvor langt står hettesømmene fra hetteskallet? (evidens for «står fritt ut»)
hood = bpy.data.objects['04 | hood outer shell']
he = hood.evaluated_get(dg)
hm = he.to_mesh()
hm.calc_loop_triangles()
tree = BVHTree.FromPolygons([he.matrix_world @ v.co for v in hm.vertices], [tuple(t.vertices) for t in hm.loop_triangles])
he.to_mesh_clear()
report = {'removed': {}, 'source': str(SOURCE)}
before = snapshot()
for name in REMOVE:
    obj = bpy.data.objects[name]
    P = world_points(obj)
    info = {'type': obj.type, 'children': [c.name for c in obj.children], 'points': len(P),
            'min': P.min(0).round(4).tolist(), 'max': P.max(0).round(4).tolist()}
    if name.startswith('Hood panel stitch'):
        d = np.array([tree.find_nearest(p)[3] for p in P])
        low = P[:, 2] < 1.80
        info['distance_to_hood_shell_mm'] = {'max': round(float(d.max() * 1000), 1),
                                             'max_below_z_1.80': round(float(d[low].max() * 1000), 1) if low.any() else None,
                                             'median': round(float(np.median(d) * 1000), 2)}
    assert not obj.children, name
    report['removed'][name] = info
for name in REMOVE:
    obj = bpy.data.objects[name]
    data = obj.data
    bpy.data.objects.remove(obj)
    if data.users == 0:
        (bpy.data.curves if isinstance(data, bpy.types.Curve) else bpy.data.meshes).remove(data)
bpy.context.view_layer.update()
after = snapshot()
changed = compare(before, after)
report['changed'] = changed
assert sorted(changed) == sorted(REMOVE), changed
report['product_objects'] = len(bpy.data.collections['TechDown | product geometry'].objects)
scene['r2_fjernet'] = ', '.join(REMOVE)
REPORT.write_text(json.dumps(report, indent=1, ensure_ascii=False) + '\n')
bpy.ops.wm.save_as_mainfile(filepath=str(DEST), compress=True, copy=True)
print('DELER_OK', DEST)
