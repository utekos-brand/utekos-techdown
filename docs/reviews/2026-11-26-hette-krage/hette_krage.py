"""Fit the existing raised hood and shoulder yoke to the photographed long form."""
from bisect import bisect_right
from collections import defaultdict
import hashlib
import json
from math import atan2, cos, exp, sin, hypot, sqrt
from pathlib import Path
import sys

import bmesh
import bpy
from mathutils import Vector
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from garment_state import snapshot, compare

START = ROOT / "source/studies/techdown-langform-stoffolder.blend"
DEST = ROOT / "source/studies/techdown-langform-hette-krage.blend"
BODY = "01 | continuous quilted body"
SHELL = "04 | hood outer shell"
LINING = "04 | hood dark inner lining"
RETURN = "04 | hood opening | folded nylon return"
product = bpy.data.collections["TechDown | product geometry"]


def ramp(value):
    t = max(0, min(1, value))
    return t*t*(3-2*t)


def bell(x):
    return exp(-x*x)


def yoke(p):
    x,y,z = p
    if z <= 1.558 or z >= 1.742:
        return p
    side = ramp((abs(x)-.084)/.059) * ramp((y+.085)/.065)
    end = ramp((1.742-z)/.040)
    rise = ramp((z-1.558)/.074)
    dx = .017 * side * bell((z-1.637)/.044) * end
    dz = .019 * side * rise * end
    # Three uneven compression creases across the textile between the tracks.
    front = ramp((-y-.068)/.025)*ramp((.068-abs(x))/.020)
    crease = 0
    for level, skew, amplitude in [(1.650,.085,.0035),(1.683,-.11,.005),(1.713,.06,.0038)]:
        line = level+skew*x+.003*sin(46*x+level*12)
        crease += amplitude*(bell((z-line)/.006)-.46*bell((z-line-.009)/.009))
    return Vector((x+dx*(1 if x>0 else -1), y+crease*front, z+dz))


def sleeve(p):
    x,y,z = p
    influence = ramp((z-1.535)/.074)*ramp((.277-abs(x))/.060)
    lift = (.018+.052*ramp((.250-abs(x))/.145))*influence
    # Lay the medial cap into the yoke, so its slope continues toward the neck.
    tuck = .018*ramp((.215-abs(x))/.082)*influence
    return Vector((x-tuck*(1 if x>0 else -1), y, z+lift))


def hood(p, lining=False):
    x,y,z = p
    t = ramp((z-1.745)/.083)
    if not t:
        return p
    # Remove the short-period scallops in the original parametric lip.
    # The shell and the lining have different original ellipsoid radii.
    rx,rz = (.105,.174) if lining else (.111,.180)
    edge = ramp((.004-y)/.067)*ramp((z-1.772)/.048)
    radius = hypot(x/rx,(z-1.88)/rz)
    if radius>.25 and edge:
        ideal = sqrt(max(.1,1-(max(0,y+.078)/.20)**2))
        factor = 1+.93*edge*(ideal/radius-1)
        x,z = x*factor,1.88+(z-1.88)*factor
    # Round the upper corners and project the crown forward of the face.
    upper = ramp((z-1.886)/.14)
    x2 = x*(1+t*(.055+.105*upper))
    z2 = z-.113*(z-1.745)*t
    y2 = y-t*(.008+.016*upper)*ramp((.112-y)/.12)
    # Soft irregular folds in the shell, stronger in the loose lining.
    angle = atan2(x, y+.080)
    phi = 12*angle + 21*(z-1.85) + .72*sin(4*angle-23*z)
    volume = .0014*t*(1-.92*edge)*(sin(phi)+.45*sin(21*angle-32*z))
    if lining:
        near_mouth = bell((y+.080)/.028)
        rear = ramp((y+.072)/.058)
        pinch = (.5+.5*cos(4.8*angle+36*(z-1.85)+1.1*sin(3*angle)))**3
        diagonal = (.5+.5*cos(9.5*angle-28*(z-1.85)+.8*sin(63*z)))**4
        volume -= t*(.005*near_mouth + rear*(.006+.018*pinch+.005*diagonal))
    radial = Vector((x/.111,(y+.078)/.20,(z-1.88)/.18))
    if radial.length:
        radial.normalize()
    return Vector((x2,y2,z2))+volume*radial


def apply_field(obj, field):
    matrix = obj.matrix_world.copy()
    inverse = matrix.inverted()
    if obj.data.users != 1:
        raise ValueError(f"Shared geometry: {obj.name}")
    if obj.type == "CURVE":
        for spline in obj.data.splines:
            for point in spline.points:
                point.co = (*(inverse @ field(matrix @ point.co.xyz)),point.co.w)
        return
    groups = [obj.data.vertices]
    if obj.data.shape_keys:
        groups += [k.data for k in obj.data.shape_keys.key_blocks]
    for group in groups:
        for point in group:
            old = point.co.copy()
            new = field(matrix @ old)
            if new != matrix @ old:
                point.co = inverse @ new
    obj.data.update()


def mouth_path(obj, base):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    graph = defaultdict(list)
    for edge in bm.edges:
        if edge.is_boundary and max(v.co.z for v in edge.verts)>base+.00001:
            a,b = edge.verts
            graph[a].append(b)
            graph[b].append(a)
    ends = [v for v,links in graph.items() if len(links)==1]
    assert len(ends)==2
    v = min(ends,key=lambda v:v.co.x)
    path = []
    previous = None
    while True:
        path.append(v.co.copy())
        links = [other for other in graph[v] if other!=previous]
        if not links:
            break
        previous,v = v,links[0]
    assert len(path)==len(graph)
    bm.free()
    return path


