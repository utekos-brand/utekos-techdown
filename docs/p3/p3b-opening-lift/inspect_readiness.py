"""Read the saved P3a source without mutating or saving the garment."""
import hashlib
import importlib.util
import json
from collections import Counter
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
SOURCE = ROOT / 'source/studies/techdown-parkas-p3a.blend'
assert Path(bpy.data.filepath) == SOURCE
spec = importlib.util.spec_from_file_location('p3b_protection', ROOT / 'scripts/garment_state.py')
gs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gs)
product = bpy.data.collections['TechDown | product geometry']
body = bpy.data.objects['01 | continuous quilted body']
snapshot = gs.snapshot()
(OUT / 'p3a-before.json').write_text(json.dumps(snapshot))
points = [body.matrix_world @ v.co for v in body.data.vertices]
tree = BVHTree.FromPolygons(points, [list(p.vertices) for p in body.data.polygons])
edge_use = Counter(tuple(sorted((p.vertices[i], p.vertices[(i + 1) % len(p.vertices)])))
                   for p in body.data.polygons for i in range(len(p.vertices)))
boundary = [edge for edge, use in edge_use.items() if use == 1]
body_report = {
    'vertices': len(points), 'polygons': len(body.data.polygons),
    'boundary_edges': len(boundary),
    'boundary_z_range': [min(points[i].z for e in boundary for i in e),
                         max(points[i].z for e in boundary for i in e)],
    'horizontal_rings': len({round(p.z, 7) for p in points}),
    'shape_keys': [k.name for k in body.data.shape_keys.key_blocks],
    'upper_vertices_at_or_above_0_995': sum(p.z >= .995 for p in points),
}
tracks = {}
for side in (-1, 1):
    obj = bpy.data.objects[f'06 | V zipper tape {side}']
    vertices = [obj.matrix_world @ v.co for v in obj.data.vertices]
    samples = []
    # Each existing tape has two independent longitudinal halves, 181 profiles.
    assert len(vertices) == 2 * 181 * 4
    for j in (0, 30, 60, 90, 120, 150, 180):
        p = (vertices[j * 4 + 2] + vertices[(181 + j) * 4 + 2]) * .5
        hit, _, face, _ = tree.ray_cast(Vector((p.x, -1, p.z)), Vector((0, 1, 0)), 2)
        assert hit is not None
        samples.append({'section': j, 'position': list(p),
                        'body_face_under_chain': face,
                        'body_face_vertex_count': len(body.data.polygons[face].vertices)})
    tracks[str(side)] = {'object': obj.name, 'vertices': len(vertices),
                         'independent_tape_halves': 2, 'profiles_per_half': 181,
                         'centerline_samples': samples}
keys = {}
for obj in product.objects:
    data = obj.data
    shape = getattr(data, 'shape_keys', None)
    if shape:
        keys[obj.name] = {
            k.name: gs.coordinates(k.data, 'co', 3) for k in shape.key_blocks
        }
report = {
    'inspection': 'READ_ONLY', 'saved_state': bpy.data.objects['Utekos TechDown - Havdyp']['Parkas tilstand'],
    'product_objects': len(product.objects), 'body': body_report, 'tracks': tracks,
    'shape_key_coordinates': keys,
    'source_sha256': hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
    'main_sha256': hashlib.sha256((ROOT / 'source/techdown.blend').read_bytes()).hexdigest(),
    'constraints': ['Original main and P3a files remain protected.',
                    'An opening must cut the cloth, separate both chains and move the existing slider assembly.',
                    'A sampled geometric check does not certify cloth dynamics or continuous collisions.'],
}
(OUT / 'readiness.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps({k: v for k, v in report.items() if k not in {'shape_key_coordinates', 'tracks'}}, indent=2))
