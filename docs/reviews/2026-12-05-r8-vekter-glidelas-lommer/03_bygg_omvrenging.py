"""Revisjon 7 (4. desember 2026): samme skript som revisjon 5, nye kildefiler (r7, ermet følger armen).

Revisjon 5, trinn 3 (samme skript som revisjon 4, ny kilde): omvrenging på konstruksjonsstudien med figuren på 157 cm som hindring.

  Blender --background --factory-startup source/studies/techdown-parkas-liten-r8-figur.blend \
    --python docs/reviews/2026-12-05-r8-vekter-glidelas-lommer/03_bygg_omvrenging.py -- DEST.blend RAPPORT.json

Samme mekanisme, nøkler, drivere og tidslinje som revisjon 2 og 3 (docs/p3/omvrenging-mekanisme.md):
innerlaget ligger mellom kroppen og ytterlaget, og snoren strammer kanten inn til kroppen, ikke gjennom
den. Eneste endring i metoden: frontpanelets topp leses fra grunnformen, fordi halstoppen foran nå står
høyere enn hettesømmen bak.
"""
import hashlib
import json
import math
from pathlib import Path
import sys

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'scripts'))
from garment_state import snapshot, compare  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:]
DEST = Path(ARGS[0]).resolve()
REPORT = Path(ARGS[1]).resolve() if len(ARGS) > 1 else None
SOURCE = ROOT / 'source/studies/techdown-parkas-liten-r8-figur.blend'
if Path(bpy.data.filepath).resolve() != SOURCE.resolve():
    raise RuntimeError('Åpne techdown-parkas-liten-r8-figur.blend før bygging')
if DEST.exists():
    raise RuntimeError(f'DEST finnes allerede: {DEST}')

scene = bpy.context.scene
root = bpy.data.objects['Utekos TechDown - Havdyp']
product = list(bpy.data.collections['TechDown | product geometry'].objects)
body = bpy.data.objects['01 | continuous quilted body']
report = {'source': str(SOURCE), 'dest': str(DEST)}

OPEN = [f'P3b | glidelås åpning {k:02d}/16' for k in range(1, 17)]
LIFT = [f'P3b | innvendig løft {k:02d}/16' for k in range(1, 17)]
CINCH = 'P3b | snorstramming'
JACKET = [f'Liten | jakkebrett {i}' for i in range(1, 5)]
NECK = 1.745          # skjøten mellom hetteskall og ytterstoff midt bak
LONG_CM, PARKA_CM, JACKET_CM = 152, 103, 80


# ---------------------------------------------------------------- nøkkel-IO
def read(obj, key):
    """Verdenskoordinater for alle punkter i en formnøkkel, inkl. Bezier-håndtak."""
    M = np.array(obj.matrix_world)
    if obj.type == 'MESH':
        a = np.empty(len(key.data) * 3, dtype=np.float32)
        key.data.foreach_get('co', a)
        P = a.reshape(-1, 3).astype(float)
    else:
        pts = []
        for d in key.data:
            if hasattr(d, 'handle_left'):
                pts += [d.handle_left[:], d.co[:], d.handle_right[:]]
            else:
                pts.append(d.co[:3])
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
    assert i == len(L), obj.name


def keys_of(obj):
    sk = getattr(obj.data, 'shape_keys', None)
    return sk.key_blocks if sk else {}


def key_hashes(objs):
    out = {}
    for o in objs:
        for k in keys_of(o):
            out[f'{o.name}::{k.name}'] = hashlib.sha256(read(o, k).astype(np.float32).tobytes()).hexdigest()
    return out


def smooth1(a, n):
    """Glidende middel langs siste akse med speilet kant."""
    if n < 2:
        return a
    pad = n // 2
    b = np.pad(a, [(0, 0)] * (a.ndim - 1) + [(pad, pad)], mode='edge')
    k = np.ones(n) / n
    return np.apply_along_axis(lambda v: np.convolve(v, k, mode='valid'), -1, b)[..., :a.shape[-1]]


def minfilter1(a, n):
    pad = n // 2
    b = np.pad(a, [(0, 0)] * (a.ndim - 1) + [(pad, pad)], mode='edge')
    out = np.full(a.shape, np.inf)
    for i in range(n):
        out = np.minimum(out, b[..., i:i + a.shape[-1]])
    return out


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


scene.frame_set(1)
_hood = bpy.data.objects['04 | hood outer shell']
_ev = _hood.evaluated_get(bpy.context.evaluated_depsgraph_get())
_pts = np.array([_ev.matrix_world @ v.co for v in _ev.to_mesh().vertices])
_ev.to_mesh_clear()
NECK = float(_pts[(abs(_pts[:, 0]) < .0001) & (_pts[:, 1] > .04), 2].min())
before = snapshot()
all_keys_before = key_hashes(product)
open_objs = [o for o in product if OPEN[-1] in keys_of(o)]
lift_objs = [o for o in product if LIFT[-1] in keys_of(o)]
cinch_objs = [o for o in product if CINCH in keys_of(o)]
base = {o.name: read(o, keys_of(o)[0]) for o in product if keys_of(o)}
report['objects'] = {'open': [o.name for o in open_objs], 'lift': [o.name for o in lift_objs],
                     'cinch': [o.name for o in cinch_objs]}

