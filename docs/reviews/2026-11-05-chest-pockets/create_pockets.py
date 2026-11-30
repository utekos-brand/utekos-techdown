"""Add closed chest pockets; preserve all existing product objects and artwork."""
import importlib.util
import json
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
PRODUCT = bpy.data.collections['TechDown | product geometry']
PARENT = bpy.data.objects['Utekos TechDown - Havdyp']
BODY = bpy.data.objects['01 | continuous quilted body']
TOP, BOTTOM = 1.555, 1.345
SECTIONS = 65
TEMPLATE = ['Zipper slider 1', 'Orange zipper pull cord 1', 'Rubber zipper pull 1',
            'Zipper pull 1 | original Utekos symbol']

spec = importlib.util.spec_from_file_location('chest_state', ROOT / 'scripts/garment_state.py')
gs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gs)
before = json.loads((OUT / 'main-before.json').read_text())
assert Path(bpy.data.filepath) == ROOT / 'source/techdown.blend'
assert not gs.compare(before, gs.snapshot()), 'Unexpected main source edits'
bvh = BVHTree.FromObject(BODY, bpy.context.evaluated_depsgraph_get())


def surface(x, z):
    point, normal, _, _ = bvh.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)), 2)
    if point is None:
        raise RuntimeError(f'Chest surface not found: {x}, {z}')
    if normal.y > 0:
        normal.negate()
    return point, normal


def center_x(side, z):
    t = (TOP - z) / (TOP - BOTTOM)
    return side * (.147 + .004 * t)


