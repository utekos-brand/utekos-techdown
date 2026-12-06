"""Revisjon 7 (4. desember 2026, docs/reviews/2026-12-05-r8-vekter-glidelas-lommer): armen ligger i ermet. Albuen legges på
ermets midtlinje, armpunkter tilpasses bare ermet (ikke kroppens sidevegg), ermets skjulte toppkammer er
tatt ut av tilpasningen, en siste lokal runde holder armen 12 mm og føttene 10 mm innenfor, stoffet
legger seg over tærne, og skulder, rygg og brystkassens side under armen har ekstra plass til bevegelsene.

Revisjon 6: som revisjon 5, men føttene holdes innenfor plagget (PAD['foot']).

Revisjon 5, trinn 2: mannekengen på 157 cm med mansjetten trukket over hånden og tommelen gjennom åpningen.

  Blender --background --factory-startup source/studies/techdown-parkas-liten-r8-deler.blend \
    --python docs/reviews/2026-12-05-r8-vekter-glidelas-lommer/02_figur_tilpass.py -- .tools/figur/mannekeng-raa.blend DEST.blend RAPPORT.json

Som revisjon 4, med disse endringene (prosjekteier 3. desember 2026: «Ja, riktig høyde», og bildene
references/liten/user-2026-12-03/06 og 07, der mansjetten dekker hånden til knokene):
- Håndleddet står 8,8 cm inne i mansjetten, så mansjettkanten ligger ved knokene.
- Tommelen går ut gjennom tommelåpningen. Hånden dreies så tommelen peker mot åpningen, og åpningen
  utvides rundt tommelen.
- Mansjetten former seg etter hånden: bredere langs håndflaten og flatere på tvers, med samme omkrets.
  Øverst, mot ermet, er den rund som før.
Mansjetten og mansjettkantene er plaggdeler som endres her, fordi formen avhenger av hånden.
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
from mathutils.kdtree import KDTree

ARGS = sys.argv[sys.argv.index('--') + 1:]
FIG, DEST, REPORT = ARGS[0], ARGS[1], ARGS[2]
ROOT = Path(__file__).resolve().parents[3]
if Path(bpy.data.filepath).resolve() != (ROOT / 'source/studies/techdown-parkas-liten-r8-deler.blend').resolve():
    raise RuntimeError('Åpne techdown-parkas-liten-r8-deler.blend før bygging')
if Path(DEST).exists():
    raise RuntimeError(f'DEST finnes allerede: {DEST}')
P = dict(a.split('=') for a in ARGS[3:])
Z_C7 = float(P.get('z_c7', 1.720))
HEIGHT = float(P.get('height', 1.57))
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


# 2. Skala og plassering: kroppshøyden er gitt, og nakkebunnen står mot kragen.
bones = rig.data.bones
neck = Vector(bones['neck_01'].head_local)
ankle_z = (bones['foot_l'].head_local.z + bones['foot_r'].head_local.z) / 2
V = np.array([v.co[:] for v in me.vertices])
s = HEIGHT / float(V[:, 2].max() - V[:, 2].min())
chest = V[(np.abs(V[:, 2] - (neck.z - 0.17)) < 0.02) & (np.abs(V[:, 0]) < 0.12)]
yc = (chest[:, 1].min() + chest[:, 1].max()) / 2
T = np.array([0.0, -yc * s, Z_C7 - neck.z * s])
me.vertices.foreach_set('co', (V * s + T).astype(np.float32).ravel())
activate(rig)
bpy.ops.object.mode_set(mode='EDIT')
for eb in rig.data.edit_bones:
    eb.head = Vector(np.array(eb.head) * s + T)
    eb.tail = Vector(np.array(eb.tail) * s + T)
bpy.ops.object.mode_set(mode='OBJECT')
report['scale'], report['height_m'] = s, float((V[:, 2].max() - V[:, 2].min()) * s)
report['floor_z'] = float(V[:, 2].min() * s + T[2])
report['ankle_z'] = float(ankle_z * s + T[2])

# 3. Armene i ermene. Håndleddet sitter i mansjetten, og hånden kommer ut av mansjettåpningen.
dg = bpy.context.evaluated_depsgraph_get()
WRIST_IN_CUFF = float(P.get('wrist_in_cuff', 0.083))   # håndleddets midte over mansjettens nederkant
THUMB_TWIST = float(P.get('thumb_twist_deg', 0.0))
ARM_SLACK = float(P.get('arm_slack', 1.002))           # armen er så vidt lengre enn avstanden: lett bøyd albue
# Revisjon 7: øverste ermesøm (mellom kammer 1 og 2) er den høyeste sømringen (navnet «0.31»; «1.00» er
# ringen ved mansjetten). Over den dekker kroppens skulderkammer ermets topp.
def _ring_z(o):
    if o.type == 'MESH':
        return float(np.mean([(o.matrix_world @ v.co).z for v in o.data.vertices]))
    return float(np.mean([(o.matrix_world @ p.co.to_3d()).z for sp in o.data.splines for p in (sp.bezier_points or sp.points)]))


ARM_SEAM_Z = min(max(_ring_z(o) for o in bpy.data.objects if o.name.startswith('Sleeve stitch ' + k)) for k in ('Left', 'Right'))
assert 1.45 < ARM_SEAM_Z < 1.70, ARM_SEAM_Z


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


def boundary_loops(obj):
    """Åpne kanter i en maske, som lister av punktindekser."""
    bm_ = bmesh.new()
    bm_.from_mesh(obj.data)
    seen, loops = set(), []
    for e in bm_.edges:
        if not e.is_boundary or e in seen:
            continue
        loop, stack = set(), [e]
        while stack:
            x = stack.pop()
            if x in seen:
                continue
            seen.add(x)
            loop.update(v.index for v in x.verts)
            for v in x.verts:
                stack += [y for y in v.link_edges if y.is_boundary and y not in seen]
        loops.append(sorted(loop))
    bm_.free()
    return loops


def slit_of(obj):
    """Tommelåpningen: den minste åpne kanten i mansjetten."""
    lp = min(boundary_loops(obj), key=len)
    M_ = obj.matrix_world
    return lp, np.array([M_ @ obj.data.vertices[i].co for i in lp])


targets, cuff_low, slit_dir, slit_centre, sleeve_line = {}, {}, {}, {}, {}
for side, sl, cf in (('l', '02 | Left | badge arm quilted sleeve', '03 | Left | badge arm cuff with thumb opening'),
                     ('r', '02 | Right quilted sleeve', '03 | Right cuff with thumb opening')):
    S_, C = mesh_pts(sl), mesh_pts(cf)
    # mansjettens akse: fra øvre til nedre ring
    # Mansjettens midtlinje går mellom midten av de to kantringene. Hånden skal ligge midt i mansjetten,
    # så håndleddets mål ligger på midtlinjen (kantringen står litt skrått, så de laveste punktene gjør det ikke).
    cuff_o = bpy.data.objects[cf]
    rings = sorted(boundary_loops(cuff_o), key=len)[-2:]
    cen_ = sorted((np.array([cuff_o.matrix_world @ cuff_o.data.vertices[i].co for i in r_]).mean(0) for r_ in rings), key=lambda c_: c_[2])
    lo_c, hi_c = cen_[0], cen_[1]
    ax = (lo_c - hi_c) / np.linalg.norm(lo_c - hi_c)
    cend = lo_c                                          # midten av mansjettens nederkant
    wrist = cend - WRIST_IN_CUFF * ax
    targets[side] = (wrist, ax)
    cuff_top_centre = hi_c
    # r7: ermets midtlinje (sømringenes midtpunkter over mansjetten), for albuens plassering
    ring_c = []
    for o_ in bpy.data.objects:
        if o_.name.startswith('Sleeve stitch ' + ('Left' if side == 'l' else 'Right')):
            if o_.type == 'MESH':
                pts_ = [o_.matrix_world @ v.co for v in o_.data.vertices]
            else:
                pts_ = [o_.matrix_world @ p_.co.to_3d() for sp in o_.data.splines for p_ in (sp.bezier_points or sp.points)]
            ring_c.append(np.mean(np.array(pts_), 0))
    sleeve_line[side] = np.array(sorted(ring_c, key=lambda c_: -c_[2]) + [cuff_top_centre])
    cuff_low[side] = float(C[:, 2].min())
    _, SL = slit_of(bpy.data.objects[cf])
    sc_ = SL.mean(0)
    near_ring = C[np.abs((C - sc_) @ ax) < 0.008].mean(0)        # mansjettens midte i åpningens høyde
    d_ = (sc_ - near_ring) - ((sc_ - near_ring) @ ax) * ax
    slit_dir[side] = d_ / np.linalg.norm(d_)
    slit_centre[side] = sc_
report['wrist_targets'] = {k: v[0].round(4).tolist() for k, v in targets.items()}
report['cuff_axis'] = {k: v[1].round(3).tolist() for k, v in targets.items()}

# 3a. Armkjeden får ermets lengde. Figuren er høyere enn plagget i Liten er laget for; uten dette må
# albuen bøye ti centimeter ut av ermet.
activate(rig)
bones = rig.data.bones
arm_scale, elbow_pole = {}, {}
for side, (wrist, ax) in targets.items():
    sh = np.array(rig.matrix_world @ bones[f'upperarm_{side}'].head_local)
    L1 = (bones[f'lowerarm_{side}'].head_local - bones[f'upperarm_{side}'].head_local).length
    L2 = (bones[f'hand_{side}'].head_local - bones[f'lowerarm_{side}'].head_local).length
    d = float(np.linalg.norm(wrist - sh))
    # r7: albuen legges på ermets midtlinje. Armen strekkes (likt i over- og underarm) til punktet på
    # midtlinjen i overarmens avstand fra skulderen også ligger i underarmens avstand fra håndleddet.
    line = sleeve_line[side]
    seg = np.linalg.norm(np.diff(line, axis=0), axis=1)
    dense = np.concatenate([line[i] + np.outer(np.linspace(0, 1, 40, endpoint=False), line[i + 1] - line[i]) for i in range(len(seg))] + [line[-1:]])

    def on_line(a):
        r_ = np.linalg.norm(dense - sh, axis=1)
        j = int(np.argmax(r_ >= a)) if (r_ >= a).any() else len(dense) - 1
        return dense[j]
    lo_k, hi_k = d * ARM_SLACK / (L1 + L2), float(P.get('arm_max', 1.16)) + 0.04
    for _ in range(40):
        k_ = (lo_k + hi_k) / 2
        if np.linalg.norm(on_line(L1 * k_) - wrist) > L2 * k_:
            lo_k = k_
        else:
            hi_k = k_
    k_ = (lo_k + hi_k) / 2
    elbow = on_line(L1 * k_)
    sw = (wrist - sh) / d
    foot = sh + ((elbow - sh) @ sw) * sw
    off = elbow - foot
    arm_scale[side] = {'shoulder': sh.round(4).tolist(), 'upper_m': L1, 'lower_m': L2, 'distance_m': d,
                       'scale': max(k_, d * ARM_SLACK / (L1 + L2)), 'elbow_target': elbow.round(4).tolist(),
                       'elbow_offset_from_straight_cm': round(float(np.linalg.norm(off)) * 100, 2)}
    elbow_pole[side] = elbow + (off / np.linalg.norm(off) if np.linalg.norm(off) > 0.004 else np.array([0.0, 1.0, 0.0])) * 0.45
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
ARM_MAX = float(P.get('arm_max', 1.16))
assert all(1.0 <= v['scale'] <= ARM_MAX for v in arm_scale.values()), {k: v['scale'] for k, v in arm_scale.items()}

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
    p.location = Vector(elbow_pole[side])          # r7: polen peker mot albuen på ermets midtlinje
    empties += [t, p]
    c = rig.pose.bones[f'lowerarm_{side}'].constraints.new('IK')
    c.target, c.pole_target, c.chain_count, c.pole_angle = t, p, 2, math.radians(-90)
ANKLE_X = float(P.get('ankle_x', 0.096))
# r8f (prosjekteier 6. desember: «tyter føtter gjennom plagget nederst; skal ikke se sånn ut»): ankelen
# flyttes bakover, så hele foten får plass i nederdelen. Foten er 22,8 cm og rommet 32,6 cm, men ankelen
# sto 1 cm bak midten, så tærne nådde forbi forsiden og stoffet ble skjøvet 2,9 cm ut i to buler.
ANKLE_BACK = float(P.get('ankle_back', 0.040))
ball_pitch = {}
for side in 'lr':
    _b = rig.data.bones[f'ball_{side}']
    _d = _b.tail_local - _b.head_local
    ball_pitch[side] = math.atan2(_d.z, math.hypot(_d.x, _d.y))     # tærnes helling før beinet flyttes
for side, sx in (('l', 1), ('r', -1)):
    fb = rig.data.bones[f'foot_{side}']
    t = bpy.data.objects.new(f'ik_leg_{side}', None)
    coll.objects.link(t)
    t.location = Vector((sx * ANKLE_X, fb.head_local.y + ANKLE_BACK, fb.head_local.z))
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
# Føttene peker fram med litt utoverdreining. Når beina samles, dreier hele beinet om hofta, og uten
# dette peker tærne innover og føttene krysser hverandre.
from mathutils import Matrix, Quaternion  # noqa: E402
activate(rig)
bpy.ops.object.mode_set(mode='POSE')
TOE_OUT = math.radians(float(P.get('toe_out_deg', 7.0)))
foot_fix = {}
for side, sx in (('l', 1), ('r', -1)):
    fb = rig.data.bones[f'foot_{side}']
    d_ = np.array(fb.tail_local - fb.head_local)
    now = math.atan2(d_[0], -d_[1])                      # vinkel fra rett fram (-Y), positiv mot +X
    turn = sx * TOE_OUT - now
    pb = rig.pose.bones[f'foot_{side}']
    piv = Matrix.Translation(rig.matrix_world @ fb.head_local)
    Rz = Quaternion(Vector((0, 0, 1)), turn).to_matrix().to_4x4()
    pb.matrix = rig.matrix_world.inverted() @ piv @ Rz @ piv.inverted() @ rig.matrix_world @ pb.matrix.copy()
    bpy.context.view_layer.update()
    # r8f: foten står like flatt som før beinet ble flyttet (leggen heller litt mer bakover nå).
    bb = rig.pose.bones[f'ball_{side}']
    d_now = (bb.tail - bb.head).normalized()
    h_ = math.hypot(d_now.x, d_now.y)
    d_goal = Vector((d_now.x / h_ * math.cos(ball_pitch[side]), d_now.y / h_ * math.cos(ball_pitch[side]),
                     math.sin(ball_pitch[side])))
    Rp = d_now.rotation_difference(d_goal).to_matrix().to_4x4()
    pb.matrix = rig.matrix_world.inverted() @ piv @ Rp @ piv.inverted() @ rig.matrix_world @ pb.matrix.copy()
    bpy.context.view_layer.update()
    foot_fix[side] = {'toe_angle_before_deg': math.degrees(now), 'turned_deg': math.degrees(turn),
                      'levelled_deg': math.degrees(d_now.angle(d_goal))}
apply_pose_as_rest()
for side in 'lr':
    fb = rig.data.bones[f'foot_{side}']
    d_ = np.array(fb.tail_local - fb.head_local)
    foot_fix[side]['toe_angle_after_deg'] = math.degrees(math.atan2(d_[0], -d_[1]))
report['feet'] = foot_fix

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
    f = slit_dir[side]                       # mot tommelåpningen (forsiden av mansjetten)
    f = f - (f @ ax) * ax
    f /= np.linalg.norm(f)
    ang = math.atan2(float(np.cross(t1, f) @ ax), float(t1 @ f))
    # Tommelens akse skal gå midt i åpningen. Punktet der aksen er like langt fra håndens akse som
    # åpningens midte, dreies til åpningens retning (tommelen sitter litt til siden for håndens midtplan).
    sp_ = (slit_centre[side] - head) - ((slit_centre[side] - head) @ ax) * ax
    rho_s = float(np.linalg.norm(sp_))
    tp = [np.array(head) + np.array(q1 @ Vector(np.array(rig.matrix_world @ bones[f'{bn}_{side}'].head_local) - head))
          for bn in ('thumb_01', 'thumb_02', 'thumb_03')]
    for p_, q_ in zip(tp, tp[1:]):
        pp_ = [(x_ - head) - ((x_ - head) @ ax) * ax for x_ in (p_, q_)]
        r0_, r1_ = (float(np.linalg.norm(x_)) for x_ in pp_)
        if r0_ <= rho_s <= r1_:
            xp_ = pp_[0] + (pp_[1] - pp_[0]) * ((rho_s - r0_) / max(r1_ - r0_, 1e-9))
            ang = math.atan2(float(np.cross(xp_, sp_) @ ax), float(xp_ @ sp_))
            break
    ang += math.radians(THUMB_TWIST) * (1 if side == 'l' else -1)
    hand_fix[side] = {'align_deg': math.degrees(q1.angle), 'twist_deg': math.degrees(ang)}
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

# 3d. Mansjetten former seg etter hånden, og tommelåpningen utvides rundt tommelen.
CUFF_WIDE, CUFF_FLAT = float(P.get('cuff_wide', 1.40)), float(P.get('cuff_flat', 0.70))
THUMB_CLEAR = float(P.get('thumb_clear', 0.002))


def smoothstep(e0, e1, x):
    t_ = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t_ * t_ * (3 - 2 * t_)


def obj_points(obj):
    M_ = np.array(obj.matrix_world)
    if obj.type == 'MESH':
        L = np.array([v.co[:] for v in obj.data.vertices], dtype=float)
    else:
        L = []
        for sp in obj.data.splines:
            if sp.type == 'BEZIER':
                for p_ in sp.bezier_points:
                    L += [p_.handle_left[:], p_.co[:], p_.handle_right[:]]
            else:
                L += [p_.co[:3] for p_ in sp.points]
        L = np.array(L, dtype=float)
    return L @ M_[:3, :3].T + M_[:3, 3]


def set_obj_points(obj, W):
    M_ = np.linalg.inv(np.array(obj.matrix_world))
    L = W @ M_[:3, :3].T + M_[:3, 3]
    if obj.type == 'MESH':
        obj.data.vertices.foreach_set('co', L.astype(np.float32).ravel())
        obj.data.update()
        return
    i = 0
    for sp in obj.data.splines:
        if sp.type == 'BEZIER':
            for p_ in sp.bezier_points:
                p_.handle_left, p_.co, p_.handle_right = L[i], L[i + 1], L[i + 2]
                i += 3
        else:
            for p_ in sp.points:
                p_.co = (*L[i], p_.co[3])
                i += 1


def seg_dist(Pts, a_, b_):
    """Nærmeste punkt på linjestykket a–b for hvert punkt, og parameteren langs stykket."""
    ab = b_ - a_
    tt = np.clip(((Pts - a_) @ ab) / max(float(ab @ ab), 1e-12), 0, 1)
    return a_ + np.outer(tt, ab), tt


gi_h = {g.index: g.name for g in human.vertex_groups}
bn_h = {b.name for b in rig.data.bones}
dom_h = np.array([max(((gi_h[g.group], g.weight) for g in v.groups if gi_h[g.group] in bn_h), key=lambda x: x[1], default=('', 0))[0]
                  for v in me.vertices])
Vh = np.array([v.co[:] for v in me.vertices])
cuff_fit = {}
thumb_tubes = []
bones = rig.data.bones
for side, cf, edge_prefix in (('l', '03 | Left | badge arm cuff with thumb opening', 'Cuff edge Left'),
                              ('r', '03 | Right cuff with thumb opening', 'Cuff edge Right')):
    cuff = bpy.data.objects[cf]
    head, a, t = hand_frame(side)
    n_ = np.cross(a, t)
    C0 = obj_points(cuff)
    u0 = (C0 - head) @ a
    u_low, u_top = float(u0.max()), float(u0.min())
    lo_ = C0[u0 > u_low - 0.006].mean(0)
    hi_ = C0[u0 < u_top + 0.006].mean(0)
    girth_before = None

    def shaped(Pts):
        u = (Pts - head) @ a
        c_ = hi_ + np.outer((u - u_top) / (u_low - u_top), lo_ - hi_)
        rho = Pts - c_
        w = smoothstep(u_top + 0.006, u_top + 0.050, u)             # rund øverst, formet fra 5 cm under toppen
        ra, rb = rho @ t, rho @ n_
        return c_ + np.outer(rho @ a, a) + np.outer(ra * (1 + (CUFF_WIDE - 1) * w), t) + np.outer(rb * (1 + (CUFF_FLAT - 1) * w), n_)

    def girth(Pts):
        ring = Pts[np.abs(((Pts - head) @ a) - (u_low - 0.03)) < 0.004]
        cc = ring.mean(0)
        ang = np.arctan2((ring - cc) @ n_, (ring - cc) @ t)
        o = np.argsort(ang)
        q = ring[o] - np.outer((ring[o] - cc) @ a, a)
        return float(np.linalg.norm(np.diff(np.vstack([q, q[:1]]), axis=0), axis=1).sum())

    girth_before = girth(C0)
    moved = {}
    for o in bpy.data.objects:
        if o.name == cf or (o.name.startswith(edge_prefix) and o.type == 'CURVE'):
            if o.data.users > 1:
                o.data = o.data.copy()               # speilede deler deler data; formen er egen per side
            W0 = obj_points(o)
            W1 = shaped(W0)
            set_obj_points(o, W1)
            moved[o.name] = round(float(np.linalg.norm(W1 - W0, axis=1).max()) * 100, 2)
    C1 = obj_points(cuff)
    # tommelen: aksen gjennom tommelbeina og tykkelsen der den krysser mansjetten
    th = [np.array(rig.matrix_world @ bones[f'thumb_01_{side}'].head_local), np.array(rig.matrix_world @ bones[f'thumb_02_{side}'].head_local),
          np.array(rig.matrix_world @ bones[f'thumb_03_{side}'].head_local), np.array(rig.matrix_world @ bones[f'thumb_03_{side}'].tail_local)]
    rad = []
    for bn, (p_, q_) in zip((f'thumb_02_{side}', f'thumb_02_{side}', f'thumb_03_{side}'), zip(th, th[1:])):
        Pv = Vh[dom_h == bn]
        Q, _ = seg_dist(Pv, *((th[1], th[2]) if bn.startswith('thumb_02') else (th[2], th[3])))
        rad.append(float(np.percentile(np.linalg.norm(Pv - Q, axis=1), 75)))
    lp, SL = slit_of(cuff)
    S_ = SL.mean(0)

    def tube(Pts):
        """Avstand til tommelens akse, nærmeste punkt på aksen og tommelens radius der."""
        best = (np.full(len(Pts), np.inf), np.zeros_like(Pts), np.zeros(len(Pts)))
        for (p_, q_), r_ in zip(zip(th, th[1:]), rad):
            Q, _ = seg_dist(Pts, p_, q_)
            d_ = np.linalg.norm(Pts - Q, axis=1)
            better = d_ < best[0]
            best = (np.where(better, d_, best[0]), np.where(better[:, None], Q, best[1]), np.where(better, r_, best[2]))
        return best

    # Åpningen utvides rundt tommelen med en jevn forskyvning ut fra tommelens akse: avstanden d blir
    # (d^4 + R^4)^(1/4). Punkter langt unna står nesten stille, ingen flater brettes, og spalten blir en
    # rund åpning med spisse ender, som et knapphull rundt tommelen.
    local = np.linalg.norm(C1 - S_, axis=1) < 0.045
    d_, Q, r_ = tube(C1)
    R_ = r_ + THUMB_CLEAR
    ok_ = local & (d_ > 1e-6)
    C2 = C1.copy()
    C2[ok_] = Q[ok_] + (C1[ok_] - Q[ok_]) / d_[ok_, None] * ((d_[ok_] ** 4 + R_[ok_] ** 4) ** 0.25)[:, None]
    # Spaltens ender, utenfor tommelen, lukkes: kantpunktene der trekkes inn mot spaltens midtlinje.
    Bp = C1[lp]
    Lv = np.linalg.svd(Bp - S_, full_matrices=False)[2][0]                       # spaltens lengderetning
    Nv = slit_dir[side] - (slit_dir[side] @ Lv) * Lv
    Nv /= np.linalg.norm(Nv)
    Wv = np.cross(Lv, Nv)                                                        # på tvers av spalten, i stoffets plan
    d2_, _, r2_ = tube(C2[lp])
    close = smoothstep(1.10, 1.45, d2_ / (r2_ + THUMB_CLEAR))
    C2[lp] = C2[lp] - np.outer(((C2[lp] - S_) @ Wv) * close, Wv)
    set_obj_points(cuff, C2)
    push = ok_ & (d_ < R_)
    # hvor tommelens akse går i forhold til åpningens midte (for justering av wrist_in_cuff)
    off = min(((seg_dist(S_[None], p_, q_)[0][0] - S_) for p_, q_ in zip(th, th[1:])), key=lambda v_: float(np.linalg.norm(v_)))
    SL2 = np.array([cuff.matrix_world @ cuff.data.vertices[i].co for i in lp])
    cuff_fit[side] = {'cuff_parts_reshaped_max_cm': moved, 'girth_before_cm': round(girth_before * 100, 2), 'girth_after_cm': round(girth(C1) * 100, 2),
                      'thumb_radius_cm': [round(x * 100, 2) for x in rad], 'slit_centre': S_.round(4).tolist(),
                      'thumb_axis_to_slit_centre_cm': round(float(np.linalg.norm(off)) * 100, 2), 'thumb_axis_offset_along_hand_cm': round(float(off @ a) * 100, 2), 'thumb_axis_offset_across_slit_cm': round(float(off @ Wv) * 100, 2), 'thumb_axis_offset_depth_cm': round(float(off @ Nv) * 100, 2),
                      'slit_opened_points': int(push.sum()), 'slit_opened_max_cm': round(float(np.linalg.norm(C2 - C1, axis=1).max()) * 100, 2),
                      'slit_size_before_cm': (np.ptp(SL, axis=0) * 100).round(2).tolist(), 'slit_size_after_cm': (np.ptp(SL2, axis=0) * 100).round(2).tolist(),
                      'cuff_edge_below_wrist_cm': round(u_low * 100, 2)}
    cuff_low[side] = float(C2[:, 2].min())
    thumb_tubes.append((np.where(dom_h == f'thumb_01_{side}')[0], tube))
report['cuff_over_hand'] = cuff_fit
thumb_free = np.zeros(len(me.vertices), dtype=bool)        # tommelroten der mansjetten er flyttet unna
for idx_, tube_ in thumb_tubes:
    d_t, _, r_t = tube_(Vh[idx_])
    thumb_free[idx_[d_t < r_t]] = True
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()

# Hodets mål leses før tilpasningen. Hodet over haken erstattes av en eggform i trinn 4, så det tilpasses
# ikke plagget her; ellers skyves kjeven ned av kragen, og eggformen blir for lang.
_segs0 = {b.name for b in rig.data.bones}
_gi0 = {g.index: g.name for g in human.vertex_groups}
is_head = np.array([max(((_gi0[g.group], g.weight) for g in v.groups if _gi0[g.group] in _segs0), key=lambda x: x[1], default=('', 0))[0] == 'head'
                    for v in me.vertices])
Hd = np.array([v.co[:] for v in me.vertices])[is_head]
top = float(Hd[:, 2].max())
front = Hd[Hd[:, 1] < np.median(Hd[:, 1])]
chin = float(front[:, 2].min())                                  # laveste punkt foran: haken
hw = float(np.percentile(np.abs(Hd[Hd[:, 2] > chin + 0.06, 0]), 97))
skull = Hd[Hd[:, 2] > chin + 0.10]
y0, y1 = float(np.percentile(skull[:, 1], 2)), float(np.percentile(skull[:, 1], 98))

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
    W_ = [e.matrix_world @ v.co for v in m.vertices]
    GV += W_
    hidden_top = n.startswith('02 |')       # r7: ermets toppkammer ligger skjult inne i skulderkammeret
    GT += [tuple(i + off for i in t_.vertices) for t_ in m.loop_triangles
           if not (hidden_top and sum(W_[i].z for i in t_.vertices) / 3 > ARM_SEAM_Z + 0.005)]
    e.to_mesh_clear()
gtree = BVHTree.FromPolygons(GV, GT)
# Revisjon 7: armen ligger i ermet. Kroppens sidevegg under armen er utenfor ermet og skal ikke presse
# armen; armpunkter tilpasses derfor bare ermet, mansjetten og kroppens skulderkammer over ermesømmen
# (som dekker ermets topp). Før ble armen klemt flat mellom kroppens vegg og ermets innerside.
ARM_CONTAINER = {'02 | Left | badge arm quilted sleeve', '02 | Right quilted sleeve',
                 '03 | Left | badge arm cuff with thumb opening', '03 | Right cuff with thumb opening'}
AV, AT = [], []
for n in CONTAINER:
    o = bpy.data.objects[n]
    e = o.evaluated_get(dg)
    m = e.to_mesh()
    m.calc_loop_triangles()
    off = len(AV)
    W_ = [e.matrix_world @ v.co for v in m.vertices]
    AV += W_
    for t_ in m.loop_triangles:
        zc_ = sum(W_[i].z for i in t_.vertices) / 3
        if (n in ARM_CONTAINER and not (n.startswith('02 |') and zc_ > ARM_SEAM_Z + 0.005)) or \
                (n == '01 | continuous quilted body' and zc_ > ARM_SEAM_Z):
            AT.append(tuple(i + off for i in t_.vertices))
    e.to_mesh_clear()
atree = BVHTree.FromPolygons(AV, AT)
# hvert punkts bein (størst vekt) og beinets akse i hvilestilling
gi = {g.index: g.name for g in human.vertex_groups}
segs = {b.name: (np.array(b.head_local), np.array(b.tail_local)) for b in rig.data.bones}
vb = []
for v in me.vertices:
    best = max(((gi[g.group], g.weight) for g in v.groups if gi[g.group] in segs), key=lambda x: x[1], default=('pelvis', 1))
    vb.append(best[0])
# Revisjon 6: føttene holdes også innenfor plagget. I revisjon 5 stakk tærne 0,5 cm ut gjennom forsiden
# av nederdelen (tre lyse flekker per fot i viseren).
PAD = {'arm': 0.010, 'hand': 0.004, 'head': 0.008, 'neck': 0.012, 'leg': 0.018, 'foot': 0.012, 'torso': 0.022}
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
    # r7: bare oversiden og yttersiden av skulderen trenger plassen når armen løftes. Innersiden mot
    # armhulen ligger nå tett i ermet (ermet følger armen), og ekstra polstring der klemte armen.
    sgn = 1.0 if s == 'l' else -1.0
    upper = (((V_ - head_) @ np.array([sgn, 0.0, 1.0])) > -0.01) | (((V_ - head_) @ np.array([0.0, 1.0, 0.0])) > 0.01)   # også baksiden: armen løftes fram i grepene
    pad[near & upper] = 0.028
    pad[near & ~upper] = 0.012
# r7: øvre del av ryggen får mer plass. Når figuren bøyer seg fram i omvrengingen (bilde 49–157), strekkes
# ryggen, og ved bilde 90 stakk skulderbladet gjennom plagget.
_back = (reg == 'torso') & (V_[:, 1] > 0.02) & (V_[:, 2] > 1.30)
pad[_back] = np.maximum(pad[_back], 0.034)
# Siden av brystkassen under armen: kroppens side er presset inn under ermet (bygg_konstruksjon.py), og når
# armen går fram og ned (bilde 61–157) stakk siden gjennom. Samme ekstra plass der.
_flank = (reg == 'torso') & (np.abs(V_[:, 0]) > 0.090) & (V_[:, 2] > 1.25) & (V_[:, 2] < 1.60)
pad[_flank] = np.maximum(pad[_flank], 0.045)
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
        if reg[i] == 'head' or vb[i].startswith(('thumb_02', 'thumb_03')) or thumb_free[i] or (reg[i] == 'hand' and v[2] < cuff_low['l' if v[0] > 0 else 'r'] + 0.004):
            continue
        tree = atree if reg[i] in ('arm', 'hand') else gtree
        q, nrm, idx, dist = tree.find_nearest(Vector(v), 0.12)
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
# r7: siste, lokale runder uten glatting. Punkter som fortsatt ligger utenfor eller nærmere enn 3 mm
# (typisk i en innsnevret ermesøm) trekkes akkurat innenfor. Slik synes ikke figuren gjennom sømmene.
strict = 0
for it in range(4):
    V = np.array([v.co[:] for v in me.vertices])
    ab = Bt - A
    tt = np.clip(((V - A) * ab).sum(1) / np.maximum((ab * ab).sum(1), 1e-9), 0, 1)
    axis_pt = A + ab * tt[:, None]
    D = np.zeros_like(V)
    for i, v in enumerate(V):
        if reg[i] == 'head' or vb[i].startswith(('thumb_02', 'thumb_03')) or thumb_free[i] or (reg[i] == 'hand' and v[2] < cuff_low['l' if v[0] > 0 else 'r'] + 0.004):
            continue
        tree = atree if reg[i] in ('arm', 'hand') else gtree
        q, nrm, idx, dist = tree.find_nearest(Vector(v), 0.06)
        if q is None:
            continue
        q = np.array(q)
        out = q - axis_pt[i]
        L = np.linalg.norm(out)
        if L < 1e-6:
            continue
        out /= L
        # armens flater er grove (punktene ligger 4–6 cm fra hverandre); en flate over en innsnevret
        # ermesøm stikker ut selv om hjørnene er innenfor, så armen holdes 8 mm innenfor
        depth = (v - q) @ out + {'arm': 0.012, 'foot': 0.010}.get(reg[i], 0.003)   # tærne: samme grunn, grove flater
        if depth > 0:
            D[i] = -out * min(depth, 0.03)
    n_ = int((np.linalg.norm(D, axis=1) > 0).sum())
    strict += n_
    if not n_:
        break
    me.vertices.foreach_set('co', (V + D).astype(np.float32).ravel())
    moved_total += np.linalg.norm(D, axis=1)
report['fit_strict_points'] = strict


# r7: tærne. Foten er lengre enn rommet foran ankelen i nedre del (den stakk 1,8 cm ut foran plagget).
# Stoffet legger seg over tærne: kroppens flate skyves ut langs sin normal der en tå er nærmere enn
# 12 mm, med jevn avtrapping (σ 3,5 cm). Alle formnøkler får samme forskyvning (bæreform, som mansjetten).
def shift_with_keys(obj, D_world):
    Minv = np.linalg.inv(np.array(obj.matrix_world))[:3, :3]
    Dl = D_world @ Minv.T
    sk = obj.data.shape_keys
    if sk:
        for kb in sk.key_blocks:
            a_ = np.empty(len(kb.data) * 3, np.float32); kb.data.foreach_get('co', a_)
            kb.data.foreach_set('co', (a_.reshape(-1, 3) + Dl).astype(np.float32).ravel())
    a_ = np.empty(len(obj.data.vertices) * 3, np.float32); obj.data.vertices.foreach_get('co', a_)
    obj.data.vertices.foreach_set('co', (a_.reshape(-1, 3) + Dl).astype(np.float32).ravel())
    obj.data.update()


body_o = bpy.data.objects['01 | continuous quilted body']
_e = body_o.evaluated_get(bpy.context.evaluated_depsgraph_get()); _m = _e.to_mesh()
_m.calc_loop_triangles()
BW = np.array([(_e.matrix_world @ v.co)[:] for v in _m.vertices])
BN = np.array([(_e.matrix_world.to_3x3() @ v.normal).normalized()[:] for v in _m.vertices])
btree = BVHTree.FromPolygons([Vector(v) for v in BW], [t_.vertices[:] for t_ in _m.loop_triangles])
_e.to_mesh_clear()
Vf = np.array([v.co[:] for v in me.vertices])
toe_push = []
for i in np.nonzero(reg == 'foot')[0]:
    q, nrm, idx, dist = btree.find_nearest(Vector(Vf[i]), 0.08)
    if q is None:
        continue
    q, nrm = np.array(q), np.array(nrm)
    if nrm @ (q - np.array([0.0, 0.0, q[2]])) < 0:
        nrm = -nrm                                      # utover fra plaggets midtakse
    need = (Vf[i] - q) @ nrm + 0.012
    if need > 0:
        toe_push.append((q, nrm, need))
disp = np.zeros_like(BW)
if toe_push:
    Q_ = np.array([t_[0] for t_ in toe_push]); N_ = np.array([t_[1] for t_ in toe_push]); S_ = np.array([t_[2] for t_ in toe_push])
    for j in range(len(BW)):
        d2 = ((Q_ - BW[j]) ** 2).sum(1)
        w_ = np.exp(-d2 / (2 * 0.035 ** 2)) * S_
        k_ = int(w_.argmax())
        if w_[k_] > 1e-4:
            disp[j] = BN[j] * w_[k_] if BN[j] @ N_[k_] > 0 else N_[k_] * w_[k_]
    shift_with_keys(body_o, disp)
    kd_b = KDTree(len(BW))
    for j, v in enumerate(BW):
        kd_b.insert(v, j)
    kd_b.balance()
    for o_ in bpy.data.objects:
        if o_.type == 'MESH' and o_.name.startswith(('Body seam', 'Hem lining')):
            W_ = np.array([(o_.matrix_world @ v.co)[:] for v in o_.data.vertices])
            if not len(W_) or np.abs(W_[:, 2] - 0.384).min() > 0.2:
                continue
            nn = [kd_b.find(Vector(w)) for w in W_]
            Dd = np.array([disp[n_[1]] * max(0.0, 1 - n_[2] / 0.03) for n_ in nn])
            if np.abs(Dd).max() > 1e-6:
                shift_with_keys(o_, Dd)
report['toe_cover'] = {'toe_points': len(toe_push), 'max_push_cm': round(float(np.linalg.norm(disp, axis=1).max()) * 100, 2)}
report['ankle_back_m'] = ANKLE_BACK
if toe_push and P.get('allow_toe_cover') != '1':
    # r8f: stoffet skal ikke formes etter føttene. Får foten ikke plass, er det plasseringen som er feil.
    raise RuntimeError(f"Foten når stoffet i {len(toe_push)} punkter (inntil {report['toe_cover']['max_push_cm']} cm); øk ankle_back")

# r8f: baklommens innerbelegg («inner mouth facing», nesten svart) lå opptil 1,8 mm utenpå lommens ytterpanel
# i 79 punkter og sto som svarte prikker under lommeåpningen sett bakfra. Feilen følger med fra den
# fotobaserte studien. Belegget legges 0,8 mm innenfor panelet i hver formnøkkel for seg, langs panelets
# normal i den nøkkelen, så det også stemmer der nederdelen er brettet.
def _key_world(obj, kb):
    a_ = np.empty(len(kb.data) * 3, np.float32); kb.data.foreach_get('co', a_)
    M_ = np.array(obj.matrix_world)
    return a_.reshape(-1, 3).astype(np.float64) @ M_[:3, :3].T + M_[:3, 3]


_panel = bpy.data.objects['10 | rear pocket | unquilted outer panel']
_facing = bpy.data.objects['10 | rear pocket | inner mouth facing']
_panel.data.calc_loop_triangles()
_tris = [t_.vertices[:] for t_ in _panel.data.loop_triangles]
_pk, _fk = _panel.data.shape_keys.key_blocks, _facing.data.shape_keys.key_blocks
if [k.name for k in _pk] != [k.name for k in _fk]:
    raise RuntimeError('Baklommens panel og innerbelegg har ulike formnøkler')
FACING_IN = 0.0008
_Minv = np.linalg.inv(np.array(_facing.matrix_world))
_sign = None
facing_fix = {}
# Også flatenes og kantenes midtpunkter kontrolleres: der panelet krummer, kan en flate stikke ut selv om
# hjørnene ligger innenfor (en flekk på 2 × 4 mm sto igjen etter første forsøk med bare hjørnene).
_f_edges = np.array([e_.vertices[:] for e_ in _facing.data.edges])
_f_polys = [p_.vertices[:] for p_ in _facing.data.polygons]


def _inside(bt_, pts):
    hits_ = [bt_.find_nearest(Vector(v), 0.01) for v in pts]
    d_ = np.array([(np.array(v) - np.array(h[0])) @ np.array(h[1]) if h[0] is not None else np.nan for v, h in zip(pts, hits_)])
    n_ = np.array([np.array(h[1]) if h[0] is not None else np.zeros(3) for h in hits_])
    return d_, n_


for _kp, _kf in zip(_pk, _fk):
    _Pw, _Fw = _key_world(_panel, _kp), _key_world(_facing, _kf)
    _bt = BVHTree.FromPolygons([Vector(v) for v in _Pw], _tris)
    _moved = np.zeros(len(_Fw))
    for _round in range(6):
        _d, _N = _inside(_bt, _Fw)
        if _sign is None:                                   # Basis: de fleste punktene ligger riktig, altså innenfor
            _sign = 1.0 if np.nanmedian(_d) > 0 else -1.0   # _sign * avstand > 0 betyr innenfor panelet
        _need = np.where(np.isnan(_d), 0.0, np.maximum(FACING_IN - _sign * _d, 0.0))
        _mid = (_Fw[_f_edges[:, 0]] + _Fw[_f_edges[:, 1]]) / 2
        _dm, _ = _inside(_bt, _mid)
        _lack = np.where(np.isnan(_dm), 0.0, np.maximum(FACING_IN - _sign * _dm, 0.0))
        np.maximum.at(_need, _f_edges[:, 0], _lack)
        np.maximum.at(_need, _f_edges[:, 1], _lack)
        _cen = np.array([_Fw[list(pv)].mean(0) for pv in _f_polys])
        _dc, _ = _inside(_bt, _cen)
        for pv, lack_ in zip(_f_polys, np.where(np.isnan(_dc), 0.0, np.maximum(FACING_IN - _sign * _dc, 0.0))):
            if lack_ > 0:
                _need[list(pv)] = np.maximum(_need[list(pv)], lack_)
        if _need.max() < 1e-5:
            break
        _Fw = _Fw + _N * (_sign * _need)[:, None]
        _moved += _need
    if _moved.max() > 0:
        _loc = _Fw @ _Minv[:3, :3].T + _Minv[:3, 3]
        _kf.data.foreach_set('co', _loc.astype(np.float32).ravel())
    facing_fix[_kf.name] = [int((_moved > 0).sum()), round(float(_moved.max()) * 1000, 2), _round + 1]
_b0 = np.empty(len(_fk[0].data) * 3, np.float32); _fk[0].data.foreach_get('co', _b0)
_facing.data.vertices.foreach_set('co', _b0)
_facing.data.update()
report['rear_pocket_facing_inside'] = {'inside_mm': FACING_IN * 1000, 'inside_sign': _sign, 'moved_points_max_mm_and_rounds_per_key': facing_fix}
report['arm_seam_z'] = round(ARM_SEAM_Z, 4)
report['fit_moved_cm'] = {r: round(float(np.percentile(moved_total[reg == r], 99) * 100), 2) for r in PAD}
_Vw = np.array([v.co[:] for v in me.vertices])
report['fit_moved_where'] = {}
for r in PAD:
    m_ = reg == r
    if m_.sum() < 10:
        continue
    thr = np.percentile(moved_total[m_], 99)
    top_ = m_ & (moved_total >= thr) & (moved_total > 0.005)
    if top_.any():
        report['fit_moved_where'][r] = {'n': int(top_.sum()), 'mean_abs_x': round(float(np.abs(_Vw[top_, 0]).mean()), 3),
                                        'z_range': [round(float(_Vw[top_, 2].min()), 3), round(float(_Vw[top_, 2].max()), 3)],
                                        'bones': sorted({vb[i] for i in np.nonzero(top_)[0]})[:6]}

# 4. Ansiktsløst hode: hodet over haken tas ut og erstattes av en lukket, glatt eggform som følger
# hodebeinet. Slik står det ikke igjen spor av øyne, nese og munn.
# eggformen går 4,6 cm under haken, så halsens øvre kant ligger inne i den
c = np.array([0.0, (y0 + y1) / 2, (chin + top) / 2 - 0.020])
ax_ = np.array([hw, (y1 - y0) / 2, (top - chin) / 2 + 0.026])
bm = bmesh.new()
bm.from_mesh(me)
bm.verts.ensure_lookup_table()
dl = bm.verts.layers.deform.verify()
gone = [v for v in bm.verts if is_head[v.index] and v.co.z > chin + 0.012]
bmesh.ops.delete(bm, geom=gone, context='VERTS')
# Halsen fortsetter som en jevn stamme opp i eggformen. Kjeve og nakke som sto igjen over haken,
# trekkes inn til halsens radius, så det ikke står en krage av rester under hodet.
hb_ = bones['head']
axis_xy = np.array([hb_.head_local.x, hb_.head_local.y])
below = [v for v in bm.verts if chin - 0.07 < v.co.z < chin - 0.04]
R_NECK = float(np.median([np.hypot(v.co.x - axis_xy[0], v.co.y - axis_xy[1]) for v in below])) if below else 0.045
for v in bm.verts:
    if v.co.z > chin - 0.04:
        t_ = min(1.0, max(0.0, (v.co.z - (chin - 0.04)) / 0.03))
        t_ = t_ * t_ * (3 - 2 * t_)
        dxy = np.array([v.co.x, v.co.y]) - axis_xy
        r_ = float(np.hypot(*dxy))
        if r_ > R_NECK:
            k_ = 1 - t_ * (1 - R_NECK / r_)
            v.co.x, v.co.y = axis_xy[0] + dxy[0] * k_, axis_xy[1] + dxy[1] * k_
        if v.co.z > chin:
            v.co.z = chin
# Flatingen ved haken legger punkter oppå hverandre. Sammenfalte punkter slås sammen, og flater uten
# areal fjernes, så eksportens kontroll av flater uten areal består.
bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if v.co.z > chin - 0.05], dist=0.0003)
bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges[:])
bm.verts.ensure_lookup_table()
NU, NV = 32, 20
hg = human.vertex_groups['head'].index
ring = []
for j in range(NV + 1):
    ph = math.pi * j / NV                       # 0 = issen, pi = haken
    taper = 1 - 0.16 * max(0.0, -math.cos(ph)) ** 1.5   # litt smalere mot haken
    row = []
    for i in range(NU if 0 < j < NV else 1):
        th = 2 * math.pi * i / NU
        v = bm.verts.new((c[0] + ax_[0] * taper * math.sin(ph) * math.cos(th),
                          c[1] + ax_[1] * taper * math.sin(ph) * math.sin(th),
                          c[2] + ax_[2] * math.cos(ph)))
        v[dl][hg] = 1.0
        row.append(v)
    ring.append(row)
for j in range(NV):
    a_, b_ = ring[j], ring[j + 1]
    for i in range(NU):
        i2 = (i + 1) % NU
        if len(a_) == 1:
            bm.faces.new((a_[0], b_[i], b_[i2]))
        elif len(b_) == 1:
            bm.faces.new((a_[i], b_[0], a_[i2]))
        else:
            bm.faces.new((a_[i], b_[i], b_[i2], a_[i2]))
# Kragen står høyt foran. Den delen av eggformen som ligger nedenfor kragekanten, holdes innenfor kragen,
# slik en hake hviler på kragen. Delen over kragekanten er urørt.
EGG_PAD = 0.006
CV, CT = [], []
for n in ('01 | continuous quilted body', 'Neck inner facing', '06 | V zipper tape -1', '06 | V zipper tape 1', '06 | zipper teeth'):
    o = bpy.data.objects[n]
    e = o.evaluated_get(dg)
    m = e.to_mesh()
    m.calc_loop_triangles()
    off = len(CV)
    CV += [e.matrix_world @ v.co for v in m.vertices]
    CT += [tuple(i + off for i in t_.vertices) for t_ in m.loop_triangles]
    e.to_mesh_clear()
ctree = BVHTree.FromPolygons(CV, CT)
_cv = np.array(CV)
collar_top = float(_cv[(np.abs(_cv[:, 0]) < 0.05) & (_cv[:, 1] < 0), 2].max())     # kragekanten foran
rows = [r_ for r_ in ring if len(r_) == NU]
egg_moved = 0.0
for _ in range(4):
    D = {}
    for r_ in rows:
        for v in r_:
            if v.co.z > collar_top:
                continue
            q, nrm, idx, dist = ctree.find_nearest(v.co, 0.05)
            if q is None:
                continue
            out = np.array([q.x - c[0], q.y - c[1], 0.0])
            L = np.linalg.norm(out)
            if L < 1e-6:
                continue
            out /= L
            depth = float((np.array(v.co) - np.array(q)) @ out) + EGG_PAD
            if depth > 0:
                D[v] = -out * min(depth, 0.05)
    for j_, r_ in enumerate(rows):                      # jevn overgang rundt og nedover
        for i_, v in enumerate(r_):
            nb = [r_[(i_ - 1) % NU], r_[(i_ + 1) % NU]] + ([rows[j_ + 1][i_]] if j_ + 1 < len(rows) else [])
            d_ = D.get(v, np.zeros(3))
            dn = np.mean([D.get(n_, np.zeros(3)) for n_ in nb], axis=0)
            mv = d_ if np.linalg.norm(d_) >= np.linalg.norm(dn) else (d_ + dn) / 2
            if v.co.z > collar_top:
                continue
            v.co += Vector(mv)
            egg_moved = max(egg_moved, float(np.linalg.norm(mv)))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
bm.to_mesh(me)
bm.free()
me.update()
me.calc_loop_triangles()
zero_area = sum(t.area < 1e-14 for t in me.loop_triangles)
assert zero_area == 0, f'{zero_area} flater uten areal i mannekengen'
report['head'] = {'center': c.round(3).tolist(), 'axes': ax_.round(3).tolist(), 'chin_z': chin, 'top_z': top, 'neck_radius_m': R_NECK,
                  'removed_vertices': len(gone), 'egg_moved_inside_collar_max_cm': round(egg_moved * 100, 2), 'collar_top_z': collar_top}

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