# ====================================================================== PANEL
old_open = {o.name: [read(o, keys_of(o)[n]) for n in OPEN] for o in open_objs}
panel = {o.name: np.linalg.norm(old_open[o.name][-1] - base[o.name], axis=1) > 0.002 for o in open_objs}
B0 = base[body.name]
bp = B0[panel[body.name]]
Z_H = float(np.percentile(bp[np.abs(bp[:, 0]) < 0.05, 2], 0.5))
center = bp[np.abs(bp[:, 0]) < 0.012]
Z_PTOP = float(center[:, 2].max())                # panelets øvre kant midt foran
zb = np.arange(Z_H, max(1.76, Z_PTOP + 0.005), 0.005)
yc = np.array([np.median(center[np.abs(center[:, 2] - z) < 0.006, 1]) if np.any(np.abs(center[:, 2] - z) < 0.006) else np.nan
               for z in zb])
ok = ~np.isnan(yc)
yc = np.interp(zb, zb[ok], yc[ok])
yc = smooth1(yc[None], 9)[0]
dyz = np.gradient(yc, zb)
sb = np.concatenate([[0], np.cumsum(np.sqrt(1 + dyz[1:] ** 2) * np.diff(zb))])
# Sidekrumning: y - y_c(z) = a(z) x² for panelets stoff.
av = []
for z, y0 in zip(zb, yc):
    s = bp[np.abs(bp[:, 2] - z) < 0.01]
    x2 = s[:, 0] ** 2
    av.append(float(np.sum(x2 * (s[:, 1] - y0)) / max(np.sum(x2 * x2), 1e-9)) if len(s) > 8 else np.nan)
av = np.array(av)
ok = ~np.isnan(av)
av = smooth1(np.interp(zb, zb[ok], av[ok])[None], 9)[0]
S_TOP = float(np.interp(max(1.745, Z_PTOP), zb, sb))
R_B = 0.022     # bøyeradius i panelets rull (omtrent halve panelets tykkelse)
K_WRAP = 0.4    # hengende panel legger kantene mot nederdelen
GAP = 0.008
HANG_BACK = 0.025

# Gliderens høyde for hver åpningsgrad, lest fra den native banefølgeren.
carriages = [bpy.data.objects['P3b | original slider carriage -1'], bpy.data.objects['P3b | original slider carriage 1']]
pz = []
for f in range(1, 50):
    scene.frame_set(f)
    pz.append((float(root['P3b | glidelås åpning']), float(np.mean([c.matrix_world.translation.z for c in carriages]))))
pz = np.array(sorted(set(pz)))
scene.frame_set(1)
report['panel'] = {'hinge_z': Z_H, 'top_z': Z_PTOP, 'top_s': S_TOP, 'bend_radius': R_B, 'slider_z_p0': float(pz[0, 1]),
                   'slider_z_p1': float(pz[-1, 1]), 'lateral_a_range': [float(av.min()), float(av.max())]}


def panel_frame(P):
    s = np.interp(P[:, 2], zb, sb, left=-1.0, right=None)
    s = np.where(P[:, 2] > zb[-1], sb[-1] + (P[:, 2] - zb[-1]), s)
    y0 = np.interp(P[:, 2], zb, yc)
    a = np.interp(P[:, 2], zb, av)
    lat = a * P[:, 0] ** 2
    rest = P[:, 1] - y0 - lat
    t = np.stack([np.interp(P[:, 2], zb, dyz), np.ones(len(P))], 1)
    t /= np.linalg.norm(t, axis=1)[:, None]
    return s, lat, rest, t


PF = {o.name: panel_frame(base[o.name]) for o in open_objs}


def curve_at(s_val):
    z = np.interp(s_val, sb, zb)
    y = np.interp(z, zb, yc)
    t = np.array([np.interp(z, zb, dyz), 1.0])
    return np.array([y, z]), t / np.linalg.norm(t)


