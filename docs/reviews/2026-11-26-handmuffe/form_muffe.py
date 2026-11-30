"""Shape the visible hand-muff panel and its two returned pocket lips."""
from math import cos, exp, pi, sin
from pathlib import Path
import hashlib
import json
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from garment_state import compare, snapshot

SRC = ROOT / "source/studies/techdown-langform-hettefor.blend"
DST = ROOT / "source/studies/techdown-langform-handmuffe.blend"
if Path(bpy.data.filepath) != SRC or DST.exists():
    raise ValueError("Expected the lining study and a new destination")
before = snapshot()
panel = bpy.data.objects["05 | insulated hand muff"]
cloth = panel.data.materials[0]
lining = bpy.data.materials["Hood lining | dark navy"]
body = bpy.data.objects["01 | continuous quilted body"]
tree = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())


def body_front(x, z):
    hit = tree.ray_cast(Vector((x, -2, z)), Vector((0, 1, 0)))[0]
    if hit is None:
        raise RuntimeError(f"Missing body surface at {x}, {z}")
    return hit.y


def opening(t):
    # Short rounded shoulders at each end, slightly fuller below the midpoint.
    s = max(0, min(1, (t-.125)/.70))
    return max(0, sin(pi*s))**1.45 * (1.12-.24*s) if 0<s<1 else 0.


rows = {}
for v in panel.data.vertices:
    rows.setdefault(round(v.co.z, 5), []).append(v)
grid = [sorted(row, key=lambda v:v.co.x) for _,row in sorted(rows.items())]
assert len(grid)==41 and all(len(row)==49 for row in grid)
assert panel.data.users==1 and not panel.data.shape_keys
low, high = grid[0], grid[-1]
edge = {}
for i,row in enumerate(grid):
    t = i/40
    for j,v in enumerate(row):
        x, y, z = v.co
        u = (j-24)/24
        spread = opening(t)
        inner_x = x-.0095*spread*(u**7)
        if i not in (0,40):
            baseline = (1-t)*low[j].co.y + t*high[j].co.y
            crown = sin(pi*t)**.77 * (.015-.004*abs(u)**3)
            top = .0068*exp(-((t-.835-.009*cos(u*4))/.040)**2)
            # Local cloth gathered into the top and bottom stitch lines.
            gathers = 0.
            for k,c in enumerate((-.91,-.71,-.51,-.30,.04,.33,.58,.80,.93)):
                near = 1-t if k%3!=1 else t
                dx = u-c-.26*sin(k*2.1)*near
                gathers += .0041*exp(-(dx/.032)**2-(near/.21)**2)
            target = baseline-crown+top + gathers*sin(pi*t)**.32
            target -= .004*spread*abs(u)**6
            target = min(target,body_front(inner_x,z)-.0018)
            v.co = (inner_x,target,z)
        if j in (0,48):
            edge[(i,1 if j==48 else -1)] = (v.co.copy(),x)
panel.data.update()


def make_mouth(side):
    old=bpy.data.objects[f"Muff side opening {side}"]
    name=old.name
    collection=old.users_collection[0]
    parent=old.parent
    mesh=bpy.data.meshes.new(name+" | turned edge and inner facing")
    vertices=[]
    uv=[]
    rings=[]
    for i in range(5,34):
        lip, original_x=edge[(i,side)]
        depth=opening(i/40)
        z=lip.z
        if i in (5,33):
            rings.append([len(vertices)])
            vertices.append(tuple(lip))
            uv.append((.5,i/40))
            continue
        # At both sides the far lip stays within the original lateral envelope.
        # The inner wall is recessed from the panel; it ends in the existing
        # dark lining material. The outside roll uses the original shell cloth.
        verts=[]
        for across, rel in [(0,0),(.12,.42),(.36,.94),(.74,1),(.91,.30),(1,.12)]:
            x=lip.x+(original_x-lip.x)*across
            body_y=body_front(x,z)
            back=min(body_y-.0007,lip.y+.0105*depth)
            y=lip.y+(back-lip.y)*rel
            verts.append((x,y,z))
        rings.append(list(range(len(vertices),len(vertices)+len(verts))))
        vertices.extend(verts)
        uv.extend((j/5,i/40) for j in range(6))
    faces=[]
    materials=[]
    for a,b in zip(rings,rings[1:]):
        for j in range(5):
            if len(a)==1:
                face=(a[0],b[j+1],b[j])
            elif len(b)==1:
                face=(a[j],a[j+1],b[0])
            else:
                face=(a[j],a[j+1],b[j+1],b[j])
            faces.append(face if side==1 else tuple(reversed(face)))
            materials.append(0 if j in (0,4) else 1)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    mesh.materials.append(cloth)
    mesh.materials.append(lining)
    layer=mesh.uv_layers.new(name="UVMap")
    for poly,mat in zip(mesh.polygons,materials):
        poly.material_index=mat
        poly.use_smooth=True
        for li in poly.loop_indices:
            layer.data[li].uv=uv[mesh.loops[li].vertex_index]
    bpy.data.objects.remove(old,do_unlink=True)
    obj=bpy.data.objects.new(name,mesh)
    collection.objects.link(obj)
    obj.parent=parent
    return name


allowed={panel.name,make_mouth(-1),make_mouth(1)}
bpy.context.view_layer.update()
after=snapshot()
assert set(compare(before,after))==allowed
for field in ('uvs','loop_indices','polygon_sizes','polygon_materials'):
    assert before[panel.name]['source'][field]==after[panel.name]['source'][field]
assert before[panel.name]['materials']==after[panel.name]['materials']
panel_tree=BVHTree.FromObject(panel,bpy.context.evaluated_depsgraph_get())
depths=[]
for i in range(44):
    z=1.027+i*.005
    for j in range(49):
        x=-.120+j*.005
        hit=panel_tree.ray_cast(Vector((x,-2,z)),Vector((0,1,0)))[0]
        depths.append(body_front(x,z)-hit.y)
assert min(depths)>.001
def front(z):
    return panel_tree.ray_cast(Vector((0,-2,z)),Vector((0,1,0)))[0].y
center_recess=front(1.155)-.5*(front(1.095)+front(1.215))
assert center_recess<.0005
for side in (-1,1):
    trim=bpy.data.objects[f"Muff side opening {side}"]
    for obj in (panel,trim):
        overlaps=BVHTree.FromObject(obj,bpy.context.evaluated_depsgraph_get()).overlap(
            BVHTree.FromObject(bpy.data.objects[f"06 | V zipper tape {side}"],bpy.context.evaluated_depsgraph_get()))
        assert not overlaps,(obj.name,side)
bpy.ops.wm.save_as_mainfile(filepath=str(DST),compress=True)
(HERE/"geometri.json").write_text(json.dumps({
    "source_sha256":hashlib.sha256(SRC.read_bytes()).hexdigest(),
    "candidate_sha256":hashlib.sha256(DST.read_bytes()).hexdigest(),
    "changed_objects":sorted(allowed),"protected_objects":len(before)-len(allowed),
    "central_front_samples":len(depths),"min_body_clearance_model_units":min(depths),
    "center_recess_to_two_flanking_samples_model_units":center_recess,
    "zipper_tape_intersections":0,"section_samples":{str(z):front(z) for z in (1.095,1.155,1.19,1.205,1.21,1.215,1.22,1.225,1.235)},
},indent=2)+"\n")
