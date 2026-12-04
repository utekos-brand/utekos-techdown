"""Revisjon 2, trinn 2: hent mannekengen inn og tilpass den plaggets innside.

  Blender --background --factory-startup source/studies/techdown-parkas-liten-r2-deler.blend \
    --python docs/reviews/2026-12-03-elementaere-feil/02_figur_tilpass.py -- RÅFIGUR.blend DEST.blend RAPPORT.json

Som figur_tilpass.py 2. desember, med ny armtilpasning (prosjekteiers punkt 1): armkjeden kortes til
ermets lengde, så armen ligger nesten strak i ermet, håndleddet sitter i mansjetten og hånden kommer
ut gjennom mansjettåpningen med tommelen fram. Før sto håndleddet 8,5 cm over mansjetten, albuen
bøyde bakover og hånden gikk ut gjennom ermeveggen. Plagget endres ikke.
"""
import bpy
import bmesh
import json
import math
import sys
from pathlib import Path
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:]
FIG, DEST, REPORT = ARGS[0], ARGS[1], ARGS[2]
ROOT = Path(__file__).resolve().parents[3]
if Path(bpy.data.filepath).resolve() != (ROOT / 'source/studies/techdown-parkas-liten-r2-deler.blend').resolve():
    raise RuntimeError('Åpne techdown-parkas-liten-r2-deler.blend før bygging')
if Path(DEST).exists():
    raise RuntimeError(f'DEST finnes allerede: {DEST}')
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

# 3. Armene i ermene. Håndleddet sitter i mansjetten, og hånden kommer ut av mansjettåpningen.
dg = bpy.context.evaluated_depsgraph_get()
WRIST_IN_CUFF = float(P.get('wrist_in_cuff', 0.056))   # håndleddets midte over mansjettens nederkant (mansjetten er 6,6 cm høy)
ARM_SLACK = float(P.get('arm_slack', 1.002))           # armen er så vidt lengre enn avstanden: lett bøyd albue


def mesh_pts(name):
    o = bpy.data.objects[name]
    e = o.evaluated_get(dg)
    m = e.to_mesh()
    A = np.array([e.matrix_world @ v.co for v in m.vertices])
    e.to_mesh_clear()
    return A


def apply_pose_as_rest():
    """Gjør gjeldende stilling til hvilestilling for både figur og skjelett."""
    bpy.context.view_layer.update()
    bpy.ops.object.mode_set(mode='OBJECT')
    activate(human)
    for m_ in [m for m in human.modifiers if m.type == 'ARMATURE']:
        bpy.ops.object.modifier_apply(modifier=m_.name)
    activate(rig)
    bpy.ops.object.mode_set(mode='POSE')
    bpy.ops.pose.select_all(action='SELECT')
    bpy.ops.pose.visual_transform_apply()
    for pb in rig.pose.bones:
        for c in list(pb.constraints):
            pb.constraints.remove(c)
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    m_ = human.modifiers.new('Armature', 'ARMATURE')
    m_.object = rig
    bpy.context.view_layer.update()


