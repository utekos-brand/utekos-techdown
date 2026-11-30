"""Seat the five sleeve quilt seams on measured native radius minima."""
import json
from pathlib import Path

import bpy
from mathutils.bvhtree import BVHTree

import garment_state

OUT = Path(bpy.data.filepath).parent.parent / 'docs/reviews/2026-11-01-quilt-seams'
report = json.loads((OUT / 'geometry-check.json').read_text())
deps = bpy.context.evaluated_depsgraph_get()
# Inspection of the existing 64-point native rings found these local minima.
rows = {'0.15':16, '0.31':32, '0.48':50, '0.65':68, '0.82':85}
for item in report['repairs']:
    name = item['object']
    if not name.startswith('Sleeve stitch ') or name.endswith('1.00'):
        continue
    row = rows[name.rsplit(' ',1)[-1]]
    obj = bpy.data.objects[name]
    target = bpy.data.objects[item['surface']]
    tree = BVHTree.FromObject(target,deps)
    coords = []
    for vertex in target.data.vertices[row*64:(row+1)*64]:
        hit,normal,_,distance = tree.find_nearest(vertex.co)
        assert distance < 1e-6
        coords.append(hit-normal*obj.data.bevel_depth*0.4)
    obj.data.splines.remove(obj.data.splines[0])
    spline = obj.data.splines.new('POLY')
    spline.points.add(63)
    for point,co in zip(spline.points,coords):
        point.co = (*co,1)
    spline.use_cyclic_u = True
    item['points'] = 64
    item['native_quilt_valley_ring'] = row
bpy.context.view_layer.update()
before = json.loads((OUT / 'before.json').read_text())
after = garment_state.snapshot()
assert garment_state.compare(before,after) == report['changed']
for item in report['repairs']:
    obj = bpy.data.objects[item['object']]
    tree = BVHTree.FromObject(bpy.data.objects[item['surface']],deps)
    evaluated = obj.evaluated_get(deps)
    mesh = evaluated.to_mesh()
    distances = []
    for vertex in mesh.vertices:
        hit,normal,_,_ = tree.find_nearest(vertex.co)
        distances.append((vertex.co-hit).dot(normal))
    mesh.calc_loop_triangles()
    item['degenerate_triangles'] = sum(t.area<1e-14 for t in mesh.loop_triangles)
    assert item['degenerate_triangles'] == 0
    item['max_outside_surface'] = max(distances)
    item['max_inside_surface'] = min(distances)
    evaluated.to_mesh_clear()
(OUT / 'after.json').write_text(json.dumps(after,indent=2))
(OUT / 'geometry-check.json').write_text(json.dumps(report,indent=2))
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
print('Sleeve quilt valley alignment and protected object comparison PASS')
