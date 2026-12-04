"""Fase 2: hent mannekengen inn i omvrengingsstudien og tilpass den plaggets innside.

  Blender --background --factory-startup source/studies/techdown-parkas-liten-omvrenging.blend \
    --python docs/reviews/2026-12-02-figur-oppjustert/figur_tilpass.py -- RÅFIGUR.blend DEST.blend RAPPORT.json

Mannekengen skaleres (nakkebunn z 1,685, ankler z 0,20), armene legges i ermene, beina samles,
og kroppen trekkes lokalt inn der den ellers ville stukket gjennom plagget. Plagget endres ikke.
"""
import bpy
import bmesh
import json
import math
import sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:]
FIG, DEST, REPORT = ARGS[0], ARGS[1], ARGS[2]
P = dict(a.split('=') for a in ARGS[3:])
Z_C7 = float(P.get('z_c7', 1.685))
Z_ANKLE = float(P.get('z_ankle', 0.20))
scene = bpy.context.scene
scene.frame_set(1)
report = {}
with bpy.data.libraries.load(FIG, link=False) as (src, dst):
    dst.collections = [n for n in src.collections if n.startswith('Figur')]
coll = dst.collections[0]
scene.collection.children.link(coll)
human = bpy.data.objects['Mannekeng']
rig = bpy.data.objects['Mannekeng | skjelett']
me = human.data


def activate(o):
    for x in bpy.context.view_layer.objects:
        x.select_set(False)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)


# 2. Skala og plassering: nakkebunn mot kragen, ankler ved nederkanten.
bones = rig.data.bones
neck = Vector(bones['neck_01'].head_local)
ankle_z = (bones['foot_l'].head_local.z + bones['foot_r'].head_local.z) / 2
s = (Z_C7 - Z_ANKLE) / (neck.z - ankle_z)
V = np.array([v.co[:] for v in me.vertices])
chest = V[(np.abs(V[:, 2] - (neck.z - 0.17)) < 0.02) & (np.abs(V[:, 0]) < 0.12)]
yc = (chest[:, 1].min() + chest[:, 1].max()) / 2
T = np.array([0.0, -yc * s, Z_ANKLE - ankle_z * s])
me.vertices.foreach_set('co', (V * s + T).astype(np.float32).ravel())
activate(rig)
bpy.ops.object.mode_set(mode='EDIT')
for eb in rig.data.edit_bones:
    eb.head = Vector(np.array(eb.head) * s + T)
    eb.tail = Vector(np.array(eb.tail) * s + T)
bpy.ops.object.mode_set(mode='OBJECT')
report['scale'], report['height_m'] = s, float((V[:, 2].max() - V[:, 2].min()) * s)

# 3. Armene ned langs ermene (IK mot håndleddet), så stillingen blir hvilestilling.
dg = bpy.context.evaluated_depsgraph_get()


def mesh_pts(name):
    o = bpy.data.objects[name]
    e = o.evaluated_get(dg)
    m = e.to_mesh()
    A = np.array([e.matrix_world @ v.co for v in m.vertices])
    e.to_mesh_clear()
    return A


targets = {}
for side, sl, cf in (('l', '02 | Left | badge arm quilted sleeve', '03 | Left | badge arm cuff with thumb opening'),
                     ('r', '02 | Right quilted sleeve', '03 | Right cuff with thumb opening')):
    S_, C = mesh_pts(sl), mesh_pts(cf)
    c0 = S_.mean(0)
    ax = np.linalg.svd(S_ - c0, full_matrices=False)[2][0]
    ax = ax if ax[2] < 0 else -ax
    tc = (C - C.mean(0)) @ ax
    cend = C[tc > tc.max() - 0.01].mean(0)
    wrist = cend - 0.085 * ax
    # håndleddets midte ligger i ermets senterlinje ved den høyden
    sl_slice = S_[np.abs(S_[:, 2] - wrist[2]) < 0.02]
    wrist[0], wrist[1] = sl_slice[:, 0].mean(), sl_slice[:, 1].mean()
    targets[side] = (wrist, ax)
report['wrist_targets'] = {k: v[0].round(3).tolist() for k, v in targets.items()}