def panel_state(p):
    """Panelets punkter for åpningsgrad p (0 lukket, 1 helt åpent og hengende)."""
    zs = max(float(np.interp(p, pz[:, 0], pz[:, 1])), Z_H)
    s_f = float(np.interp(zs, zb, sb))
    L = S_TOP - s_f
    B, t0 = curve_at(s_f)
    n0 = np.array([-t0[1], t0[0]])          # forover (-y)
    # Rullen dreier til panelet peker rett ned; deretter henger det loddrett.
    A_FULL = math.atan2(-t0[0], -t0[1]) % (2 * math.pi)
    A = min(A_FULL, L / R_B) if L > 0 else 0.0
    out, free = {}, {}
    for o in open_objs:
        P = base[o.name].copy()
        s, lat, rest, t = PF[o.name]
        m = panel[o.name] & (s > s_f)
        free[o.name] = m
        if not m.any():
            out[o.name] = P
            continue
        ds = s[m] - s_f
        a = np.minimum(ds / R_B, A)
        on_arc = ds <= A * R_B
        cen = B + R_B * n0
        E = cen - R_B * math.cos(A) * n0 + R_B * math.sin(A) * t0
        D = np.where(on_arc[:, None],
                     cen - R_B * np.outer(np.cos(a), n0) + R_B * np.outer(np.sin(a), t0),
                     E[None] + np.outer(ds - A * R_B, np.array([0.0, -1.0])))
        alpha = np.where(on_arc, a, A)
        # Opprinnelig forskyvning mot forsiden (+ = foran stoffets midtflate).
        n_orig = np.stack([-t[m][:, 1], t[m][:, 0]], 1)
        o_lat = lat[m] * n_orig[:, 0]
        o_rest = rest[m] * n_orig[:, 0]
        o_t = (lat[m] + rest[m]) * t[m][:, 0]
        f = 1 - (1 + K_WRAP) * smoothstep(0, math.pi, alpha)
        o_n = o_lat * f + o_rest
        # Konkav side av rullen ligger forover: muffen presses sammen, ikke gjennom.
        lim = R_B - 0.006
        comp = np.where(o_n > 0, lim * np.tanh(o_n / lim), o_n)
        in_roll = smoothstep(0, 1.0, alpha) * (1 - smoothstep(A_FULL - 1.0, A_FULL, alpha))
        o_n = o_n + (comp - o_n) * in_roll
        # Det hengende panelet krøller ikke inn mot beina: kragen nederst på panelet (smal og sterkt krummet
        # når den står rundt halsen) henger flatt, høyst HANG_BACK bak panelets midtflate.
        hang_w = smoothstep(0.5 * math.pi, math.pi, alpha)
        o_n = np.where(o_n > HANG_BACK, o_n + (HANG_BACK - o_n) * hang_w, o_n)
        N = np.cos(alpha)[:, None] * n0[None] - np.sin(alpha)[:, None] * t0[None]
        T = np.cos(alpha)[:, None] * t0[None] + np.sin(alpha)[:, None] * n0[None]
        yz = D + o_n[:, None] * N + o_t[:, None] * T
        P[m, 1], P[m, 2] = yz[:, 0], yz[:, 1]
        out[o.name] = P
    # Hold det hengende partiet foran det som fortsatt er festet.
    obst = [out[o.name][~free[o.name]] for o in open_objs]
    obst.append(B0[(B0[:, 2] < Z_H + 0.02) & (B0[:, 1] < 0)])
    obs = np.concatenate(obst)
    obs = obs[(obs[:, 1] < 0) & (np.abs(obs[:, 0]) < 0.26)]
    xe, ze = np.arange(-0.26, 0.2601, 0.02), np.arange(0.15, 1.80, 0.01)
    front = np.full((len(xe), len(ze)), np.inf)
    np.minimum.at(front, (np.clip(((obs[:, 0] + 0.26) / 0.02).astype(int), 0, len(xe) - 1),
                          np.clip(((obs[:, 2] - 0.15) / 0.01).astype(int), 0, len(ze) - 1)), obs[:, 1])
    f2 = front.copy()
    for dx in (-1, 0, 1):
        for dz in (-1, 0, 1):
            f2 = np.minimum(f2, np.roll(np.roll(front, dx, 0), dz, 1))
    sb_bins = np.arange(0, S_TOP + 0.02, 0.01)
    need = np.zeros(len(sb_bins))
    for o in open_objs:
        m = free[o.name]
        if not m.any():
            continue
        P = out[o.name][m]
        s = PF[o.name][0][m]
        hang = P[:, 2] < B[1] + R_B
        ix = np.clip(((P[:, 0] + 0.26) / 0.02).astype(int), 0, len(xe) - 1)
        iz = np.clip(((P[:, 2] - 0.15) / 0.01).astype(int), 0, len(ze) - 1)
        lim = f2[ix, iz] - GAP
        over = np.where(hang & np.isfinite(lim), P[:, 1] - lim, 0)
        np.maximum.at(need, np.clip((s / 0.01).astype(int), 0, len(sb_bins) - 1), over)
    need = np.maximum.accumulate(need)            # en skyvning forover følger resten av panelet
    need = smooth1(need[None], 5)[0]
    for o in open_objs:
        m = free[o.name]
        if m.any():
            s = PF[o.name][0][m]
            out[o.name][m, 1] -= np.interp(s, sb_bins, need)
    return out, {'slider_z': zs, 's_fold': s_f, 'free_length': L, 'max_push': float(need.max())}


open_states = []
for k in range(1, 17):
    st, info = panel_state(k / 16)
    open_states.append(info)
    for o in open_objs:
        W = old_open[o.name][k - 1].copy()
        W[panel[o.name]] = st[o.name][panel[o.name]]
        write(o, keys_of(o)[OPEN[k - 1]], W)
report['panel']['states'] = open_states

# ======================================================================= LØFT
NT, DZ = 128, 0.002
ZG = np.arange(0.20, 1.76 + DZ / 2, DZ)
TH0 = -math.pi
DTH = 2 * math.pi / NT


def theta(P):
    return np.arctan2(P[:, 0], -P[:, 1])