targets, cuff_low = {}, {}
for side, sl, cf in (('l', '02 | Left | badge arm quilted sleeve', '03 | Left | badge arm cuff with thumb opening'),
                     ('r', '02 | Right quilted sleeve', '03 | Right cuff with thumb opening')):
    S_, C = mesh_pts(sl), mesh_pts(cf)
    # mansjettens akse: fra øvre til nedre ring
    order = np.argsort(C[:, 2])
    n_ = max(8, len(C) // 6)
    lo_c, hi_c = C[order[:n_]].mean(0), C[order[-n_:]].mean(0)
    ax = (lo_c - hi_c) / np.linalg.norm(lo_c - hi_c)
    tc = (C - C.mean(0)) @ ax
    cend = C[tc > tc.max() - 0.004].mean(0)             # midten av mansjettens nederkant
    wrist = cend - WRIST_IN_CUFF * ax
    targets[side] = (wrist, ax)
    cuff_low[side] = float(C[:, 2].min())
report['wrist_targets'] = {k: v[0].round(4).tolist() for k, v in targets.items()}
report['cuff_axis'] = {k: v[1].round(3).tolist() for k, v in targets.items()}

# 3a. Armkjeden får ermets lengde. Figuren er høyere enn plagget i Liten er laget for; uten dette må
# albuen bøye ti centimeter ut av ermet.
activate(rig)
bones = rig.data.bones
arm_scale = {}
for side, (wrist, ax) in targets.items():
    sh = np.array(rig.matrix_world @ bones[f'upperarm_{side}'].head_local)
    L1 = (bones[f'lowerarm_{side}'].head_local - bones[f'upperarm_{side}'].head_local).length
    L2 = (bones[f'hand_{side}'].head_local - bones[f'lowerarm_{side}'].head_local).length
    d = float(np.linalg.norm(wrist - sh))
    arm_scale[side] = {'shoulder': sh.round(4).tolist(), 'upper_m': L1, 'lower_m': L2, 'distance_m': d,
                       'scale': d * ARM_SLACK / (L1 + L2)}
for side in 'lr':
    for bn in (f'lowerarm_{side}', f'hand_{side}'):
        bones[bn].inherit_scale = 'NONE'                 # hånden beholder størrelsen
bpy.ops.object.mode_set(mode='POSE')
for side in 'lr':
    k = arm_scale[side]['scale']
    for bn in (f'upperarm_{side}', f'lowerarm_{side}'):
        rig.pose.bones[bn].scale = (1.0, k, 1.0)
apply_pose_as_rest()
bones = rig.data.bones
for side in 'lr':
    L1 = (bones[f'lowerarm_{side}'].head_local - bones[f'upperarm_{side}'].head_local).length
    L2 = (bones[f'hand_{side}'].head_local - bones[f'lowerarm_{side}'].head_local).length
    arm_scale[side]['length_after_m'] = L1 + L2
report['arm_chain'] = arm_scale

# 3b. IK: håndleddet til mansjetten, albuen lett bakover. Beina samles.
activate(rig)
bpy.ops.object.mode_set(mode='POSE')
empties = []
for side, (wrist, ax) in targets.items():
    t = bpy.data.objects.new(f'ik_{side}', None)
    coll.objects.link(t)
    t.location = Vector(wrist)
    p = bpy.data.objects.new(f'pole_{side}', None)
    coll.objects.link(p)
    p.location = Vector((wrist[0] * 1.05, 0.45, wrist[2] + 0.30))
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
apply_pose_as_rest()
for e_ in empties:
    bpy.data.objects.remove(e_)

# 3c. Hånden følger mansjettens akse ut av åpningen, med tommelen fram (naturlig hengende arm).
bones = rig.data.bones


def hand_frame(side):
    hb = bones[f'hand_{side}']
    head = np.array(rig.matrix_world @ hb.head_local)
    mid = np.array(rig.matrix_world @ bones[f'middle_01_{side}'].head_local)
    thumb = np.array(rig.matrix_world @ bones[f'thumb_02_{side}'].head_local)
    a = (mid - head) / np.linalg.norm(mid - head)
    t = thumb - head
    t = t - (t @ a) * a
    return head, a, t / np.linalg.norm(t)


activate(rig)
bpy.ops.object.mode_set(mode='POSE')
hand_fix = {}
for side, (wrist, ax) in targets.items():
    head, a, t = hand_frame(side)
    # 1) rett hånden langs mansjettens akse (rotasjon i håndleddet)
    q1 = Vector(a).rotation_difference(Vector(ax))
    # 2) vri underarmen og hånden om aksen til tommelen peker fram (-Y)
    t1 = np.array(q1 @ Vector(t))
    f = np.array([0.0, -1.0, 0.0])
    f = f - (f @ ax) * ax
    f /= np.linalg.norm(f)
    ang = math.atan2(float(np.cross(t1, f) @ ax), float(t1 @ f))
    hand_fix[side] = {'align_deg': math.degrees(q1.angle), 'twist_deg': math.degrees(ang)}
    from mathutils import Quaternion, Matrix
    q2 = Quaternion(Vector(ax), ang)
    pb = rig.pose.bones[f'hand_{side}']
    M = pb.matrix.copy()
    R = (q2 @ q1).to_matrix().to_4x4()
    piv = Matrix.Translation(Vector(head))
    pb.matrix = rig.matrix_world.inverted() @ piv @ R @ piv.inverted() @ rig.matrix_world @ M
    bpy.context.view_layer.update()
apply_pose_as_rest()
for side, (wrist, ax) in targets.items():
    head, a, t = hand_frame(side)
    hand_fix[side].update({'wrist_error_mm': float(np.linalg.norm(head - wrist) * 1000),
                           'axis_error_deg': math.degrees(math.acos(min(1.0, float(a @ ax)))),
                           'thumb_dir': t.round(3).tolist()})
report['hand'] = hand_fix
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
PAD = {'arm': 0.010, 'hand': 0.004, 'head': 0.008, 'neck': 0.012, 'leg': 0.018, 'foot': 0.0, 'torso': 0.022}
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
        # hånden nedenfor mansjetten er fri; delen inne i mansjetten holdes innenfor den
        if reg[i] == 'foot' or (reg[i] == 'hand' and v[2] < cuff_low['l' if v[0] > 0 else 'r'] + 0.004):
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
bpy.ops.wm.save_as_mainfile(filepath=DEST, compress=True, copy=True)
print('FIGUR_OK')