activate(rig)
bpy.ops.object.mode_set(mode='POSE')
empties = []
for side, (wrist, ax) in targets.items():
    t = bpy.data.objects.new(f'ik_{side}', None)
    coll.objects.link(t)
    t.location = Vector(wrist)
    p = bpy.data.objects.new(f'pole_{side}', None)
    coll.objects.link(p)
    p.location = Vector((wrist[0] * 1.1, 0.45, wrist[2] + 0.30))
    empties += [t, p]
    c = rig.pose.bones[f'lowerarm_{side}'].constraints.new('IK')
    c.target, c.pole_target, c.chain_count, c.pole_angle = t, p, 2, math.radians(-90)
ANKLE_X = float(P.get('ankle_x', 0.085))
for side, sx in (('l', 1), ('r', -1)):
    fb = rig.data.bones[f'foot_{side}']
    t = bpy.data.objects.new(f'ik_leg_{side}', None)
    coll.objects.link(t)
    t.location = Vector((sx * ANKLE_X, fb.head_local.y, fb.head_local.z))
    p = bpy.data.objects.new(f'pole_leg_{side}', None)
    coll.objects.link(p)
    kb_ = rig.data.bones[f'calf_{side}'].head_local
    p.location = Vector((sx * ANKLE_X, kb_.y - 0.5, kb_.z))
    empties += [t, p]
    c = rig.pose.bones[f'calf_{side}'].constraints.new('IK')
    c.target, c.pole_target, c.chain_count, c.pole_angle = t, p, 2, math.radians(-90)
bpy.context.view_layer.update()
bpy.ops.object.mode_set(mode='OBJECT')
activate(human)
mod = next(m for m in human.modifiers if m.type == 'ARMATURE')
bpy.ops.object.modifier_apply(modifier=mod.name)
activate(rig)
bpy.ops.object.mode_set(mode='POSE')
bpy.ops.pose.select_all(action='SELECT')
bpy.ops.pose.visual_transform_apply()
for side in 'lr':
    for bn in (f'lowerarm_{side}', f'calf_{side}'):
        pb = rig.pose.bones[bn]
        for c in list(pb.constraints):
            pb.constraints.remove(c)
bpy.ops.pose.armature_apply(selected=False)
bpy.ops.object.mode_set(mode='OBJECT')
for e_ in empties:
    bpy.data.objects.remove(e_)
mod = human.modifiers.new('Armature', 'ARMATURE')
mod.object = rig
human.parent = rig
human.matrix_parent_inverse.identity()

# 3b. Tilpass mannekengen plaggets innside: punkter som ligger utenfor (eller nærmere
# enn polstringen) trekkes inn mot sitt eget bein. Glattet forskyvning, flere runder.
CONTAINER = ['01 | continuous quilted body', '02 | Left | badge arm quilted sleeve', '02 | Right quilted sleeve',
             '03 | Left | badge arm cuff with thumb opening', '03 | Right cuff with thumb opening',
             '04 | hood outer shell', '04 | hood dark inner lining', 'Neck inner facing', '05 | insulated hand muff',
             '06 | V zipper tape -1', '06 | V zipper tape 1', '06 | zipper teeth']
dg = bpy.context.evaluated_depsgraph_get()
GV, GT = [], []
for n in CONTAINER:
    o = bpy.data.objects[n]
    e = o.evaluated_get(dg)
    m = e.to_mesh()
    m.calc_loop_triangles()
    off = len(GV)
    GV += [e.matrix_world @ v.co for v in m.vertices]
    GT += [tuple(i + off for i in t_.vertices) for t_ in m.loop_triangles]
    e.to_mesh_clear()
gtree = BVHTree.FromPolygons(GV, GT)
# hvert punkts bein (størst vekt) og beinets akse i hvilestilling
gi = {g.index: g.name for g in human.vertex_groups}
segs = {b.name: (np.array(b.head_local), np.array(b.tail_local)) for b in rig.data.bones}
vb = []
for v in me.vertices:
    best = max(((gi[g.group], g.weight) for g in v.groups if gi[g.group] in segs), key=lambda x: x[1], default=('pelvis', 1))
    vb.append(best[0])