def grid_from(P, values, reduce='mean'):
    th, z = theta(P), P[:, 2]
    j = np.floor((th - TH0) / DTH).astype(int) % NT
    G = np.full((NT, len(ZG)), np.nan)
    for c in range(NT):
        s = j == c
        if s.sum() < 4:
            continue
        zz, vv = z[s], values[s]
        o = np.argsort(zz)
        zz, vv = zz[o], vv[o]
        q = np.round(zz / 0.0005).astype(int)
        uq, inv = np.unique(q, return_inverse=True)
        zm = np.bincount(inv, zz) / np.bincount(inv)
        vm = (np.bincount(inv, vv) / np.bincount(inv)) if reduce == 'mean' else \
            np.array([vv[inv == i].min() for i in range(len(uq))])
        G[c] = np.interp(ZG, zm, vm)
    bad = np.isnan(G[:, 0])
    if bad.any():
        good = np.where(~bad)[0]
        for c in np.where(bad)[0]:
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
Z_HEM = float(B0[:, 2].min())
Mg -= np.array([np.interp(Z_HEM, ZG, row) for row in Mg])[:, None]

# Hindringer innenfor ytterlaget: kroppens stoff og glidelåsens bånd og tenner.
r_obst = minfilter1(r_act, 31)
r_obst = np.minimum(np.minimum(r_obst, np.roll(r_obst, 1, 0)), np.roll(r_obst, -1, 0))
for name in ('06 | V zipper tape -1', '06 | V zipper tape 1', '06 | zipper teeth'):
    P = base[name]
    G = np.full((NT, len(ZG)), np.inf)
    j = np.floor((theta(P) - TH0) / DTH).astype(int) % NT
    i = np.clip(((P[:, 2] - ZG[0]) / DZ).astype(int), 0, len(ZG) - 1)
    np.minimum.at(G, (j, i), np.hypot(P[:, 0], P[:, 1]))
    G = np.minimum(np.minimum(G, np.roll(G, 1, 0)), np.roll(G, -1, 0))
    r_obst = np.minimum(r_obst, minfilter1(G, 31))
lower = (B0[:, 2] > Z_HEM) & (B0[:, 2] < 0.80)
dr_body = np.hypot(B0[:, 0], B0[:, 1]) - interp(r_s, theta(B0), B0[:, 2])
B_MAX = float(np.percentile(-dr_body[lower], 99.5))
G_IN = 0.006
cons = np.minimum(r_obst - G_IN - B_MAX, r_s - 2 * (B_MAX + 0.004))
r_in = smooth1(minfilter1(cons, 41), 21) - 0.002
# Rundt omkretsen: minimum over ±3 kolonner, deretter middel over ±2, så kanten ligger jevnt.
_mn = np.min(np.stack([np.roll(r_in, k, 0) for k in range(-3, 4)]), 0)
r_in = np.mean(np.stack([np.roll(_mn, k, 0) for k in range(-2, 3)]), 0)
r_in_free = r_in.copy()

# Kroppen som hindring: mannekengens ytterste radius per vinkel og høyde (uten armer og hender).
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
C_BODY, G_OUT, C_MIN = 0.011, 0.004, 0.004
fig = bpy.data.objects['Mannekeng']
rig = bpy.data.objects['Mannekeng | skjelett']
_bn = {b.name for b in rig.data.bones}
_gi = {g.index: g.name for g in fig.vertex_groups}
_LIMB = ('arm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky')
_core = []
_torso = []
for v in fig.data.vertices:
    ws = [(_gi[g.group], g.weight) for g in v.groups if _gi[g.group] in _bn]
    dom = max(ws, key=lambda x: x[1])[0] if ws else 'pelvis'
    _core.append(not any(k in dom for k in _LIMB))
    _torso.append(_core[-1] and 'clavicle' not in dom)     # skulderkappen hører til ermet
_fe = fig.evaluated_get(bpy.context.evaluated_depsgraph_get())
_fm = _fe.to_mesh()
_fm.calc_loop_triangles()
_fv = [_fe.matrix_world @ v.co for v in _fm.vertices]
_ft = [tuple(t.vertices) for t in _fm.loop_triangles if all(_core[i] for i in t.vertices)]
_fe.to_mesh_clear()
_btree = BVHTree.FromPolygons(_fv, _ft)
ZB = np.arange(ZG[0], ZG[-1] + 0.005, 0.01)
R0 = 0.8
rb = np.zeros((NT, len(ZB)))
for j in range(NT):
    th_ = TH0 + (j + 0.5) * DTH
    d_ = Vector((-math.sin(th_), math.cos(th_), 0.0))
    for i, z_ in enumerate(ZB):
        hit = _btree.ray_cast(Vector((R0 * math.sin(th_), -R0 * math.cos(th_), z_)), d_, R0)
        if hit[0] is not None:
            rb[j, i] = R0 - hit[3]
