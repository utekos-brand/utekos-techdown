"""Sculpt the existing lining from fold guides fitted to the Canon front view."""
import hashlib
import json
from pathlib import Path
import sys

import bmesh
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from garment_state import compare, snapshot

SOURCE = ROOT / "source/studies/techdown-langform-hette-krage.blend"
DEST = ROOT / "source/studies/techdown-langform-hettefor.blend"
LINING = "04 | hood dark inner lining"
KEY = "Folder i fôret | kinn og nakke"
# Start, bend, end in the front-photo detail, followed by soft half-width in
# pixels and peak relief in model units. Each trace ends within the lining.
GUIDES = [
    ((109,169),(139,183),(177,139),9,.008),
    ((114,204),(132,188),(151,213),7,.0065),
    ((151,202),(174,178),(190,198),6,.005),
    ((105,273),(139,249),(125,217),8,.008),
    ((121,308),(150,280),(153,259),7,.008),
    ((96,365),(121,353),(143,315),9,.011),
    ((132,369),(149,347),(175,342),6,.0065),
    ((183,312),(155,305),(146,287),7,.006),
    ((128,390),(150,406),(166,435),8,.008),
    ((350,145),(375,136),(387,112),7,.0075),
    ((350,168),(380,161),(407,181),9,.009),
    ((337,222),(369,210),(399,226),10,.010),
    ((385,231),(373,251),(399,266),7,.0065),
    ((347,254),(371,263),(388,294),8,.008),
    ((412,330),(385,319),(368,294),7,.007),
    ((334,369),(356,350),(392,352),9,.010),
    ((359,412),(381,384),(386,364),8,.009),
    ((210,419),(219,395),(243,372),8,.0085),
    ((251,361),(280,373),(307,390),8,.0075),
    ((275,390),(302,388),(324,413),7,.007),
    ((198,479),(197,460),(178,434),8,.008),
    ((236,477),(248,454),(246,432),7,.010),
    ((308,477),(299,453),(279,448),9,.009),
]


def ease(x):
    t=np.clip(x,0,1)
    return t*t*(3-2*t)


def fold(xy, start, bend, end, width, height):
    a,b,c=np.array([start,bend,end],dtype=float)
    ts=np.linspace(0,1,25)[:,None]
    curve=(1-ts)**2*a+2*(1-ts)*ts*b+ts**2*c
    best=np.full(len(xy),np.inf)
    along=np.zeros(len(xy))
    signed=np.zeros(len(xy))
    for i,(p,q) in enumerate(zip(curve,curve[1:])):
        direction=q-p
        rel=xy-p
        t=np.clip((rel@direction)/(direction@direction),0,1)
        residual=rel-t[:,None]*direction
        distance=np.sum(residual**2,axis=1)
        closer=distance<best
        best[closer]=distance[closer]
        along[closer]=(i+t[closer])/(len(curve)-1)
        signed[closer]=np.sign((direction[0]*residual[:,1]-direction[1]*residual[:,0])[closer])
    envelope=np.sin(np.pi*along)**.9
    s=signed*np.sqrt(best)/(width*(.65+.35*envelope))
    # One flank of a relaxed fold turns more sharply than the other.
    profile=np.exp(-s*s)-.22*np.exp(-((s-1.55)/.82)**2)
    return height*profile*envelope


def boundary_band(mesh):
    bm=bmesh.new()
    bm.from_mesh(mesh)
    rim={v for e in bm.edges if e.is_boundary for v in e.verts}
    band=rim|{e.other_vert(v) for v in rim for e in v.link_edges}
    ids=sorted(v.index for v in band)
    bm.free()
    return ids


def tree(obj):
    return BVHTree.FromObject(obj,bpy.context.evaluated_depsgraph_get())


if Path(bpy.data.filepath)!=SOURCE or DEST.exists():
    raise RuntimeError("Expected the saved hood/collar study and a new output path")
lining=bpy.data.objects[LINING]
mesh=lining.data
if mesh.shape_keys or mesh.users!=1 or lining.modifiers:
    raise RuntimeError("Inspect the revised source lining before applying the fold guides")
before=snapshot()
xyz=np.array([v.co[:] for v in mesh.vertices])
locked=boundary_band(mesh)
# A front-view fit locates each fold; its depth remains an artistic estimate.
xy=np.column_stack((251+xyz[:,0]/.00059,483-(xyz[:,2]-1.745)/.000605))
depth=sum(fold(xy,*guide) for guide in GUIDES)
depth*=ease((xyz[:,1]+.079)/.050)*ease((xyz[:,2]-1.739)/.023)
depth[locked]=0
depth=np.clip(depth,-.0012,.013)
inward=-(xyz-[0,-.087,1.868])/[.110,.188,.152]
inward/=np.linalg.norm(inward,axis=1)[:,None]
for other_name in ["04 | hood outer shell","04 | hood opening | folded nylon return"]:
    assert other_name in bpy.data.objects
contacts={name:set(tree(lining).overlap(tree(bpy.data.objects[name]))) for name in
          ["04 | hood outer shell","04 | hood opening | folded nylon return"]}
lining.shape_key_add(name="Basis")
key=lining.shape_key_add(name=KEY)
for point,co in zip(key.data,xyz+depth[:,None]*inward):
    point.co=co
key.value=1
bpy.context.view_layer.update()
after=snapshot()
assert compare(before,after)==[LINING]
for field,state in before[LINING].items():
    if field!="evaluated":
        assert state==after[LINING][field],field
for field,state in before[LINING]["evaluated"].items():
    if field!="vertices":
        assert state==after[LINING]["evaluated"][field],field
for name,original in contacts.items():
    added=set(tree(lining).overlap(tree(bpy.data.objects[name])))-original
    assert not added,(name,len(added))
assert all(np.array_equal(key.data[i].co[:],xyz[i]) for i in locked)
key.value=0
bpy.context.view_layer.update()
assert compare(before,snapshot())==[]
key.value=1
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(DEST),compress=True)
(HERE/"geometri.json").write_text(json.dumps({
    "source_sha256":hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
    "candidate_sha256":hashlib.sha256(DEST.read_bytes()).hexdigest(),
    "edited_object":LINING,"shape_key":KEY,"protected_objects":len(before)-1,
    "lining_points":len(xyz),"moved_over_one_micromodelunit":int((abs(depth)>.000001).sum()),
    "locked_boundary_and_first_ring_points":len(locked),
    "peak_relief_model_units":float(np.max(abs(depth))),"new_shell_or_binding_intersections":0,
    "zero_restores_source":True,"topology_uv_materials_unchanged":True,
},ensure_ascii=False,indent=2)+"\n")