def add_mesh(name, vertices, faces, material, uvs=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(bpy.data.materials[material])
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    if uvs:
        layer = mesh.uv_layers.new(name='UVMap')
        for loop in mesh.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    PRODUCT.objects.link(obj)
    obj.parent = PARENT
    return obj


added, report = [], []
for side in [-1, 1]:
    prefix = f'Chest pocket {side} | '
    # Both halves have a textile band with a small open gap over the closed chain.
    vertices, faces, uvs = [], [], []
    for row in [-1, 1]:
        start = len(vertices)
        profile = [(row * .0037, .00045), (row * .0018, .00064),
                   (row * .00012, .00072), (row * .0037, .00012)]
        for j in range(SECTIONS):
            z = TOP - (TOP - BOTTOM) * j / (SECTIONS - 1)
            x = center_x(side, z)
            for dx, height in profile:
                p, _ = surface(x + dx, z)
                p.y -= height
                vertices.append(p)
                uvs.append((dx / .0074 + .5, (z - BOTTOM) / .744))
        for j in range(SECTIONS - 1):
            for a, b in [(0, 1), (1, 2), (3, 0)]:
                k = start + 4 * j
                faces.append((k + a, k + b, k + b + 4, k + a + 4))
        faces += [tuple(start + k for k in reversed(range(4))),
                  tuple(start + (SECTIONS - 1) * 4 + k for k in range(4))]
    tape = add_mesh(prefix + 'woven zipper tapes', vertices, faces, 'Neck zipper | woven textile tape', uvs)
    # Resolve chord penetrations between sampled vertices without editing cloth.
    for _ in range(8):
        lifts = {}
        tape.data.calc_loop_triangles()
        for tri in tape.data.loop_triangles:
            if tri.normal.y > -.1:
                continue
            ids = list(tri.vertices)
            p = sum((tape.data.vertices[i].co for i in ids), Vector()) / 3
            hit, _ = surface(p.x, p.z)
            needed = .00010 - (hit.y - p.y)
            if needed > .000002:
                for i in ids:
                    start = (i // 4) * 4
                    for k in range(4):
                        lifts[start + k] = max(lifts.get(start + k, 0), needed)
        if not lifts:
            break
        for i, lift in lifts.items():
            tape.data.vertices[i].co.y -= lift
        tape.data.update()
    added.append(tape.name)

    # Narrow cloth lips seat into the untouched outer shell alongside the tapes.
    vertices, faces, uvs = [], [], []
    for row in [-1, 1]:
        start = len(vertices)
        for j in range(SECTIONS):
            z = TOP - (TOP - BOTTOM) * j / (SECTIONS - 1)
            x = center_x(side, z)
            for dx, height in [(row * .00375, .00072), (row * .0052, .0009), (row * .0070, .00010)]:
                p, _ = surface(x + dx, z)
                p.y -= height
                vertices.append(p)
                uvs.append((.5 + (x + dx) / .7, z / 2))
        for j in range(SECTIONS - 1):
            for k in [0, 1]:
                a = start + j * 3 + k
                faces.append((a, a + 1, a + 4, a + 3))
    welts = add_mesh(prefix + 'narrow sewn fabric welts', vertices, faces, 'Havdyp | blue nylon PBR', uvs)
    added.append(welts.name)

    vertices, faces = [], []
    pitch = .00255
    count = int((TOP - BOTTOM - .010) / pitch)
    pitch = (TOP - BOTTOM - .010) / count
    for row in [-1, 1]:
        for j in range(count):
            z = BOTTOM + .005 + (j + (.5 if row == 1 else 0)) * pitch
            p, _ = surface(center_x(side, z), z)
            start = len(vertices)
            for offset, half_length, crown in [(row * .0017, .00083, .00105),
                                               (-row * .00012, .00056, .00113)]:
                for along, height in [(-half_length, .00058), (0, crown), (half_length, .00058)]:
                    q, _ = surface(p.x + offset, z + along)
                    q.y -= height
                    vertices.append(q)
            faces.extend([(start, start + 2, start + 1), (start + 3, start + 4, start + 5),
                          (start, start + 1, start + 4, start + 3),
                          (start + 1, start + 2, start + 5, start + 4),
                          (start + 2, start, start + 3, start + 5)])
    teeth = add_mesh(prefix + 'closed staggered polymer teeth', vertices, faces, 'Neck zipper | dark polymer chain')
    added.append(teeth.name)

    # Translate and rotate the original assembly as a unit. No mirroring,
    # resampling, logo redraw, material change or non-uniform scaling.
    z = TOP - .008
    anchor, normal = surface(center_x(side, z), z)
    outward = Vector((normal.x, normal.y, 0)).normalized()
    angle = math.atan2(outward.x, -outward.y)
    anchor += outward * .0020
    old_anchor = bpy.data.objects[TEMPLATE[0]].matrix_world.translation.copy()
    delta = Matrix.Translation(anchor) @ Matrix.Rotation(angle, 4, 'Z') @ Matrix.Translation(-old_anchor)
    for source_name in TEMPLATE:
        source = bpy.data.objects[source_name]
        copy = source.copy()
        copy.name = prefix + source_name
        PRODUCT.objects.link(copy)
        copy.parent = PARENT
        copy.matrix_world = delta @ source.matrix_world
        copy['source_assembly'] = source_name
        copy['copy_method'] = 'Exact shared source mesh/curve and materials; rigid transform only'
        added.append(copy.name)
    report.append({'side': side, 'top_z': TOP, 'bottom_z': BOTTOM, 'teeth_per_row': count,
                   'tape_width': .0074, 'welt_total_width': .014,
                   'assembly_rotation_z_radians': angle, 'assembly_anchor': list(anchor),
                   'original_assembly_data_shared': True})

bpy.context.view_layer.update()
after = gs.snapshot()
assert not gs.compare(before, {k: v for k, v in after.items() if k in before})
assert set(after) - set(before) == set(added)
triangles = 0
for o in PRODUCT.objects:
    if o.type in {'MESH', 'CURVE'}:
        mesh = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        mesh.calc_loop_triangles()
        assert not any(t.area < 1e-14 for t in mesh.loop_triangles), o.name
        triangles += len(mesh.loop_triangles)
        bpy.data.meshes.remove(mesh)
(OUT / 'construction.json').write_text(json.dumps({'pockets': report, 'added': added,
    'protected_existing': len(before), 'main_triangles': triangles,
    'added_triangles': triangles - 219199, 'provisional': ['Pocket placement and dimensions estimated from photographs and owner clarification.',
    'Closed pocket appearance; cloth is not cut and opening animation/internal pocket bag not delivered.']}, indent=2) + '\n')
(OUT / 'main-after.json').write_text(json.dumps(after))
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'source/techdown-chest-candidate.blend'))
print(json.dumps({'added_objects': len(added), 'protected_existing': len(before), 'main_triangles': triangles,
                  'added_triangles': triangles - 219199, 'study_predicted_triangles': triangles + 760}))