# største verdi over nabocellene, så skrå flater og vinkelen mellom strålene er dekket
# Strålene treffer bare flater der alle tre hjørner hører til kroppen. Ved skulder og armhule grenser
# kroppen mot armen, og der går strålen gjennom. Kroppens egne punkter tas derfor med direkte.
_cv = np.array([_fv[i][:] for i in range(len(_fv)) if _torso[i]])
_cj = np.floor((np.arctan2(_cv[:, 0], -_cv[:, 1]) - TH0) / DTH).astype(int) % NT
_ci = np.round((_cv[:, 2] - ZB[0]) / 0.01).astype(int)
_ok = (_ci >= 0) & (_ci < len(ZB))
_rays = rb.copy()
np.maximum.at(rb, (_cj[_ok], _ci[_ok]), np.hypot(_cv[_ok, 0], _cv[_ok, 1]))
report['body_radius_from_vertices_max_gain_cm'] = round(float((rb - _rays).max() * 100), 2)
rb = np.max(np.stack([np.roll(rb, k, 0) for k in (-1, 0, 1)]), 0)
rb = np.maximum(rb, np.maximum(np.roll(rb, 1, 1), np.roll(rb, -1, 1)))
r_body = np.stack([np.interp(ZG, ZB, row) for row in rb])
A_OUT = float(np.percentile(dr_body[lower], 99.5))       # største bule utover i ytterlaget
room = r_obst - G_OUT
need = np.where(r_body > 0, np.minimum(r_body + C_BODY, room), 0.0)
r_in = np.maximum(r_in_free, need)
# jevn overgang i høyden og rundt omkretsen, men aldri innenfor kravet
r_in = smooth1(r_in, 15)
r_in = np.mean(np.stack([np.roll(r_in, k, 0) for k in range(-2, 3)]), 0)
r_in = np.maximum(r_in, need)
r_in = np.minimum(r_in, r_s - 0.010)                     # folden trenger en bøyeradius
_has = r_body > 0
report['body_obstacle'] = {
    'c_body': C_BODY, 'g_out': G_OUT, 'c_min': C_MIN, 'bulge_out_max': A_OUT,
    'inner_moved_out_max_cm': round(float((r_in - r_in_free).max() * 100), 2),
    'inner_to_body_min_cm': round(float((r_in - r_body)[_has].min() * 100), 2),
    'outer_valley_to_body_min_cm': round(float((r_obst - r_body)[_has].min() * 100), 2),
    'cells_where_room_is_less_than_c_body': int(((room - r_body < C_BODY) & _has).sum()), 'cells': int(_has.sum())}


def squeeze(th, z, dr):
    """Innerlagets buler presses flate der det er trangt. dr > 0 peker mot kroppen, dr < 0 mot ytterlaget."""
    ri = interp(r_in, th, z)
    f_in = np.clip((ri - interp(r_body, th, z) - C_MIN) / max(A_OUT, 1e-6), 0.0, 1.0)
    f_out = np.clip((interp(r_obst, th, z) - ri - 0.002) / max(B_MAX, 1e-6), 0.0, 1.0)
    return np.where(dr > 0, f_in, f_out)


def clearance(name):
    """Lagene beholder rekkefølgen når de ligger inntil kroppen: lomme innerst, så stoffet, så fôret."""
    if name.startswith('10 | rear pocket'):
        return C_MIN
    return C_MIN + (0.006 if name.startswith('Hem lining') else 0.003)


def clear_body(Q, rigid=False, c_min=C_MIN + 0.003):
    """Hold punkter utenfor kroppen. Stive deler flyttes samlet."""
    th, z = theta(Q), Q[:, 2]
    r = np.hypot(Q[:, 0], Q[:, 1])
    lack = np.where(interp(r_body, th, z) > 0, interp(r_body, th, z) + c_min - r, 0.0)
    lack = np.where((z > ZG[0]) & (z < ZG[-1]), np.maximum(lack, 0.0), 0.0)
    if not (lack > 0).any():
        return Q
    Q = Q.copy()
    if rigid:
        c = Q.mean(0)
        t = math.atan2(c[0], -c[1])
        Q[:, 0] += lack.max() * math.sin(t)
        Q[:, 1] -= lack.max() * math.cos(t)
        return Q
    k = (r + lack) / np.maximum(r, 1e-9)
    Q[:, 0] *= k
    Q[:, 1] *= k
    return Q
g_in = np.gradient(r_in, DZ, axis=1)
L_in = np.concatenate([np.zeros((NT, 1)), np.cumsum(np.sqrt(1 + g_in[:, 1:] ** 2) * DZ, axis=1)], 1)
report['lift'] = {'hem_z': Z_HEM, 'bulge_max': B_MAX, 'gap': G_IN}


def inner_z(thi, zf, u):
    """Høyde på innerlaget etter buelengde u over folden, interpolert mellom kolonner."""
    uu = (thi - TH0) / DTH - 0.5
    j0 = np.floor(uu).astype(int)
    w = uu - j0
    j0 %= NT
    j1 = (j0 + 1) % NT
    zn = np.zeros(len(thi))
    for jj, ww in ((j0, 1 - w), (j1, w)):
        part = np.empty(len(thi))
        for col in np.unique(jj):
            s = jj == col
            Lf = np.interp(zf, ZG, L_in[col])
            part[s] = np.interp(Lf + u[s], L_in[col], ZG)
        zn += part * ww
    return zn


_hem_cache = {}


def hem_level(zf):
    """Felles høyde for originalkanten ved fold zf (median over kolonnene), eller None under vippingen."""
    if zf not in _hem_cache:
        th = TH0 + (np.arange(NT) + 0.5) * DTH
        zfa = np.full(NT, zf)
        mf = interp(Mg, th, zfa)
        rho = np.maximum((interp(r_s, th, zfa) - interp(r_in, th, zfa)) / 2, 0.004)
        u = mf - math.pi * rho
        _hem_cache[zf] = float(np.median(inner_z(th, zf, u))) if np.all(u > 0.02) else None
    return _hem_cache[zf]