PAD = {'arm': 0.010, 'hand': 0.0, 'head': 0.008, 'neck': 0.012, 'leg': 0.018, 'foot': 0.0, 'torso': 0.022}
def region(b):
    if any(k in b for k in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')): return 'hand'
    if 'arm' in b: return 'arm'
    if b.startswith('head'): return 'head'
    if b.startswith('neck'): return 'neck'
    if any(k in b for k in ('foot', 'ball')): return 'foot'
    if any(k in b for k in ('thigh', 'calf')): return 'leg'
    return 'torso'
reg = np.array([region(b) for b in vb])
pad = np.array([PAD[r] for r in reg])
# skulderen (øverst på overarmen) får ekstra plass, så den ikke stikker gjennom ermet når armen løftes
V_ = np.array([v.co[:] for v in me.vertices])
for s in 'lr':
    head_ = np.array(rig.data.bones[f'upperarm_{s}'].head_local)
    near = np.array([b == f'upperarm_{s}' or b == f'clavicle_{s}' for b in vb]) & (np.linalg.norm(V_ - head_, axis=1) < 0.10)
    pad[near] = 0.028
A = np.array([segs[b][0] for b in vb]); Bt = np.array([segs[b][1] for b in vb])
adj = [[] for _ in me.vertices]
for e_ in me.edges:
    a_, b_ = e_.vertices
    adj[a_].append(b_); adj[b_].append(a_)
moved_total = np.zeros(len(me.vertices))
for it in range(6):
    V = np.array([v.co[:] for v in me.vertices])
    ab = Bt - A
    tt = np.clip(((V - A) * ab).sum(1) / np.maximum((ab * ab).sum(1), 1e-9), 0, 1)
    axis_pt = A + ab * tt[:, None]
    D = np.zeros_like(V)
    for i, v in enumerate(V):
        if reg[i] in ('hand', 'foot'):
            continue
        q, nrm, idx, dist = gtree.find_nearest(Vector(v), 0.12)
        if q is None:
            continue
        q = np.array(q)
        out = q - axis_pt[i]
        L = np.linalg.norm(out)
        if L < 1e-6:
            continue
        out /= L
        depth = (v - q) @ out + pad[i]
        if depth > 0:
            D[i] = -out * min(depth, 0.12)
    # glatt forskyvningen over nabopunktene
    for _ in range(4):
        D = np.array([(D[i] + D[adj[i]].mean(0)) / 2 if adj[i] else D[i] for i in range(len(D))])
    me.vertices.foreach_set('co', (V + D).astype(np.float32).ravel())
    moved_total += np.linalg.norm(D, axis=1)
report['fit_moved_cm'] = {r: round(float(np.percentile(moved_total[reg == r], 99) * 100), 2) for r in PAD}

# 4. Ansiktsløst hode: hodet erstattes av en glatt eggform.
V = np.array([v.co[:] for v in me.vertices])
hb = rig.data.bones['head']
hz0 = hb.head_local.z
head = V[:, 2] > hz0 - 0.01
H = V[head & (V[:, 2] > hz0 + 0.02)]
c = np.array([0.0, np.median(H[:, 1]), (np.percentile(H[:, 2], 2) + H[:, 2].max()) / 2])
ax_ = np.array([np.percentile(np.abs(H[:, 0]), 96), (np.percentile(H[:, 1], 97) - np.percentile(H[:, 1], 3)) / 2,
                (H[:, 2].max() - np.percentile(H[:, 2], 2)) / 2])
d = V[head] - c
u = d / ax_
proj = c + d / np.linalg.norm(u, axis=1)[:, None]
w = np.clip((V[head, 2] - (hz0 - 0.01)) / 0.05, 0, 1)
w = w * w * (3 - 2 * w)
V[head] = V[head] * (1 - w[:, None]) + proj * w[:, None]
me.vertices.foreach_set('co', V.astype(np.float32).ravel())
bm = bmesh.new()
bm.from_mesh(me)
hv = [v for v in bm.verts if v.co.z > hz0 - 0.02]
for _ in range(6):
    bmesh.ops.smooth_vert(bm, verts=hv, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.to_mesh(me)
bm.free()
report['head'] = {'center': c.round(3).tolist(), 'axes': ax_.round(3).tolist()}

# 5. Nøytralt materiale.
mat = bpy.data.materials.new('Mannekeng | nøytral grå')
mat.use_nodes = True
bsdf = mat.node_tree.nodes['Principled BSDF']
bsdf.inputs['Base Color'].default_value = (0.58, 0.58, 0.56, 1)
bsdf.inputs['Roughness'].default_value = 0.6
me.materials.clear()
me.materials.append(mat)
for poly in me.polygons:
    poly.material_index = 0
    poly.use_smooth = True
for o in list(coll.objects):
    if o not in (human, rig):
        bpy.data.objects.remove(o)
report['bones'] = len(rig.data.bones)
json.dump(report, open(REPORT, 'w'), indent=1, default=float)
bpy.ops.wm.save_as_mainfile(filepath=DEST, copy=True)
print('FIGUR_OK')