def arc(path):
    steps=[0.]
    for a,b in zip(path,path[1:]):
        steps.append(steps[-1]+(b-a).length)
    return [s/steps[-1] for s in steps]


def sample(path, ts, t):
    i = min(len(path)-2,bisect_right(ts,t)-1)
    return path[i].lerp(path[i+1],(t-ts[i])/(ts[i+1]-ts[i]))


def make_return(outer,inner):
    # Stitch the two actual native boundary chains. A bowed intermediate row
    # forms the turn of the fabric and follows their unequal vertex spacing.
    ta,tb = arc(outer),arc(inner)
    middle = [p.lerp(sample(inner,tb,t),.51)+Vector((0,-.003,0))
              for p,t in zip(outer,ta)]
    rows=[outer,middle,inner]
    verts = outer+middle+inner
    faces=[]
    uv=[]
    offset=0
    for row,ts in zip(rows,[ta,ta,tb]):
        uv.extend((t,offset*.5) for t in ts)
        offset+=1
    offset=0
    for a,b in zip(rows,rows[1:]):
        sa,sb=arc(a),arc(b)
        i=j=0
        while i<len(a)-1 or j<len(b)-1:
            lo,hi=offset+i,offset+len(a)+j
            if j==len(b)-1 or (i<len(a)-1 and sa[i+1]<=sb[j+1]):
                faces.append((lo,lo+1,hi))
                i+=1
            else:
                faces.append((lo,hi+1,hi))
                j+=1
        offset+=len(a)
    mesh=bpy.data.meshes.new(RETURN)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    # Present the outside of the turned edge toward the camera at -Y.
    if sum(p.normal.y*p.area for p in mesh.polygons)>0:
        mesh.flip_normals()
    layer=mesh.uv_layers.new(name="UVMap")
    for face in mesh.polygons:
        face.use_smooth=True
        for li in face.loop_indices:
            layer.data[li].uv=uv[mesh.loops[li].vertex_index]
    obj=bpy.data.objects.new(RETURN,mesh)
    product.objects.link(obj)
    obj.parent=product.objects[SHELL].parent
    mesh.materials.append(product.objects[SHELL].data.materials[0])
    return len(faces)


if Path(bpy.data.filepath)!=START or DEST.exists():
    raise RuntimeError("Expected the saved fold study and a new output path")
before=snapshot()
body=product.objects[BODY]
keys=body.data.shape_keys.key_blocks
old_delta=[b.co-a.co for a,b in zip(keys[0].data,keys[1].data)]
outer=mouth_path(product.objects[SHELL],1.745)
inner=mouth_path(product.objects[LINING],1.733)
editable={BODY,SHELL,LINING,"Hood opening | bound fabric edge","Hood rear adjustment tab","Body seam 1.595"}
for obj in product.objects:
    if obj.name.startswith(("02 |","Hood panel stitch")):
        editable.add(obj.name)
for name in sorted(editable):
    obj=product.objects[name]
    if name=="Hood rear adjustment tab":
        # Keep the slider rigid and seat it on the reshaped rear panel.
        obj.location += hood(obj.location)-obj.location
    elif name.startswith("02 |"):
        apply_field(obj,sleeve)
    elif name==BODY or name.startswith("Body seam"):
        apply_field(obj,yoke)
    else:
        apply_field(obj,lambda p:hood(p,name==LINING))
bpy.context.view_layer.update()
# Seat the drawcord roots on the side of the revised collar. Keep each lock
# rigid and translate it with its cord, preserving the cord-to-lock interface.
collar_surface=BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get())
for sign in (-1,1):
    cord=product.objects[f"Hood adjustment cord {sign}"]
    lock=product.objects[f"Hood cord lock {sign}"]
    root=cord.data.splines[0].points[0].co.xyz
    seat,normal,_,_=collar_surface.find_nearest(root)
    offset=seat+normal*.0003-root
    apply_field(cord,lambda p:p+offset)
    lock.location += offset
    editable.update([cord.name, lock.name])
triangles=make_return([hood(p) for p in outer],[hood(p,True) for p in inner])
bpy.context.view_layer.update()
after=snapshot()
changed=set(compare(before,after))
assert changed==editable|{RETURN}, changed.symmetric_difference(editable|{RETURN})
for name in editable:
    assert before[name]["materials"]==after[name]["materials"]
    for field in ("uvs","loop_indices","polygon_sizes","polygon_materials"):
        assert before[name]["evaluated"][field]==after[name]["evaluated"][field],(name,field)
assert all((b.co-a.co-d).length<1e-8 for a,b,d in zip(keys[0].data,keys[1].data,old_delta))
collar=[v.co for v in body.data.vertices if abs(v.co.z-1.745)<1e-6]
tree=KDTree(len(collar))
for i,p in enumerate(collar):
    tree.insert(p,i)
tree.balance()
root=[v.co for v in product.objects[SHELL].data.vertices if abs(v.co.z-1.745)<1e-6]
root_error=max(tree.find(p)[2] for p in root)
assert root_error<1e-6
bpy.ops.wm.save_as_mainfile(filepath=str(DEST),compress=True)
(HERE/"geometri.json").write_text(json.dumps({
    "source_sha256":hashlib.sha256(START.read_bytes()).hexdigest(),
    "candidate_sha256":hashlib.sha256(DEST.read_bytes()).hexdigest(),
    "edited":sorted(editable),"protected_original_objects":len(before)-len(editable),
    "return_triangles":triangles,"return_boundary_vertices":[len(outer),len(inner)],
    "preserved_lower_fold_key_value":keys[1].value,"lower_fold_deltas_preserved":True,
    "hood_root_vertices":len(root),"hood_root_to_collar_max":root_error,
},indent=2)+"\n")
