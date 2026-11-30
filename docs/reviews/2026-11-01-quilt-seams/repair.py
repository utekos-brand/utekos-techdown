"""Fit existing horizontal seam curves to native garment sections in Blender."""
import json
import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import garment_state

ROOT = Path(bpy.data.filepath).parent.parent
OUT = ROOT / 'docs/reviews/2026-11-01-quilt-seams'
before = json.loads((OUT / 'before.json').read_text())
assert not garment_state.compare(before, garment_state.snapshot()), 'Product changed after checkpoint'
deps = bpy.context.evaluated_depsgraph_get()
collection = bpy.data.collections['TechDown | product geometry']
selected = [o for o in collection.objects if o.name.startswith(
    ('Body seam ', 'Sleeve stitch ', 'Muff horizontal seam ', 'Lower section joining seam '))]
assert len(selected) == 28
plans = []
trees = {}


def tree_for(obj):
    if obj.name not in trees:
        trees[obj.name] = BVHTree.FromObject(obj, deps)
    return trees[obj.name]


def section(mesh, center, normal):
    """Include triangulation diagonals so every segment lies on the actual surface."""
    mesh.calc_loop_triangles()
    hits = {}
    for tri in mesh.loop_triangles:
        coords = [mesh.vertices[i].co for i in tri.vertices]
        for a, b in zip(coords, coords[1:] + coords[:1]):
            da, db = (a-center).dot(normal), (b-center).dot(normal)
            if abs(da) < 1e-7:
                p = a.copy()
            elif da * db < 0:
                p = a.lerp(b, da / (da-db))
            else:
                continue
            hits[tuple(round(c, 6) for c in p)] = p
    assert len(hits) > 40, len(hits)
    return list(hits.values())


for obj in selected:
    assert len(obj.data.splines) == 1
    spline = obj.data.splines[0]
    old = [Vector(p.co[:3]) for p in spline.points]
    cyclic = spline.use_cyclic_u
    radius = 0.00016
    if obj.name.startswith(('Body seam ', 'Lower section joining seam ')):
        target = bpy.data.objects['01 | continuous quilted body']
        z = float(np.mean([p.z for p in old]))
        hits = [v.co.copy() for v in target.data.vertices if abs(v.co.z-z) < 1e-6]
        if len(hits) != 128:
            hits = section(target.data, Vector((0,0,z)), Vector((0,0,1)))
        hits.sort(key=lambda p: math.atan2(p.x, -p.y) % math.tau)
        if obj.name.startswith('Lower section'):
            radius = 0.00022
    elif obj.name.startswith('Sleeve stitch '):
        target = bpy.data.objects['02 | Left | badge arm quilted sleeve' if 'Left' in obj.name else '02 | Right quilted sleeve']
        points = np.array(old)
        center = Vector(points.mean(axis=0))
        _, _, basis = np.linalg.svd(points-points.mean(axis=0), full_matrices=False)
        if obj.name.endswith('1.00'):
            bm = bmesh.new()
            bm.from_mesh(target.data)
            wrist = {v for e in bm.edges if e.is_boundary for v in e.verts if v.co.z < 1.05}
            hits = [v.co.copy() for v in wrist]
            bm.free()
            assert len(hits) >= 40, len(hits)
        else:
            hits = section(target.data, center, Vector(basis[-1]))
        u, v = Vector(basis[0]), Vector(basis[1])
        hits.sort(key=lambda p: math.atan2((p-center).dot(v), (p-center).dot(u)))
    else:
        target = bpy.data.objects['05 | insulated hand muff']
        z = old[0].z
        hits = [v.co.copy() for v in target.data.vertices if abs(v.co.z-z) < 1e-6]
        hits.sort(key=lambda p: p.x)
        assert len(hits) == 49, len(hits)
        radius = 0.00018
    # Triangle edges can report the same section vertex with float noise.
    unique = [hits[0]]
    for p in hits[1:]:
        if (p-unique[-1]).length > 2e-6:
            unique.append(p)
    if cyclic and (unique[-1]-unique[0]).length <= 2e-6:
        unique.pop()
    hits = unique
    tree = tree_for(target)
    fitted = []
    for p in hits:
        hit, normal, _, distance = tree.find_nearest(p)
        assert distance < 2e-6, (obj.name, distance)
        # Seat most of the thread cross section in the seam channel.
        fitted.append(hit-normal*radius*0.4)
    assert min((b-a).length for a,b in zip(fitted, fitted[1:])) > 1e-7, obj.name
    plans.append((obj, target, fitted, cyclic, radius, obj.data.bevel_depth, len(old)))

# Isolate this material edit from cuff, hood and rear-pocket stitching.
material = bpy.data.materials['Stitch thread | navy'].copy()
material.name = 'Stitch thread | fitted tonal navy'
shader = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
shader.inputs['Roughness'].default_value = 0.85
shader.inputs['Specular IOR Level'].default_value = 0.2
material.diffuse_color = shader.inputs['Base Color'].default_value
report = []
for obj, target, fitted, cyclic, radius, old_radius, old_count in plans:
    spline = obj.data.splines[0]
    obj.data.splines.remove(spline)
    spline = obj.data.splines.new('POLY')
    spline.points.add(len(fitted)-1)
    for point, co in zip(spline.points, fitted):
        point.co = (*co,1)
    spline.use_cyclic_u = cyclic
    obj.data.bevel_depth = radius
    obj.data.materials[0] = material
    report.append({'object':obj.name,'surface':target.name,'old_radius':old_radius,
                   'radius':radius,'old_points':old_count,'points':len(fitted)})
bpy.context.view_layer.update()
after = garment_state.snapshot()
changed = garment_state.compare(before, after)
assert set(changed) == {o.name for o in selected}, changed
for name in changed:
    assert before[name]['matrix'] == after[name]['matrix']
(OUT / 'after.json').write_text(json.dumps(after,indent=2))
(OUT / 'geometry-check.json').write_text(json.dumps({
    'changed':changed,'protected_objects':len(before)-len(changed),'protected_comparison':'PASS',
    'cloth_meshes_uvs_logo_hood_pocket':'PASS: unchanged',
    'thread_albedo':'Existing navy shader color retained; no photographic pixel color assumption',
    'roughness':0.85,'specular_ior_level':0.2,'repairs':report,
    'scale_limitation':'Model coordinates are provisional; thread dimensions are visual authoring values.'
},indent=2))
print(json.dumps({'changed':len(changed),'protected':len(before)-len(changed),
                  'points_before':sum(p[6] for p in plans),'points_after':sum(len(p[2]) for p in plans)},indent=2))