def lift_points(P, zf, want_angle=False):
    th, z = theta(P), P[:, 2]
    r = np.hypot(P[:, 0], P[:, 1])
    rs = interp(r_s, th, z)
    dr = r - rs
    m = interp(Mg, th, z)
    zfa = np.full(len(P), zf)
    mf = interp(Mg, th, zfa)
    rso = interp(r_s, th, zfa)
    rin = interp(r_in, th, zfa)
    rho = np.maximum((rso - rin) / 2, 0.004)
    c = rso - rho
    R, Z = r.copy(), z.copy()
    ang = np.zeros(len(P))
    turn = (m < mf) & (m >= mf - math.pi * rho)
    phi = (mf - m) / rho
    # bulene presses gradvis flate gjennom vendingen, til samme grad som innerlaget rett over folden
    f_turn = 1 + (squeeze(th, zfa, dr) - 1) * np.clip(phi / math.pi, 0, 1)
    R[turn] = c[turn] + rho[turn] * np.cos(phi[turn]) + (dr * f_turn)[turn] * np.cos(phi[turn])
    Z[turn] = zf - rho[turn] * np.sin(phi[turn]) - (dr * f_turn)[turn] * np.sin(phi[turn])
    ang[turn] = phi[turn]
    inner = m < mf - math.pi * rho
    if inner.any():
        u = (mf - math.pi * rho - m)[inner]
        thi = th[inner]
        zn = inner_z(thi, zf, u)
        # Kanten ligger i vater: innerlaget strekkes litt per kolonne så originalkanten
        # (m = 0) havner på samme høyde rundt hele omkretsen. Folden nederst er urørt.
        zh = inner_z(thi, zf, (mf - math.pi * rho)[inner])
        target = hem_level(zf)
        if target is not None:
            k = np.where(zh - zf > 0.02, (target - zf) / np.maximum(zh - zf, 1e-6), 1.0)
            zn = zf + (zn - zf) * k
        g = interp(g_in, thi, zn)
        nrm = np.sqrt(1 + g * g)
        dri = dr[inner] * squeeze(thi, zn, dr[inner])
        R[inner] = interp(r_in, thi, zn) + dri * (-1 / nrm)
        Z[inner] = zn + dri * (g / nrm)
        ang[inner] = math.pi - np.arctan(g)
    Q = P.copy()
    Q[:, 0] = R * np.sin(th)
    Q[:, 1] = -R * np.cos(th)
    Q[:, 2] = Z
    return (Q, ang) if want_angle else Q


RIGID = {'Bottom drawcord | bored barrel and push-button', 'Bottom drawcord | textile outlet surrounds'}
TRANSLATE = {'Side drawcord toggle'}


from mathutils.kdtree import KDTree  # noqa: E402
_kd = KDTree(len(B0))
for _i, _v in enumerate(B0):
    _kd.insert(_v, _i)
_kd.balance()
_body_cache = {}


def body_state(zf):
    if zf not in _body_cache:
        _body_cache.clear()
        _body_cache[zf] = lift_points(B0, zf, True)
    return _body_cache[zf]


def attach_map(P, zf, want_angle=False):
    """Flytt punkter som følger stoffet: forskyvningen fra nærmeste stoffpunkt dreies med stoffet."""
    Qb, ab = body_state(zf)
    idx = np.array([_kd.find(v)[1] for v in P])
    th = theta(B0[idx])
    er = np.stack([np.sin(th), -np.cos(th), np.zeros(len(th))], 1)
    et = np.stack([np.cos(th), np.sin(th), np.zeros(len(th))], 1)
    d = P - B0[idx]
    ar, at, az = (d * er).sum(1), (d * et).sum(1), d[:, 2]
    a = ab[idx]
    th2 = theta(Qb[idx])
    er2 = np.stack([np.sin(th2), -np.cos(th2), np.zeros(len(th2))], 1)
    et2 = np.stack([np.cos(th2), np.sin(th2), np.zeros(len(th2))], 1)
    nr = ar * np.cos(a) + az * np.sin(a)
    nz = -ar * np.sin(a) + az * np.cos(a)
    Q = Qb[idx] + nr[:, None] * er2 + at[:, None] * et2 + nz[:, None] * np.array([0, 0, 1.0])
    return (Q, a) if want_angle else Q


ATTACH = ('Hem lining', 'Body seam 0.', 'Bottom drawcord loop')


def push_of(name):
    """Ekstra avstand i vrengt stilling: fôret ut fra innerlaget, lommen inn fra det."""
    if name.startswith('Hem lining'):
        return 1.0
    if name.startswith('10 | rear pocket'):
        return -1.0
    return 0.0


def mapped(name, X, zf):
    f = attach_map if name.startswith(ATTACH) else lift_points
    Q, a = f(X, zf, True)
    k = push_of(name)
    if k:
        th = theta(Q)
        er = np.stack([np.sin(th), -np.cos(th), np.zeros(len(th))], 1)
        Q = Q + (k * 0.004 * (1 - np.cos(a)) / 2)[:, None] * er
    return clear_body(Q, c_min=clearance(name)), a


