"""Fase B, bevegelse 2 (5. desember 2026, docs/reviews/2026-12-05-fase-b-oppjustert-gange): som revisjon 7, men
løftet i oppjustert er en parameter (delta_max=, standard 0,25 som i r7). Bevegelsesfilen for oppjustert med
gange bygges med delta_max=0.38, så nederkanten ender ca. 23 cm over sålene (storyboard godkjent av prosjekteier).
Revisjon 7: samme skript som revisjon 5, nye kildefiler (r7, ermet følger armen).
Identitetslåsen for merket er varianten «liten_konstruksjon_r7» (merket flyttet stivt med ermekammer 2).

Revisjon 5, trinn 4 (som revisjon 4; tommelen ligger i tommelåpningen og bøyes bare i ytterleddet): hender og kropp i modusskiftet, livsstramming og oppjustert på konstruksjonsstudien.

  Blender --background --factory-startup source/studies/techdown-parkas-liten-r8-omvrenging.blend \
    --python docs/reviews/2026-12-05-r8-vekter-glidelas-lommer/04_bygg_bevegelser.py -- DEST.blend RAPPORT.json

Samme bevegelser og tidslinje som revisjon 3 (bilde 1–273 langform → parkas, 273–345 parkas → jakke,
346–392 livsstramming, 400–520 oppjustert). Høydene som før var faste tall for den gamle grunnformen
(snorkanalen, gripehøyden og hvor langt opp oppjustert virker), leses nå fra grunnformen.
Identitetslåsen for merket var varianten «liten_konstruksjon» i revisjon 5; i revisjon 7 er den «liten_konstruksjon_r7».
"""
import json
import bmesh
import math
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector
from mathutils.kdtree import KDTree

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'scripts'))
from garment_state import snapshot, compare, identity_objects  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:]
DEST, REPORT = Path(ARGS[0]).resolve(), Path(ARGS[1]).resolve()
OPTS = dict(a.split('=', 1) for a in ARGS[2:])
SOURCE = ROOT / 'source/studies/techdown-parkas-liten-r8-omvrenging.blend'
if Path(bpy.data.filepath).resolve() != SOURCE.resolve():
    raise RuntimeError('Åpne techdown-parkas-liten-r8-omvrenging.blend før bygging')
if DEST.exists():
    raise RuntimeError(f'DEST finnes allerede: {DEST}')

scene = bpy.context.scene
scene.frame_set(1)
root = bpy.data.objects['Utekos TechDown - Havdyp']
product = list(bpy.data.collections['TechDown | product geometry'].objects)
body = bpy.data.objects['01 | continuous quilted body']
rig = bpy.data.objects['Mannekeng | skjelett']
report = {}
# r8e (prosjekteier 6. desember): «grå og smal sirkulær gjenstand» – kantringene på mansjettene i navy sømtråd
# mot den svarte mansjetten. Mansjetten har ingen slik kant; ringene tas ut.
_gone = [o for o in product if o.name.startswith('Cuff edge')]
report['removed_cuff_edges'] = sorted(o.name for o in _gone)
for _o in _gone:
    bpy.data.objects.remove(_o, do_unlink=True)      # data uten brukere forsvinner ved lagring
product = list(bpy.data.collections['TechDown | product geometry'].objects)
# r8e: borrelåsfliken bak på hetta er bare svart på selve borrelåsflaten (mot hetta). Utsiden har ytterstoffet.
_tab = bpy.data.objects['Hood rear adjustment tab']
_cloth = bpy.data.materials['Havdyp | reference-derived body cloth PBR']
if _cloth.name not in [m_.name for m_ in _tab.data.materials if m_]:
    _tab.data.materials.append(_cloth)
_ci = [m_.name if m_ else None for m_ in _tab.data.materials].index(_cloth.name)
_hood_c = np.mean([(_ob.matrix_world @ v.co)[:] for _ob in [bpy.data.objects['04 | hood outer shell']] for v in _ob.data.vertices], 0)
_M3 = _tab.matrix_world.to_3x3()
_score = []
for f_ in _tab.data.polygons:
    fc = np.array(_tab.matrix_world @ f_.center)
    nw = np.array((_M3 @ f_.normal).normalized())
    _score.append(float(nw @ (_hood_c - fc)))
_velcro = int(np.argmax(_score))
for i_, f_ in enumerate(_tab.data.polygons):
    if i_ != _velcro:
        f_.material_index = _ci
report['hood_tab_velcro_face'] = _velcro

def _seam_z(name):
    o = bpy.data.objects[name]
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    m = e.to_mesh()
    z = float(np.mean([(e.matrix_world @ v.co).z for v in m.vertices]))
    e.to_mesh_clear()
    return z


# livkanalen (skjøtene 0.851/0.858 og sidesnoren): midt mellom kanalens to sømmer
Z_CH = round((_seam_z('Lower section joining seam 0.851') + _seam_z('Lower section joining seam 0.858')) / 2, 4)
Z_TOP = Z_CH + 0.60    # r8: over dette er overdelen urørt. 60 cm (før 44,9) fordeler sammenpressingen over posen, så glidelåsen ikke knuses
report['channel_z'], report['oppjustert_top_z'] = Z_CH, Z_TOP
DELTA_MAX = float(OPTS.get('delta_max', 0.25))    # kanalen løftes fra låret til livet
# Fase B: gange etter oppjustert (gange=1). Fire skritt på STEP_LEN, STEP_FRAMES bilder per skritt.
WALK = OPTS.get('gange', '0') == '1'
STEP_LEN = float(OPTS.get('skritt', 0.45))
STEP_FRAMES = int(OPTS.get('skrittbilder', 15))
WALK_START = 521                      # etter slippet (bilde 516–520)
WALK_FIRST_SWING = WALK_START + 12    # vekten flyttes over på høyre fot først
WALK_STEPS = 4
GAIT_X = float(OPTS.get('sporbredde', 0.05))   # føttenes avstand fra midten i gange (vanlig gange: ca. 10 cm mellom føttene)
WALK_END = WALK_FIRST_SWING + WALK_STEPS * STEP_FRAMES + 18 if WALK else 520
FOLD_SHARE = 0.50   # r8: andel av overskuddet som går i posen over snoren (før 0,65; prosjekteier: posen er for høy og bred)
RHO = 0.012         # bøyeradius i posens bunn (r8: før 0,02)
NKEYS = 8
LIFT = [f'Oppjustert | løft {k:02d}/{NKEYS:02d}' for k in range(1, NKEYS + 1)]
CINCH = 'Oppjustert | snor'
WAIST = 'Liv | snor'
WAIST_FRAMES = (346, 358, 378, 399)   # start, hånden har snoren, stram, slutt
ARM_PREFIX = ('02 |', '03 |', 'Sleeve stitch', 'Cuff edge', '07 |', 'Badge', 'Upper-arm')
SKIP_PREFIX = ('04 |', 'Hood', 'Zipper slider', 'Rubber zipper pull', 'Orange zipper pull cord', 'Zipper pull')


def keys_of(obj):
    sk = getattr(obj.data, 'shape_keys', None)
    return sk.key_blocks if sk else {}


def read(obj, key):
    M = np.array(obj.matrix_world)
    if obj.type == 'MESH':
        a = np.empty(len(key.data) * 3, dtype=np.float32)
        key.data.foreach_get('co', a)
        P = a.reshape(-1, 3).astype(float)
    else:
        pts = []
        for d in key.data:
            pts += [d.handle_left[:], d.co[:], d.handle_right[:]] if hasattr(d, 'handle_left') else [d.co[:3]]
        P = np.array(pts, dtype=float)
    return P @ M[:3, :3].T + M[:3, 3]


def write(obj, key, W):
    M = np.linalg.inv(np.array(obj.matrix_world))
    L = W @ M[:3, :3].T + M[:3, 3]
    if obj.type == 'MESH':
        key.data.foreach_set('co', L.astype(np.float32).ravel())
        return
    i = 0
    for d in key.data:
        if hasattr(d, 'handle_left'):
            d.handle_left, d.co, d.handle_right = L[i], L[i + 1], L[i + 2]
            i += 3
        else:
            d.co = L[i]
            i += 1


def smooth1(a, n):
    pad = n // 2
    b = np.pad(a, [(0, 0)] * (a.ndim - 1) + [(pad, pad)], mode='edge')
    k = np.ones(n) / n
    return np.apply_along_axis(lambda v: np.convolve(v, k, mode='valid'), -1, b)[..., :a.shape[-1]]


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


before = snapshot()
B0 = read(body, keys_of(body)[0])

# ------------------------------------------------------------- stoffets kolonner
NT, DZ = 128, 0.002
ZG = np.arange(0.20, 1.76 + DZ / 2, DZ)
TH0, DTH = -math.pi, 2 * math.pi / 128


def theta(P):
    return np.arctan2(P[:, 0], -P[:, 1])


