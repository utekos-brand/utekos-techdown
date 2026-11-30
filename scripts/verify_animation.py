"""Native reopen and actual imported-GLB geometry checks across the timeline."""
import json
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from garment_state import snapshot, compare  # noqa: E402

OUT = Path(sys.argv[sys.argv.index('--')+1])
CONFIG = json.loads((ROOT/'product.json').read_text())
frames = [1,23,25,46,49,73,74,97,98,121,122,145,154,157,169,174,187,188,202,205,217,218,241,242,263,265,273]
source = snapshot()
bpy.ops.wm.open_mainfile(filepath=str((OUT/'techdown.blend').resolve()), load_ui=False, use_scripts=False)
assert not compare(source, snapshot()), 'Native delivery changed protected source'
native_scene = bpy.context.scene
if native_scene.get('liten_back_length'):
    frames.extend([282, 291, 300, 309, 318, 327, 336, 345])
product = list(bpy.data.collections[CONFIG['product_collection']].objects)


def geometry(obj):
    deps = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(deps), depsgraph=deps)
    mesh.calc_loop_triangles()
    triangles = len(mesh.loop_triangles)
    degenerate = sum(t.area < 1e-14 for t in mesh.loop_triangles)
    a = np.array([tuple(obj.matrix_world@v.co) for v in mesh.vertices], dtype=np.float32)
    bpy.data.meshes.remove(mesh)
    return a, triangles, degenerate


expected = {}
for frame in frames:
    native_scene.frame_set(frame)
    expected[frame] = {o.name: geometry(o) for o in product if o.type in {'MESH','CURVE'}}
samples = {str(frame): {name: points[np.linspace(0,len(points)-1,min(24,len(points))).astype(int)].tolist()
           for name,(points,_,_) in objects.items()} for frame,objects in expected.items()}
(OUT/'native-animation-samples.json').write_text(json.dumps(samples,separators=(',',':'))+'\n')
if '--samples-only' in sys.argv:
    print('Native timeline samples saved without GLB reimport.')
    raise SystemExit(0)
imported_scene = bpy.data.scenes.new('P3c | independent GLB verification')
bpy.context.window.scene = imported_scene
imported_scene.render.fps = 24
bpy.ops.import_scene.gltf(filepath=str((OUT/'techdown.glb').resolve()))
imported = {o['source_object']: o for o in imported_scene.objects if o.type == 'MESH' and 'source_object' in o}
assert set(imported) == set(expected[1]), 'Product geometry missing from animated GLB'
results = []
for frame in frames:
    imported_scene.frame_set(frame)
    maximum, triangles, degenerate = 0., 0, 0
    errors = {}
    measured = {}
    for name, obj in imported.items():
        actual, tris, degen = geometry(obj)
        points, native_tris, _ = expected[frame][name]
        if native_scene.get('liten_back_length') and name in {'04 | hood outer shell', '01 | continuous quilted body'}:
            measured[name] = [float(p[(abs(p[:, 0]) < .0001) & (p[:, 1] > .04), 2].min()) for p in (points, actual)]
        assert tris == native_tris, (name, 'triangle count')
        tree = KDTree(len(points))
        for i,p in enumerate(points):
            tree.insert(Vector(p),i)
        tree.balance()
        error = max(tree.find(Vector(p))[2] for p in actual)
        maximum = max(maximum, error)
        if error > .00001:
            errors[name] = error
        triangles += tris
        degenerate += degen
    result = {'frame':frame,'max_vertex_distance':maximum,'triangles':triangles,
              'degenerate_triangles':degenerate,'objects_above_static_tolerance':errors}
    if measured:
        lengths = [100 * (a - b) for a, b in zip(measured['04 | hood outer shell'], measured['01 | continuous quilted body'])]
        result['native_back_cm'], result['reimport_back_cm'] = lengths
        assert abs(lengths[0] - lengths[1]) < .03, (frame, lengths)
        target = {1: 152, 273: 103, 345: 80}.get(frame)
        if target:
            assert abs(lengths[1] - target) < .1, (frame, target, lengths)
    print(json.dumps(result),flush=True)
    results.append(result)
report = {'native_reopen':'PASS','profile':'morph and rigid-transform animation',
          'frames':results,'maximum_vertex_error':max(r['max_vertex_distance'] for r in results),
          'maximum_triangles':max(r['triangles'] for r in results),
          'file_bytes':(OUT/'techdown.glb').stat().st_size}
(OUT/'animation-validation.json').write_text(json.dumps(report,indent=2)+'\n')
assert report['maximum_triangles'] <= CONFIG['limits']['triangles']
assert not any(r['degenerate_triangles'] for r in results)
assert report['maximum_vertex_error'] <= CONFIG['animation_review']['max_vertex_error_model_units'], 'Animated geometry exceeds review tolerance'
assert report['file_bytes'] <= CONFIG['animation_review']['max_file_bytes'], 'Animated review exceeds local size budget'