def rigid_map(name, P, zf):
    c = P.mean(0)
    (cq,), (a,) = [v for v in mapped(name, c[None], zf)]
    th = math.atan2(c[0], -c[1])
    er, et, ez = np.array([math.sin(th), -math.cos(th), 0]), np.array([math.cos(th), math.sin(th), 0]), np.array([0, 0, 1.0])
    d = P - c
    ar, at, az = d @ er, d @ et, d @ ez
    nr = ar * math.cos(a) + az * math.sin(a)
    nz = -ar * math.sin(a) + az * math.cos(a)
    th2 = math.atan2(cq[0], -cq[1])
    er2, et2 = np.array([math.sin(th2), -math.cos(th2), 0]), np.array([math.cos(th2), math.sin(th2), 0])
    return cq[None] + np.outer(nr, er2) + np.outer(at, et2) + np.outer(nz, ez)


def dash_curve(obj):
    return obj.type == 'CURVE' and len(obj.data.splines) and all(
        s.type != 'BEZIER' and len(s.points) == 2 for s in obj.data.splines)


def lift_object(name, P, zf):
    obj = bpy.data.objects[name]
    if obj == body:
        return clear_body(lift_points(P, zf))
    if name in TRANSLATE:
        # Små deler som krysser folden mellom to nøkler, flyttes uten å dreies.
        # En dreining på 180° mellom to nøkler ville klemt dem sammen i blandingen.
        c = P.mean(0)
        return clear_body(P + (mapped(name, c[None], zf)[0][0] - c), rigid=True)
    if name in RIGID:
        return clear_body(rigid_map(name, P, zf), rigid=True)
    if dash_curve(obj):
        # Korte sømstikk følger stoffet som stive biter, så en fold ikke klemmer dem.
        return np.concatenate([clear_body(rigid_map(name, P[i:i + 2], zf), rigid=True) for i in range(0, len(P), 2)])
    return mapped(name, P, zf)[0]


def back_bottom(zf):
    P = lift_points(B0, zf)
    back = (np.abs(P[:, 0]) < 0.0001) & (P[:, 1] > 0.04)
    return float(P[back, 2].min())


target = NECK - PARKA_CM / 100
lo, hi = Z_HEM + 0.1, 0.95
for _ in range(40):
    mid = (lo + hi) / 2
    if back_bottom(mid) < target:
        lo = mid
    else:
        hi = mid
ZF_END = (lo + hi) / 2
m_back_flip = [0.03, 0.065]
z_flip = [Z_HEM + v for v in m_back_flip]
schedule = z_flip + list(np.linspace(z_flip[-1], ZF_END, 15)[1:])
report['lift']['fold_schedule_z'] = [round(float(v), 4) for v in schedule]
report['lift']['fold_end_z'] = ZF_END
lift_state = {}
for k, zf in enumerate(schedule, start=1):
    for o in lift_objs:
        Q = lift_object(o.name, base[o.name], zf)
        write(o, keys_of(o)[LIFT[k - 1]], Q)
        if k == 16:
            lift_state[o.name] = Q
hem_end = lift_points(B0[B0[:, 2] < Z_HEM + 0.0005], ZF_END)
report['lift']['hem_end_z'] = [float(hem_end[:, 2].min()), float(hem_end[:, 2].max())]

# ================================================================ SNORSTRAMMING
CINCH_DEPTH, CINCH_SCALE, PLEATS = 0.12, 0.86, 14


def cinched(name, P0, Q):
    """Stram kanten radielt der den sitter i formen Q (P0 er basis for materialkoordinat)."""
    m = interp(Mg, theta(P0), P0[:, 2])
    w = smoothstep(CINCH_DEPTH, 0.0, m)
    th = theta(Q)
    scale = 1 - (1 - CINCH_SCALE) * w - 0.04 * w * (0.5 + 0.5 * np.cos(PLEATS * th))
    if name in RIGID:
        scale[:] = scale.mean()
    C = Q.copy()
    C[:, :2] *= scale[:, None]
    # Snoren strammer kanten inn til kroppen. Stoffet går ikke gjennom den.
    return clear_body(C, rigid=name in RIGID or name in TRANSLATE, c_min=clearance(name))


# Alle deler som følger kanten, strammes sammen med stoffet (samme driver som kroppen).
src = body.data.shape_keys.animation_data.drivers.find(f'key_blocks["{CINCH}"].value')
added_cinch = []
for o in lift_objs:
    if CINCH in keys_of(o):
        continue
    k = o.shape_key_add(name=CINCH, from_mix=False)
    d = k.driver_add('value').driver
    d.type, d.expression = src.driver.type, src.driver.expression
    for v in src.driver.variables:
        nv = d.variables.new()
        nv.name, nv.type = v.name, v.type
        for i, tg in enumerate(v.targets):
            nv.targets[i].id_type = tg.id_type
            nv.targets[i].id = tg.id
            nv.targets[i].data_path = tg.data_path
    added_cinch.append(o.name)
cinch_objs = list(lift_objs)
report['cinch_added_to'] = added_cinch
for o in cinch_objs:
    Q = lift_state[o.name]
    write(o, keys_of(o)[CINCH], base[o.name] + (cinched(o.name, base[o.name], Q) - Q))
report['cinch'] = {'depth': CINCH_DEPTH, 'scale': CINCH_SCALE, 'pleats': PLEATS}

# =================================================================== JAKKEBRETT
# Kortere lengder er samme omvrenging med kanten dratt høyere opp mot brystet.
# Nøklene er relative til basis og legges oppå løft 16 og snorstrammingen:
# jakkebrett i = (omvrengt form ved ny fold) - (form ved løft 16).