def grid_from(P, values):
    th, z = theta(P), P[:, 2]
    j = np.floor((th - TH0) / DTH).astype(int) % NT
    G = np.full((NT, len(ZG)), np.nan)
    for c in range(NT):
        s = j == c
        if s.sum() < 4:
            continue
        zz, vv = z[s], values[s]
        q = np.round(zz / 0.0005).astype(int)
        uq, inv = np.unique(q, return_inverse=True)
        G[c] = np.interp(ZG, np.bincount(inv, zz) / np.bincount(inv), np.bincount(inv, vv) / np.bincount(inv))
    good = np.where(~np.isnan(G[:, 0]))[0]
    for c in np.where(np.isnan(G[:, 0]))[0]:
        G[c] = G[good[np.argmin(np.abs(((good - c + NT // 2) % NT) - NT // 2))]]
    return G


def interp(G, th, z):
    u = (th - TH0) / DTH - 0.5
    j0 = np.floor(u).astype(int)
    w = u - j0
    j0 %= NT
    j1 = (j0 + 1) % NT
    v = np.clip((z - ZG[0]) / DZ, 0, len(ZG) - 1.000001)
    i0 = np.floor(v).astype(int)
    wv = v - i0
    g = lambda j: G[j, i0] * (1 - wv) + G[j, i0 + 1] * wv  # noqa: E731
    return g(j0) * (1 - w) + g(j1) * w


r_act = grid_from(B0, np.hypot(B0[:, 0], B0[:, 1]))
r_s = smooth1(r_act, 51)
r_s = (np.roll(r_s, 1, 0) + r_s + np.roll(r_s, -1, 0)) / 3
dr_s = np.gradient(r_s, DZ, axis=1)
Mg = np.concatenate([np.zeros((NT, 1)), np.cumsum(np.sqrt(1 + dr_s[:, 1:] ** 2) * DZ, axis=1)], 1)
lower = (B0[:, 2] > 0.3) & (B0[:, 2] < 1.3)
B_MAX = float(np.percentile(-(np.hypot(B0[lower, 0], B0[lower, 1]) - interp(r_s, theta(B0[lower]), B0[lower, 2])), 99.5))
GAP = 0.006 + 0.5 * B_MAX      # r8: posen står mindre ut (før 0,006 + B_MAX)
report['grid'] = {'bulge_max': B_MAX, 'gap': GAP}


def oj_points(P, delta):
    """Oppjustert form for punkter på stoffet ved løft delta. Returnerer posisjoner og rammevinkel."""
    th, z = theta(P), P[:, 2]
    r = np.hypot(P[:, 0], P[:, 1])
    rs = interp(r_s, th, z)
    dr = r - rs
    m = interp(Mg, th, z)
    m_ch = interp(Mg, th, np.full(len(P), Z_CH))
    m_top = interp(Mg, th, np.full(len(P), Z_TOP))
    u = m - m_ch
    L0 = m_top - m_ch
    Q = P.copy()
    ang = np.zeros(len(P))
    low = u < 0
    Q[low, 2] += delta
    up = (u >= 0) & (u < L0)
    if delta <= 0 or not up.any():
        return Q, ang
    F = FOLD_SHARE * delta
    rho = min(RHO, F / math.pi)
    # posen henger litt dypere foran og bak enn på sidene, der hendene holder
    b = np.maximum(0.0, (F - math.pi * rho) / 2) * (1 + 0.25 * np.cos(2 * th[up]))
    zc = Z_CH + delta
    rc = interp(r_s, th[up], np.full(up.sum(), Z_CH))
    uu, d_ = u[up], dr[up]
    R = np.empty(up.sum())
    Z = np.empty(up.sum())
    A = np.zeros(up.sum())
    a_seg = uu <= b
    R[a_seg] = rc[a_seg] + GAP * smoothstep(0, np.maximum(b[a_seg], 1e-6), uu[a_seg])
    Z[a_seg] = zc - uu[a_seg]
    A[a_seg] = math.pi
    t_seg = (uu > b) & (uu <= b + math.pi * rho)
    phi = (uu[t_seg] - b[t_seg]) / max(rho, 1e-6)
    cx = rc[t_seg] + GAP + rho
    R[t_seg] = cx - rho * np.cos(phi)
    Z[t_seg] = zc - b[t_seg] - rho * np.sin(phi)
    A[t_seg] = math.pi - phi
    rest = uu > b + math.pi * rho
    br = b[rest]
    v = uu[rest] - (br + math.pi * rho)
    ratio = (L0[up][rest] - delta) / np.maximum(L0[up][rest] - (2 * br + math.pi * rho), 1e-6)
    Z[rest] = zc - br + np.minimum(v, br) + np.maximum(0, v - br) * ratio
    r_up = interp(r_s, th[up][rest], z[up][rest])
    # ytre side av posen: myk utbuling som skrår inn mot overkroppen
    profile = 1 - smoothstep(0.3 * br, br + 0.10, v)
    R[rest] = r_up + (rc[rest] - r_up + GAP + 2 * rho) * profile
    # utbulingene følger stoffets retning: segment A peker ned (vendt stoff), ellers opp
    N_r = np.cos(A)
    N_z = -np.sin(A)
    tt = th[up]
    Rf = R + d_ * N_r
    Zf = Z + d_ * N_z
    Q[up, 0] = Rf * np.sin(tt)
    Q[up, 1] = -Rf * np.cos(tt)
    Q[up, 2] = Zf
    ang[up] = A
    return Q, ang


# Kroppen som hindring: mannekengens ytterste radius per vinkel og høyde (uten armer og hender).
from mathutils.bvhtree import BVHTree  # noqa: E402
C_MIN = 0.007
_fig = bpy.data.objects['Mannekeng']
_bn = {b.name for b in rig.data.bones}
_gi = {g.index: g.name for g in _fig.vertex_groups}
_core = []
_torso = []
for v in _fig.data.vertices:
    ws = [(_gi[g.group], g.weight) for g in v.groups if _gi[g.group] in _bn]
    dom = max(ws, key=lambda x: x[1])[0] if ws else 'pelvis'
    _core.append(not any(k in dom for k in ('arm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky')))
    _torso.append(_core[-1] and 'clavicle' not in dom)
_fe = _fig.evaluated_get(bpy.context.evaluated_depsgraph_get())
_fm = _fe.to_mesh()
_fm.calc_loop_triangles()
_fv = [_fe.matrix_world @ v.co for v in _fm.vertices]
_btree = BVHTree.FromPolygons(_fv, [tuple(t.vertices) for t in _fm.loop_triangles if all(_core[i] for i in t.vertices)])
_fe.to_mesh_clear()
ZB = np.arange(ZG[0], ZG[-1] + 0.005, 0.01)
rb = np.zeros((NT, len(ZB)))
for j in range(NT):
    th_ = TH0 + (j + 0.5) * DTH
    d_ = Vector((-math.sin(th_), math.cos(th_), 0.0))
    for i, z_ in enumerate(ZB):
        hit = _btree.ray_cast(Vector((0.8 * math.sin(th_), -0.8 * math.cos(th_), z_)), d_, 0.8)
        if hit[0] is not None:
            rb[j, i] = 0.8 - hit[3]
# Ved skulder og armhule går strålene gjennom der kroppen grenser mot armen; kroppens egne punkter tas med.
_cv = np.array([_fv[i][:] for i in range(len(_fv)) if _torso[i]])
_cj = np.floor((np.arctan2(_cv[:, 0], -_cv[:, 1]) - TH0) / DTH).astype(int) % NT
_ci = np.round((_cv[:, 2] - ZB[0]) / 0.01).astype(int)
_ok = (_ci >= 0) & (_ci < len(ZB))
np.maximum.at(rb, (_cj[_ok], _ci[_ok]), np.hypot(_cv[_ok, 0], _cv[_ok, 1]))
rb = np.max(np.stack([np.roll(rb, k, 0) for k in (-1, 0, 1)]), 0)
rb = np.maximum(rb, np.maximum(np.roll(rb, 1, 1), np.roll(rb, -1, 1)))
r_body = np.stack([np.interp(ZG, ZB, row) for row in rb])


def clear_body(Q, rigid=False):
    """Hold punkter utenfor kroppen (C_MIN). Stive deler flyttes samlet."""
    th, z = theta(Q), Q[:, 2]
    r = np.hypot(Q[:, 0], Q[:, 1])
    rbq = interp(r_body, th, z)
    lack = np.where((rbq > 0) & (z > ZG[0]) & (z < ZG[-1]), np.maximum(rbq + C_MIN - r, 0.0), 0.0)
    if not (lack > 0).any():
        return Q, 0.0
    Q = Q.copy()
    if rigid:
        c = Q.mean(0)
        t = math.atan2(c[0], -c[1])
        Q[:, 0] += lack.max() * math.sin(t)
        Q[:, 1] -= lack.max() * math.cos(t)
    else:
        k = (r + lack) / np.maximum(r, 1e-9)
        Q[:, 0] *= k
        Q[:, 1] *= k
    return Q, float(lack.max())


# Andre deler følger nærmeste stoffpunkt; forskyvningen dreies med stoffet.
_kd = KDTree(len(B0))
for _i, _v in enumerate(B0):
    _kd.insert(_v, _i)
_kd.balance()
_cache = {}


def body_state(delta):
    if delta not in _cache:
        _cache.clear()
        _cache[delta] = oj_points(B0, delta)
    return _cache[delta]


K_ATTACH = 6        # r8b: smådeler følger et vektet snitt av 6 stoffpunkter, ikke ett (tennene spredte seg i løftet)
_nn_cache = {}


def _neighbours(P):
    key = (P.shape, hash(np.ascontiguousarray(P).tobytes()))
    if key not in _nn_cache:
        nn = [_kd.find_n(v, K_ATTACH) for v in P]
        idx = np.array([[n[1] for n in row] for row in nn])
        dist = np.array([[n[2] for n in row] for row in nn])
        w = 1.0 / (dist + 0.003) ** 2
        _nn_cache[key] = (idx, w / w.sum(1, keepdims=True))
    return _nn_cache[key]


def _carry(P, idx, Qb, ab):
    th, th2 = theta(B0[idx]), theta(Qb[idx])
    er = np.stack([np.sin(th), -np.cos(th), np.zeros(len(th))], 1)
    et = np.stack([np.cos(th), np.sin(th), np.zeros(len(th))], 1)
    er2 = np.stack([np.sin(th2), -np.cos(th2), np.zeros(len(th2))], 1)
    et2 = np.stack([np.cos(th2), np.sin(th2), np.zeros(len(th2))], 1)
    d = P - B0[idx]
    ar, at, az = (d * er).sum(1), (d * et).sum(1), d[:, 2]
    a = ab[idx]
    nr = ar * np.cos(a) + az * np.sin(a)
    nz = -ar * np.sin(a) + az * np.cos(a)
    return Qb[idx] + nr[:, None] * er2 + at[:, None] * et2 + nz[:, None] * np.array([0, 0, 1.0])


def attach(P, delta):
    Qb, ab = body_state(delta)
    idx, w = _neighbours(P)
    k = idx.shape[1]
    out = _carry(np.repeat(P, k, 0), idx.ravel(), Qb, ab).reshape(len(P), k, 3)
    return (out * w[..., None]).sum(1)


def small_rigid(obj, P):
    span = np.linalg.norm(P.max(0) - P.min(0)) if len(P) else 0
    return obj.type == 'MESH' and span < 0.08


CHANNEL = {'Side hem drawcord', 'Side drawcord toggle', 'Lower section joining seam 0.851',
           'Lower section joining seam 0.858', 'Body seam 0.855'}


def map_object(obj, P, delta):
    if obj == body:
        return oj_points(P, delta)[0]
    if obj.name in CHANNEL:
        # kanalen med snor og lås følger nederdelen som én stiv del
        return P + np.array([0, 0, delta])
    if small_rigid(obj, P):
        c = P.mean(0)
        return P + (attach(c[None], delta)[0] - c)
    if obj.type == 'CURVE' and len(obj.data.splines) and all(
            s.type != 'BEZIER' and len(s.points) == 2 for s in obj.data.splines):
        out = []
        for i in range(0, len(P), 2):
            c = P[i:i + 2].mean(0)
            out.append(P[i:i + 2] + (attach(c[None], delta)[0] - c))
        return np.concatenate(out)
    return attach(P, delta)


# ------------------------------------------------------------- nye nøkler
def base_points(obj):
    if keys_of(obj):
        return read(obj, keys_of(obj)[0])
    if obj.type == 'MESH':
        a = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
        obj.data.vertices.foreach_get('co', a)
        P = a.reshape(-1, 3).astype(float)
    else:
        pts = []
        for s in obj.data.splines:
            if s.type == 'BEZIER':
                for p in s.bezier_points:
                    pts += [p.handle_left[:], p.co[:], p.handle_right[:]]
            else:
                pts += [p.co[:3] for p in s.points]
        P = np.array(pts, dtype=float)
    M = np.array(obj.matrix_world)
    return P @ M[:3, :3].T + M[:3, 3]


def add_driver(key, prop, expr):
    d = key.driver_add('value').driver
    d.type = 'SCRIPTED'
    v = d.variables.new()
    v.name, v.type = 'q', 'SINGLE_PROP'
    v.targets[0].id_type, v.targets[0].id, v.targets[0].data_path = 'OBJECT', root, f'["{prop}"]'
    d.expression = expr


root['Oppjustert | løft'] = 0.0
root['Oppjustert | snor'] = 0.0
targets = [o for o in product if o.type in {'MESH', 'CURVE'} and not o.name.startswith(ARM_PREFIX + SKIP_PREFIX)]
written = {}
pushed_out = {}
deltas = [DELTA_MAX * k / NKEYS for k in range(1, NKEYS + 1)]
# Stoffet over tærne (trinn 02 skyver det ut i langform) skal ikke følge med opp når nederkanten løftes:
# da står det som to buler over føttene. Forskyvningen leses fra delene før trinn 02 og fjernes i løftet.
_deler = ROOT / 'source/studies/techdown-parkas-liten-r8-deler.blend'
_names = [o.name for o in targets if o.type == 'MESH' and o.name.startswith(('01 | continuous quilted body', 'Body seam', 'Hem lining'))]   # delene trinn 02 skyver over tærne
with bpy.data.libraries.load(str(_deler), link=False) as (_src, _dst):
    _dst.objects = [n for n in _names if n in _src.objects]
toe_cover = {}
for _o in _dst.objects:
    if _o is None:
        continue
    _n = _o.name.rsplit('.', 1)[0] if _o.name not in _names else _o.name
    _src_obj = bpy.data.objects.get(_n)
    if _src_obj is not None and len(_o.data.vertices) == len(_src_obj.data.vertices):
        _W = np.array([(_o.matrix_world @ v.co)[:] for v in _o.data.vertices])
        _D = base_points(_src_obj) - _W
        _D[(_W[:, 2] > 0.60) | (np.linalg.norm(_D, axis=1) < 0.0005)] = 0.0
        if 0.001 < np.abs(_D).max() < 0.035:
            toe_cover[_n] = _D
    _me = _o.data
    bpy.data.objects.remove(_o, do_unlink=True)
    if _me.users == 0:
        bpy.data.meshes.remove(_me)
report['toe_cover_removed_in_lift_cm'] = {n: round(float(np.linalg.norm(D, axis=1).max()) * 100, 2) for n, D in toe_cover.items()}
for obj in targets:
    P0 = base_points(obj)
    if P0[:, 2].min() > Z_TOP + 0.02:
        continue
    _Dt = toe_cover.get(obj.name)
    states = [map_object(obj, P0 if _Dt is None else P0 - _Dt * min(1.0, k / 2.0), d) for k, d in enumerate(deltas, start=1)]
    if max(np.max(np.abs(s - P0)) for s in states) < 1e-7:
        continue
    cleared = [clear_body(s, rigid=small_rigid(obj, P0)) for s in states]
    states = [c[0] for c in cleared]
    pushed_out[obj.name] = max(pushed_out.get(obj.name, 0.0), max(c[1] for c in cleared))
    if not keys_of(obj):
        obj.shape_key_add(name='Basis', from_mix=False)
    for k, (name, Q) in enumerate(zip(LIFT, states), start=1):
        key = obj.shape_key_add(name=name, from_mix=False)
        write(obj, key, Q)
        add_driver(key, 'Oppjustert | løft', f'max(0.0, 1.0-abs(q*{NKEYS}-{k}))')
    written[obj.name] = len(states)
report['lift_objects'] = len(written)
root[WAIST] = 0.0

# ------------------------------------------------------------- snorstramming i livet
CINCH_SCALE = 0.88
Qb_max, _ = body_state(DELTA_MAX)
m_body = interp(Mg, theta(B0), B0[:, 2]) - interp(Mg, theta(B0), np.full(len(B0), Z_CH))
F_ = FOLD_SHARE * DELTA_MAX
b_ = max(0.0, (F_ - math.pi * min(RHO, F_ / math.pi)) / 2)


def cinch_weight(u):
    # kanalen og stoffet like under, og posens indre side (segment A), strammes
    return np.where(u < 0, smoothstep(-0.08, 0.0, u), 1 - smoothstep(0.0, b_ + 0.01, u))


waist_in = {}
for obj in [o for o in targets if o.name in written]:
    P0 = base_points(obj)
    Q = clear_body(map_object(obj, P0, DELTA_MAX), rigid=small_rigid(obj, base_points(obj)))[0]
    idx = np.array([_kd.find(v)[1] for v in P0])
    w = cinch_weight(m_body[idx])
    if small_rigid(obj, P0):
        w[:] = w.mean()
    th = theta(Q)
    scale = 1 - (1 - CINCH_SCALE) * w - 0.03 * w * (0.5 + 0.5 * np.cos(14 * th))
    C = Q.copy()
    C[:, :2] *= scale[:, None]
    # snoren strammer inn til kroppen, ikke gjennom den
    C, lack = clear_body(C, rigid=small_rigid(obj, P0))
    pushed_out[obj.name] = max(pushed_out.get(obj.name, 0.0), lack)
    key = obj.shape_key_add(name=CINCH, from_mix=False)
    write(obj, key, P0 + (C - Q))
    add_driver(key, 'Oppjustert | snor', 'q')
    # Livet i langform: samme snor og samme stoff, uten løft. Egen nøkkel, fordi kroppen er bredere
    # ved hoften enn ved livet, så stoffet kan strammes mindre her.
    th0 = theta(P0)
    scale0 = 1 - (1 - CINCH_SCALE) * w - 0.03 * w * (0.5 + 0.5 * np.cos(14 * th0))
    C0 = P0.copy()
    C0[:, :2] *= scale0[:, None]
    C0, lack0 = clear_body(C0, rigid=small_rigid(obj, P0))
    waist_in[obj.name] = float(np.max(np.hypot(P0[:, 0], P0[:, 1]) - np.hypot(C0[:, 0], C0[:, 1])))
    key = obj.shape_key_add(name=WAIST, from_mix=False)
    write(obj, key, C0)
    add_driver(key, WAIST, 'q')
report['pushed_out_of_body_max_cm'] = {k: round(v * 100, 2) for k, v in pushed_out.items() if v > 0}
report['waist_tighten_max_cm'] = round(max(waist_in.values()) * 100, 2)

# ------------------------------------------------------------- tidslinje for plagget
scene.frame_end = WALK_END
scene['oppjustert_figur'] = True     # eksporten tar da med bilde 1–520, mannekengen og skjelettet
act = root.animation_data.action
# Oppjustert starter fra langform: omvrengingens løft og snor holdes på 1 til bilde 399
# og nullstilles i 400. Kurvene er flate mellom 273 og 399, så bilde 1–345 er uendret.
for prop in ('P3b | innvendig løft', 'P3b | snorstramming'):
    root[prop] = 1.0
    root.keyframe_insert(data_path=f'["{prop}"]', frame=345)
    root[prop] = 0.0
    root.keyframe_insert(data_path=f'["{prop}"]', frame=346)
# Jakkebrettet er styrt av bildenummeret og gjelder til bilde 345. Fra 346 er plagget i langform.
# Det skjer nå i bilde 303–323, mens fronten er åpen (før 273–345 med lukket front), så hendene kan
# åpne glidelåsene, dra kanten opp og lukke igjen innenfor de samme 72 bildene.
JACKET_START, JACKET_STEP = 303, 5
for f_, v_ in ((273, 0.0), (281, 0.0), (297, 1.0), (327, 1.0), (339, 0.0), (345, 0.0)):
    root['P3b | glidelås åpning'] = v_
    root.keyframe_insert(data_path='["P3b | glidelås åpning"]', frame=f_)
root['P3b | glidelås åpning'] = 0.0
jacket_drivers = 0
for o in product:
    sk = getattr(o.data, 'shape_keys', None)
    if not sk or not sk.animation_data:
        continue
    for fc in sk.animation_data.drivers:
        if 'Liten | jakkebrett' in fc.data_path:
            i_ = int(fc.data_path.split('jakkebrett ')[1][0])
            f_ = JACKET_START + JACKET_STEP * i_
            hold = f'min(frame, {f_})' if i_ == 4 else 'frame'      # siste nøkkel holder jakkelengden til 345
            fc.driver.expression = f'max(0, 1-abs(({hold}-{f_})/{JACKET_STEP})) if frame <= 345 else 0.0'
            jacket_drivers += 1
report['jacket_drivers_limited_to_345'] = jacket_drivers
report['jacket_fold_frames'] = [JACKET_START + JACKET_STEP * i for i in range(1, 5)]
# Glidelåsene står stille mens hendene løftes til hempene (bilde 1–13).
root['P3b | glidelås åpning'] = 0.0
root.keyframe_insert(data_path='["P3b | glidelås åpning"]', frame=13)
W0, W1, W2, W3 = WAIST_FRAMES
for prop, keys in (('Oppjustert | løft', [(400, 0), (416, 0), (452, 1), (505, 1), (520, 1)]),
                   ('Oppjustert | snor', [(400, 0), (460, 0), (488, 1), (520, 1)]),
                   (WAIST, [(1, 0), (W0, 0), (W1, 0), (W2, 1), (W3, 1), (400, 0), (520, 0)])):
    for f, v in keys:
        root[prop] = float(v)
        root.keyframe_insert(data_path=f'["{prop}"]', frame=f)
root['Oppjustert | løft'] = 0.0
root['Oppjustert | snor'] = 0.0
root[WAIST] = 0.0
report['action'] = act.name if act else None
# Nye animasjonskurver i en eksisterende handling evalueres ikke av frame_set før objektet merkes
# for ny evaluering (Blender 5.2, prøvd i bakgrunnsmodus). Uten dette ville samplingen under mangle løftet.
root.update_tag(refresh={'OBJECT', 'DATA', 'TIME'})
bpy.context.view_layer.update()
scene.frame_set(435)
assert 0.0 < root['Oppjustert | løft'] < 1.0, 'løftet evalueres ikke'
scene.frame_set((W1 + W2) // 2)
assert 0.0 < root[WAIST] < 1.0, 'livsstrammingen evalueres ikke'
# bilde 346 er langform: samme stoff som i bilde 1
_dg = bpy.context.evaluated_depsgraph_get()


def _body_now():
    e = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    m_ = e.to_mesh()
    A = np.array([e.matrix_world @ v.co for v in m_.vertices])
    e.to_mesh_clear()
    return A


scene.frame_set(1)
_b1 = _body_now()
scene.frame_set(W0)
report['frame_346_vs_frame_1_max_m'] = float(np.abs(_body_now() - _b1).max())
assert report['frame_346_vs_frame_1_max_m'] < 1e-6, 'bilde 346 er ikke langform'
_hood = bpy.data.objects['04 | hood outer shell']
_hp = np.array([_hood.matrix_world @ v.co for v in _hood.data.vertices])
_seam = float(_hp[(np.abs(_hp[:, 0]) < .0001) & (_hp[:, 1] > .04), 2].min())
bl = {}
for f_ in (273, 297, 303, 308, 313, 318, 323, 339, 345):
    scene.frame_set(f_)
    _b = _body_now()
    bl[f_] = round(100 * (_seam - float(_b[(np.abs(_b[:, 0]) < .0001) & (_b[:, 1] > .04), 2].min())), 3)
report['back_length_cm_jacket'] = bl
assert abs(bl[273] - 103) < .01 and abs(bl[303] - 103) < .01 and abs(bl[323] - 80) < .01 and abs(bl[345] - 80) < .01, bl
assert all(a >= b - 1e-6 for a, b in zip(list(bl.values()), list(bl.values())[1:])), bl
scene.frame_set(1)

# snoren følger høyre hånd når den trekkes
cord = bpy.data.objects['Side hem drawcord']
cord_top = read(cord, keys_of(cord)[LIFT[-1]])
# Hånden tar snoren CORD_GRAB under snorens øverste punkt (ved låsen), ikke i løkkas nederste punkt.
# For en bruker på 157 cm henger snoren ved låret, og løkkas ende ligger lavere enn hånden når.
CORD_GRAB = 0.035


def cord_grab(P):
    lo_ = np.where(np.abs(P[:, 2] - (P[:, 2].max() - CORD_GRAB)) < 0.006)[0]
    return P[lo_[np.argmin(P[lo_, 0])]] if len(lo_) else P[np.argmin(P[:, 2])]


loop_end = cord_grab(cord_top)
PULL = np.array([-0.07, -0.03, 0.03])       # ut og litt opp
report['cord_loop_end_lifted'] = loop_end.round(3).tolist()
cb = read(cord, keys_of(cord)[0])
free = smoothstep(0.0, 0.03, (cb[:, 2].max() - 0.01) - cb[:, 2])
ck = keys_of(cord)[CINCH]
write(cord, ck, read(cord, ck) + free[:, None] * PULL)
wk = keys_of(cord)[WAIST]
write(cord, wk, read(cord, wk) + free[:, None] * PULL)
loop_end0 = cord_grab(cb)
report['cord_span_z'] = [float(cb[:, 2].min()), float(cb[:, 2].max())]
report['cord_loop_end_long'] = loop_end0.round(3).tolist()
# Når hånden slipper, faller den uttrukne løkka ned og henger. Uten dette sto snoren stivt ut i lufta
# og gjennom hånden etter slippet.
HANG = np.array([-0.012, 0.0, -0.095])
for prop, keys in (('Liv | slipp', [(1, 0), (W2 + 2, 0), (W2 + 12, 1), (W3, 1), (400, 0), (520, 0)]),
                   ('Oppjustert | slipp', [(1, 0), (490, 0), (502, 1), (520, 1)])):
    root[prop] = 0.0
    key = cord.shape_key_add(name=prop, from_mix=False)
    write(cord, key, cb + free[:, None] * (HANG - PULL))
    add_driver(key, prop, 'q')
    for f, v in keys:
        root[prop] = float(v)
        root.keyframe_insert(data_path=f'["{prop}"]', frame=f)
    root[prop] = 0.0
root.update_tag(refresh={'OBJECT', 'DATA', 'TIME'})
bpy.context.view_layer.update()
scene.frame_set(W2 + 7)
assert 0.0 < root['Liv | slipp'] < 1.0, 'slippet evalueres ikke'
scene.frame_set(1)

# ------------------------------------------------------------- kurvene blir masker
# Kurver kan ikke ha vektgrupper, og en bevelet kurve som bøyes med kroppen kan ikke gjengis eksakt
# med hud i GLB. Kurvene som skal følge kroppen erstattes derfor av masker med samme geometri.
# Poseformer, samplet med eksportens toleranse, gir bevegelsen i bilde 1–520 i hvilestilling,
# og vekter gir kroppsbevegelsen. Låste deler og deler på glidelåsvognene er fortsatt kurver.
POSE_TOL = json.loads((ROOT / 'product.json').read_text())['animation_review']['pose_interpolation_error_model_units']
LOCKED_ = set(identity_objects(ROOT / 'references/identity-lock.json'))
CARRIED_ = set()
for car in [o for o in bpy.data.objects if o.name.startswith('P3b | original slider carriage')]:
    stack = list(car.children)
    while stack:
        o = stack.pop()
        CARRIED_.add(o.name)
        stack += list(o.children)
prod_coll = bpy.data.collections['TechDown | product geometry']
conv_names = [o.name for o in prod_coll.objects if o.type == 'CURVE' and o.name not in LOCKED_ and o.name not in CARRIED_]
for n in conv_names:
    ad = bpy.data.objects[n].animation_data
    assert not (ad and ad.action), f'kurven har objektanimasjon: {n}'


def local_coords(obj, dg):
    e = obj.evaluated_get(dg)
    me_ = e.to_mesh()
    a = np.empty(len(me_.vertices) * 3, dtype=np.float32)
    me_.vertices.foreach_get('co', a)
    e.to_mesh_clear()
    return a


poses = {n: {} for n in conv_names}
for f in range(1, scene.frame_end + 1):
    scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    for n in conv_names:
        poses[n][f] = local_coords(bpy.data.objects[n], dg)
scene.frame_set(1)


def adaptive_frames(P, first, last):
    """Samme utvalg som eksporten: lineær interpolasjon mellom valgte bilder holder toleransen i hvert bilde."""
    selected, stack, worst_all = {first, last}, [(first, last)], 0.0
    while stack:
        a, b = stack.pop()
        if b - a <= 1:
            continue
        worst, at = 0.0, None
        for f in range(a + 1, b):
            lin = P[a] + (P[b] - P[a]) * ((f - a) / (b - a))
            err = float(np.max(np.linalg.norm((P[f] - lin).reshape(-1, 3), axis=1)))
            if err > worst:
                worst, at = err, f
        if worst > POSE_TOL:
            selected.add(at)
            stack += [(a, at), (at, b)]
        else:
            worst_all = max(worst_all, worst)
    return sorted(selected), worst_all


conv_coll = bpy.data.collections.new('Oppjustert | kildekurver | ikke i GLB')
scene.collection.children.link(conv_coll)
conv_coll.hide_render = True
report['converted_curves'] = {}
dg = bpy.context.evaluated_depsgraph_get()
for n in conv_names:
    cobj = bpy.data.objects[n]
    me_ = bpy.data.meshes.new_from_object(cobj.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    base = np.empty(len(me_.vertices) * 3, dtype=np.float32)
    me_.vertices.foreach_get('co', base)
    assert np.array_equal(base, poses[n][1]), n
    sel_f, worst = adaptive_frames(poses[n], 1, scene.frame_end)
    cobj.name = n + ' | kurve'
    mobj = bpy.data.objects.new(n, me_)
    assert mobj.name == n
    for coll in list(cobj.users_collection):
        coll.objects.link(mobj)
        coll.objects.unlink(cobj)
    conv_coll.objects.link(cobj)
    mobj.parent, mobj.parent_type = cobj.parent, cobj.parent_type
    mobj.matrix_parent_inverse = cobj.matrix_parent_inverse.copy()
    mobj.matrix_basis = cobj.matrix_basis.copy()
    mobj.hide_render, mobj.hide_viewport = cobj.hide_render, cobj.hide_viewport
    for k_, v_ in cobj.items():
        mobj[k_] = v_
    me_.name = n
    unique, targets = {base.tobytes(): None}, {}
    if len(sel_f) > 2 or not np.array_equal(poses[n][1], poses[n][scene.frame_end]):
        mobj.shape_key_add(name='Basis', from_mix=False)
        keys_ = []
        for f in sel_f:
            d_ = poses[n][f].tobytes()
            if d_ not in unique:
                k = mobj.shape_key_add(name=f'Pose {f}', from_mix=False)
                k.data.foreach_set('co', poses[n][f])
                unique[d_] = len(keys_)
                keys_.append(k)
            targets[f] = unique[d_]
        for i_, k in enumerate(keys_):
            for f in sel_f:
                k.value = float(targets[f] == i_)
                k.keyframe_insert('value', frame=f)
            k.value = 0.0
        act_ = me_.shape_keys.animation_data.action
        for layer in act_.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for fc in bag.fcurves:
                        for kp in fc.keyframe_points:
                            kp.interpolation = 'LINEAR'
    report['converted_curves'][n] = {'vertices': len(me_.vertices), 'pose_frames': len(sel_f),
                                     'pose_keys': len(unique) - 1, 'max_interpolation_error_m': worst}
for o in conv_coll.objects:
    o.hide_set(True)
product = list(prod_coll.objects)

# ------------------------------------------------------------- ermene følger armene
fig = bpy.data.objects['Mannekeng']
F0 = np.array([fig.matrix_world @ v.co for v in fig.data.vertices])
fgi = {g.index: g.name for g in fig.vertex_groups}
# r8e (prosjekteier 6. desember): «markant luft mellom mansjett og hånd … skal være tett». Mansjettens ytterste
# 5 cm trekkes inn mot hånden (høyst 1 cm): innsiden (tykkelsen går innover) ligger 3 mm fra hånden i hver retning rundt
# underarmens akse, aldri lenger ut enn før. Bare innover, så mansjetten aldri blir videre.
_cuff_fit = {}
for _s, _nm in (('l', '03 | Left | badge arm cuff with thumb opening'), ('r', '03 | Right cuff with thumb opening')):
    _cf = bpy.data.objects[_nm]
    _th = sum(m_.thickness for m_ in _cf.modifiers if m_.type == 'SOLIDIFY' and m_.offset < 0)
    _a0 = np.array(rig.matrix_world @ rig.data.bones[f'lowerarm_{_s}'].head_local)
    _a1 = np.array(rig.matrix_world @ rig.data.bones[f'hand_{_s}'].head_local)
    _ax = (_a1 - _a0) / np.linalg.norm(_a1 - _a0)
    _ref = np.cross(_ax, [0.0, 0.0, 1.0]) if abs(_ax[2]) < 0.9 else np.cross(_ax, [1.0, 0.0, 0.0])
    _ref /= np.linalg.norm(_ref)
    _ref2 = np.cross(_ax, _ref)
    _hand = np.array([any(fgi[g.group] in (f'hand_{_s}', f'lowerarm_{_s}') and g.weight > 0.3 for g in v.groups)
                      for v in fig.data.vertices]) | np.array([any(fgi[g.group].endswith('_' + _s) and fgi[g.group].startswith(
                          ('thumb', 'index', 'middle', 'ring', 'pinky')) for g in v.groups) for v in fig.data.vertices])
    H = F0[_hand]
    def _cyl(P):
        d = P - _a0
        t = d @ _ax
        q = d - np.outer(t, _ax)
        return t, np.hypot(q @ _ref, q @ _ref2), np.arctan2(q @ _ref2, q @ _ref)
    Mc = np.array(_cf.matrix_world)
    co = np.empty(len(_cf.data.vertices) * 3, np.float32)
    _cf.data.vertices.foreach_get('co', co)
    C = co.reshape(-1, 3).astype(float) @ Mc[:3, :3].T + Mc[:3, 3]
    tc, rc, ac = _cyl(C)
    th_, rh, ah = _cyl(H)
    t_end = tc.max()
    w = smoothstep(t_end - 0.05, t_end - 0.02, tc)
    NA_ = 48
    newr = rc.copy()
    for i_ in np.nonzero(w > 0)[0]:
        sel = np.abs(th_ - tc[i_]) < 0.012
        if not sel.any():
            continue
        da = np.abs((ah[sel] - ac[i_] + np.pi) % (2 * np.pi) - np.pi)
        near = da < math.radians(25)
        if not near.any():
            continue
        target = max(float(rh[sel][near].max()) + 0.003 + _th, rc[i_] - 0.010)   # høyst 1 cm inn: ellers bretter kanten seg
        if target < rc[i_]:
            newr[i_] = rc[i_] + (target - rc[i_]) * w[i_]
    k_ = np.where(rc > 1e-6, newr / np.maximum(rc, 1e-9), 1.0)
    base = _a0 + np.outer(tc, _ax)
    Cn = base + (C - base) * k_[:, None]
    Ln = (Cn - Mc[:3, 3]) @ np.linalg.inv(Mc[:3, :3]).T
    _cf.data.vertices.foreach_set('co', Ln.astype(np.float32).ravel())
    _cf.data.update()
    _cuff_fit[_nm] = {'moved_vertices': int((np.abs(newr - rc) > 1e-5).sum()), 'max_in_mm': round(float((rc - newr).max()) * 1000, 1)}
report['cuff_fit_to_hand'] = _cuff_fit
# r8e (prosjekteier 6. desember: «hull nede i logo»): ett–to punkter av ermet sto opptil 0,18 mm over merkets flate
# i enkelte bilder og skinte gjennom nederst. Merket er låst (form og plassering), så ermet under merket presses
# 0,8 mm inn langs merkets normal, med myk overgang 4 mm utenfor kanten.
_bdg = bpy.data.objects['07 | oval sleeve badge | ORIGINAL logo and wordmark']
_Mb_ = np.array(_bdg.matrix_world)
_BB = np.array([v.co[:] for v in _bdg.data.vertices]) @ _Mb_[:3, :3].T + _Mb_[:3, 3]
_bn = np.array((_bdg.matrix_world.to_3x3() @ Vector(np.mean([p_.normal[:] for p_ in _bdg.data.polygons], 0))).normalized())
_bc = _BB.mean(0)
_bR = float(np.linalg.norm((_BB - _bc) - np.outer((_BB - _bc) @ _bn, _bn), axis=1).max())
_slv = bpy.data.objects['02 | Left | badge arm quilted sleeve']
_Ms = np.array(_slv.matrix_world)
_co = np.empty(len(_slv.data.vertices) * 3, np.float32)
_slv.data.vertices.foreach_get('co', _co)
_S = _co.reshape(-1, 3).astype(float) @ _Ms[:3, :3].T + _Ms[:3, 3]
_d = _S - _bc
_h = _d @ _bn
_rad = np.linalg.norm(_d - np.outer(_h, _bn), axis=1)
_w = (1 - smoothstep(_bR, _bR + 0.004, _rad)) * (np.abs(_h) < 0.01)
_S2 = _S - np.outer(_w * 0.0008, _bn)
_L2 = (_S2 - _Ms[:3, 3]) @ np.linalg.inv(_Ms[:3, :3]).T
_slv.data.vertices.foreach_set('co', _L2.astype(np.float32).ravel())
_slv.data.update()
report['sleeve_under_badge_pushed'] = {'vertices': int((_w > 0).sum()), 'mm': 0.8}
# mannekengen får også høyst fire påvirkninger per punkt, som i glTF og three.js
limited = 0
for v in fig.data.vertices:
    bw = sorted(((fgi[g.group], g.weight) for g in v.groups if fgi[g.group] in rig.data.bones and g.weight > 0), key=lambda x: -x[1])
    if len(bw) > 4:
        tot = sum(w for _, w in bw[:4])
        for n_, _ in bw[4:]:
            fig.vertex_groups[n_].remove([v.index])
        for n_, w in bw[:4]:
            fig.vertex_groups[n_].add([v.index], w / tot, 'REPLACE')
        limited += 1
report['figure_vertices_limited_to_4'] = limited
ARM = {s: [f'clavicle_{s}', f'upperarm_{s}', f'lowerarm_{s}', f'hand_{s}'] for s in 'lr'}
# vekter hentes bare fra mannekengens egne armpunkter, så stoff ved hoften ikke følger låret
kdA = {}
for s in 'lr':
    arm_idx = []
    for i, v in enumerate(fig.data.vertices):
        ws = {fgi[g.group]: g.weight for g in v.groups if fgi[g.group] in rig.data.bones}
        dom = max(ws, key=ws.get) if ws else None
        if dom and (dom in ARM[s] or dom.endswith('_' + s) and dom.startswith(('thumb', 'index', 'middle', 'ring', 'pinky'))):
            arm_idx.append(i)
    kd = KDTree(len(arm_idx))
    for j, i in enumerate(arm_idx):
        kd.insert(F0[i], i)
    kd.balance()
    kdA[s] = kd


FINGER = ('thumb', 'index', 'middle', 'ring', 'pinky')


def arm_weights(v, s):
    _, i, _ = kdA[s].find(v)
    w = {}
    for g in fig.data.vertices[i].groups:
        n = fgi[g.group]
        if n.startswith(FINGER) and n.endswith('_' + s):
            n = f'hand_{s}'          # fingrenes vekt går til hånden for ermet og mansjetten
        if n in ARM[s]:
            w[n] = w.get(n, 0.0) + g.weight
    tot = sum(w.values())
    return {k: x / tot for k, x in w.items()} if tot > 1e-6 else {f'upperarm_{s}': 1.0}


SLEEVE_AXIS = {}
for s, nm in (('l', '02 | Left | badge arm quilted sleeve'), ('r', '02 | Right quilted sleeve')):
    sl = base_points(bpy.data.objects[nm])
    c0 = sl.mean(0)
    ax = np.linalg.svd(sl - c0, full_matrices=False)[2][0]
    ax = ax if ax[2] < 0 else -ax
    SLEEVE_AXIS[s] = (c0, ax, float(((sl - c0) @ ax).min()))


def side_of(points):
    return 'l' if float(np.mean(points[:, 0])) > 0 else 'r'


def sleeve_weights(v, s):
    """Ermet følger armen; nærmest halsen glir vekten over til ryggen (spine_03)."""
    c0, ax, top = SLEEVE_AXIS[s]
    fade = float(smoothstep(0.02, 0.09, (v - c0) @ ax - top))
    w = {k: x * fade for k, x in arm_weights(v, s).items()}
    w['spine_03'] = w.get('spine_03', 0.0) + 1 - fade
    return w


# ------------------------------------------------------------- oransje bånd på innsiden av frontglidelåsene
# Produktbildene viser et oransje bånd på innsiden av glidelåsene; utenfra er glidelåsen mørk (produktvideoen,
# references/parkas/frame-00/10). Egen oransje farge (#e35205, som snorene). Se r8c under.
def _srgb_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


orange_mat = bpy.data.materials.get('Zipper inner binding | orange grosgrain') or bpy.data.materials.new('Zipper inner binding | orange grosgrain')
orange_mat.use_nodes = True
_bsdf = orange_mat.node_tree.nodes.get('Principled BSDF')
_bsdf.inputs['Base Color'].default_value = (*[_srgb_lin(v / 255) for v in (227, 82, 5)], 1.0)
_bsdf.inputs['Roughness'].default_value = 0.72
inner_binding = {}
# r8c (prosjekteier 6. desember, med produktbilder): det oransje båndet sitter bare på sidepanelenes
# glidelåskant, ikke på midtpanelet som faller ned (der er kanten svart). Det er et ca. 16 mm bredt bånd som
# ligger under glidelåstennene og bøyer seg inn i åpningen, så det synes forfra når glidelåsen er åpen, helt
# opp i kragen. Sidens halvdel av glidelåsbåndet er punktene som åpningsnøklene ikke flytter.
_RIB_S = (-4.0, 0.0, 4.0, 8.0, 12.0, 16.0)        # mm på tvers, fra båndets indre kant
_RIB_A = math.radians(40)
for side in ('-1', '1'):
    src = bpy.data.objects[f'06 | V zipper tape {side}']
    me = src.data.copy()
    ob = bpy.data.objects.new(f'06 | V zipper tape {side} | orange inner binding', me)
    for c in src.users_collection:
        c.objects.link(ob)
    ob.parent = src.parent
    ob.matrix_parent_inverse = src.matrix_parent_inverse.copy()
    ob.matrix_world = src.matrix_world.copy()
    me.materials.clear()
    me.materials.append(orange_mat)
    kbs = list(me.shape_keys.key_blocks)
    nv = len(me.vertices)

    def _co(kb):
        a = np.empty(nv * 3, np.float32)
        kb.data.foreach_get('co', a)
        return a.reshape(-1, 3).astype(float)
    K = {kb.name: _co(kb) for kb in kbs}
    B0t = K[kbs[0].name]
    open_last = [n for n in K if 'glidelås åpning 16/16' in n][0]
    body_side = np.linalg.norm(K[open_last] - B0t, axis=1) < 0.001
    bi, pi_ = np.nonzero(body_side)[0], np.nonzero(~body_side)[0]
    # avstand til midtpanelets halvdel: indre kant (mot tennene) og ytre kant per tverrsnitt
    from mathutils.kdtree import KDTree as _KDT
    _kp = _KDT(len(pi_))
    for j, i in enumerate(pi_):
        _kp.insert(B0t[i], j)
    _kp.balance()
    dpan = np.array([_kp.find(B0t[i])[2] for i in bi])
    c0 = B0t[bi].mean(0)
    ax = np.linalg.svd(B0t[bi] - c0, full_matrices=False)[2][0]
    tpar = (B0t[bi] - c0) @ ax
    rows = []
    for t0 in np.arange(tpar.min() + 0.002, tpar.max() - 0.002, 0.0045):   # trekantgrensen (237 000) styrer tettheten
        win = np.abs(tpar - t0) < 0.004
        if win.sum() < 6:
            continue
        d_ = dpan[win]
        inner = bi[win][d_ <= np.percentile(d_, 30)]
        outer = bi[win][d_ >= np.percentile(d_, 70)]
        if len(inner) and len(outer):
            rows.append((inner, outer, bi[win]))
    # normaler per nøkkel (stoffets utside), samme fortegn i alle nøkler
    Nk = {}
    for kb in kbs:
        me.vertices.foreach_set('co', K[kb.name].astype(np.float32).ravel())
        me.update()
        nr = np.empty(nv * 3, np.float32)
        me.vertices.foreach_get('normal', nr)
        Nk[kb.name] = nr.reshape(-1, 3).astype(float)
    me.vertices.foreach_set('co', B0t.astype(np.float32).ravel())
    me.update()
    sgn = 1.0 if float(np.mean(np.sum(Nk[kbs[0].name][bi] * np.c_[B0t[bi, :2], np.zeros(len(bi))], 1))) > 0 else -1.0

    def ribbon(name):
        P, Nn = K[name], Nk[name] * sgn
        E = np.array([P[r[0]].mean(0) for r in rows])
        Oe = np.array([P[r[1]].mean(0) for r in rows])
        n = np.array([Nn[r[2]].mean(0) for r in rows])
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        T = np.gradient(E, axis=0)
        T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        u = E - Oe
        u -= (u * n).sum(1, keepdims=True) * n + (u * T).sum(1, keepdims=True) * T
        u /= np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-9)
        out = []
        for s_ in _RIB_S:
            lat = s_ if s_ <= 0 else s_ * math.cos(_RIB_A)
            dep = 1.6 if s_ <= 0 else 1.6 + s_ * math.sin(_RIB_A)
            out.append(E + u * lat / 1000 - n * dep / 1000)
        return np.stack(out, 1).reshape(-1, 3)           # rad for rad, len(_RIB_S) punkter per rad
    # r8e (prosjekteier 6. desember: båndet slo buer i parkas): formen lages én gang i grunnformen, og hver rad
    # følger sitt stykke av glidelåsbåndet med en stiv tilpasning (Kabsch) i hver formnøkkel.
    R_base = ribbon(kbs[0].name)
    m_r = len(_RIB_S)

    def ribbon_follow(name):
        P0, P1 = K[kbs[0].name], K[name]
        out = R_base.copy()
        for r_, row in enumerate(rows):
            A, Bk = P0[row[2]], P1[row[2]]
            ca, cb = A.mean(0), Bk.mean(0)
            U_, _, Vt_ = np.linalg.svd((A - ca).T @ (Bk - cb))
            Dg = np.diag([1.0, 1.0, np.sign(np.linalg.det(Vt_.T @ U_.T))])
            Rm = Vt_.T @ Dg @ U_.T
            sl = slice(r_ * m_r, (r_ + 1) * m_r)
            out[sl] = (R_base[sl] - ca) @ Rm.T + cb
        return out
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.delete(bm, geom=list(bm.verts), context='VERTS')
    R0 = R_base
    vs = [bm.verts.new(p) for p in R0]
    bm.verts.ensure_lookup_table()
    m_ = len(_RIB_S)
    for r in range(len(rows) - 1):
        for k in range(m_ - 1):
            a, b = r * m_ + k, r * m_ + k + 1
            bm.faces.new((vs[a], vs[b], vs[b + m_], vs[a + m_]))
    for kb in kbs:
        lay = bm.verts.layers.shape.get(kb.name)
        Rk = ribbon_follow(kb.name)
        for v, p in zip(vs, Rk):
            v[lay] = p
    for f_ in bm.faces:
        f_.smooth = True
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    me.update()
    product.append(ob)
    inner_binding[ob.name] = {'vertices': len(me.vertices), 'faces': len(me.polygons), 'keys': len(kbs), 'rows': len(rows),
                              'side_half_vertices': int(len(bi)), 'panel_half_vertices': int(len(pi_)),
                              'length_m': round(float(tpar.max() - tpar.min()), 3), 'width_mm': _RIB_S[-1] - _RIB_S[0]}
report['zipper_inner_binding'] = inner_binding

# ------------------------------------------------------------- hele plagget følger kroppen
FRAMES = range(1, WALK_END + 1)
bones = rig.data.bones
_bz = {n: float((rig.matrix_world @ bones[n].head_local).z) for n in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'calf_l')}
# sonegrensene ligger like langt fra beinene som i revisjon 2 (figur på 183 cm)
ZONES = [(_bz['pelvis'] - 0.083, 'pelvis'), (_bz['spine_01'] + 0.009, 'spine_01'), (_bz['spine_02'] + 0.086, 'spine_02'),
         (_bz['spine_03'] + 0.173, 'spine_03'), (_bz['neck_01'] + 0.04, 'neck_01')]
LEG_Z = (ZONES[0][0], _bz['calf_l'] + 0.07)
report['zones'] = [(round(z, 3), b) for z, b in ZONES]
HOOD = ('04 |', 'Hood')
SLEEVE = ('02 |', '03 |')
ARM_NAMES = ('Sleeve stitch', 'Cuff edge', '07 |', 'Badge', 'Upper-arm')
LOCKED = set(identity_objects(ROOT / 'references/identity-lock.json'))
CARRIED = set()
for car in [o for o in bpy.data.objects if o.name.startswith('P3b | original slider carriage')]:
    stack = list(car.children)
    while stack:
        o = stack.pop()
        CARRIED.add(o.name)
        stack += list(o.children)


def zone_weights(z, x=0.0):
    """Nederdelen henger fra bekkenet og følger lårene litt mot kneet; overkroppen blandes
    trinnvis opp til nakken."""
    if z <= ZONES[0][0]:
        # Fase B: med gange henger hele nederdelen fra bekkenet; skrittformene holder den rundt bena.
        leg = 0.0 if WALK else 0.6 * float(smoothstep(LEG_Z[0], LEG_Z[1], z))
        side = float(smoothstep(-0.04, 0.04, x))
        w = {'pelvis': 1 - leg, 'thigh_l': leg * side, 'thigh_r': leg * (1 - side)}
        return {k: v for k, v in w.items() if v > 1e-4}
    if z >= ZONES[-1][0]:
        return {'neck_01': 1.0}
    for (z0, b0), (z1, b1) in zip(ZONES, ZONES[1:]):
        if z0 <= z <= z1:
            tz = float(smoothstep(z0, z1, z))
            return {k: v for k, v in ((b0, 1 - tz), (b1, tz)) if v > 1e-4}


def hood_weights(z):
    tz = float(smoothstep(_bz['neck_01'] + 0.03, _bz['neck_01'] + 0.13, z))
    return {k: v for k, v in (('neck_01', 1 - tz), ('head', tz)) if v > 1e-4}


# Skulderpartiet arver vektene til mannekengen rett under, så plagget beveger seg som kroppen
# det ligger på (skuldre, kragebein og armhule). Bein og hofter er utelatt, så ingenting her følger lårene.
UPPER = {'spine_02', 'spine_03', 'neck_01'} | set(ARM['l'] + ARM['r'])
TRANSFER_Z = (ZONES[2][0] - 0.03, ZONES[2][0] + 0.09)
up_idx = []
for i, v in enumerate(fig.data.vertices):
    ws = {fgi[g.group]: g.weight for g in v.groups if fgi[g.group] in rig.data.bones}
    dom = max(ws, key=ws.get) if ws else None
    if dom and (dom in UPPER or dom.startswith(FINGER)):
        up_idx.append(i)
kdU = KDTree(len(up_idx))
for i in up_idx:
    kdU.insert(F0[i], i)
kdU.balance()


def body_weights(v):
    """Vektene til figuren under, glattet over de 8 nærmeste punktene (gaussisk etter avstand).
    Én nærmeste nabo gir trinn i vektene, og trinnene river stoffet når armen beveger seg."""
    near = kdU.find_n(v, 8)
    d0 = near[0][2]
    w = {}
    for _, i, d in near:
        k = math.exp(-0.5 * ((d - d0) / 0.012) ** 2)
        for g in fig.data.vertices[i].groups:
            n = fgi[g.group]
            if n.startswith(FINGER):
                n = 'hand_' + n[-1]
            elif n == 'head':
                n = 'neck_01'               # kragen følger nakken; bare hetta følger hodet
            if n in BI:
                w[n] = w.get(n, 0.0) + g.weight * k
    tot = sum(w.values())
    return {k: x / tot for k, x in w.items()}


def base_weights(name, v, s=None):
    """Vekter før glatting: ermedeler følger armen, hetta hodet, resten ryggsonene. Over
    TRANSFER_Z overtar kroppens egne vekter (ikke for hetta)."""
    if name.startswith(HOOD):
        return hood_weights(float(v[2]))
    w0 = sleeve_weights(v, s) if name.startswith(SLEEVE + ARM_NAMES) else zone_weights(float(v[2]), float(v[0]))
    t_ = float(smoothstep(TRANSFER_Z[0], TRANSFER_Z[1], float(v[2])))
    if t_ <= 0:
        return w0
    w = {k: x * (1 - t_) for k, x in w0.items()}
    for k, x in body_weights(v).items():
        w[k] = w.get(k, 0.0) + x * t_
    return w


# r8c (prosjekteier 6. desember): armmerket skal sitte på utsiden av armen, ikke bak på overarmen. Når albuen
# peker ut, vrir overarmen seg 50–90° om egen akse, og ermet fulgte hele vridningen. Et vattert erme vrir seg
# mindre enn armen inni. To hjelpeben per arm følger overarmens retning fullt, men bare 25 % og 60 % av
# vridningen (Copy Rotation med del-påvirkning, så Damped Track mot albuen). Øvre del av ermet og merket
# følger det første, overgangen mot albuen det andre, og nederst følger ermet overarmen helt (mot underarmen).
TWIST = (('c', 0.25), ('a', 0.25), ('b', 0.60))
# I oppjustert (404–512): skulderbåndet (c) følger armen fullt; merket (a) 40 %, overgangen (b) 70 %.
TWIST_RAISED = {'c': 1.0, 'a': 0.40, 'b': 0.70}
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for _s in 'lr':
    _up = rig.data.edit_bones[f'upperarm_{_s}']
    for _tag, _f in TWIST:
        _b = rig.data.edit_bones.new(f'upperarm_twist_{_tag}_{_s}')
        _b.head, _b.tail, _b.roll = _up.head.copy(), _up.tail.copy(), _up.roll
        _b.parent, _b.use_connect, _b.use_deform = _up.parent, False, True
bpy.ops.object.mode_set(mode='OBJECT')
for _s in 'lr':
    for _tag, _f in TWIST:
        _pb = rig.pose.bones[f'upperarm_twist_{_tag}_{_s}']
        _c = _pb.constraints.new('COPY_ROTATION')
        _c.target, _c.subtarget = rig, f'upperarm_{_s}'
        _c.target_space = _c.owner_space = 'LOCAL'
        _c.mix_mode, _c.influence = 'REPLACE', _f
        _d = _pb.constraints.new('DAMPED_TRACK')
        _d.target, _d.subtarget, _d.head_tail, _d.track_axis = rig, f'upperarm_{_s}', 1.0, 'TRACK_Y'
        # I oppjustert krysser venstre arm kroppen til snorlåsen. Dempet vridning åpner da en glipe bak i
        # armhulen; figurens skjulte side der tas ut (under), så glipen viser plaggets fôr, ikke hud.
        # mens hånden krysser kroppen (404–436) følger ermet armen fullt; glipen åpnet seg ellers i bilde 424–430
        for _fr, _v in ((1, _f), (399, _f), (404, 1.0), (436, 1.0), (446, TWIST_RAISED[_tag]), (500, TWIST_RAISED[_tag]),
                        (512, 1.0), (520, _f)):
            _c.influence = _v
            _c.keyframe_insert('influence', frame=_fr)
TWIST_BONES = [f'upperarm_twist_{t}_{s}' for s in 'lr' for t, _ in TWIST]
BONESET = sorted(set(ARM['l'] + ARM['r'] + TWIST_BONES + ['pelvis', 'thigh_l', 'thigh_r', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head']))
_SH = {s: np.array(rig.matrix_world @ rig.data.bones[f'upperarm_{s}'].head_local) for s in 'lr'}
_EL = {s: np.array(rig.matrix_world @ rig.data.bones[f'upperarm_{s}'].tail_local) for s in 'lr'}


def twist_split(W, P):
    """Flytter overarmens vekt til hjelpebenene etter plass langs overarmen (0 skulder, 1 albue)."""
    W = np.array(W, dtype=float, copy=True)
    P = np.atleast_2d(P)
    for s in 'lr':
        iu, ia, ib, ic = (BI[f'upperarm_{s}'], BI[f'upperarm_twist_a_{s}'], BI[f'upperarm_twist_b_{s}'],
                          BI[f'upperarm_twist_c_{s}'])
        a_ = _EL[s] - _SH[s]
        t = np.clip(((P - _SH[s]) @ a_) / float(a_ @ a_), 0.0, 1.0)
        hc = 1 - smoothstep(0.10, 0.34, t)
        ha = (1 - smoothstep(0.50, 0.72, t)) * (1 - hc)
        hb = smoothstep(0.50, 0.72, t) * (1 - smoothstep(0.80, 0.98, t))
        x = W[:, iu].copy()
        W[:, ia] += x * ha
        W[:, ib] += x * hb
        W[:, ic] += x * hc
        W[:, iu] = x * (1 - ha - hb - hc)
    return W
BI = {n: i for i, n in enumerate(BONESET)}
# Små harde deler (avfasede beslag og glidelåshemper) bøyer seg ikke. De følger kroppen stivt med
# nøkkelbilder, så den lokale geometrien er uendret (avfasingens mikrotrekanter tåler ikke tallstøy).
HARDWARE = {o.name for o in product if o.type == 'MESH' and o.name not in LOCKED and o.name not in CARRIED
            and (any(m.type == 'BEVEL' for m in o.modifiers) or 'zipper pull' in o.name.lower())}
dense = {}
shared = []
for obj in product:
    if obj.type != 'MESH' or obj.name in LOCKED or obj.name in CARRIED or obj.name in HARDWARE:
        continue
    if obj.data.users > 1:
        # Speilede deler deler maskedata; vektene må være egne per side (geometrien er den samme).
        obj.data = obj.data.copy()
        shared.append(obj.name)
    P_ = base_points(obj)
    s = side_of(P_) if obj.name.startswith(SLEEVE + ARM_NAMES) else None
    W = np.zeros((len(P_), len(BONESET)))
    for i, v in enumerate(P_):
        for n, x in base_weights(obj.name, v, s).items():
            W[i, BI[n]] += x
    dense[obj.name] = (P_, W)

# Skulderpartiet: ermene og kroppen er egne masker, så vektene glattes i rommet på tvers av
# raglansømmen. Ellers får sømmen en kant når armen og ryggen beveger seg ulikt.
SMOOTH_Z, H_GRID, SIGMA = (ZONES[2][0] - 0.08, ZONES[2][0] + 0.05), 0.01, 2.5
allP = np.concatenate([P for P, _ in dense.values()])
allW = np.concatenate([W for _, W in dense.values()])
sel = allP[:, 2] > SMOOTH_Z[0] - 0.08
lo = allP[sel].min(0) - 0.08
dims = np.ceil((allP[sel].max(0) + 0.08 - lo) / H_GRID).astype(int) + 1
ix = np.floor((allP[sel] - lo) / H_GRID).astype(int)
G = np.zeros((*dims, len(BONESET)))
C = np.zeros((*dims, 1))
np.add.at(G, (ix[:, 0], ix[:, 1], ix[:, 2]), allW[sel])
np.add.at(C, (ix[:, 0], ix[:, 1], ix[:, 2]), 1.0)
R_ = int(3 * SIGMA)
kern = np.exp(-0.5 * (np.arange(-R_, R_ + 1) / SIGMA) ** 2)
kern /= kern.sum()


def blur(A):
    for axis in range(3):
        out = np.zeros_like(A)
        n = A.shape[axis]
        for k, wk in zip(range(-R_, R_ + 1), kern):
            src = [slice(None)] * A.ndim
            dst = [slice(None)] * A.ndim
            src[axis] = slice(max(0, -k), n - max(0, k))
            dst[axis] = slice(max(0, k), n - max(0, -k))
            out[tuple(dst)] += wk * A[tuple(src)]
        A = out
    return A


G, C = blur(G), blur(C)


def field_blend(p, W):
    """Bland vektene W (rader) for punktene p med det glattede feltet i skulderpartiet."""
    p = np.atleast_2d(p)
    W = np.atleast_2d(W).copy()
    m = smoothstep(SMOOTH_Z[0], SMOOTH_Z[1], p[:, 2])
    inside = m > 0
    if inside.any():
        j = np.clip(np.floor((p[inside] - lo) / H_GRID).astype(int), 0, dims - 1)
        c_ = C[j[:, 0], j[:, 1], j[:, 2]]
        g = G[j[:, 0], j[:, 1], j[:, 2]] / np.maximum(c_, 1e-9)
        mm = m[inside, None] * (c_ > 1e-6)      # punkter langt fra plagget beholder egne vekter
        W[inside] = W[inside] * (1 - mm) + g * mm
    W[W < 1e-4] = 0.0
    return W / W.sum(1, keepdims=True)


def weights_at(name, p):
    """Endelige vekter i ett punkt (for stive følgere), samme felt som maskene."""
    s = side_of(np.atleast_2d(p)) if name.startswith(SLEEVE + ARM_NAMES) else None
    w = np.zeros(len(BONESET))
    for n, x in base_weights(name, np.asarray(p), s).items():
        w[BI[n]] += x
    row = twist_split(field_blend(p, w), np.asarray(p))[0]
    return {BONESET[i]: float(x) for i, x in enumerate(row) if x > 0}


def limit4(W):
    """glTF og three.js bruker fire påvirkninger per punkt; de svakeste fjernes og resten normeres."""
    W = W.copy()
    if W.shape[1] > 4:
        np.put_along_axis(W, np.argsort(-W, axis=1)[:, 4:], 0.0, axis=1)
    return W / W.sum(1, keepdims=True)


def assign_groups(obj, W):
    W = limit4(W)
    for b in range(len(BONESET)):
        nz = np.nonzero(W[:, b])[0]
        if not len(nz):
            continue
        g = obj.vertex_groups.get(BONESET[b]) or obj.vertex_groups.new(name=BONESET[b])
        r = np.round(W[nz, b], 4)
        for x in np.unique(r):
            g.add([int(i) for i in nz[r == x]], float(x), 'REPLACE')


# Hovedpanelene (kropp, ermer, mansjetter, hette) får vektene over. Alle mindre deler (sømmer, snorer,
# lommer, glidelåser) arver vektene til nærmeste punkt på panelet de sitter på, så de følger det.
PANEL = ('01 |', '02 |', '03 |', '04 |')
final = {n: limit4(field_blend(P_, W)) for n, (P_, W) in dense.items() if n.startswith(PANEL)}
# Kroppens stoff foran og bak på brystet følger armen bare nær ermesømmen. Figurens egne vekter gir
# brystet arm- og kragebeinvekter helt inn mot midten, og da krøller og revner stoffet ved brystlommene
# når armene går fram. Armens andel avtar fra 3 til 10 cm fra ermet, kragebeinets fra 5 til 16 cm;
# det som fjernes, går til brystkassen (spine_03).
_sl = np.concatenate([dense[n][0] for n in dense if n.startswith('02 |')])
_kds = KDTree(len(_sl))
for _i, _v in enumerate(_sl):
    _kds.insert(_v, _i)
_kds.balance()
ARM_BONES = [BI[b] for b in BONESET if b.startswith(('upperarm', 'lowerarm', 'hand'))]
CLAV_BONES = [BI[b] for b in BONESET if b.startswith('clavicle')]
arm_fade = {}
for n in [n for n in final if n.startswith('01 |')]:
    P_ = dense[n][0]
    d = np.array([_kds.find(v)[2] for v in P_])
    Wn = final[n].copy()
    ka = 1 - smoothstep(0.03, 0.10, d)
    kc = 1 - smoothstep(0.05, 0.16, d)
    _wb = Wn[:, ARM_BONES].sum(1) + Wn[:, CLAV_BONES].sum(1)
    Wn[:, ARM_BONES] *= ka[:, None]
    Wn[:, CLAV_BONES] *= kc[:, None]
    Wn[:, BI['spine_03']] += _wb - Wn[:, ARM_BONES].sum(1) - Wn[:, CLAV_BONES].sum(1)
    final[n] = limit4(Wn)
    arm_fade[n] = int((_wb - Wn[:, ARM_BONES].sum(1) - Wn[:, CLAV_BONES].sum(1) > 0.01).sum())
report['body_arm_fade_vertices'] = arm_fade


def host(name, P_):
    """Panelet en del sitter på: ermedeler på ermet og mansjetten på samme side, hettedeler på
    hetta, resten på kroppen. Mansjetten henger inntil hofta, så nærmeste panel er ikke nok."""
    if name.startswith(ARM_NAMES):
        s = side_of(P_)
        return [n for n in final if n.startswith(('02 |', '03 |')) and side_of(dense[n][0]) == s]
    if name.startswith(HOOD):
        return [n for n in final if n.startswith('04 |')]
    return ['01 | continuous quilted body']


def rest_normals(name):
    o = bpy.data.objects[name]
    N = np.empty(len(o.data.vertices) * 3, dtype=np.float32)
    o.data.vertices.foreach_get('normal', N)
    N = N.reshape(-1, 3) @ np.array(o.matrix_world.to_3x3()).T
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


hosts = {}
for n, (P_, W) in dense.items():
    if n in final:
        continue
    key = tuple(host(n, P_))
    if key not in hosts:
        hP = np.concatenate([dense[h][0] for h in key])
        kd = KDTree(len(hP))
        for i, v in enumerate(hP):
            kd.insert(v, i)
        kd.balance()
        hosts[key] = (kd, hP, np.concatenate([rest_normals(h) for h in key]), np.concatenate([final[h] for h in key]))
    kd, hP, hN, hW = hosts[key]
    rows = np.zeros((len(P_), hW.shape[1]))
    for j, v in enumerate(P_):
        # nærmeste punkter på den siden av panelet delen sitter på (ikke kragens eller fôrets innside),
        # vektet etter avstand, så vektene ikke går i trinn langs smale deler (glidelåser, bånd, lommer)
        cand = kd.find_n(v, 16)
        ok = [(i, d) for _, i, d in cand if float(hN[i] @ (v - hP[i])) >= -0.002][:4] or [(cand[0][1], cand[0][2])]
        wts = np.array([1.0 / (d + 0.002) ** 2 for _, d in ok])
        rows[j] = (hW[[i for i, _ in ok]] * wts[:, None]).sum(0) / wts.sum()
    final[n] = limit4(rows)
# Frontpanelet henger åpent opptil 0,9 m fra skulderen. Med arm-, kragebein- og nakkevekter fra lukket
# stilling rives det når armene beveger seg, så det som åpningsnøklene flytter, følger bare overkroppen.
TORSO_ONLY = ('spine_02', 'spine_03', 'spine_01', 'pelvis')


def torso_weights(z):
    w = zone_weights(float(z))
    out = {}
    for k, x in w.items():
        k = 'spine_03' if k == 'neck_01' else k
        if k in TORSO_ONLY:
            out[k] = out.get(k, 0.0) + x
    return out or {'spine_03': 1.0}


opening_moved = {}
for n in sorted(final, key=lambda k: k != '01 | continuous quilted body'):
    o = bpy.data.objects[n]
    kb = o.data.shape_keys.key_blocks if o.data.shape_keys else []
    keys = [k for k in kb if k.name.startswith('P3b | glidelås åpning')]
    if keys:
        B_ = read(o, kb[0])
        disp = np.max([np.linalg.norm(read(o, k) - B_, axis=1) for k in keys], axis=0)
        m = smoothstep(0.004, 0.03, disp)
        if n == '01 | continuous quilted body':
            body_open_mask = m
    elif 'body_open_mask' in globals() and n != '01 | continuous quilted body' and not n.startswith(HOOD):
        # deler uten egne åpningsnøkler (kurver som er gjort om til masker) arver kroppens maske
        Pb_ = dense['01 | continuous quilted body'][0]
        if '_kdb' not in globals():
            _kdb = KDTree(len(Pb_))
            for _i, _v in enumerate(Pb_):
                _kdb.insert(_v, _i)
            _kdb.balance()
        m = np.array([max(body_open_mask[i] for _, i, _ in _kdb.find_n(v, 4)) for v in dense[n][0]])
    else:
        m = np.zeros(len(dense[n][0]))
    # Sømmen mot sidepanelet: også sidepanelet nær frontpanelet får overkroppsvekter (full innen 1 cm,
    # avtar til 6 cm), så vektene er like på begge sider av den lukkede glidelåsen og sømmen ikke åpner seg.
    if 'body_open_mask' in globals() and not n.startswith(HOOD):      # hetta følger hodet og nakken som før
        Pb_ = dense['01 | continuous quilted body'][0]
        if '_kdm' not in globals():
            _moved = np.nonzero(body_open_mask > 0.5)[0]
            _kdm = KDTree(len(_moved))
            for _j, _i in enumerate(_moved):
                _kdm.insert(Pb_[_i], _j)
            _kdm.balance()
        dm = np.array([_kdm.find(v)[2] for v in dense[n][0]])
        m = np.maximum(m, 1 - smoothstep(0.01, 0.06, dm))
    if not (m > 0).any():
        continue
    P_ = dense[n][0]
    T_ = np.zeros_like(final[n])
    for j, v in enumerate(P_):
        for k, x in torso_weights(v[2]).items():
            T_[j, BI[k]] += x
    final[n] = limit4(final[n] * (1 - m[:, None]) + T_ * m[:, None])
    opening_moved[n] = int((m > 0).sum())
report['opening_follows_torso'] = opening_moved
report['panels'] = sorted(n for n in dense if n.startswith(PANEL))
report['made_single_user'] = shared
report['detail_hosts'] = {' + '.join(k): None for k in hosts}

skinned = {}
for name, (P_, W) in dense.items():
    obj = bpy.data.objects[name]
    assign_groups(obj, twist_split(final[name], P_))
    m = obj.modifiers.new('Mannekeng | arm' if name.startswith(SLEEVE) else 'Mannekeng | kropp', 'ARMATURE')
    m.object = rig                       # sist i stakken, slik GLB-huden virker på ferdig geometri
    skinned[name] = 'arm' if name.startswith(SLEEVE) else 'kropp'
report['skinned'] = [n for n, k in skinned.items() if k == 'arm']
report['body_skinned'] = [n for n, k in skinned.items() if k == 'kropp']
report['shoulder_field'] = {'z': SMOOTH_Z, 'cell_m': H_GRID, 'sigma_cells': SIGMA, 'grid': dims.tolist()}

# ------------------------------------------------------------- gripepunkter i omstillingen (hvilestilling)
# Leses før kroppen får bevegelse: hempene, nederkanten foran og snorløkka i bilde 1–345.
T_END = 345
_pull = {s: bpy.data.objects[f'Rubber zipper pull {n}'] for s, n in (('l', '1'), ('r', '-1'))}
_hem_i = {}
_front = np.where((B0[:, 2] < B0[:, 2].min() + 0.004) & (B0[:, 1] < 0))[0]
for s, sx in (('l', 1), ('r', -1)):
    _hem_i[s] = int(_front[np.argmin(np.abs(B0[_front, 0] - sx * 0.085))])
_loop = bpy.data.objects['Bottom drawcord loop']
_loop_i = int(np.argmin(base_points(_loop)[:, 2]))
pull_rest, hem_rest, loop_rest = {'l': {}, 'r': {}}, {'l': {}, 'r': {}}, {}
for f in range(1, T_END + 1):
    scene.frame_set(f)
    dg_ = bpy.context.evaluated_depsgraph_get()
    for s in 'lr':
        e = _pull[s].evaluated_get(dg_)
        pull_rest[s][f] = np.array(e.matrix_world @ Vector(np.mean([c[:] for c in e.bound_box], axis=0)))
    e = body.evaluated_get(dg_)
    m_ = e.to_mesh()
    for s in 'lr':
        hem_rest[s][f] = np.array(e.matrix_world @ m_.vertices[_hem_i[s]].co)
    e.to_mesh_clear()
    e = _loop.evaluated_get(dg_)
    m_ = e.to_mesh()
    loop_rest[f] = np.array(e.matrix_world @ m_.vertices[_loop_i].co)
    e.to_mesh_clear()
scene.frame_set(1)
report['transform_grips'] = {'pull_1': pull_rest['l'][1].round(3).tolist(), 'pull_49': pull_rest['l'][49].round(3).tolist(),
                             'hem_61': hem_rest['l'][61].round(3).tolist(), 'hem_157': hem_rest['l'][157].round(3).tolist(),
                             'loop_169': loop_rest[169].round(3).tolist(), 'loop_205': loop_rest[205].round(3).tolist()}

# ------------------------------------------------------------- kroppen bøyer seg naturlig
# (bilde, {bein: grader om verdensaksene x (framover), y (sidelene), z (vridning)}, bekkenforskyvning i m)
# Oppjustert (prosjekteier 6. desember): hånden lengst unna (venstre) holder snorlåsen på høyre side og presser
# den inn mot plagget, nærmeste hånd (høyre) løfter siden og trekker så snoren ut. Overkroppen vris lett mot
# låsen, og hodet bøyes og vris ned mot den for å se. Ingen knebøy: bekkenet står i ro.
LOCK_LOW = {'spine_01': (6, -3, -3), 'spine_02': (6, -4, -5), 'spine_03': (4, -3, -5), 'neck_01': (6, 0, -8), 'head': (12, 0, -12)}
LOCK_HIGH = {'spine_01': (2, -2, -3), 'spine_02': (3, -3, -5), 'spine_03': (2, -2, -5), 'neck_01': (7, 0, -8), 'head': (14, 0, -14)}
TURN_W = {'spine_01': (3, -7, 0), 'spine_02': (3, -8, 0), 'spine_03': (3, -8, -2), 'neck_01': (2, 5, -5), 'head': (8, 4, -9)}


def lean(a, head=0.0):
    """Bøy framover, fordelt på ryggen. a er samlet vinkel i grader."""
    return {'spine_01': (0.36 * a, 0, 0), 'spine_02': (0.36 * a, 0, 0), 'spine_03': (0.28 * a, 0, 0),
            'neck_01': (0.3 * head, 0, 0), 'head': (0.7 * head, 0, 0)}


# Omstillingen: «Bøy deg litt, og før hendene ned langs innsiden av plagget» (mekanismen, trinn 2).
LEAN_MAX = 24.0
# Kroppen bøyer seg bare mens frontpanelet henger fritt (bilde 49–217); se «Bøy | panel» under.
LEAN_KEYS = [(1, 0, 0), (8, 0, 8), (13, 0, 14), (45, 0, 18), (49, 4, 18), (61, LEAN_MAX, 22), (112, LEAN_MAX, 22),
             (140, 14, 20), (157, 6, 20), (169, 6, 24), (205, 6, 24), (217, 0, 16), (240, 0, 12), (265, 0, 6), (273, 0, 0),
             (281, 0, 14), (297, 0, 16), (303, 0, 20), (323, 0, 20), (327, 0, 16), (339, 0, 6), (345, 0, 0)]   # ingen bøy i jakkebrettet: innerlaget ligger tett mot brystet
BODY_KEYS = [(f_, lean(a_, h_), (0, 0.022 * a_ / LEAN_MAX, -0.008 * a_ / LEAN_MAX)) for f_, a_, h_ in LEAN_KEYS] + [
             (W0, {}, (0, 0, 0)), (W0 + 4, {}, (0, 0, 0)), (W1 + 2, TURN_W, (0, 0, 0)), (W2 + 2, TURN_W, (0, 0, 0)),
             (W2 + 14, {}, (0, 0, 0)), (W3, {}, (0, 0, 0)),
             (400, {}, (0, 0, 0)), (408, LOCK_LOW, (0, 0, 0)), (418, LOCK_LOW, (0, 0, 0)), (452, LOCK_HIGH, (0, 0, 0)),
             (488, LOCK_HIGH, (0, 0, 0)), (502, {'head': (4, 0, -4)}, (0, 0, 0)), (516, {}, (0, 0, 0))]
animated_bones = sorted({b for _, rot, _ in BODY_KEYS for b in rot})
for f, rot, off in BODY_KEYS:
    for n in animated_bones:
        pb = rig.pose.bones[n]
        pb.rotation_mode = 'QUATERNION'
        rx, ry, rz = rot.get(n, (0, 0, 0))
        qw = Euler((math.radians(rx), math.radians(ry), math.radians(rz))).to_quaternion()
        mq = bones[n].matrix_local.to_quaternion()
        pb.rotation_quaternion = mq.inverted() @ qw @ mq
        pb.keyframe_insert('rotation_quaternion', frame=f)
    pp = rig.pose.bones['pelvis']
    pp.location = bones['pelvis'].matrix_local.to_3x3().inverted() @ Vector(off)
    pp.keyframe_insert('location', frame=f)
for n in animated_bones:
    rig.pose.bones[n].rotation_quaternion = (1, 0, 0, 0)
rig.pose.bones['pelvis'].location = (0, 0, 0)
# føttene står på gulvet: IK på leggene
for s, sx in (('l', 1), ('r', -1)):
    ft = bpy.data.objects.new(f'Oppjustert | fot {s}', None)
    kn = bpy.data.objects.new(f'Oppjustert | kne {s}', None)
    for o in (ft, kn):
        bpy.data.collections['Figur | nøytral mannekeng'].objects.link(o)
        o.empty_display_size = 0.03
    ft.location = rig.matrix_world @ bones[f'foot_{s}'].head_local
    kn.location = rig.matrix_world @ bones[f'calf_{s}'].head_local + Vector((0, -0.5, 0))
    c = rig.pose.bones[f'calf_{s}'].constraints.new('IK')
    c.name = 'Oppjustert | fot'
    c.target, c.pole_target, c.chain_count, c.pole_angle = ft, kn, 2, math.radians(-90)
    for f, val in ((1, 0.0), (12, 1.0), (266, 1.0), (273, 0.0), (285, 1.0), (335, 1.0), (345, 0.0), (399, 0.0), (400, 1.0)):
        c.influence = val
        c.keyframe_insert('influence', frame=f)


# ------------------------------------------------------------- fase B: fire skritt etter oppjustert
def walk_plan():
    """Fotenes bane (y framover er negativ) og bekkenets forskyvning per bilde. Venstre fot går først.
    Skritt 1: venstre 0 → -L. Skritt 2: høyre 0 → -2L. Skritt 3: venstre -L → -3L. Skritt 4: høyre -2L → -3L
    (samler bena). Mellom skrittene står begge føttene på gulvet."""
    L = STEP_LEN
    moves = [('l', 0.0, -L), ('r', 0.0, -2 * L), ('l', -L, -3 * L), ('r', -2 * L, -3 * L)]
    foot_y = {'l': {}, 'r': {}}
    foot_x = {'l': {}, 'r': {}}       # 0 = stående stilling (±9,6 cm), 1 = gangsporet (±GAIT_X)
    foot_lift = {'l': {}, 'r': {}}
    foot_pitch = {'l': {}, 'r': {}}
    sway = {}
    cur = {'l': 0.0, 'r': 0.0}
    for f in range(WALK_START, WALK_END + 1):
        for s_ in 'lr':
            foot_y[s_][f], foot_lift[s_][f], foot_pitch[s_][f], foot_x[s_][f] = cur[s_], 0.0, 0.0, 0.0
        sway[f] = 0.0
    for i, (s_, y0, y1) in enumerate(moves):
        fs = WALK_FIRST_SWING + i * STEP_FRAMES
        for f in range(fs, WALK_END + 1):
            t = min(1.0, (f - fs) / STEP_FRAMES)
            # første gang foten svinger, går den inn i gangsporet; den blir der
            if i < 2:
                foot_x[s_][f] = float(smoothstep(0.0, 1.0, t))
            else:
                foot_x[s_][f] = 1.0
            if f <= fs + STEP_FRAMES:
                foot_y[s_][f] = y0 + (y1 - y0) * float(smoothstep(0.0, 1.0, t))
                foot_lift[s_][f] = 0.045 * math.sin(math.pi * t)     # fullt løft også i siste skritt: ingen glidning ved landing
                foot_pitch[s_][f] = -14 * math.sin(math.pi * t) * (1 - t) + 10 * math.sin(math.pi * t) * t
                # bekkenet svaier mot standfoten
                sway[f] = (-1 if s_ == 'l' else 1) * 0.013 * math.sin(math.pi * t)
            else:
                foot_y[s_][f] = y1
    # vekten over på høyre fot før første skritt, tilbake til midten etter siste
    for f in range(WALK_START, WALK_FIRST_SWING):
        sway[f] = -0.010 * float(smoothstep(WALK_START, WALK_FIRST_SWING, f))
    last = WALK_FIRST_SWING + WALK_STEPS * STEP_FRAMES
    for f in range(last, WALK_END + 1):
        sway[f] = 0.0
    pelvis = {}
    for f in range(WALK_START, WALK_END + 1):
        sep = abs(foot_y['l'][f] - foot_y['r'][f])
        y = 0.5 * (foot_y['l'][f] + foot_y['r'][f])
        bob = -0.011 * (sep / L) ** 2
        pelvis[f] = (sway[f], y, bob)
    return foot_y, foot_x, foot_lift, foot_pitch, pelvis


if WALK:
    foot_y, foot_x, foot_lift, foot_pitch, pelvis_walk = walk_plan()
    pp = rig.pose.bones['pelvis']
    for f in range(WALK_START, WALK_END + 1):
        pp.location = bones['pelvis'].matrix_local.to_3x3().inverted() @ Vector(pelvis_walk[f])
        pp.keyframe_insert('location', frame=f)
    pp.location = (0, 0, 0)
    walk_report = {'frames': [WALK_START, WALK_END], 'step_length_m': STEP_LEN, 'step_frames': STEP_FRAMES,
                   'distance_m': round(-foot_y['l'][WALK_END], 3)}
    for s, sx in (('l', 1), ('r', -1)):
        ft = bpy.data.objects[f'Oppjustert | fot {s}']
        kn = bpy.data.objects[f'Oppjustert | kne {s}']
        a0, k0 = ft.location.copy(), kn.location.copy()
        for f in (WALK_START - 1,):
            ft.keyframe_insert('location', frame=f)
            kn.keyframe_insert('location', frame=f)
        for f in range(WALK_START, WALK_END + 1):
            dx = (sx * GAIT_X - a0.x) * foot_x[s][f]
            ft.location = a0 + Vector((dx, foot_y[s][f], foot_lift[s][f]))
            kn.location = k0 + Vector((dx, foot_y[s][f], 0))
            ft.keyframe_insert('location', frame=f)
            kn.keyframe_insert('location', frame=f)
        ft.location, kn.location = a0, k0
        # foten holdes vannrett (med litt tåavspark og hælisett) i stedet for å følge leggens vinkel
        ori = bpy.data.objects.new(f'Fase B | fotretning {s}', None)
        bpy.data.collections['Figur | nøytral mannekeng'].objects.link(ori)
        ori.empty_display_size = 0.03
        ori.rotation_mode = 'QUATERNION'
        q_rest = (rig.matrix_world @ bones[f'foot_{s}'].matrix_local).to_quaternion()
        for f in range(WALK_START - 4, WALK_END + 1):
            pitch = foot_pitch[s].get(f, 0.0)
            ori.rotation_quaternion = Quaternion((1, 0, 0), math.radians(pitch)) @ q_rest
            ori.keyframe_insert('rotation_quaternion', frame=f)
        cr = rig.pose.bones[f'foot_{s}'].constraints.new('COPY_ROTATION')
        cr.name = 'Fase B | fot vannrett'
        cr.target, cr.target_space, cr.owner_space = ori, 'WORLD', 'WORLD'
        # vannrett fra bilde 400: i grepet (lett knebøy) følger ellers foten leggen, og tærne går under gulvet
        for f, val in ((1, 0.0), (399, 0.0), (400, 1.0), (WALK_END, 1.0)):
            cr.influence = val
            cr.keyframe_insert('influence', frame=f)
    # armene pendler lett, motsatt av bena (IK-en er av fra bilde 518)
    for n_, sgn in (('upperarm_l', 1), ('upperarm_r', -1)):
        pb = rig.pose.bones[n_]
        pb.rotation_mode = 'QUATERNION'
        mq = bones[n_].matrix_local.to_quaternion()
        for f in [WALK_START - 1] + list(range(WALK_START, WALK_END + 1, 2)) + [WALK_END]:
            lead = (foot_y['r'][f] - foot_y['l'][f]) / STEP_LEN if f >= WALK_START else 0.0   # +1: venstre fot fram
            ang = 9.0 * lead * sgn      # negativ vinkel om x = armen fram (-y); motsatt arm av foten som går fram
            qw = Euler((math.radians(ang), 0, 0)).to_quaternion()
            pb.rotation_quaternion = mq.inverted() @ qw @ mq
            pb.keyframe_insert('rotation_quaternion', frame=f)
        pb.rotation_quaternion = (1, 0, 0, 0)
    report['walk'] = walk_report


def bone_deform(name):
    pb = rig.pose.bones[name]
    return rig.matrix_world @ pb.matrix @ bones[name].matrix_local.inverted() @ rig.matrix_world.inverted()


def rigid_blend(w, c):
    """Stiv bevegelse rundt punktet c som tilsvarer vektene w: vektet rotasjon og vektet posisjon av c."""
    tot = sum(w.values())
    Ds = [(bone_deform(n), x / tot) for n, x in w.items()]
    if len(Ds) == 1:
        return Ds[0][0]
    ref = Ds[0][0].to_quaternion()
    acc = [0.0, 0.0, 0.0, 0.0]
    newc = Vector((0, 0, 0))
    for D, x in Ds:
        q = D.to_quaternion()
        if q.dot(ref) < 0:
            q.negate()
        acc = [a + x * b for a, b in zip(acc, q)]
        newc += (D @ c) * x
    q = Quaternion(acc).normalized()
    return Matrix.Translation(newc) @ q.to_matrix().to_4x4() @ Matrix.Translation(-c)


ROT = {'QUATERNION': 'rotation_quaternion'}


def bake_followers(entries):
    """entries: navn -> (vekter, sentrum). Første nøkkel holder de opprinnelige verdiene eksakt."""
    store = {}
    for name in entries:
        o = bpy.data.objects[name]
        store[name] = (o.matrix_world.copy(), o.location.copy(), o.rotation_euler.copy(),
                       o.rotation_quaternion.copy(), o.scale.copy())
    for f in FRAMES:
        scene.frame_set(f)
        for name, (w, c) in entries.items():
            o = bpy.data.objects[name]
            M0, loc, eul, quat, scl = store[name]
            if f == FRAMES[0]:
                o.location, o.rotation_euler, o.rotation_quaternion, o.scale = loc, eul, quat, scl
            else:
                o.matrix_world = rigid_blend(w, c) @ M0
            o.keyframe_insert('location', frame=f)
            o.keyframe_insert(ROT.get(o.rotation_mode, 'rotation_euler'), frame=f)
            o.keyframe_insert('scale', frame=f)
    scene.frame_set(1)


torso_followers = {}
for o in bpy.data.collections['P3b | motion guides | excluded from GLB'].objects:
    c = base_points(o).mean(0)
    torso_followers[o.name] = (weights_at(o.name, c), Vector(c))
report['torso_followers'] = list(torso_followers)

# ------------------------------------------------------------- hender: IK mot gripepunkter
def fcurve(obj, path):
    for layer in obj.animation_data.action.layers:
        for strip in layer.strips:
            for cb in strip.channelbags:
                fc = cb.fcurves.find(path)
                if fc:
                    return fc
    raise KeyError(path)


fc_lift, fc_cinch = fcurve(root, '["Oppjustert | løft"]'), fcurve(root, '["Oppjustert | snor"]')
fc_waist = fcurve(root, f'["{WAIST}"]')
lift_curve = {f: (fc_lift.evaluate(f), fc_cinch.evaluate(f)) for f in FRAMES}
waist_curve = {f: fc_waist.evaluate(f) for f in FRAMES}

# gripepunkt: stoffets yttersider like under kanalen, der hendene når uten å bøye knærne
Z_GRIP = Z_CH + 0.014
grip = {}
for s, sx in (('l', 1), ('r', -1)):
    cand = np.where((np.abs(B0[:, 2] - Z_GRIP) < 0.006) & (np.abs(B0[:, 1]) < 0.03))[0]
    i = cand[np.argmax(sx * B0[cand, 0])]
    grip[s] = B0[i]
report['grip'] = {k: v.round(3).tolist() for k, v in grip.items()}

pelvis_at, chest_at = {}, {}
for f in FRAMES:
    scene.frame_set(f)
    pelvis_at[f], chest_at[f] = bone_deform('pelvis'), bone_deform('spine_03')
scene.frame_set(1)


def on_pelvis(f, p):
    return np.array(pelvis_at[f] @ Vector(p))


_ZB = ('pelvis', 'thigh_l', 'thigh_r', 'spine_01', 'spine_02', 'spine_03', 'neck_01')
zone_at = {}
for f in range(1, T_END + 1):
    scene.frame_set(f)
    zone_at[f] = {n: bone_deform(n) for n in _ZB}
scene.frame_set(1)


def on_body(f, p):
    """Et punkt på plaggets kropp (hvilestilling) der det står når kroppen er bøyd i bilde f."""
    w = zone_weights(float(p[2]), float(p[0]))
    return sum((np.array(zone_at[f][n] @ Vector(p)) * x for n, x in w.items()), np.zeros(3))


SH0 = {s: Vector(rig.matrix_world @ bones[f'upperarm_{s}'].head_local) for s in 'lr'}


def wrist_at(f, g, s, sx):
    """Håndleddet når fingrene holder punktet g: hånden ligger i forlengelsen av armen."""
    sh = np.array(chest_at[f] @ SH0[s])
    d = g - sh
    L = float(np.linalg.norm(d))
    far = g - 0.085 * d / max(L, 1e-6) + np.array([0.0, -0.015, 0.0])
    close = g + np.array([sx * 0.03, -0.06, -0.075])        # hånden ved kragen: albuen ned, underarmen opp
    a = float(smoothstep(0.24, 0.40, L))
    return close * (1 - a) + far * a


def transform_wrist(f, s, sx, rest):
    """Håndleddets mål i omstillingen, bilde 1–345."""
    pull = wrist_at(f, on_body(f, pull_rest[s][f]), s, sx)
    hem = on_body(f, hem_rest[s][f]) + np.array([sx * 0.01, -0.012, 0.085])
    low = on_body(f, np.array([sx * 0.085, -0.090, ZONES[0][0] - 0.04]))
    low[2] += 0.022 * math.sin(2 * math.pi * (f - 61) / 22) * sx * float(smoothstep(61, 66, f) * (1 - smoothstep(112, 122, f)))
    a_h = float(smoothstep(low[2] - 0.04, low[2] + 0.02, hem[2]))
    hold = low * (1 - a_h) + hem * a_h
    if f <= 13:
        a = float(smoothstep(1, 13, f))
        return rest * (1 - a) + pull * a
    if f <= 49:
        return pull
    if f <= 61:
        a = float(smoothstep(49, 61, f))
        return pull * (1 - a) + hold * a
    if f <= 157:
        return hold
    if f <= 205:
        if s == 'l':
            return hold
        cord = on_body(f, loop_rest[f]) + np.array([-0.005, -0.02, 0.085])
        a = float(smoothstep(157, 169, f))
        return hold * (1 - a) + cord * a
    if f <= 217:
        cord = on_body(f, loop_rest[f]) + np.array([-0.005, -0.02, 0.085])
        start = hold if s == 'l' else cord
        a = float(smoothstep(205, 217, f))
        return start * (1 - a) + pull * a
    if f <= 265:
        return pull
    if f <= 273:
        a = float(smoothstep(265, 273, f))
        return pull * (1 - a) + rest * a
    # Parkas → jakke: åpne (281–297), dra kanten høyere opp på innsiden (303–323), lukke (327–339).
    if f <= 281:
        a = float(smoothstep(273, 281, f))
        return rest * (1 - a) + pull * a
    if f <= 297:
        return pull
    if f <= 303:
        a = float(smoothstep(297, 303, f))
        return pull * (1 - a) + hold * a
    if f <= 323:
        return hold
    if f <= 327:
        a = float(smoothstep(323, 327, f))
        return hold * (1 - a) + pull * a
    if f <= 339:
        return pull
    a = float(smoothstep(339, 345, f))
    return pull * (1 - a) + rest * a


def wrist_from_grip(g, sx):
    return g + np.array([sx * 0.035, 0.0, 0.125])


# Snorlåsen sitter på kanalen og følger løftet stivt; snoren strammer kanalen inn (CINCH_SCALE).
_tog = bpy.data.objects['Side drawcord toggle']
LOCK0 = base_points(_tog).mean(0)
_lth = math.atan2(LOCK0[0], -LOCK0[1])
LOCK_OUT = np.array([math.sin(_lth), -math.cos(_lth), 0.0])
LOCK_CINCH = 1 - (1 - CINCH_SCALE) - 0.03 * (0.5 + 0.5 * math.cos(14 * _lth))
report['lock_rest'] = LOCK0.round(3).tolist()
# høyre hånd løfter siden like bak låsen, så hendene ikke ligger oppå hverandre
_cand = np.where((np.abs(B0[:, 2] - Z_GRIP) < 0.006) & (np.abs(B0[:, 1] - 0.025) < 0.012))[0]
GRIP_SIDE = B0[_cand[np.argmin(B0[_cand, 0])]]
report['grip_side_r'] = GRIP_SIDE.round(3).tolist()


# Høyre hånd tar snorløkka lavere enn låsen og kommer fra utsiden, så hendene ikke ligger i hverandre.
_cl = cord_top[cord_top[:, 2] < cord_top[:, 2].max() - 0.05]
LOOP_LOW = _cl[np.argmin(_cl[:, 0])] if len(_cl) else loop_end
report['cord_loop_low_lifted'] = LOOP_LOW.round(3).tolist()


def lock_at(f, q, cn):
    p = LOCK0 + np.array([0, 0, DELTA_MAX * q])
    p[:2] *= 1 - (1 - LOCK_CINCH) * cn
    return on_pelvis(f, p)


def lock_wrist(f, q, cn):
    """Venstre håndledd når fingrene holder låsen forfra og presser den lett inn mot plagget."""
    g = lock_at(f, q, cn) + LOCK_OUT * (0.012 - 0.004 * cn)
    return wrist_at(f, g, 'l', 1)


def around_front(p0, p1, a, push=0.30):
    """Fra p0 til p1 i en bue foran kroppen (forover er -y), så hånden ikke går gjennom plagget."""
    c = (p0 + p1) / 2 + np.array([0.0, -push, 0.04])
    return (1 - a) ** 2 * p0 + 2 * a * (1 - a) * c + a ** 2 * p1


ik = {}
for s, sx in (('l', 1), ('r', -1)):
    tgt = bpy.data.objects.new(f'Oppjustert | håndmål {s}', None)
    pole = bpy.data.objects.new(f'Oppjustert | albue {s}', None)
    for o in (tgt, pole):
        bpy.data.collections['Figur | nøytral mannekeng'].objects.link(o)
        o.empty_display_size = 0.03
    # I omstillingen peker albuene ned og ut; i livsstramming og oppjustert mest bakover.
    # Venstre albue peker bakover og ned mens hånden holder låsen på motsatt side. Med albuen ut til siden
    # (0,55; 0,15; 1,0) vred overarmen seg i ermet, og armen stakk gjennom over merket (112 piksler i bilde 432).
    raised_poles = ((400, (0.30, 0.55, 1.25)), (410, (0.40, 0.40, 0.80)), (492, (0.40, 0.40, 0.80)), (514, (0.30, 0.55, 1.25))) if s == 'l' else ()
    for f_, loc_ in ((1, (sx * 0.55, -0.10, 0.85)), (345, (sx * 0.55, -0.10, 0.85)), (346, (sx * 0.30, 0.55, 1.25))) + raised_poles + ((520, (sx * 0.30, 0.55, 1.25)),):
        pole.location = Vector(loc_)
        pole.keyframe_insert('location', frame=f_)
    c = rig.pose.bones[f'lowerarm_{s}'].constraints.new('IK')
    c.name = 'Oppjustert | IK'
    c.target, c.pole_target, c.chain_count, c.pole_angle = tgt, pole, 2, math.radians(-90)   # kragebeinet er ikke med: skulderen ligger i ro i plagget
    # kragebeinet hjelper bare litt når hånden må lenger ned enn armlengden
    cl = rig.pose.bones[f'clavicle_{s}']
    cl.ik_stiffness_x = cl.ik_stiffness_y = cl.ik_stiffness_z = 0.9
    cl.use_ik_limit_x = cl.use_ik_limit_z = True
    cl.ik_min_x, cl.ik_max_x = math.radians(-12), math.radians(12)
    cl.ik_min_z, cl.ik_max_z = math.radians(-12), math.radians(12)
    cl.lock_ik_y = True                 # kragebeinet vrir seg ikke om egen akse; ellers faller skulderen inn mot brystet
    ik[s] = (tgt, c)
    rest0 = Vector(rig.matrix_world @ bones[f'hand_{s}'].head_local)
    for f in FRAMES:
        q, cn = lift_curve[f]
        rest = np.array(chest_at[f] @ rest0)
        w_grip = wrist_from_grip(on_pelvis(f, grip[s] + np.array([0, 0, DELTA_MAX * q])), sx)
        if f <= T_END:
            pos = transform_wrist(f, s, sx, rest)
        elif f < W0:
            pos = rest
        elif f < 400:
            # Livet i langform: høyre hånd tar sidesnoren ved hoften og trekker den ut. Venstre hånd henger.
            at0 = on_pelvis(f, loop_end0) + np.array([-0.02, -0.01, 0.078])
            if s == 'l':
                pos = rest
            elif f <= W1:
                a = smoothstep(W0, W1, f)
                pos = rest * (1 - a) + at0 * a
            elif f <= W2 + 2:
                pos = at0 + PULL * waist_curve[f]
            else:
                a = smoothstep(W2 + 2, W2 + 16, f)
                pos = (at0 + PULL) * (1 - a) + rest * a
        elif s == 'l':
            # venstre hånd: over magen til låsen (404–440), holder og presser den inn, slipper (490–514)
            if f <= 404:
                pos = rest
            elif f <= 440:
                pos = around_front(rest, lock_wrist(f, q, cn), float(smoothstep(404, 440, f)))
            elif f <= 490:
                pos = lock_wrist(f, q, cn)
            else:
                pos = around_front(lock_wrist(f, q, cn), rest, float(smoothstep(490, 514, f)))
        else:
            # høyre hånd: løfter siden ved låsen (400–452), tar snoren (452–460), trekker den ut (460–488)
            side = wrist_from_grip(on_pelvis(f, GRIP_SIDE + np.array([0, 0, DELTA_MAX * q])), sx)
            at_cord = on_pelvis(f, LOOP_LOW) + np.array([-0.075, 0.005, 0.01])
            if f <= 412:
                a = smoothstep(400, 412, f)
                pos = rest * (1 - a) + side * a
            elif f <= 452:
                pos = side
            elif f <= 460:
                a = smoothstep(452, 460, f)
                pos = side * (1 - a) + at_cord * a
            elif f <= 488:
                pos = at_cord + PULL * cn
            else:
                a = smoothstep(492, 516, f)
                pos = (at_cord + PULL) * (1 - a) + rest * a
        tgt.location = Vector(pos)
        tgt.keyframe_insert('location', frame=f)
    waist_ik = ((W0, 0.0), (W0 + 6, 1.0), (W2 + 10, 1.0), (W2 + 18, 0.0)) if s == 'r' else ((W0, 0.0),)
    for f, val in ((1, 0.0), (7, 1.0), (266, 1.0), (273, 0.0), (279, 1.0), (340, 1.0), (345, 0.0)) + waist_ik + ((399, 0.0), (400, 0.0), (408, 1.0), (500, 1.0), (518, 0.0)):
        c.influence = val
        c.keyframe_insert('influence', frame=f)
    c.influence = 0.0

# fingrene lukker seg rundt stoffet og snoren
CURL = {'01': 35, '02': 45, '03': 30}
fingers = [b.name for b in bones if b.name.startswith(('index', 'middle', 'ring', 'pinky', 'thumb'))]
for f in FRAMES:
    for s in 'lr':
        if f <= T_END:
            # hempene (9–49), kanten på innsiden (fra 61), snoren (høyre, 163–205), hempene igjen (213–265)
            k = float(smoothstep(8, 13, f) * (1 - smoothstep(49, 54, f)) + 0.45 * smoothstep(56, 62, f) * (1 - smoothstep(100, 125, f))
                      + smoothstep(100, 125, f) * (1 - smoothstep(205, 210, f)) + smoothstep(212, 217, f) * (1 - smoothstep(264, 270, f))
                      + smoothstep(277, 281, f) * (1 - smoothstep(297, 300, f)) + smoothstep(300, 303, f) * (1 - smoothstep(323, 325, f))
                      + smoothstep(325, 327, f) * (1 - smoothstep(339, 342, f)))
            if s == 'r':
                k *= 1 - float(smoothstep(157, 161, f) * (1 - smoothstep(164, 169, f)))
        elif f < W0:
            k = 0.0
        elif f < 400:
            k = 0.0 if s == 'l' else float(smoothstep(W1 - 6, W1, f) * (1 - smoothstep(W2 + 3, W2 + 10, f)))
        elif f < 404:
            k = 0.0
        elif f >= 490:
            k = 1 - smoothstep(490, 500, f)
        elif s == 'l':
            k = smoothstep(432, 442, f)          # venstre hånd lukker seg om låsen når den er framme
        elif f <= 412:
            k = smoothstep(404, 412, f)
        elif 452 < f < 460:
            k = 1 - smoothstep(452, 455, f) + smoothstep(457, 460, f)   # høyre hånd slipper siden og tar snoren
        else:
            k = 1.0
        for n in fingers:
            if not n.endswith('_' + s):
                continue
            pb = rig.pose.bones[n]
            if n.startswith(('thumb_01', 'thumb_02')):
                continue                      # tommelen går gjennom tommelåpningen; bare ytterleddet bøyes
            ang = math.radians(CURL[n.split('_')[1]] * (0.6 if n.startswith('thumb') else 1.0) * k)
            pb.rotation_mode = 'XYZ'
            pb.rotation_euler = (ang, 0.0, 0.0)
            pb.keyframe_insert('rotation_euler', frame=f)
for n in fingers:
    rig.pose.bones[n].rotation_euler = (0.0, 0.0, 0.0)

# ------------------------------------------------------------- stive deler på ermene følger armen
# Logoene på glidelåshempene ligger nesten i flukt med hempen (median 0,03 mm) og forsvinner i hempen på
# avstand. De løftes 0,3 mm langs sin egen normal; formen er uendret.
logo_lift = {}
for obj in [o for o in bpy.data.objects if o.type == 'MESH' and 'original Utekos symbol' in o.name and o.name not in LOCKED]:
    Nl = np.empty(len(obj.data.vertices) * 3, np.float32)
    obj.data.vertices.foreach_get('normal', Nl)
    nl = np.array(obj.matrix_world.to_3x3()) @ Nl.reshape(-1, 3).mean(0)
    if np.linalg.norm(nl) > 1e-6:
        obj.matrix_world.translation += Vector(nl / np.linalg.norm(nl) * 0.0003)
        logo_lift[obj.name] = 0.3
report['pull_logo_lift_mm'] = logo_lift
# Harde deler som sitter sammen (glider, hempe, logo og snor på samme glidelås) får felles vekter fra
# settets midtpunkt; med egne vekter glir logoen inn i hempen når kroppen beveger seg.
hard = [o for o in product if o.name in LOCKED or o.name in HARDWARE]
centers = {o.name: base_points(o).mean(0) for o in hard}
groups_ = []
for n in sorted(centers, key=lambda k: tuple(centers[k])):
    for g in groups_:
        if not (n in LOCKED) == (g[0] in LOCKED):
            continue                     # låste deler (armmerket) holdes for seg
        if min(np.linalg.norm(centers[n] - centers[m]) for m in g) < 0.04:
            g.append(n)
            break
    else:
        groups_.append([n])
arm_followers = {}
for g in groups_:
    c = np.mean([centers[n] for n in g], axis=0)
    w = weights_at(g[0], c)
    for n in g:
        arm_followers[n] = (w, Vector(c))
report['hardware_sets'] = [g for g in groups_ if len(g) > 1]
followers = {**torso_followers, **arm_followers}
assert not set(followers) & set(skinned), 'følgere kan ikke også være festet til skjelettet'
# låste deler (merket, logoen og merkekanten) og harde beslag følger stivt; låste deler er identiske i bilde 1
rigid = {n: v for n, v in followers.items() if bpy.data.objects[n].type != 'CURVE' or n in LOCKED}
report['hardware_rigid'] = sorted(HARDWARE)
bake_followers(rigid)
report['rigid_followers'] = list(rigid)

# Glidelåsbanene (ikke i GLB) er kurver for Follow Path. De deformeres av et gitter (Lattice) som er
# festet til skjelettet med samme vektfelt som maskene, så vognene og glidelåsene følger kroppen.
curve_f = [n for n in followers if n not in rigid]


def family(name):
    if name.startswith(ARM_NAMES):
        return 'arm_' + side_of(base_points(bpy.data.objects[name]))
    return 'hette' if name.startswith(HOOD) else 'kropp'


fam = {}
for n in curve_f:
    fam.setdefault(family(n), []).append(n)
# gitteret må dekke kurvene i alle stillinger i tidslinjen
span = {k: [] for k in fam}
dg = bpy.context.evaluated_depsgraph_get()
for f in (1, 13, 30, 49, 61, 100, 130, 157, 180, 205, 217, 240, 265, 273, 285, 297, 300, 310, 323, 333, 345, 346, 360, 378, 392, 400, 430, 455, 480, 520):
    scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    for k, names in fam.items():
        for n in names:
            e = bpy.data.objects[n].evaluated_get(dg)
            me_ = e.to_mesh()
            if len(me_.vertices):
                A = np.array([e.matrix_world @ v.co for v in me_.vertices])
                span[k] += [A.min(0), A.max(0)]
            e.to_mesh_clear()
scene.frame_set(1)
LAT_H, LAT_MARGIN = 0.02, 0.03
lat_coll = bpy.data.collections.new('Oppjustert | gitter for kurver | ikke i GLB')
scene.collection.children.link(lat_coll)
lat_coll.hide_render = True
report['lattices'] = {}
for k, names in fam.items():
    lo_ = np.min(span[k], axis=0) - LAT_MARGIN
    hi_ = np.max(span[k], axis=0) + LAT_MARGIN
    n_ = np.clip(np.ceil((hi_ - lo_) / LAT_H).astype(int) + 1, 2, 64)
    lt = bpy.data.lattices.new(f'Oppjustert | gitter {k}')
    lt.points_u, lt.points_v, lt.points_w = (int(x) for x in n_)
    lt.interpolation_type_u = lt.interpolation_type_v = lt.interpolation_type_w = 'KEY_LINEAR'
    lob = bpy.data.objects.new(lt.name, lt)
    lat_coll.objects.link(lob)
    # gitterpunktenes lokale koordinater har fast avstand; skalaen gir ønsket størrelse i verden
    co = np.array([p.co[:] for p in lt.points])
    c_lo, c_hi = co.min(0), co.max(0)
    sc_ = (hi_ - lo_) / (c_hi - c_lo)
    lob.scale = Vector(sc_)
    lob.location = Vector(lo_ - c_lo * sc_)
    bpy.context.view_layer.update()
    M_ = np.array(lob.matrix_world)
    LP = np.array([p.co[:] for p in lt.points]) @ M_[:3, :3].T + M_[:3, 3]
    W = np.zeros((len(LP), len(BONESET)))
    for i, q in enumerate(LP):
        rep_name = 'Sleeve stitch' if k.startswith('arm_') else 'Hood' if k == 'hette' else 'Body seam'
        for b_, x in base_weights(rep_name, q, k[-1] if k.startswith('arm_') else None).items():
            W[i, BI[b_]] += x
    assign_groups(lob, twist_split(field_blend(LP, W), LP))
    am = lob.modifiers.new('Mannekeng | kropp', 'ARMATURE')
    am.object = rig
    for n in names:
        o = bpy.data.objects[n]
        lm = o.modifiers.new('Mannekeng | gitter', 'LATTICE')
        lm.object = lob
    assert np.allclose(LP.min(0), lo_, atol=1e-5) and np.allclose(LP.max(0), hi_, atol=1e-5), 'gitteret dekker ikke kurvene'
    report['lattices'][k] = {'points': [int(x) for x in n_], 'cell_cm': ((hi_ - lo_) / (n_ - 1) * 100).round(2).tolist(), 'curves': len(names)}
for lob in lat_coll.objects:
    lob.hide_set(True)
lattice_followers = set(curve_f)
report['lattice_followers'] = sorted(curve_f)

# kontroll: omvrengingens egenskaper er uendret i bilde 1–345
probe = {}
for f in (1, 157, 205, 273, 300, 345, 346, 378):
    scene.frame_set(f)
    probe[f] = [round(float(root[p]), 6) for p in ('P3b | glidelås åpning', 'P3b | innvendig løft', 'P3b | snorstramming')]
report['p3b_props_probe'] = probe
scene.frame_set(1)
after = snapshot()
changed = compare(before, after)
# Konverterte kurver er nå masker (typen endret); geometrien i bilde 1 er kontrollert lik under konverteringen.
report['protected_changed_frame1'] = [n for n in changed if n not in skinned and n not in lattice_followers
                                      and n not in report['converted_curves']]
dev = {}
for n in list(skinned) + sorted(lattice_followers):
    o = bpy.data.objects[n]
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me_ = e.to_mesh()
    A1 = np.array([e.matrix_world @ v.co for v in me_.vertices])
    e.to_mesh_clear()
    m = next(x for x in o.modifiers if x.type in ('ARMATURE', 'LATTICE'))
    m.show_viewport = False
    bpy.context.view_layer.update()
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me_ = e.to_mesh()
    A0 = np.array([e.matrix_world @ v.co for v in me_.vertices])
    e.to_mesh_clear()
    m.show_viewport = True
    dev[n] = float(np.abs(A1 - A0).max())
report['skinned_rest_deviation_m'] = dev
bad = {}
bone_names = {b.name for b in rig.data.bones}
for n in skinned:
    o = bpy.data.objects[n]
    gi = {g.index: g.name for g in o.vertex_groups}
    for v in o.data.vertices:
        ws = [g.weight for g in v.groups if gi[g.group] in bone_names and g.weight > 0]
        if len(ws) > 4 or abs(sum(ws) - 1) > 2e-3:
            bad[n] = bad.get(n, 0) + 1
report['skin_weight_violations'] = bad
assert not bad, f'vekter utenfor fire påvirkninger eller sum 1: {bad}'
# Armene inne i ermene vises aldri (ermet dekker dem), men albuen kan stikke gjennom ermet når armen
# bøyes, fordi huden er lineær. Den skjulte delen av armene tas derfor ut av mannekengen. Håndleddet
# og hånden i mansjetten beholdes. Vektene over er allerede hentet fra den hele figuren.
cuff_top = {}
for s_, nm in (('l', '03 | Left | badge arm cuff with thumb opening'), ('r', '03 | Right cuff with thumb opening')):
    cuff_top[s_] = float(base_points(bpy.data.objects[nm])[:, 2].max())
hidden = set()
for v in fig.data.vertices:
    ws = {fgi[g.group]: g.weight for g in v.groups if fgi[g.group] in rig.data.bones}
    dom = max(ws, key=ws.get) if ws else ''
    if dom[:-2] in ('upperarm', 'lowerarm') and F0[v.index][2] > cuff_top[dom[-1]] + 0.03:
        hidden.add(v.index)
    # Siden bak armhulen er alltid dekket av plagget. Når armen krysser kroppen (oppjustert), kan den synes i
    # glipen mellom ermet og kroppen; den tas ut, så glipen viser plaggets innside.
    p_ = F0[v.index]
    if 1.34 < p_[2] < 1.64 and ((0.10 < abs(p_[0]) < 0.25 and p_[1] > -0.05) or (0.06 < abs(p_[0]) <= 0.10 and p_[1] > 0.02)):   # ikke synlig gjennom åpningen forfra
        hidden.add(v.index)
bm = bmesh.new()
bm.from_mesh(fig.data)
gone = [f for f in bm.faces if all(v.index in hidden for v in f.verts)]
report['figure_hidden_arm_faces'] = len(gone)
bmesh.ops.delete(bm, geom=gone, context='FACES')
loose = [v for v in bm.verts if not v.link_faces]
bmesh.ops.delete(bm, geom=loose, context='VERTS')
bm.to_mesh(fig.data)
bm.free()
fig.data.update()
# ------------------------------------------------------------- frontpanelet henger rett ned når kroppen bøyer seg
# Panelet hører til brystet (vektene følger ryggen), men når det er åpnet, henger det fra festet ved
# hoften. Uten korreksjon svinger det med ryggen, inn i beina. Formnøkkelen «Bøy | panel» flytter de
# hengende punktene slik at de, etter kroppens bevegelse, henger rett ned fra festet. Nøkkelen er
# regnet ut for største bøy (bilde 61) og følger bøyen lineært; kroppen bøyer seg bare mens panelet er åpent.
PANEL_KEY = 'Bøy | panel'
F_LEAN = 61


def rest_points(obj):
    """Punktene i gjeldende bilde uten kroppens bevegelse (skjelettet slått av)."""
    mods = [m_ for m_ in obj.modifiers if m_.type == 'ARMATURE']
    for m_ in mods:
        m_.show_viewport = False
    bpy.context.view_layer.update()
    e_ = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me2 = e_.to_mesh()
    A_ = np.empty(len(me2.vertices) * 3, dtype=np.float32)
    me2.vertices.foreach_get('co', A_)
    e_.to_mesh_clear()
    for m_ in mods:
        m_.show_viewport = True
    M_ = np.array(obj.matrix_world)
    return A_.reshape(-1, 3).astype(float) @ M_[:3, :3].T + M_[:3, 3]


scene.frame_set(1)
p1 = {n: rest_points(bpy.data.objects[n]) for n in skinned if not n.startswith(SLEEVE + ARM_NAMES + HOOD[:1])}
scene.frame_set(F_LEAN)
bpy.context.view_layer.update()
Dm = np.stack([np.array(bone_deform(n)) for n in BONESET])          # (bein, 4, 4) i største bøy
Ppel = np.array(bone_deform('pelvis'))
root[PANEL_KEY] = 0.0
panel_fix = {}
for n, P1 in p1.items():
    obj = bpy.data.objects[n]
    Ph = rest_points(obj)
    if len(Ph) != len(P1) or len(Ph) != len(final[n]):
        continue
    wgt = smoothstep(0.01, 0.04, np.linalg.norm(Ph - P1, axis=1))
    if wgt.max() <= 0:
        continue
    Mv = np.einsum('vb,bij->vij', final[n], Dm)                      # hudens matrise per punkt
    target = Ph @ Ppel[:3, :3].T + Ppel[:3, 3]
    pre = np.einsum('vij,vj->vi', np.linalg.inv(Mv), np.concatenate([target, np.ones((len(target), 1))], 1))[:, :3]
    c_ = (pre - Ph) * wgt[:, None]
    if np.abs(c_).max() < 1e-4:
        continue
    if not keys_of(obj):
        obj.shape_key_add(name='Basis', from_mix=False)
    Pb = read(obj, keys_of(obj)[0])
    key = obj.shape_key_add(name=PANEL_KEY, from_mix=False)
    write(obj, key, Pb + c_)
    add_driver(key, PANEL_KEY, 'q')
    panel_fix[n] = round(float(np.linalg.norm(c_, axis=1).max()) * 100, 1)
scene.frame_set(1)
for f_, a_, _h in LEAN_KEYS:
    root[PANEL_KEY] = a_ / LEAN_MAX
    root.keyframe_insert(data_path=f'["{PANEL_KEY}"]', frame=f_)
root[PANEL_KEY] = 0.0
root.update_tag(refresh={'OBJECT', 'DATA', 'TIME'})
bpy.context.view_layer.update()
report['panel_hangs_straight'] = {'key': PANEL_KEY, 'lean_max_deg': LEAN_MAX, 'objects_max_shift_cm': panel_fix}

# ------------------------------------------------------------- fase B: gulv og skrittformer i plagget
def rest_eval(objs, f):
    """Plaggets form i hvilestilling (uten hud) i bilde f: grunnform + aktive formnøkler, i verdenskoordinater."""
    # alle modifikatorer av (hud, tykkelse, gitter): formnøklene alene gir hvilestillingen, og punkttallet stemmer
    mods = [m for o in objs for m in o.modifiers]
    vis = [m.show_viewport for m in mods]
    for m in mods:
        m.show_viewport = False
    scene.frame_set(f)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    out = {}
    for o in objs:
        e = o.evaluated_get(dg)
        me_ = e.to_mesh()
        if len(me_.vertices) == len(o.data.vertices):
            W = np.empty(len(me_.vertices) * 3, np.float32)
            me_.vertices.foreach_get('co', W)
            M = np.array(e.matrix_world)
            out[o.name] = W.reshape(-1, 3).astype(float) @ M[:3, :3].T + M[:3, 3]
        e.to_mesh_clear()
    for m, v in zip(mods, vis):
        m.show_viewport = v
    return out


def add_delta_key(o, name, D_world, prop, expr):
    if not keys_of(o):
        o.shape_key_add(name='Basis', from_mix=False)
    Pb = read(o, keys_of(o)[0])
    k = o.shape_key_add(name=name, from_mix=False)
    write(o, k, Pb + D_world)
    add_driver(k, prop, expr)
    return float(np.linalg.norm(D_world, axis=1).max())


def hull2(P):
    pts = sorted(set(map(tuple, np.round(P, 5))))
    if len(pts) < 3:
        return np.array(pts)

    def cr(o_, a_, b_):
        return (a_[0] - o_[0]) * (b_[1] - o_[1]) - (a_[1] - o_[1]) * (b_[0] - o_[0])
    lo, up = [], []
    for q in pts:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], q) <= 0:
            lo.pop()
        lo.append(q)
    for q in reversed(pts):
        while len(up) >= 2 and cr(up[-2], up[-1], q) <= 0:
            up.pop()
        up.append(q)
    return np.array(lo[:-1] + up[:-1])


def ray_hull(c, U, H):
    """Avstand fra c langs hver retning i U til ytterste skjæring med polygonet H (0 hvis ingen)."""
    A, Bp = H, np.roll(H, -1, 0)
    E = Bp - A
    out = np.zeros(len(U))
    for i, u in enumerate(U):
        den = u[0] * E[:, 1] - u[1] * E[:, 0]
        ok = np.abs(den) > 1e-12
        w = A - c
        t = np.where(ok, (w[:, 0] * E[:, 1] - w[:, 1] * E[:, 0]) / np.where(ok, den, 1), -1)
        sgm = np.where(ok, (w[:, 0] * u[1] - w[:, 1] * u[0]) / np.where(ok, den, 1), -1)
        hit = ok & (t > 0) & (sgm >= 0) & (sgm <= 1)
        out[i] = t[hit].max() if hit.any() else 0.0
    return out


if WALK:
    garm = [o for o in bpy.data.collections['TechDown | product geometry'].all_objects
            if o.type == 'MESH' and not (o.animation_data and o.animation_data.action)]
    fig = bpy.data.objects['Mannekeng']
    _gfi = {g.index: g.name for g in fig.vertex_groups}
    _bn = {b.name for b in rig.data.bones}
    dom_fig = np.array([max(((_gfi[g.group], g.weight) for g in v.groups if _gfi[g.group] in _bn), key=lambda x: x[1], default=('', 0))[0]
                        for v in fig.data.vertices])
    leg_mask = np.array([d.startswith(('thigh', 'calf', 'foot', 'ball')) for d in dom_fig])

    def figure_world(f):
        scene.frame_set(f)
        bpy.context.view_layer.update()
        e = fig.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me_ = e.to_mesh()
        W = np.empty(len(me_.vertices) * 3, np.float32)
        me_.vertices.foreach_get('co', W)
        M = np.array(e.matrix_world)
        e.to_mesh_clear()
        return W.reshape(-1, 3).astype(float) @ M[:3, :3].T + M[:3, 3]

    # -- gulvet: i langform (før løftet) hviler kanten på gulvet i stedet for å gå gjennom det
    FLOOR_Z = float(figure_world(400)[:, 2].min())
    P400 = rest_eval(garm, 400)
    lowest = min(float(P[:, 2].min()) for P in P400.values())
    depth = FLOOR_Z - lowest
    pool = {}
    # r8b (prosjekteier 6. desember): stoffet under gulvet ble klemt flatt mot gulvet og bredt utover, og det sto
    # som en «dam» rundt plagget. Nå presses de nederste H_POOL over gulvet jevnt sammen i høyden (ingen spredning
    # utover), og kanten står på gulvet. Tåbulen fra trinn 02 fjernes, for stoffet som lå over tærne flyttes opp
    # på leggen; clear_body holder i stedet stoffet som nå står ved føttene, utenfor dem.
    # Kanten står ikke like lavt rundt hele plagget (bak henger den lavere enn foran). Laveste punkt måles derfor
    # per retning rundt nederkanten, så hele kanten når gulvet og dekker føttene, også foran.
    H_POOL, T1 = 0.55, 0.6
    top = FLOOR_Z + H_POOL
    a_lin = 2 / (1 + T1)
    _all = np.concatenate([P for P in P400.values() if P[:, 2].min() < top])
    c_hem = _all[_all[:, 2] < lowest + 0.10, :2].mean(0)
    NA_H = 72

    def _ang(P):
        return np.floor((np.arctan2(P[:, 1] - c_hem[1], P[:, 0] - c_hem[0]) + math.pi) / (2 * math.pi) * NA_H).astype(int) % NA_H
    lo_a = np.full(NA_H, np.inf)
    np.minimum.at(lo_a, _ang(_all), _all[:, 2])
    _ok = np.isfinite(lo_a)
    _x = np.arange(NA_H)
    lo_a = np.interp(_x, _x[_ok], lo_a[_ok], period=NA_H)
    for _ in range(3):        # glatt rundt, men aldri over det laveste punktet i retningen
        lo_a = np.minimum(lo_a, (np.roll(lo_a, 1) + lo_a + np.roll(lo_a, -1)) / 3)

    def pool_lift(P):
        """Løft per punkt: lineær sammenpressing nederst, myk overgang til null ved top (aldri brattere enn a_lin)."""
        lo = lo_a[_ang(P)]
        span = top - lo
        t = np.clip((P[:, 2] - lo) / span, 0.0, 1.0)
        return (FLOOR_Z + 0.004 - lo) * np.where(t <= T1, 1 - a_lin * t, a_lin / (2 * (1 - T1)) * (1 - t) ** 2)

    pressed = {}
    for o in garm:
        P = P400.get(o.name)
        if P is None or P[:, 2].min() > top:
            continue
        Q = P - toe_cover[o.name] if o.name in toe_cover else P.copy()
        Q[:, 2] = np.maximum(Q[:, 2] + pool_lift(P), FLOOR_Z + 0.002)
        pressed[o.name] = (P, Q)
    # Klaring for føttene som et glatt felt over retning × høyde (utvidet, så glattet), ikke punktvis skyving:
    # punktvis ga kantete buler ved tærne. Feltet skyver alle delene likt, så sømmer og fôr følger kroppen.
    NA_T, DZ_T = 90, 0.01
    ZT = np.arange(FLOOR_Z, FLOOR_Z + 0.36, DZ_T)

    def _bins(Q):
        ta = (np.arctan2(Q[:, 0], -Q[:, 1]) + math.pi) / (2 * math.pi) * NA_T - 0.5
        tz = np.clip((Q[:, 2] - ZT[0]) / DZ_T, 0, len(ZT) - 1.000001)
        return ta, tz
    Qb = pressed[body.name][1]
    rq = np.hypot(Qb[:, 0], Qb[:, 1])
    need_b = np.where(Qb[:, 2] < ZT[-1], np.maximum(interp(r_body, theta(Qb), Qb[:, 2]) + C_MIN + 0.004 - rq, 0.0), 0.0)
    ta, tz = _bins(Qb)
    LT = np.zeros((NA_T, len(ZT)))
    np.maximum.at(LT, (np.round(ta).astype(int) % NA_T, np.round(tz).astype(int)), need_b)
    for _ in range(3):
        LT = np.maximum.reduce([LT, np.roll(LT, 1, 0), np.roll(LT, -1, 0),
                                np.pad(LT, ((0, 0), (1, 0)), mode='edge')[:, :-1], np.pad(LT, ((0, 0), (0, 1)), mode='edge')[:, 1:]])
    for _ in range(5):
        LT = (np.roll(LT, 1, 0) + 2 * LT + np.roll(LT, -1, 0)) / 4
        LP = np.pad(LT, ((0, 0), (1, 1)), mode='edge')
        LT = (LP[:, :-2] + 2 * LP[:, 1:-1] + LP[:, 2:]) / 4
    LT[:, -4:] *= np.linspace(1, 0, 4)       # feltet ebber ut øverst

    def feet_push(Q):
        ta, tz = _bins(Q)
        a0 = np.floor(ta).astype(int)
        wa = ta - a0
        a0 %= NA_T
        a1 = (a0 + 1) % NA_T
        z0 = np.floor(tz).astype(int)
        wz = tz - z0
        z1 = np.minimum(z0 + 1, len(ZT) - 1)
        v = (LT[a0, z0] * (1 - wa) + LT[a1, z0] * wa) * (1 - wz) + (LT[a0, z1] * (1 - wa) + LT[a1, z1] * wa) * wz
        return np.where(Q[:, 2] < ZT[-1], v, 0.0)
    toes_out = {}
    for name, (P, Q) in pressed.items():
        o = bpy.data.objects[name]
        r = np.maximum(np.hypot(Q[:, 0], Q[:, 1]), 1e-9)
        push = feet_push(Q)
        if small_rigid(o, P):
            push[:] = push.max()
        Q = Q.copy()
        Q[:, :2] *= ((r + push) / r)[:, None]
        Q, lack = clear_body(Q, rigid=small_rigid(o, P))
        toes_out[name] = [round(float(push.max()) * 1000, 1), round(lack * 1000, 2)]
        pool[name] = round(add_delta_key(o, 'Gulv | hviler', Q - P, 'Oppjustert | løft',
                                         f'max(0.0, 1.0 - q*{DELTA_MAX / max(depth, 1e-3):.5f})') * 100, 2)
    report['floor'] = {'z': round(FLOOR_Z, 4), 'garment_below_floor_cm': round(depth * 100, 2), 'objects_max_shift_cm': pool,
                       'pool_height_m': H_POOL, 'hem_low_per_direction_m': [round(float(lo_a.min()), 4), round(float(lo_a.max()), 4)],
                       'min_height_ratio': round(float((1 - a_lin * (FLOOR_Z + 0.004 - lo_a) / (top - lo_a)).min()), 3),
                       'feet_field_and_residual_mm': {k: v for k, v in toes_out.items() if max(v) > 0}}

    # Går plagget likevel under gulvet i noe bilde (400–470), løfter «Gulv | bøy» kanten like mye, med vekt etter
    # hvor dypt det ellers går. Siden r8b står bekkenet i ro i grepet (ingen knebøy), så behovet ventes å være lite.
    def garment_world(f):
        scene.frame_set(f)
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        res = {}
        for o in garm:
            e = o.evaluated_get(dg)
            m = e.to_mesh()
            W = np.empty(len(m.vertices) * 3, np.float32)
            m.vertices.foreach_get('co', W)
            M = np.array(e.matrix_world)
            e.to_mesh_clear()
            if o.name in P400 and len(W) == P400[o.name].size:
                res[o.name] = W.reshape(-1, 3).astype(float) @ M[:3, :3].T + M[:3, 3]
        return res
    root['Gulv | bøy'] = 0.0
    bend_frames = range(400, 471)
    # Modifikatorer som endrer punkttallet (stofftykkelse 0,85 mm, fasing på beslag) slås av mens behovet måles;
    # bare skjelettet er på. Tykkelsen tas med som margin.
    solid = [m for o in garm for m in o.modifiers if m.type != 'ARMATURE' and m.show_viewport]
    for m in solid:
        m.show_viewport = False
    worlds = {f: garment_world(f) for f in bend_frames}
    for m in solid:
        m.show_viewport = True
    missing = sorted({o.name for o in garm if o.name in P400} - set(worlds[400]))
    assert not missing, ('garment_world skipped', [(n, [m.type for m in bpy.data.objects[n].modifiers]) for n in missing])
    need = {f: max(0.0, FLOOR_Z + 0.002 - min(float(P[:, 2].min()) for P in worlds[f].values())) for f in bend_frames}
    fw = max(need, key=need.get)
    bend = {'worst_frame': fw, 'below_floor_mm': round(need[fw] * 1000, 2)}
    if need[fw] > 0.0005:
        moved = {}
        for o in garm:
            P = worlds[fw].get(o.name)
            if P is None or P[:, 2].min() > FLOOR_Z + 0.003:
                continue
            # Jevnt løft av de nederste 15 cm (myk overgang oppover), ikke klemming per punkt: klemmingen
            # bretter panelet, og stofftykkelsen (Solidify, jevn tykkelse) gir da pigger på opptil 235 mm.
            lift = max(0.0, FLOOR_Z + 0.003 - float(P[:, 2].min()))
            D = np.zeros_like(P)
            D[:, 2] = lift * (1 - smoothstep(FLOOR_Z, FLOOR_Z + 0.15, P[:, 2]))
            moved[o.name] = round(add_delta_key(o, 'Gulv | bøy', D, 'Gulv | bøy', 'q') * 1000, 2)
        for f in range(399, 472):
            root['Gulv | bøy'] = min(1.0, need.get(f, 0.0) / need[fw])
            root.keyframe_insert(data_path='["Gulv | bøy"]', frame=f)
        root['Gulv | bøy'] = 0.0
        bend['objects_max_shift_mm'] = moved
    report['floor']['bend'] = bend

    # -- skrittformene: nederdelen formes rundt begge bena i dobbeltstøtten, med samme omkrets
    # Skrittformene beregnes hvert STRIDE_EVERY bilde gjennom hele gangen (også midt i svingfasen, der kneet
    # på svingbenet går lengst fram), og hver form blandes inn med en trekantvekt mellom nabobildene.
    CLEAR = 0.025
    STRIDE_EVERY = 2
    stride_frames = sorted(set(range(WALK_START, WALK_END + 1, STRIDE_EVERY)) | {WALK_END})
    for fstar in stride_frames:
        root[f'Gange | bilde {fstar}'] = 0.0
    pel_rest = np.array(rig.matrix_world @ bones['pelvis'].matrix_local)
    Bbase = base_points(body)
    lower_body = Bbase[:, 2] < Z_CH - 0.005
    me_b = body.data
    Eb = np.empty(len(me_b.edges) * 2, np.int32)
    me_b.edges.foreach_get('vertices', Eb)
    Eb = Eb.reshape(-1, 2)
    stride = {}
    for fstar in stride_frames:
        key_name = f'Gange | bilde {fstar}'
        # Bena i nabobildene (±STRIDE_EVERY-1) tas med, i bekkenets hvilerom for hvert bilde: da dekker også
        # blandingen mellom to prøvebilder bena i bildene imellom, selv når foten flytter seg raskt.
        parts = []
        for fw in range(fstar - STRIDE_EVERY + 1, fstar + STRIDE_EVERY):
            if not WALK_START - 1 <= fw <= WALK_END:
                continue
            Fw = figure_world(fw)
            pel_pose = np.array(rig.matrix_world @ rig.pose.bones['pelvis'].matrix)
            T = pel_rest @ np.linalg.inv(pel_pose)
            parts.append(Fw[leg_mask] @ T[:3, :3].T + T[:3, 3])
        legs = np.concatenate(parts)
        Pl = rest_eval(garm, fstar)
        B = Pl[body.name]
        D = np.zeros_like(B)
        req = np.zeros(len(B))
        cen = np.zeros((len(B), 2))
        idx = np.nonzero(lower_body)[0]
        # Et glatt felt over høyde × retning: radiusfaktor per 1,2 cm-bånd og 5°. Bånd uten nok punkter eller
        # uten ben interpoleres fra naboene, så ingen ring blir stående igjen (frynser), og hvert punkt får
        # faktoren interpolert i høyde og retning.
        DZ, NA = 0.012, 72
        ang = (np.arange(NA) + 0.5) / NA * 2 * math.pi - math.pi
        UA = np.stack([np.cos(ang), np.sin(ang)], 1)
        zb_all = B[idx, 2]
        b0, b1 = int(np.floor(zb_all.min() / DZ)), int(np.floor(zb_all.max() / DZ))
        nb = b1 - b0 + 1
        Cz = np.full((nb, 2), np.nan)
        Rout = np.full((nb, NA), np.nan)
        Rreq = np.zeros((nb, NA))
        s_raw = np.ones(nb)
        has_leg = np.zeros(nb, bool)
        for i in range(nb):
            zc = (b0 + i + 0.5) * DZ
            sel = idx[np.abs(B[idx, 2] - zc) < DZ]
            if len(sel) < 24:
                continue
            c = B[sel, :2].mean(0)
            rv = B[sel, :2] - c
            rc = np.maximum(np.linalg.norm(rv, axis=1), 1e-6)
            ab = ((np.arctan2(rv[:, 1], rv[:, 0]) + math.pi) / (2 * math.pi) * NA).astype(int) % NA
            r_out = np.zeros(NA)
            np.maximum.at(r_out, ab, rc)
            filled = r_out > 0
            if filled.sum() < NA // 3:
                continue
            r_out = np.interp(ang, ang[filled], r_out[filled], period=2 * math.pi)
            r_out = np.convolve(np.pad(r_out, 2, mode='wrap'), np.ones(5) / 5, mode='valid')
            Cz[i], Rout[i] = c, r_out
            Lg = legs[np.abs(legs[:, 2] - zc) < 0.015]
            if len(Lg) < 6:
                continue
            ring = np.concatenate([Lg[:, :2] + CLEAR * np.array([math.cos(a_), math.sin(a_)]) for a_ in np.linspace(0, 2 * math.pi, 12, endpoint=False)])
            rr_a = ray_hull(c, UA, hull2(ring))
            has_leg[i] = True
            Rreq[i] = rr_a

            def perim(r):
                Q = c + UA * r[:, None]
                return float(np.linalg.norm(Q - np.roll(Q, -1, 0), axis=1).sum())
            p0 = perim(r_out)
            if perim(np.maximum(rr_a, r_out)) > p0:
                lo_s, hi_s = 0.55, 1.0
                for _ in range(30):
                    mid = (lo_s + hi_s) / 2
                    if perim(np.maximum(rr_a, r_out * mid)) > p0:
                        hi_s = mid
                    else:
                        lo_s = mid
                s_raw[i] = lo_s
        ok_rows = ~np.isnan(Cz[:, 0])
        zi = np.arange(nb)
        for j in range(2):
            Cz[:, j] = np.interp(zi, zi[ok_rows], Cz[ok_rows, j])
        for j in range(NA):
            Rout[:, j] = np.interp(zi, zi[ok_rows], Rout[ok_rows, j])
        # skaleringen glattes over høyden (aldri over det båndet selv tåler)
        s_s = s_raw.copy()
        for _ in range(8):
            s_s = np.minimum(s_raw, np.convolve(np.pad(s_s, 2, mode='edge'), np.ones(5) / 5, mode='valid'))
        KF = np.maximum(Rreq, Rout * s_s[:, None]) / np.maximum(Rout, 1e-6)
        for _ in range(4):        # glatt også over høyden per retning, men aldri innenfor bena
            KFp = np.pad(KF, ((1, 1), (0, 0)), mode='edge')
            KF = np.maximum(Rreq / np.maximum(Rout, 1e-6), 0.25 * KFp[:-2] + 0.5 * KFp[1:-1] + 0.25 * KFp[2:])
        # per punkt: lineært i høyde, lineært i retning
        def field(P):
            tz = np.clip(P[:, 2] / DZ - 0.5 - b0, 0, nb - 1)
            i0 = np.minimum(np.floor(tz).astype(int), max(nb - 2, 0))
            i1 = np.minimum(i0 + 1, nb - 1)
            wz = np.clip(tz - i0, 0, 1)[:, None]
            cv = Cz[i0] * (1 - wz) + Cz[i1] * wz
            rv = P[:, :2] - cv
            rc = np.maximum(np.linalg.norm(rv, axis=1), 1e-6)
            ta = (np.arctan2(rv[:, 1], rv[:, 0]) + math.pi) / (2 * math.pi) * NA - 0.5
            a0 = np.floor(ta).astype(int) % NA
            a1 = (a0 + 1) % NA
            wa = ta - np.floor(ta)

            def bil(G):
                g0 = G[i0, a0] * (1 - wa) + G[i0, a1] * wa
                g1 = G[i1, a0] * (1 - wa) + G[i1, a1] * wa
                return g0 * (1 - wz[:, 0]) + g1 * wz[:, 0]
            Df = np.zeros_like(P)
            Df[:, :2] = rv / rc[:, None] * (rc * bil(KF) - rc)[:, None]
            return Df, rc, bil(Rout), bil(Rreq), cv
        Df_b, rc, ro_v, rq_v, cv = field(B[idx])
        D[idx] = Df_b
        D_field = D.copy()
        req[idx] = np.where(rc >= ro_v - 0.004, rq_v, 0.0)      # bare ytterflaten må ligge utenfor bena
        cen[idx] = cv
        # glatt overgang mellom ringene, men aldri innenfor bena
        deg = np.bincount(Eb.ravel(), minlength=len(B)).astype(float)
        for _ in range(12):
            acc = np.stack([np.bincount(Eb[:, 0], weights=D[Eb[:, 1], i], minlength=len(B)) +
                            np.bincount(Eb[:, 1], weights=D[Eb[:, 0], i], minlength=len(B)) for i in range(3)], 1)
            D = np.where(lower_body[:, None], 0.5 * D + 0.5 * acc / np.maximum(deg, 1)[:, None], 0.0)
        Q = B[:, :2] + D[:, :2]
        rq = np.linalg.norm(Q - cen, axis=1)
        short = lower_body & (req > 0) & (rq < req)
        if short.any():
            u_ = (Q[short] - cen[short]) / np.maximum(rq[short], 1e-6)[:, None]
            D[short, :2] = cen[short] + u_ * req[short][:, None] - B[short, :2]
        info = {'frame': fstar, 'body_max_cm': round(add_delta_key(body, key_name, D, key_name, 'q') * 100, 2),
                'ring_scale_min': round(float(s_s.min()), 3), 'rings_at_scale_floor': int((s_raw <= 0.551).sum()), 'rings': len(s_raw)}
        # samme forskyvning for delene som ligger på nederdelen (fôr, sømmer, snorer, baklomme)
        kd = KDTree(int(lower_body.sum()))
        li = np.nonzero(lower_body)[0]
        for j, i in enumerate(li):
            kd.insert(B[i], j)
        kd.balance()
        moved = {}
        for o in garm:
            if o == body or o.name not in Pl:
                continue
            P = Pl[o.name]
            near = [kd.find(q) for q in P]
            dist = np.array([n_[2] for n_ in near])
            if dist.min() > 0.08:
                continue
            # Lagene skaleres med samme felt som kroppen (rekkefølgen utover bevares), pluss kroppens glatting
            # og bena-klaring fra nærmeste kroppspunkt.
            nb_i = np.array([li[n_[1]] for n_ in near])
            in_z = ((P[:, 2] >= b0 * DZ - 0.02) & (P[:, 2] <= (b1 + 1) * DZ + 0.02)).astype(float)[:, None]
            Do = (field(P)[0] * in_z + (D[nb_i] - D_field[nb_i])) * (1 - smoothstep(0.045, 0.08, dist))[:, None]
            if np.abs(Do).max() > 1e-5:
                moved[o.name] = round(add_delta_key(o, key_name, Do, key_name, 'q') * 100, 2)
        info['objects'] = moved
        stride[key_name] = info
    for i, fstar in enumerate(stride_frames):
        prev_f = stride_frames[i - 1] if i else None
        next_f = stride_frames[i + 1] if i + 1 < len(stride_frames) else None
        prop = f'["Gange | bilde {fstar}"]'
        for f in range(WALK_START - 1, WALK_END + 1):
            if f == fstar:
                w = 1.0
            elif f < fstar:
                w = (f - prev_f) / (fstar - prev_f) if prev_f is not None and f > prev_f else 0.0
            else:
                w = (next_f - f) / (next_f - fstar) if next_f is not None and f < next_f else 0.0
            root[f'Gange | bilde {fstar}'] = w
            root.keyframe_insert(data_path=prop, frame=f)
        root[f'Gange | bilde {fstar}'] = 0.0
        for fc in (root.animation_data.action.fcurves if hasattr(root.animation_data.action, 'fcurves') else []):
            if fc.data_path == prop:
                for kp in fc.keyframe_points:
                    kp.interpolation = 'LINEAR'
    report['stride_keys'] = stride
    # glidelåsvognene følger glidelåsbanen; i gangen følger de i tillegg brystkassen (uten sprang i bilde 520)
    scene.frame_set(WALK_START - 1)
    bpy.context.view_layer.update()
    Mt = rig.matrix_world @ rig.pose.bones['spine_03'].matrix
    for car in [o for o in bpy.data.objects if o.name.startswith('P3b | original slider carriage')]:
        co_ = car.constraints.new('CHILD_OF')
        co_.name = 'Fase B | følger brystet i gangen'
        co_.target, co_.subtarget = rig, 'spine_03'
        co_.inverse_matrix = Mt.inverted()
        for f_, val in ((WALK_START - 2, 0.0), (WALK_START - 1, 1.0)):
            co_.influence = val
            co_.keyframe_insert('influence', frame=f_)
    scene['bevegelse'] = 'oppjustert-gange'
    # Stegene (kildebilder) som viseren viser under avspillingen; overgangene følger tidslinjen over.
    scene['bevegelse_steg'] = json.dumps([[400, 'Langform'], [404, 'Tar tak ved snorlåsen'], [416, 'Løfter nederdelen'],
                                          [452, 'Tar snoren'], [460, 'Strammer sidesnoren'],
                                          [488, 'Slipper taket'], [505, 'Oppjustert'], [WALK_START, 'Går fire skritt'],
                                          [WALK_FIRST_SWING + WALK_STEPS * STEP_FRAMES, 'Står oppjustert']], ensure_ascii=False)
    scene['bevegelse_bilder'] = [400, WALK_END]
    scene['gulv_z'] = FLOOR_Z
    scene.frame_set(1)

# Når hendene målene sine? Avstand mellom håndleddet og målet i utvalgte bilder.
reach = {}
for f in (13, 30, 49, 61, 90, 125, 140, 157, 169, 190, 205, 217, 240, 265, 281, 297, 303, 313, 323, 333, 358, 378, 412, 430, 440, 452, 460, 474, 488):
    scene.frame_set(f)
    bpy.context.view_layer.update()
    reach[f] = {s: round(float(((rig.matrix_world @ rig.pose.bones[f'hand_{s}'].head) - ik[s][0].matrix_world.translation).length) * 100, 2)
                for s in 'lr'}
scene.frame_set(1)
report['wrist_to_target_cm'] = reach
identity = identity_objects(ROOT / 'references/identity-lock.json')
import hashlib  # noqa: E402
report['identity_lock'] = {n: hashlib.sha256(json.dumps(after[n], sort_keys=True).encode()).hexdigest() == h for n, h in identity.items()}
json.dump(report, open(REPORT, 'w'), indent=1, ensure_ascii=False, default=float)
bpy.ops.wm.save_as_mainfile(filepath=str(DEST), compress=True, copy=True)
print('OPPJUSTERT_OK', DEST)
