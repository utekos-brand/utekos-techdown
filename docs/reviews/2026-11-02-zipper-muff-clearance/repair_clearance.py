"""Fit woven zipper tapes and paired teeth to the existing native garment."""
import bisect
import json
import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(bpy.data.filepath).parent.parent
OUT = ROOT / 'docs/reviews/2026-11-02-zipper-muff-clearance'
original = json.loads((ROOT / 'docs/reviews/2026-11-02-zipper-tracks/tracks-before.json').read_text())
body = bpy.data.objects['01 | continuous quilted body']
muff = bpy.data.objects['05 | insulated hand muff']
vertices, polygons = [], []
for obj in [body, muff]:
    start = len(vertices)
    vertices.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
    polygons.extend([start + i for i in p.vertices] for p in obj.data.polygons)
bvh = BVHTree.FromPolygons(vertices, polygons)
muff_vertices = [muff.matrix_world @ v.co for v in muff.data.vertices]
muff_edges = [(muff_vertices[e.vertices[0]], muff_vertices[e.vertices[1]]) for e in muff.data.edges]
muff_low, muff_high = min(p.z for p in muff_vertices), max(p.z for p in muff_vertices)


def muff_edge(z, side):
    intersections = [a.x + (b.x-a.x) * (z-a.z)/(b.z-a.z)
                     for a, b in muff_edges if abs(b.z-a.z) > 1e-9 and min(a.z,b.z) <= z <= max(a.z,b.z)]
    if not intersections:
        raise RuntimeError(f'No muff section at {z}')
    return max(side * x for x in intersections)


def surface(x, z):
    hit, normal, _, _ = bvh.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)), 2)
    if hit is None:
        raise RuntimeError(f'No body surface at zipper point {x}, {z}')
    if normal.y > 0:
        normal.negate()
    return hit, normal


def material(name, roughness, specular):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials['Zippers and hardware | graphite'].copy()
        mat.name = name
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Specular IOR Level'].default_value = specular
    shader.inputs['IOR'].default_value = 1.46
    return mat


tape_mat = material('Neck zipper | woven textile tape', .78, .20)
teeth_mat = material('Neck zipper | dark polymer chain', .43, .28)

# Small repeatable tangent normal, not a photograph or measured weave density.
size = 512
y, x = np.mgrid[0:size, 0:size]
u, v = (x + .5) / size, (y + .5) / size
a, b = math.tau * 8 * u, math.tau * 8 * v
over = np.cos(a / 2) * np.cos(b / 2)
nx = .13 * np.sin(a) * (.75 + .25 * over)
ny = .13 * np.sin(b) * (.75 - .25 * over)
nz = np.ones_like(nx)
length = np.sqrt(nx * nx + ny * ny + nz * nz)
pixels = np.stack((.5 + .5 * nx / length, .5 + .5 * ny / length,
                   .5 + .5 * nz / length, np.ones_like(nx)), axis=-1).astype(np.float32)
im = bpy.data.images.get('Neck zipper | woven tape tangent normal')
if im is None:
    im = bpy.data.images.new('Neck zipper | woven tape tangent normal', width=size, height=size)
im.colorspace_settings.name = 'Non-Color'
im.pixels.foreach_set(pixels.ravel())
path = ROOT / 'assets/textures/zipper-tape-weave-normal.png'
im.filepath_raw = str(path)
im.file_format = 'PNG'
im.save()
im.pack()
im.filepath = '//../assets/textures/' + path.name
nodes, links = tape_mat.node_tree.nodes, tape_mat.node_tree.links
for node in list(nodes):
    if node.type not in {'BSDF_PRINCIPLED', 'OUTPUT_MATERIAL'}:
        nodes.remove(node)
tex = nodes.new('ShaderNodeTexImage')
tex.image = im
coords = nodes.new('ShaderNodeTexCoord')
mapping = nodes.new('ShaderNodeMapping')
mapping.inputs['Scale'].default_value = (10, 700, 1)
links.new(coords.outputs['UV'], mapping.inputs['Vector'])
links.new(mapping.outputs['Vector'], tex.inputs['Vector'])
normal = nodes.new('ShaderNodeNormalMap')
normal.inputs['Strength'].default_value = .35
links.new(tex.outputs['Color'], normal.inputs['Color'])
links.new(normal.outputs['Normal'], next(n for n in nodes if n.type == 'BSDF_PRINCIPLED').inputs['Normal'])