def calibrated_object(obj):
    return obj == body or obj.name.startswith(('Body seam 0.', 'Hem lining', '10 | rear pocket',
        'Lower section joining seam', 'Side hem drawcord', 'Side drawcord toggle', 'Bottom drawcord'))


def solve_fold(cm, lo, hi):
    target_z = NECK - cm / 100
    for _ in range(40):
        mid = (lo + hi) / 2
        if back_bottom(mid) < target_z:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


jacket_frames = [291, 309, 327, 345]
jacket_cm = [PARKA_CM - (PARKA_CM - JACKET_CM) * i / 4 for i in range(1, 5)]
jacket_zf = []
lo = ZF_END
for cm in jacket_cm:
    lo = solve_fold(cm, lo, 1.10)
    jacket_zf.append(lo)
report['jacket_fold_z'] = [round(v, 4) for v in jacket_zf]
jacket_written = {}
for obj in [o for o in product if (calibrated_object(o) or o in lift_objs) and o.type in {'MESH', 'CURVE'}]:
    keys = keys_of(obj)
    if not keys:
        continue
    P0 = base[obj.name]
    parka = read(obj, keys[LIFT[-1]]) if LIFT[-1] in keys else P0.copy()
    if CINCH in keys:
        parka += read(obj, keys[CINCH]) - P0
    jacket_written[obj.name] = []
    for i, (frame, zf) in enumerate(zip(jacket_frames, jacket_zf), start=1):
        state = lift_object(obj.name, P0, zf)
        if CINCH in keys:
            state = cinched(obj.name, P0, state)
        delta = state - parka
        name = JACKET[i - 1]
        if np.max(abs(delta)) < 1e-8 and name not in keys:
            continue
        if name not in keys:
            k = obj.shape_key_add(name=name, from_mix=False)
            k.driver_add('value').driver.expression = f'max(0,1-abs((frame-{frame})/18))'
            keys = keys_of(obj)
        write(obj, keys[name], P0 + delta)
        jacket_written[obj.name].append(name)
    obj.data.update_tag()
# Objekter uten formnøkler som likevel ligger under den høyeste folden, må ikke finnes.
loose = []
for obj in product:
    if obj.type in {'MESH', 'CURVE'} and not keys_of(obj) and (calibrated_object(obj) or obj in lift_objs):
        ev = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me = ev.to_mesh()
        zmin = min((ev.matrix_world @ v.co).z for v in me.vertices) if len(me.vertices) else 9
        ev.to_mesh_clear()
        if zmin < jacket_zf[-1] + 0.03:
            loose.append((obj.name, round(zmin, 3)))
report['jacket'] = jacket_written
report['jacket_unkeyed_below_fold'] = loose

# =================================================================== KONTROLL
for o in product:
    if o.data is not None and hasattr(o.data, 'update_tag'):
        o.data.update_tag()
scene.frame_set(1)
after = snapshot()
report['protected_changed'] = compare(before, after)
all_keys_after = key_hashes(product)
edited = set(OPEN + LIFT + [CINCH] + JACKET)
report['other_keys_changed'] = sorted(k for k, v in all_keys_before.items()
                                      if k.split('::', 1)[1] not in edited and all_keys_after.get(k) != v)
hood = bpy.data.objects['04 | hood outer shell']


def back_heights(obj):
    ev = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    try:
        pts = np.array([ev.matrix_world @ v.co for v in me.vertices])
        return pts[(abs(pts[:, 0]) < .0001) & (pts[:, 1] > .04), 2]
    finally:
        ev.to_mesh_clear()


lengths = {}
for f in range(1, 346):
    scene.frame_set(f)
    lengths[f] = round(float((back_heights(hood).min() - back_heights(body).min()) * 100), 3)
report['back_length_cm'] = {str(f): lengths[f] for f in (1, 49, 61, 73, 85, 109, 133, 157, 205, 265, 273, 291, 309, 327, 345)}
lift_series = [lengths[f] for f in range(61, 158)]
report['lift_monotonic'] = bool(all(b <= a + 1e-6 for a, b in zip(lift_series, lift_series[1:])))
report['lift_max_rise_cm'] = float(max([b - a for a, b in zip(lift_series, lift_series[1:])] + [0]))
jacket_series = [lengths[f] for f in range(273, 346)]
report['jacket_monotonic'] = bool(all(b <= a + 1e-6 for a, b in zip(jacket_series, jacket_series[1:])))
scene.frame_set(1)
assert not report['protected_changed'], report['protected_changed']
assert not report['other_keys_changed'], report['other_keys_changed'][:5]
assert abs(lengths[1] - LONG_CM) < .02 and abs(lengths[273] - PARKA_CM) < .05 and abs(lengths[345] - JACKET_CM) < .15, lengths
scene['p3b_omvrenging'] = 'Claude 2026-12-03 (revisjon 4): konstruksjonsstudien, innerlaget mellom kropp og ytterlag, se docs/reviews/2026-12-05-r8-vekter-glidelas-lommer'
if REPORT:
    REPORT.write_text(json.dumps(report, indent=1, ensure_ascii=False) + '\n')
bpy.ops.wm.save_as_mainfile(filepath=str(DEST), compress=True, copy=True)
print('BYGG_OK', DEST)