def replace_mesh(obj, vertices, faces, uv_points, mat, smooth=False):
    mesh = bpy.data.meshes.new(obj.name + ' | fitted P2')
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(mat)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    uv = mesh.uv_layers.new(name='UVMap')
    for poly in mesh.polygons:
        poly.use_smooth = smooth
        for loop in poly.loop_indices:
            uv.data[loop].uv = uv_points[mesh.loops[loop].vertex_index]
        if poly.loop_total == 5:
            for k, loop in enumerate(poly.loop_indices):
                angle = math.tau * k / 5
                uv.data[loop].uv = (.5 + .5 * math.cos(angle), .5 + .5 * math.sin(angle))
        elif poly.loop_total == 4:
            points = [uv.data[i].uv.copy() for i in poly.loop_indices]
            area = abs(sum(a.x * b.y - b.x * a.y for a, b in zip(points, points[1:] + points[:1])))
            if area < 1e-12:
                for loop, coord in zip(poly.loop_indices, [(0, 0), (.03, 0), (.03, .01), (0, .01)]):
                    uv.data[loop].uv = coord
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj.data = mesh


tooth_vertices, tooth_faces, tooth_uvs = [], [], []
report = []
for side in (-1, 1):
    name = f'06 | V zipper tape {side}'
    source = [Vector(p) for p in original[name]['vertices']]
    centers = [(source[i] + source[i + 1]) * .5 for i in range(0, len(source), 2)]
    correction = np.array([max(0, muff_edge(p.z, side) + .0068 - abs(p.x))
                           if muff_low < p.z < muff_high else 0 for p in centers])
    # Smallest outward envelope with a gentle approach to the muff. The tape's
    # full half-width stays outside the pocket, not just the central teeth.
    for i in range(1, len(correction)):
        correction[i] = max(correction[i], correction[i-1] - .0008)
    for i in range(len(correction)-2, -1, -1):
        correction[i] = max(correction[i], correction[i+1] - .0008)
    smoothed = np.convolve(np.pad(correction, 2, mode='edge'), np.array([1,4,6,4,1])/16, mode='valid')
    correction = np.maximum(correction, smoothed)
    for center, amount in zip(centers, correction):
        center.x += side * amount
    # Original path controls X/Z; seating follows the actual unchanged body.
    path = []
    for center in centers:
        p, _ = surface(center.x, center.z)
        path.append(p)
    distances = [0]
    for a, b in zip(path, path[1:]):
        distances.append(distances[-1] + (b - a).length)
    total = distances[-1]

    def frame(s):
        i = min(len(path) - 2, max(0, bisect.bisect_right(distances, s) - 1))
        f = (s - distances[i]) / (distances[i + 1] - distances[i])
        point = path[i].lerp(path[i + 1], f)
        tangent = (path[min(i + 4, len(path) - 1)] - path[max(i - 3, 0)]).normalized()
        across = Vector((1, 0, 0))
        across = (across - tangent * across.dot(tangent)).normalized()
        n = tangent.cross(across).normalized()
        return point, across, tangent, n

    verts, faces, uvs = [], [], []
    sections = 181
    # Top and outer thickness edge. The underside seats against the garment;
    # it is intentionally open rather than hidden coplanar duplicate faces.
    front_faces = []
    for row in (-1, 1):
        start = len(verts)
        profile = [(row * .0053, .00028), (row * .0027, .00043),
                   (row * .00016, .00052), (row * .0053, .00008)]
        for j in range(sections):
            s = total * j / (sections - 1)
            p, across, tangent, n = frame(s)
            for offset, height in profile:
                q = p + across * offset
                q, _ = surface(q.x, q.z)
                verts.append(q + n * height)
                uvs.append((offset / .0106 + .5, s / total))
        for j in range(sections - 1):
            for k, next_k in [(0, 1), (1, 2), (3, 0)]:
                a = start + j * 4 + k
                b = start + j * 4 + next_k
                if k in {0, 1}:
                    front_faces.append(len(faces))
                faces.append((a, b, b + 4, a + 4))
        faces.extend([tuple(start + k for k in reversed(range(4))),
                      tuple(start + (sections - 1) * 4 + k for k in range(4))])
    replace_mesh(bpy.data.objects[name], verts, faces, uvs, tape_mat, smooth=True)
    mesh = bpy.data.objects[name].data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    half_count = (sections - 1) * 3 + 2
    for half in range(2):
        start = half * half_count
        top = [bm.faces[start + j * 3 + k] for j in range(sections - 1) for k in (0, 1)]
        if sum(f.normal.y * f.calc_area() for f in top) > 0:
            bmesh.ops.reverse_faces(bm, faces=[bm.faces[i] for i in range(start, start + half_count)])
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    original_y = [v.co.y for v in mesh.vertices]
    # A chord can cross a raised quilt seam between seated vertices. Resolve
    # those local spans against the unchanged surface without changing cloth.
    for iteration in range(12):
        lifts = {}
        mesh.calc_loop_triangles()
        for triangle in mesh.loop_triangles:
            if triangle.normal.y >= -.2:
                continue
            ids = list(triangle.vertices)
            for weights in [(1, 1, 1), (2, 1, 1), (1, 2, 1), (1, 1, 2)]:
                point = sum((mesh.vertices[i].co * w for i, w in zip(ids, weights)), Vector()) / sum(weights)
                hit, _ = surface(point.x, point.z)
                needed = .00015 - (hit.y - point.y)
                if needed > .000002:
                    for i in ids:
                        lifts[i] = max(lifts.get(i, 0), needed)
        if not lifts:
            break
        # Move each transverse profile as a unit, preserving tape thickness.
        for i, lift in list(lifts.items()):
            section_start = (i // 4) * 4
            for k in range(4):
                lifts[section_start + k] = max(lifts.get(section_start + k, 0), lift)
        for i, lift in lifts.items():
            mesh.vertices[i].co.y -= lift
        mesh.update()

    section_lifts = [max(original_y[j * 4] - mesh.vertices[j * 4].co.y,
                         original_y[(sections + j) * 4] - mesh.vertices[(sections + j) * 4].co.y)
                     for j in range(sections)]

    pitch = .0031
    count = int((total - .006) / pitch)
    pitch = (total - .006) / count
    for row in (-1, 1):
        for j in range(count):
            s = .003 + (j + (.5 if row == 1 else 0)) * pitch
            p, across, tangent, n = frame(s)
            sample = s / total * (sections - 1)
            index = min(sections - 2, int(sample))
            fraction = sample - index
            p.y -= section_lifts[index] * (1 - fraction) + section_lifts[index + 1] * fraction
            start = len(tooth_vertices)
            # Paired staggered rounded-roof teeth; foot seats in the tape.
            for offset, half_length, crown in [(row * .00265, .00103, .00104),
                                                (-row * .00017, .00069, .00112)]:
                for along, height in [(-half_length, .00052), (0, crown), (half_length, .00052)]:
                    tooth_vertices.append(p + across * offset + tangent * along + n * height)
                    tooth_uvs.append((offset / .0106 + .5, (s + along) / total))
            tooth_faces.extend([(start, start + 2, start + 1),
                                (start + 3, start + 4, start + 5),
                                (start, start + 1, start + 4, start + 3),
                                (start + 1, start + 2, start + 5, start + 4),
                                (start + 2, start, start + 3, start + 5)])
    report.append({'side': side, 'arc_length_model_units': total,
                   'teeth_per_row': count, 'row_pitch_model_units': pitch,
                   'tape_width_model_units': .0106, 'sections': sections,
                   'max_outward_adjustment': float(max(correction)),
                   'muff_edge_margin_after_tape_half_width': .0015})

replace_mesh(bpy.data.objects['06 | zipper teeth'], tooth_vertices, tooth_faces,
             tooth_uvs, teeth_mat, smooth=True)
(OUT / 'construction.json').write_text(json.dumps(report, indent=2))
print(json.dumps(report))
