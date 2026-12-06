"""Bygg konstruksjonsstudien for Liten etter prosjekteiers plaggmål 2. desember 2026.

Revisjon 7, 4. desember 2026 (docs/reviews/2026-12-04-erme-langs-armen): prosjekteier ba om at et ekte bilde
brukes sammen med målene. Omrisset i produktbildene (scripts/photo_silhouette.py) viste at ermene sto
3–5 cm for langt ute, at figurens arm lå i glipen mellom kropp og erme, og at halsen var for smal.
Ermets senterlinje følger nå armens linje (skrå, ikke loddrett), skulderen går jevnt over i ermet uten
kuppel, kroppens side presses inn under armen der ermet ligger an, og hette/krage er bredere på sidene.

Endret 4. desember 2026 (docs/reviews/2026-12-04-skulder-og-taer): prosjekteier meldte at skuldrene så ut
som «en solhatt på hver skulder» og at forrige skulder var nærmere sannheten. Skulderpartiet over øverste
ermesøm er derfor ikke lenger en egen del. Ermets topp er nå kammer 1: kildens avrundede topp er 11 cm
lang, det korte kammeret under den er lagt sammen til sømmen mot kammer 2, den øverste sømringen
(«Sleeve stitch … 0.15») er fjernet, og toppen er høyst 4 % bredere enn ved sømmen, så det ikke står en
brem ut over ermet. Alt nedenfor sømmen mellom
kammer 1 og 2 er som i bygget 3. desember (samme senterlinje), så merket står urørt.

Kjøres i Blender 5.2 i bakgrunnen med en Liten-studie åpen:

  Blender --background --factory-startup \
    source/studies/techdown-parkas-liten-rygglengde.blend \
    --python docs/reviews/2026-12-03-liten-konstruksjonsmaal/bygg_konstruksjon.py -- DEST.blend RAPPORT.json

Kilden lagres ikke. DEST må være en ny fil. Målene står i
utekos-fit-studio-discovery/HANDOFF-3D-LITEN.md (GM3-, GM4-, GM5-, GM6-ID-er).
Ingen toleranser er godkjent: skriptet styrer mot målene og rapporterer hva modellen faktisk får.

Skriptet endrer grunnformen (bilde 1). Alle formnøkler flyttes med samme forskyvning som
grunnformen. Formene for åpning, omvrenging, snorstramming og jakkebrett må deretter beregnes
på nytt fra den nye grunnformen (bygg_omvrenging.py i samme mappe).
"""
import hashlib
import json
import math
from pathlib import Path
import sys

import bmesh
import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
ARGS = sys.argv[sys.argv.index('--') + 1:]
DEST = Path(ARGS[0]).resolve()
REPORT = Path(ARGS[1]).resolve() if len(ARGS) > 1 else None
SOURCE = Path(bpy.data.filepath).resolve()
ALLOWED = {'techdown-parkas-liten-rygglengde.blend', 'techdown-parkas-liten-r2-deler.blend'}
if SOURCE.parent != (ROOT / 'source/studies').resolve() or SOURCE.name not in ALLOWED:
    raise RuntimeError(f'Åpne en av {sorted(ALLOWED)} før bygging')
if DEST.exists():
    raise RuntimeError(f'DEST finnes allerede: {DEST}')
if DEST == SOURCE:
    raise RuntimeError('DEST kan ikke være kilden')

scene = bpy.context.scene
scene.frame_set(1)
product = list(bpy.data.collections['TechDown | product geometry'].objects)
body = bpy.data.objects['01 | continuous quilted body']
report = {'source': str(SOURCE.relative_to(ROOT)), 'source_sha256': hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
          'dest': str(DEST), 'targets': 'utekos-fit-studio-discovery/HANDOFF-3D-LITEN.md', 'unit': 'm unless stated'}

# ------------------------------------------------------------------ parametre
HEM, NECK = 0.225, 1.745
# Sømhøyder i kilden (midt foran = midt bak) og nye høyder.
# Nederdel (GM4-03): 8 ved kanten, så 15,5 / 16 / 16 / 15,5. Snorkanal 2,5 (GM4-04).
# Nederste glidelåstann 89,5 over kanten (GM4-07): tannen sitter på første søm over kanalen.
UPPER_SCALE = 0.93          # de fire kamrene over 1,12: ikke målt hver for seg, bare antall og sum
Z_OLD = [0.225, 0.3758, 0.5373, 0.6989, 0.8019, 0.9095, 0.9118, 0.9136, 0.995, 1.155, 1.315, 1.465, 1.595]
Z_NEW = [0.225, 0.305, 0.460, 0.620, 0.780, 0.935, 0.9475, 0.960, 1.120]
for h in (0.16, 0.16, 0.15, 0.13):
    Z_NEW.append(Z_NEW[-1] + h * UPPER_SCALE)
Z_TOP_OLD = 1.745
FRONT_RISE = float(ARGS[2]) if len(ARGS) > 2 else 0.047   # halstoppen foran over hettesømmen midt bak
RISE_FULL_DEG, RISE_ZERO_DEG = 40.0, 160.0
HOOD_RISE_Z = (1.745, 1.900)  # hetten bak løftes gradvis til samme løft som foran
# Omkrets (flat bredde × 2): 122 fem cm over kanten (GM4-06), 116 i snorkanalen (GM4-05), 108 over brystet (GM3-01).
GIRTH = [(0.275, 1.220), (0.3825, 1.240), (0.540, 1.240), (0.700, 1.240), (0.8575, 1.240), (0.935, 1.160), (0.960, 1.160),
         (1.120, 1.125), (1.2688, 1.100), (1.4176, 1.065), (1.4874, 1.080), (1.530, 1.080), (1.68, None)]
# Bredde sett forfra. Under armhulen er kroppen smalere enn skuldrene, så ermet henger fritt (produktfoto).
# 4. desember: ermets topp står nå på z ≈ 1,67. Over den smalner kroppen inn mot halsen som i kilden,
# så skulderen går jevnt over i ermet i stedet for å stå som en hylle over det.
K_OUT = [(0.0, 1.05), (0.960, 1.05), (1.120, 1.00), (1.200, 0.86), (1.485, 0.86), (1.530, 0.88), (1.575, 1.04), (1.600, 1.08), (1.640, 1.12), (1.665, 1.10), (1.700, 1.05), (1.725, 1.01), (1.745, 1.00), (2.3, 1.00)]
K_IN = [(0.0, 1.05), (0.960, 1.05), (1.120, 1.00), (2.3, 1.00)]   # mellom frontglidelåsene: avstanden sett forfra beholdes
ZIP_MARGIN = 0.020
# Erme (GM4-13, GM4-14, GM4-15, GM5-03..05, GM2-08, GM4-20)
ARM_UNDER, CUFF_HEIGHT, CUFF_FLAT = 0.57, 0.10, 0.10
ARM_PATH_EXCESS = float(ARGS[4]) if len(ARGS) > 4 else 0.0     # eventuell kalibrering mot en annen målebane
# Prosjekteier 3. desember: «topp», «midt» og «nedside» er kammerets lengde langs ermet på liggende plagg,
# målt langs oversiden, midten og undersiden. Sømringene står vinkelrett på ermet, så midtmålet styrer.
# Kammer 5, 4, 3 (midt 11 / 14 / 14,5) og undersiden av kammer 2 fra armhulen (11,5).
Q_LEN = (0.11, 0.14, 0.145, 0.115)
ARM_FIT_UNDER = False   # True: skaler kamrene under armhulen så armhule → mansjettkant blir ARM_UNDER
Q2_LEN, Q1_LEN = 0.145, 0.11   # fem kamre; kammer 2 og 1 midt 14,5 og 11. Kammer 1 er ermets avrundede topp
SEAM_BAND, DOME_MAX = 0.010, 1.00   # kildens korte kammer under toppen blir en søm på 1 cm; r7: avrundingen er aldri bredere enn sømmen
U_REF_ABOVE_Q2 = 0.18   # senterlinjens referanse over sømmen mot kammer 2, som i bygget 3. desember (11 + 7 cm)
SLEEVE_SCALE = [(-0.2, 0.95), (0.049, 0.96), (0.166, 0.945), (0.300, 0.86), (0.434, 0.80), (1.0, 0.80)]
SLEEVE_ARMPIT_Z = float(ARGS[3]) if len(ARGS) > 3 else 1.536   # r7: 1 cm høyere enn r5/r6, så skuldersømmen ligger 13 cm fra halssømmen (GM4-20)
# r7: ermets senterlinje følger armen. x ved armhulen og ved ermets nedre ende (u = 0), og vinkelen øverst
# mot skulderen. Verdiene er tilpasset produktbildenes omriss (photo_silhouette.py) og figurens arm
# (skulderledd ±0,161 / 1,631, håndledd ±0,247 / 1,120 i 02-rapporten).
X_ARMPIT = float(ARGS[5]) if len(ARGS) > 5 else 0.205
X_BOTTOM = float(ARGS[6]) if len(ARGS) > 6 else 0.255
PHI_TOP_DEG = float(ARGS[7]) if len(ARGS) > 7 else 16.0   # senterlinjens helning fra loddrett ved ermets topp
PRESS_GAP = 0.004      # kroppens side under armen ligger 4 mm innenfor ermets flate
PRESS_MAX = 0.045      # mer enn dette betyr at ermet står feil, ikke at kroppen skal formes om
WRAP_GAP = 0.003       # skulderkammeret ligger 3 mm utenfor ermets topp
WRAP_FROM_TOP = float(ARGS[9]) if len(ARGS) > 9 else 1.0    # >= 0,5: kroppens skulderkammer dekker hele kammer 1 ned til første ermesøm (k5); ellers så langt under toppen
SIDE_WIDEN = float(ARGS[8]) if len(ARGS) > 8 else 0.014   # hette og krage: ekstra bredde per side ved 1,80 (bildets halsbånd)
MUFF_TOP, MUFF_BOTTOM = 0.235, 0.29      # søm til søm (GM4-17, GM4-18)
POCKET_H, POCKET_W = 0.27, 0.57          # GM2-06, GM3-03
THUMB_LEN, THUMB_HALF_W = 0.030, 0.004   # GM4-16
BADGE_FROM_TOP = 0.28   # merkets senter i ermekammer 2 (produktfoto, diagonal og front)
MUFF_GAP = 0.020   # muffens nederkant 2 cm over glidelåssømmen som i kilden; høyden beholdes (ikke målt)
report['parameters'] = {'z_old': Z_OLD, 'z_new': [round(v, 4) for v in Z_NEW], 'upper_scale': UPPER_SCALE,
                        'front_rise': FRONT_RISE, 'girth_targets_m': GIRTH, 'k_out': K_OUT, 'k_in': K_IN,
                        'sleeve_scale': SLEEVE_SCALE, 'sleeve_armpit_z': SLEEVE_ARMPIT_Z}


# ------------------------------------------------------------------ punkt-IO
def keys_of(obj):
    sk = getattr(obj.data, 'shape_keys', None) if obj.data else None
    return sk.key_blocks if sk else []


def _local_data(obj):
    if obj.type == 'MESH':
        a = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
        obj.data.vertices.foreach_get('co', a)
        return a.reshape(-1, 3).astype(float)
    pts = []
    for s in obj.data.splines:
        if s.type == 'BEZIER':
            for p in s.bezier_points:
                pts += [p.handle_left[:], p.co[:], p.handle_right[:]]
        else:
            pts += [p.co[:3] for p in s.points]
    return np.array(pts, dtype=float).reshape(-1, 3)


def _local_key(obj, key):
    if obj.type == 'MESH':
        a = np.empty(len(key.data) * 3, dtype=np.float32)
        key.data.foreach_get('co', a)
        return a.reshape(-1, 3).astype(float)
    pts = []
    for d in key.data:
        if hasattr(d, 'handle_left'):
            pts += [d.handle_left[:], d.co[:], d.handle_right[:]]
        else:
            pts.append(d.co[:3])
    return np.array(pts, dtype=float).reshape(-1, 3)


def to_world(obj, L):
    M = np.array(obj.matrix_world)
    return L @ M[:3, :3].T + M[:3, 3]


def to_local(obj, W):
    M = np.linalg.inv(np.array(obj.matrix_world))
    return W @ M[:3, :3].T + M[:3, 3]


def base_world(obj):
    k = keys_of(obj)
    return to_world(obj, _local_key(obj, k[0]) if len(k) else _local_data(obj))


def _write_data(obj, L):
    if obj.type == 'MESH':
        obj.data.vertices.foreach_set('co', L.astype(np.float32).ravel())
        obj.data.update()
        return
    i = 0
    for s in obj.data.splines:
        if s.type == 'BEZIER':
            for p in s.bezier_points:
                p.handle_left, p.co, p.handle_right = L[i], L[i + 1], L[i + 2]
                i += 3
        else:
            for p in s.points:
                p.co = (*L[i], p.co[3])
                i += 1
    assert i == len(L), obj.name


def _write_key(obj, key, L):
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


def set_base_world(obj, W_new):
    """Ny grunnform. Alle formnøkler får samme forskyvning som grunnformen."""
    k = keys_of(obj)
    L_new = to_local(obj, W_new)
    if len(k):
        L_old = _local_key(obj, k[0])
        d = L_new - L_old
        others = [(kb, _local_key(obj, kb)) for kb in k[1:]]
        _write_key(obj, k[0], L_new)
        for kb, L in others:
            _write_key(obj, kb, L + d)
    _write_data(obj, L_new)
    obj.data.update_tag()


def move_object(obj, delta):
    """Stiv flytting uten å røre geometri, UV eller formnøkler."""
    M = obj.matrix_world.copy()
    M.translation = M.translation + __import__('mathutils').Vector(delta)
    obj.matrix_world = M


def smoothstep(e0, e1, x):
    t = np.clip((np.asarray(x, float) - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def hull_perimeter(xy):
    pts = sorted(set(map(tuple, np.round(xy, 5))))
    if len(pts) < 3:
        return 0.0

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    h = np.array(lo[:-1] + up[:-1])
    return float(np.linalg.norm(h - np.roll(h, -1, 0), axis=1).sum())


# ------------------------------------------------------------------ kroppens glatte flate
NT, DZ = 128, 0.002
ZG = np.arange(0.20, 1.76 + DZ / 2, DZ)
TH0, DTH = -math.pi, 2 * math.pi / NT


def theta(P):
    return np.arctan2(P[:, 0], -P[:, 1])


def smooth1(a, n):
    pad = n // 2
    b = np.pad(a, [(0, 0)] * (a.ndim - 1) + [(pad, pad)], mode='edge')
    k = np.ones(n) / n
    return np.apply_along_axis(lambda v: np.convolve(v, k, mode='valid'), -1, b)[..., :a.shape[-1]]


def grid_from(P, values):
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
        _, inv = np.unique(q, return_inverse=True)
        zm = np.bincount(inv, zz) / np.bincount(inv)
        vm = np.bincount(inv, vv) / np.bincount(inv)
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


B0 = base_world(body)
r_act = grid_from(B0, np.hypot(B0[:, 0], B0[:, 1]))
R_S = smooth1(r_act, 51)
R_S = (np.roll(R_S, 1, 0) + R_S + np.roll(R_S, -1, 0)) / 3
# Glattere rundt omkretsen: for deler som flyttes sidelengs på kroppen (muff, baklomme), så kroppens
# egne loddrette stoffolder ikke følger med som striper.
R_SS = np.mean(np.stack([np.roll(R_S, k, 0) for k in range(-4, 5)]), 0)


# ------------------------------------------------------------------ høydefordeling
def rise_weight(th):
    a = np.degrees(np.abs(th))
    return 1 - smoothstep(RISE_FULL_DEG, RISE_ZERO_DEG, a)


def z_map(z, th):
    """Ny høyde for et stoffpunkt på kroppen. Sømmene forblir vannrette opp til øverste kammer."""
    z = np.asarray(z, float)
    out = np.interp(z, Z_OLD, Z_NEW)
    out = np.where(z < Z_OLD[0], z, out)
    top = Z_TOP_OLD + FRONT_RISE * rise_weight(th)
    f = (z - Z_OLD[-1]) / (Z_TOP_OLD - Z_OLD[-1])
    upper = Z_NEW[-1] + f * (top - Z_NEW[-1])
    return np.where(z > Z_OLD[-1], upper, out)


def z_inv(z_new):
    """Høyde i kilden for ny høyde (midt bak; brukes bare under øverste kammer)."""
    return np.interp(z_new, Z_NEW + [Z_TOP_OLD], Z_OLD + [Z_TOP_OLD])


def z_stretch(z):
    zo = np.array(Z_OLD + [Z_TOP_OLD])
    zn = np.array(Z_NEW + [Z_TOP_OLD])
    s = np.diff(zn) / np.diff(zo)
    i = np.clip(np.searchsorted(zo, z, side='right') - 1, 0, len(s) - 1)
    return s[i]


def bulge_factor(z):
    """Et kortere kammer buler mindre, et lengre mer. Sømmene (bul 0) påvirkes ikke."""
    return np.clip(z_stretch(z), 0.6, 1.35) ** 0.6


# ------------------------------------------------------------------ omkrets: bredde og dybde
_paths = [o for o in bpy.data.objects if o.name.startswith('P3b | original zipper path')]
_zp = np.concatenate([to_world(o, _local_data(o)) for o in _paths])
_o = np.argsort(_zp[:, 2])
ZIP_Z, ZIP_X = _zp[_o, 2], np.abs(_zp[_o, 0])
_sin = np.abs(np.sin(TH0 + (np.arange(NT) + 0.5) * DTH))
W_SRC = (R_S * _sin[:, None]).max(0)


def pchip(xk, yk, x):
    """Monoton kubisk interpolasjon (Fritsch–Carlson): ingen knekker i knutene, ingen oversving."""
    xk, yk = np.asarray(xk, float), np.asarray(yk, float)
    x = np.clip(np.asarray(x, float), xk[0], xk[-1])
    h = np.diff(xk); d = np.diff(yk) / h
    m = np.zeros_like(yk)
    for i in range(1, len(xk) - 1):
        if d[i - 1] * d[i] > 0:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    m[0], m[-1] = d[0], d[-1]
    i = np.clip(np.searchsorted(xk, x, side='right') - 1, 0, len(h) - 1)
    t = (x - xk[i]) / h[i]
    h00, h10, h01, h11 = 2 * t**3 - 3 * t**2 + 1, t**3 - 2 * t**2 + t, -2 * t**3 + 3 * t**2, t**3 - t**2
    return h00 * yk[i] + h10 * h[i] * m[i] + h01 * yk[i + 1] + h11 * h[i] * m[i + 1]


def _tab(t, z):
    return pchip([p[0] for p in t], [p[1] for p in t], z)


def xmap(x_raw, z_old, z_new):
    """Ny x og lokal strekk. Innenfor glidelåsene beholdes x; flanken utenfor tar hele innsnevringen."""
    kin, kout = _tab(K_IN, z_new), _tab(K_OUT, z_new)
    ax = np.abs(x_raw)
    xz = np.interp(z_old, ZIP_Z, ZIP_X) + ZIP_MARGIN
    W = np.interp(np.clip(z_old, ZG[0], ZG[-1]), ZG, W_SRC)
    Wn = np.maximum(W * kout, (xz + 0.008) * kin)
    slope = (Wn - kin * xz) / np.maximum(W - xz, 1e-4)
    zone = (z_old >= ZIP_Z[0]) & (z_old <= ZIP_Z[-1]) & (W - xz > 1e-3)
    inner = ax <= xz
    xn = np.where(inner, kin * ax, kin * xz + (ax - xz) * slope)
    sl = np.where(inner, kin, slope)
    xn = np.where(zone, xn, kout * ax)
    sl = np.where(zone, sl, kout)
    return np.sign(x_raw) * xn, sl


def section(z_new, tol=0.006):
    zo = float(z_inv(z_new))
    return B0[np.abs(B0[:, 2] - zo) < tol], zo


def solve_ky(z_new, target):
    S, zo = section(z_new)
    x = xmap(S[:, 0], np.full(len(S), zo), z_new)[0]
    lo, hi = 0.7, 2.8
    for _ in range(40):
        mid = (lo + hi) / 2
        if hull_perimeter(np.stack([x, S[:, 1] * mid], 1)) < target:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


_ky_pts = []
for z_t, target in GIRTH:
    _ky_pts.append((z_t, 1.0 if target is None else solve_ky(z_t, target)))
KY_Z = np.array([0.0] + [p[0] for p in _ky_pts] + [2.3])
KY_V = np.array([_ky_pts[0][1]] + [p[1] for p in _ky_pts] + [1.0])
report['depth_scale'] = [[round(float(a), 4), round(float(b), 4)] for a, b in zip(KY_Z, KY_V)]


def ky(z_new):
    return np.interp(z_new, KY_Z, KY_V)


def place(th_a, z_old, z_new, dr, amp=1.0, grid=None):
    """Punkt på den nye kroppen: glatt flate fra kilden (vinkel th_a, høyde z_old), omformet i bredde
    og dybde ved z_new, pluss punktets egen avstand fra den glatte flaten."""
    zc = np.clip(z_old, ZG[0], ZG[-1])
    rs = interp(R_S if grid is None else grid, th_a, zc)
    b = ky(z_new)
    xs, a = xmap(rs * np.sin(th_a), zc, z_new)
    ys = -rs * np.cos(th_a) * b
    n = np.stack([b * np.sin(th_a), -a * np.cos(th_a)], 1)
    n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
    d = dr * amp
    return np.stack([xs + d * n[:, 0], ys + d * n[:, 1], np.asarray(z_new, float) + 0 * xs], 1)


def warp_body(P, bulge=True):
    th, z = theta(P), P[:, 2]
    dr = np.hypot(P[:, 0], P[:, 1]) - interp(R_S, th, np.clip(z, ZG[0], ZG[-1]))
    amp = bulge_factor(z) if bulge else 1.0
    return place(th, z, z_map(z, th), dr, amp)


def hood_rise(P):
    """Hette og krage over hettesømmen: løftes med halstoppen foran og gradvis bak."""
    th = theta(P)
    w = np.maximum(rise_weight(th), smoothstep(HOOD_RISE_Z[0], HOOD_RISE_Z[1], P[:, 2]))
    Q = P.copy()
    Q[:, 2] += FRONT_RISE * w
    # r7: hette og krage bredere på sidene like over hettesømmen (produktbildets halsbånd).
    # Fronten (glidelåstoppene) og midt bak røres ikke: vekten følger vinkelen rundt kroppen.
    zb = P[:, 2] - Z_TOP_OLD
    # Innsnevringen sitter der hettens nedre kant møter kragen (kilde 1,745–1,79, før løftet).
    bump = smoothstep(-0.005, 0.02, zb) * (1 - smoothstep(0.035, 0.10, zb))
    wa = smoothstep(math.radians(55), math.radians(85), np.abs(th)) * (1 - smoothstep(math.radians(120), math.radians(165), np.abs(th)))
    Q[:, 0] += np.sign(P[:, 0]) * SIDE_WIDEN * bump * wa
    return Q


def warp_any(P):
    """Kroppsdel under hettesømmen følger kroppen; alt over følger hetten."""
    Q = P.copy()
    low = P[:, 2] <= Z_TOP_OLD
    if low.any():
        Q[low] = warp_body(P[low])
    if (~low).any():
        Q[~low] = hood_rise(P[~low])
    return Q


# ------------------------------------------------------------------ klassifisering
from mathutils import Matrix, Vector  # noqa: E402
from mathutils.kdtree import KDTree  # noqa: E402


def starts(obj, *prefixes):
    return obj.name.startswith(prefixes)


by_name = {o.name: o for o in product}
removed = []
for name in ('Upper-arm pocket zipper', 'Upper-arm orange pull'):   # GM5-01: finnes ikke på plagget
    obj = by_name.pop(name, None)
    if obj is not None:
        data = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        if data.users == 0:
            bpy.data.curves.remove(data)
        removed.append(name)
report['removed'] = removed
product = list(by_name.values())

SLEEVE = ('02 |', '03 |', 'Sleeve stitch', 'Cuff edge', '07 |', 'Badge sewn edge')
HOOD = ('04 |', 'Hood opening', 'Hood panel stitch')
MUFF = ('05 |', 'Muff ')
POCKET = ('10 |',)
CHEST = ('Chest pocket ',)
RIGID = ('Hood cord lock', 'Hood rear adjustment tab', 'Side drawcord toggle',
         'Bottom drawcord | bored barrel', 'Bottom drawcord | textile outlet')
CARRIED = ('Zipper slider', 'Orange zipper pull cord', 'Rubber zipper pull', 'Zipper pull')  # barn av gliderne
paths = _paths
done = {}

# ------------------------------------------------------------------ muff (GM4-17, GM4-18)
muff_obj = by_name['05 | insulated hand muff']
_M0 = base_world(muff_obj)
MUFF_Z = (float(_M0[:, 2].min()), float(_M0[:, 2].max()))
muff_dz = (Z_NEW[8] + MUFF_GAP) - MUFF_Z[0]


def _seam_len(name):
    P = base_world(by_name[name])
    return float(np.linalg.norm(np.diff(P[np.argsort(P[:, 0])], axis=0), axis=1).sum())


_seams = sorted((n for n in by_name if n.startswith('Muff horizontal seam')), key=lambda n: base_world(by_name[n])[:, 2].mean())
MUFF_K = [1.0, 1.0]     # vinkelskala nederst og øverst; justeres under til sømlengdene treffer


def warp_muff(P, k=None):
    k = k or MUFF_K
    th, z = theta(P), P[:, 2]
    dr = np.hypot(P[:, 0], P[:, 1]) - interp(R_SS, th, z)
    f = np.clip((z - MUFF_Z[0]) / (MUFF_Z[1] - MUFF_Z[0]), 0, 1)
    z_new = z + muff_dz
    return place(th * (k[0] + (k[1] - k[0]) * f), z_inv(z_new), z_new, dr, grid=R_SS)


def _warped_len(name, k):
    Q = warp_muff(base_world(by_name[name]), k)
    return float(np.linalg.norm(np.diff(Q[np.argsort(Q[:, 0])], axis=0), axis=1).sum())


for _ in range(6):
    MUFF_K[0] *= MUFF_BOTTOM / _warped_len(_seams[0], MUFF_K)
    MUFF_K[1] *= MUFF_TOP / _warped_len(_seams[-1], MUFF_K)
report['muff'] = {'angle_scale_bottom_top': [round(v, 4) for v in MUFF_K], 'z_shift': round(muff_dz, 4),
                  'seam_len_cm': [round(_warped_len(n, MUFF_K) * 100, 2) for n in (_seams[0], _seams[-1])]}

# ------------------------------------------------------------------ baklomme (GM2-06, GM3-03)
_panel = by_name['10 | rear pocket | unquilted outer panel']
_R0 = base_world(_panel)
PK_Z = (float(_R0[:, 2].min()), float(_R0[:, 2].max()))
PK_KZ = (HEM + POCKET_H - PK_Z[0]) / (PK_Z[1] - PK_Z[0])
PK_K = [1.0]


def theta_back(P):
    return np.arctan2(P[:, 0], P[:, 1])


def warp_pocket(P, k=None):
    k = PK_K[0] if k is None else k
    thb, z = theta_back(P), P[:, 2]
    th = theta(P)
    dr = np.hypot(P[:, 0], P[:, 1]) - interp(R_SS, th, z)
    z_new = PK_Z[0] + (z - PK_Z[0]) * PK_KZ
    thb2 = thb * k
    th2 = np.where(thb2 >= 0, math.pi - thb2, -math.pi - thb2)
    return place(th2, z_inv(z_new), z_new, dr, grid=R_SS)


def _pocket_arc(k):
    """Lommens bredde langs ryggen (senterlinje i 0,02 rad-trinn), største verdi over høyden."""
    Q = warp_pocket(_R0, k)
    out = []
    for zz in np.linspace(Q[:, 2].min() + 0.04, Q[:, 2].max() - 0.05, 6):
        r = Q[np.abs(Q[:, 2] - zz) < 0.006]
        q = np.round(theta_back(r) / 0.02).astype(int)
        L = np.array([r[q == i].mean(0) for i in np.unique(q)])
        if len(L) > 5:
            out.append(float(np.linalg.norm(np.diff(L[:, :2], axis=0), axis=1).sum()))
    return float(np.max(out))


for _ in range(6):
    PK_K[0] *= POCKET_W / _pocket_arc(PK_K[0])
report['rear_pocket'] = {'z_scale': round(PK_KZ, 4), 'angle_scale': round(PK_K[0], 4), 'arc_cm': round(_pocket_arc(PK_K[0]) * 100, 2)}

# ------------------------------------------------------------------ kropp, hette, muff, lomme
for obj in product:
    if obj.type not in {'MESH', 'CURVE'}:
        continue
    if starts(obj, *SLEEVE) or starts(obj, *CARRIED) or starts(obj, *CHEST):
        continue
    P = base_world(obj)
    if starts(obj, *MUFF):
        set_base_world(obj, warp_muff(P))
        done[obj.name] = 'muff'
    elif starts(obj, *POCKET):
        continue
    elif starts(obj, *RIGID):
        c = P.mean(0)[None]
        delta = (warp_any(c) - c)[0]
        if len(keys_of(obj)):
            set_base_world(obj, P + delta)
        else:
            move_object(obj, delta)
        done[obj.name] = 'rigid'
    elif starts(obj, *HOOD):
        set_base_world(obj, hood_rise(P))
        done[obj.name] = 'hood'
    else:
        set_base_world(obj, warp_any(P))
        done[obj.name] = 'body'
for obj in paths:
    set_base_world(obj, warp_any(base_world(obj)))
    done[obj.name] = 'path'

# -- baklommen ligger utenpå den nye kroppen: ingen kammerbul stikker gjennom lommestoffet
_Bn = base_world(body)
R_NEW = grid_from(_Bn, np.hypot(_Bn[:, 0], _Bn[:, 1]))
# Lommestoffet spenner over kammerbul og stoffolder: glatt omhylling rundt og langs kroppen.
R_NEW = np.max(np.stack([np.roll(R_NEW, k, 0) for k in range(-3, 4)]), 0)
R_NEW = np.mean(np.stack([np.roll(R_NEW, k, 0) for k in range(-3, 4)]), 0)
_pad = np.pad(R_NEW, [(0, 0), (20, 20)], mode='edge')
R_NEW = np.max(np.stack([_pad[:, i:i + R_NEW.shape[1]] for i in range(15, 26, 1)]), 0)
R_NEW = smooth1(R_NEW, 7)
POCKET_CLEAR = 0.003
_pk = {}


def pocket_final(P):
    Q = warp_pocket(P)
    # lommens egen avstand fra kildens kroppsflate (med kammerbul) beholdes som minste klaring
    own = np.hypot(P[:, 0], P[:, 1]) - interp(np.maximum(R_SS, r_act), theta(P), P[:, 2])
    need = interp(R_NEW, theta(Q), Q[:, 2]) + np.clip(own, POCKET_CLEAR, 0.008)
    r = np.hypot(Q[:, 0], Q[:, 1])
    k = np.maximum(need / r, 1.0)
    Q[:, 0] *= k
    Q[:, 1] *= k
    return Q, float((k - 1).max() * r.mean())


def _arc_of(Q):
    out = []
    for zz in np.linspace(Q[:, 2].min() + 0.04, Q[:, 2].max() - 0.05, 6):
        r = Q[np.abs(Q[:, 2] - zz) < 0.006]
        q = np.round(theta_back(r) / 0.02).astype(int)
        L = np.array([r[q == i].mean(0) for i in np.unique(q)])
        out.append(float(np.linalg.norm(np.diff(L[:, :2], axis=0), axis=1).sum()))
    return float(np.max(out))


for _ in range(4):      # bredden langs ryggen måles på den ferdige lommen, utenpå kroppen
    PK_K[0] *= POCKET_W / _arc_of(pocket_final(_R0)[0])
report['rear_pocket'].update({'angle_scale': round(PK_K[0], 4), 'arc_cm': round(_arc_of(pocket_final(_R0)[0]) * 100, 2)})
for obj in product:
    if obj.type in {'MESH', 'CURVE'} and starts(obj, *POCKET):
        Q, push = pocket_final(base_world(obj))
        set_base_world(obj, Q)
        done[obj.name] = 'rear pocket'
        _pk[obj.name] = round(push * 100, 2)
report['rear_pocket']['max_push_out_cm'] = _pk

# -- brystlommer: stive grupper, forankret i øverste tann (glidelåsen skal fortsatt være 13 cm)
for side in ('-1', '1'):
    group = [o for o in product if o.name.startswith(f'Chest pocket {side} |')]
    teeth = next(o for o in group if 'polymer teeth' in o.name)
    T = base_world(teeth)
    order_z = np.argsort(T[:, 2])
    top, bottom = T[order_z[-20:]].mean(0), T[order_z[:20]].mean(0)
    th0, r0 = math.atan2(top[0], -top[1]), math.hypot(top[0], top[1])
    lateral = np.array([r0 * math.sin(th0 + 0.03), -r0 * math.cos(th0 + 0.03), top[2]])
    probe = np.array([top, bottom, lateral])
    Q = warp_any(probe)

    def basis(A):
        e3 = A[0] - A[1]
        e3 /= np.linalg.norm(e3)
        e1 = A[2] - A[0]
        e1 -= (e1 @ e3) * e3
        e1 /= np.linalg.norm(e1)
        return np.stack([e1, np.cross(e3, e1), e3], 1)

    Rn = basis(Q) @ basis(probe).T
    R = Matrix.Translation(Vector(Q[0])) @ Matrix(Rn.tolist()).to_4x4() @ Matrix.Translation(-Vector(top))
    for o in group:
        o.matrix_world = R @ o.matrix_world
        done[o.name] = 'chest'
    ang = math.degrees(math.acos(max(-1.0, min(1.0, (np.trace(Rn) - 1) / 2))))
    report.setdefault('chest_pocket', {})[side] = {'delta': [round(float(v), 4) for v in Q[0] - top], 'rotation_deg': round(ang, 2)}
bpy.context.view_layer.update()

# ------------------------------------------------------------------ ermer og mansjetter
B1 = base_world(body)
_kd = KDTree(len(B1))
for _i, _v in enumerate(B1):
    _kd.insert(_v, _i)
_kd.balance()


def pca_axis(P):
    c = P.mean(0)
    w, V = np.linalg.eigh(np.cov((P - c).T))
    ax = V[:, -1]
    return c, (ax if ax[2] > 0 else -ax)


def build_sleeve(tag):
    sleeve = by_name[f'02 | {tag} quilted sleeve' if tag == 'Right' else '02 | Left | badge arm quilted sleeve']
    key = 'Right' if tag == 'Right' else 'Left | badge arm'
    stitches = sorted(n for n in by_name if n.startswith(f'Sleeve stitch {key} '))
    edges = sorted(n for n in by_name if n.startswith(f'Cuff edge {key}'))
    cuff = by_name[f'03 | {key} cuff with thumb opening']
    S = base_world(sleeve)
    c0, ax = pca_axis(S)
    side = float(np.sign(c0[0]))
    t0 = float(((S - c0) @ ax).min())
    T = lambda P: (P - c0) @ ax - t0  # noqa: E731
    tS = T(S)
    t_top = float(tS.max())
    e1 = np.array([side, 0, 0]) - side * ax[0] * ax
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(ax, e1)
    # senterlinje i kilden
    tb = np.arange(-0.08, t_top + 0.005, 0.01)
    cb = np.array([S[np.abs(tS - t) < 0.012].mean(0) if (np.abs(tS - t) < 0.012).any() else np.full(3, np.nan) for t in tb])
    ok = ~np.isnan(cb[:, 0])
    cb = np.stack([np.interp(tb, tb[ok], cb[ok, i]) for i in range(3)], 1)
    cb = np.stack([smooth1(cb[:, i][None], 9)[0] for i in range(3)], 1)
    cb = cb - np.outer((cb - c0) @ ax - t0 - tb, ax)      # senterlinjen ligger nøyaktig på sitt eget t

    def c_old(t):
        return np.stack([np.interp(t, tb, cb[:, i]) for i in range(3)], 1)

    ring_t = {n: float(T(base_world(by_name[n])).mean()) for n in stitches}
    order = sorted(stitches, key=lambda n: ring_t[n])          # mansjett → skulder
    t_removed = ring_t[order[-1]]                               # øverste sømring fjernes: kammer 1 går til toppen
    order = order[:-1]
    edge_t = sorted(float(T(base_world(by_name[n])).mean()) for n in edges)
    t_end = ring_t[order[0]]
    C = base_world(cuff)
    tC = T(C)
    cuff_k = CUFF_HEIGHT / (edge_t[1] - edge_t[0])
    u_edge_top = edge_t[1] - t_end
    u_cuff_end = u_edge_top - (edge_t[1] - float(tC.min())) * cuff_k
    qs = (ARM_UNDER - ARM_PATH_EXCESS + u_cuff_end) / sum(Q_LEN) if ARM_FIT_UNDER else 1.0
    u_knots = [0.0]
    for q in Q_LEN[:3]:
        u_knots.append(u_knots[-1] + q * qs)
    u_armpit = u_knots[-1] + Q_LEN[3] * qs
    u_knots.append(u_knots[-1] + Q2_LEN * qs)
    u_top = u_knots[-1] + Q1_LEN
    u_ref = u_knots[-1] + U_REF_ABOVE_Q2
    # Kildens ermetopp er en avrunding på 19,8 cm over en sømring og et kort kammer på 9,9 cm.
    # Avrundingen blir kammer 1 (11 cm). Det korte kammeret under legges sammen til sømmen mot kammer 2.
    t_knots = [ring_t[n] for n in order] + [t_removed, t_top]
    u_all = u_knots + [u_knots[-1] + SEAM_BAND, u_top]
    oS = S - c_old(tS)
    radS = np.hypot(oS @ e1, oS @ e2)
    bins = np.arange(t_knots[-3] - 0.03, t_top + 0.0051, 0.005)
    rm = np.array([radS[np.abs(tS - b) < 0.006].mean() if (np.abs(tS - b) < 0.006).any() else np.nan for b in bins])
    okb = ~np.isnan(rm)
    rm = smooth1(np.interp(bins, bins[okb], rm[okb])[None], 3)[0]
    r_lo, r_hi = float(np.interp(t_knots[-3], bins, rm)), float(np.interp(t_removed, bins, rm))
    seam = r_lo + (r_hi - r_lo) * np.clip((bins - t_knots[-3]) / (t_removed - t_knots[-3]), 0, 1)
    r_dome = r_hi * DOME_MAX
    target = np.where(bins <= t_removed, np.where(bins >= t_knots[-3], seam, rm), np.minimum(rm, r_dome))
    fill = smooth1((target / rm)[None], 2)[0]

    def shape(t):
        return np.interp(t, bins, fill, left=1.0, right=1.0)

    def u_of(t):
        t = np.asarray(t, float)
        u = np.interp(t, t_knots, u_all)
        u = np.where(t < t_knots[0], t - t_knots[0], u)
        below = t < edge_t[1]
        return np.where(below, u_edge_top - (edge_t[1] - t) * cuff_k, u)

    y_b, y_t = float(cb[0, 1]), float(np.interp(t_removed, tb, cb[:, 1]))   # som i bygget 3. desember
    state = {}
    # r7: u er buelengde langs senterlinjen. Under armhulen er linjen rett, skrå som armen
    # (X_BOTTOM ved u = 0, X_ARMPIT ved armhulen). Over armhulen bøyer den jevnt inn mot skulderen
    # til helningen PHI_TOP_DEG ved toppen, så skulderen og ermet møtes uten knekk.
    phi0 = math.asin(np.clip((X_BOTTOM - X_ARMPIT) / u_armpit, -0.5, 0.5))
    us = np.linspace(-0.25, u_top + 0.06, 4000)
    phi = phi0 + (math.radians(PHI_TOP_DEG) - phi0) * smoothstep(u_armpit - 0.02, u_top, us)
    dxu, dzu = np.sin(phi), np.cos(phi)
    cx = np.concatenate([[0.0], np.cumsum((dxu[1:] + dxu[:-1]) / 2 * np.diff(us))])
    cz = np.concatenate([[0.0], np.cumsum((dzu[1:] + dzu[:-1]) / 2 * np.diff(us))])
    ia = np.interp(u_armpit, us, np.arange(len(us)))
    cx = X_ARMPIT - (cx - np.interp(ia, np.arange(len(us)), cx))      # x avtar oppover (mot kroppen)
    cz = SLEEVE_ARMPIT_Z + (cz - np.interp(ia, np.arange(len(us)), cz))
    z_b = float(np.interp(0.0, us, cz))

    def c_new(u):
        u = np.asarray(u, float)
        y = y_b + (y_t - y_b) * np.clip(u / u_ref, 0, 1)
        return np.stack([side * np.interp(u, us, cx), y, np.interp(u, us, cz)], 1)

    CL = c_new(us)

    def u_proj(P):
        """Buelengde for nærmeste punkt på senterlinjen."""
        P = np.atleast_2d(P)
        out = np.empty(len(P))
        for i in range(0, len(P), 256):
            d = ((P[i:i + 256, None, :] - CL[None, :, :]) ** 2).sum(-1)
            out[i:i + 256] = us[d.argmin(1)]
        return out

    def frame(u):
        d = (c_new(u + 0.005) - c_new(u - 0.005))
        E3 = d / np.linalg.norm(d, axis=1)[:, None]
        E1 = np.array([side, 0, 0])[None] - side * E3[:, :1] * E3
        E1 /= np.linalg.norm(E1, axis=1)[:, None]
        return E1, np.cross(E3, E1), E3

    def scale(u, is_cuff):
        s = np.interp(u, [p[0] for p in SLEEVE_SCALE], [p[1] for p in SLEEVE_SCALE])
        return np.where(is_cuff, state.get('cuff_s', 1.0), s)

    def smap(P, is_cuff=False):
        t = T(P)
        o = P - c_old(t)
        u = u_of(t)
        E1, E2, E3 = frame(u)
        sc = (scale(u, is_cuff) * (1.0 if is_cuff else shape(t)))[:, None]
        return c_new(u) + sc * ((o @ e1)[:, None] * E1 + (o @ e2)[:, None] * E2)

    # mansjettens omkrets (GM2-08)
    low = base_world(by_name[edges[-1]])
    oo = low - c_old(T(low))
    bevel = by_name[edges[-1]].data.bevel_depth
    state['cuff_s'] = (2 * CUFF_FLAT - 2 * math.pi * bevel) / hull_perimeter(np.stack([oo @ e1, oo @ e2], 1))
    info = {'side': side, 'x_bottom': round(float(np.interp(0.0, us, cx)), 4), 'x_armpit': X_ARMPIT, 'phi_bottom_deg': round(math.degrees(phi0), 2),
            'phi_top_deg': PHI_TOP_DEG, 'x_top': round(float(np.interp(u_top, us, cx)), 4), 'z_top_centre': round(float(np.interp(u_top, us, cz)), 4),
            'z_bottom': round(z_b, 4), 'u_armpit_cm': round(u_armpit * 100, 2),
            'u_knots_cm': [round(v * 100, 2) for v in u_all], 'u_cuff_end_cm': round(u_cuff_end * 100, 2),
            'top_chamber_cm': round(Q1_LEN * 100, 2), 'seam_band_cm': round(SEAM_BAND * 100, 2), 'dome_max_radius_source_cm': round(r_dome * 100, 2),
            'removed_top_stitch_t_from_top_cm': round((t_top - t_removed) * 100, 2),
            'chamber_scale': round(qs, 4), 'cuff_radial_scale': round(float(state['cuff_s']), 4), 'cuff_axial_scale': round(cuff_k, 4)}
    # r7: ermets nedre kant samles inn mot mansjetten. Før sto kanten 1,1–1,5 cm utenfor mansjetten, og
    # underarmen synes gjennom glipen nedenfra og fra siden. Nederste 2,5 cm av ermet trekkes inn til
    # 2 mm utenfor mansjettens flate (som en innsydd kant), med jevn overgang oppover.
    SW, CW = smap(S), smap(C, True)
    uS_, uC_ = u_of(tS), u_of(tC)
    u_rim = float(uS_.min())
    E1s, E2s, _ = frame(uS_)
    offS = SW - c_new(uS_)
    rS, aS = np.linalg.norm(offS, axis=1), np.arctan2((offS * E2s).sum(1), (offS * E1s).sum(1))
    E1c, E2c, _ = frame(uC_)
    offC = CW - c_new(uC_)
    rC, aC = np.linalg.norm(offC, axis=1), np.arctan2((offC * E2c).sum(1), (offC * E1c).sum(1))
    w_rim = 1 - smoothstep(u_rim, u_rim + 0.035, uS_)
    gathered = 0
    for j in np.nonzero(w_rim > 1e-3)[0]:
        m_ = (np.abs(uC_ - uS_[j]) < 0.012) & (np.abs(np.angle(np.exp(1j * (aC - aS[j])))) < 0.35)
        if not m_.any():
            m_ = (np.abs(uC_ - uC_.max()) < 0.01) & (np.abs(np.angle(np.exp(1j * (aC - aS[j])))) < 0.35)
        if not m_.any():
            continue
        target = float(rC[m_].max()) + 0.001
        if rS[j] > target:
            SW[j] = c_new(uS_[j:j + 1])[0] + offS[j] / rS[j] * (rS[j] - w_rim[j] * (rS[j] - target))
            gathered += 1
    state['rim_gathered_points'] = gathered
    set_base_world(sleeve, SW)
    for n in stitches:
        set_base_world(by_name[n], smap(base_world(by_name[n])))
    for n in edges:
        set_base_world(by_name[n], smap(base_world(by_name[n]), True))
    set_base_world(cuff, smap(C, True))
    for n in [sleeve.name, cuff.name] + stitches + edges:
        done[n] = 'sleeve'

    S_new, u_S = smap(S), u_of(tS)

    def rigid(objs):
        """Merket flyttes stivt (bare verdensmatrisen) til plasseringen i produktfotoet:
        kammer 2 (under første ermesøm), BADGE_FROM_TOP ned i kammeret, på samme side av ermet som før."""
        pts = np.concatenate([base_world(o) for o in objs if o.type == 'MESH'])
        c = pts.mean(0)
        t_c = float(T(c[None])[0])
        o = c - c_old(np.array([t_c]))[0]
        phi = math.atan2(o @ e2, o @ e1)
        u_b = u_knots[4] - BADGE_FROM_TOP * (u_knots[4] - u_knots[3])

        def surface(P, along, centre_of, a1, a2, at):
            """Flatens radius og helning langs ermet i merkets retning, ved posisjon `at`."""
            off = P - centre_of(along)
            ang = np.arctan2(off @ a2 if a2.ndim == 1 else (off * a2).sum(1), off @ a1 if a1.ndim == 1 else (off * a1).sum(1))
            rad = np.hypot(off @ a1 if a1.ndim == 1 else (off * a1).sum(1), off @ a2 if a2.ndim == 1 else (off * a2).sum(1))
            m = (np.abs(along - at) < 0.035) & (np.abs(np.angle(np.exp(1j * (ang - phi)))) < 0.30)
            k, r0 = np.polyfit(along[m] - at, rad[m], 1)
            return float(r0), float(k)

        r_old, _ = surface(S, tS, c_old, e1, e2, t_c)
        E1, E2, E3 = (v[0] for v in frame(np.array([u_b])))
        r_new, _ = surface(S_new, u_S, c_new, E1, E2, u_b)
        stand = float(np.hypot(o @ e1, o @ e2)) - r_old
        radial = math.cos(phi) * E1 + math.sin(phi) * E2
        Rn = np.stack([E1, E2, E3], 1) @ np.stack([e1, e2, ax], 1).T
        axis = np.cross(E3, radial)
        face = np.concatenate([base_world(ob) for ob in objs if ob.type == 'MESH' and 'badge' in ob.name])

        def offsets(P, surf, centre_of, along_of):
            """Merkepunktenes avstand utenfor ermeflaten (nærmeste flatepunkt), øvre og nedre halvdel."""
            kd = KDTree(len(surf))
            for i, q in enumerate(surf):
                kd.insert(q, i)
            kd.balance()
            near = surf[[kd.find(q)[1] for q in P]]
            out = np.linalg.norm(P - centre_of(along_of(P)), axis=1) - np.linalg.norm(near - centre_of(along_of(near)), axis=1)
            hi = P[:, 2] > P[:, 2].mean()
            return float(out[hi].mean()), float(out[~hi].mean())

        src_hi, src_lo = offsets(face, S, c_old, T)
        target = (src_hi + src_lo) / 2

        def placed(P, tilt, extra):
            Rt = np.array(Matrix.Rotation(tilt, 3, Vector(axis)))
            c_to = c_new(np.array([u_b]))[0] + (r_new + stand + extra) * radial
            return (P - c) @ (Rt @ Rn).T + c_to, Rt, c_to

        along_new = u_proj
        best = min(np.radians(np.arange(-30, 30.5, 0.5)), key=lambda a: abs(np.subtract(*offsets(placed(face, a, 0.0)[0], S_new, c_new, along_new))))
        extra = 0.0
        for _ in range(4):
            hi, lo = offsets(placed(face, best, extra)[0], S_new, c_new, along_new)
            extra += target - (hi + lo) / 2
        _, Rt, c_to = placed(face, best, extra)
        hi, lo = offsets(placed(face, best, extra)[0], S_new, c_new, along_new)
        M = Matrix.Translation(Vector(c_to)) @ Matrix((Rt @ Rn).tolist()).to_4x4() @ Matrix.Translation(-Vector(c))
        for ob in objs:
            ob.matrix_world = M @ ob.matrix_world
            done[ob.name] = 'badge (rigid)'
        return {'from': [round(float(v), 4) for v in c], 'to': [round(float(v), 4) for v in c_to], 'sleeve_chamber': 2,
                'fraction_from_chamber_top': BADGE_FROM_TOP, 'tilt_deg': round(math.degrees(best), 2),
                'offset_outside_surface_cm_source_upper_lower': [round(src_hi * 100, 2), round(src_lo * 100, 2)],
                'offset_outside_surface_cm_new_upper_lower': [round(hi * 100, 2), round(lo * 100, 2)]}

    if tag != 'Right':
        info['badge'] = rigid([by_name[n] for n in ('07 | oval sleeve badge | ORIGINAL logo and wordmark',
                                                     '07 | original SVG logo decal', 'Badge sewn edge')])
    info['rim_gathered_points'] = state.get('rim_gathered_points', 0)
    state['press'] = (c_new, u_proj, u_armpit, u_top, side, u_knots[4])
    return info, cuff, (c_new, frame, u_edge_top, CUFF_HEIGHT), state['press']


report['sleeves'] = {}
cuffs = []
presses = []
for tag in ('Right', 'Left'):
    info, cuff, geo, press = build_sleeve(tag)
    report['sleeves'][tag] = info
    cuffs.append((cuff, geo))
    presses.append((tag, press))
bpy.context.view_layer.update()


# ------------------------------------------------------------------ r7: kroppens side presses inn under armen
def press_under_arms():
    """Der ermet nå ligger an mot kroppen, flyttes kroppens side innover (mot midtplanet) til den ligger
    PRESS_GAP innenfor ermets flate. Forskyvningen spres jevnt utover (aldri mindre enn det som trengs)
    og brukes likt på alle kroppsdeler (kropp, sømmer, foring), som en bæreform."""
    sleeves = {'Right': by_name['02 | Right quilted sleeve'], 'Left': by_name['02 | Left | badge arm quilted sleeve']}
    B = base_world(body)
    need = np.zeros(len(B))
    stats = {}
    for tag, (c_new, u_proj, u_armpit, u_top, side, _u_seam) in presses:
        SW = base_world(sleeves[tag])
        uS = u_proj(SW)
        rS = np.linalg.norm(SW - c_new(uS), axis=1)
        sel = np.nonzero((np.sign(B[:, 0]) == side) & (B[:, 2] > 0.95) & (B[:, 2] < SLEEVE_ARMPIT_Z + 0.02))[0]
        P = B[sel].copy(); t = np.zeros(len(sel))
        for _ in range(8):
            Q = P.copy(); Q[:, 0] -= side * t
            u = u_proj(Q)
            u = np.clip(u, 0.0, u_top)
            C = c_new(u)
            off = Q - C
            dist = np.linalg.norm(off, axis=1)
            # ermets radius i punktets retning: nærmeste ermepunkter i samme u-bånd og vinkel
            R = np.empty(len(Q))
            for j in range(len(Q)):
                m = np.abs(uS - u[j]) < 0.012
                if not m.any():
                    R[j] = 0.0
                    continue
                o = SW[m] - C[j]
                cosang = (o @ off[j]) / np.maximum(np.linalg.norm(o, axis=1) * max(dist[j], 1e-9), 1e-12)
                k = cosang > 0.9
                R[j] = rS[m][k].mean() if k.any() else 0.0
            short = np.where((R > 0) & (u < u_armpit + 0.01), R + PRESS_GAP - dist, 0.0)
            if (short <= 1e-4).all():
                break
            t += np.maximum(short, 0) * 1.1
        zb = np.round(B[sel, 2] / 0.04) * 0.04
        prof = {f'{z:.2f}': round(float(t[zb == z].max()) * 100, 1) for z in np.unique(zb) if t[zb == z].max() > 1e-4}
        stats[tag] = {'max_cm': round(float(t.max()) * 100, 2), 'points_moved': int((t > 1e-4).sum()), 'max_cm_by_z': prof}
        if t.max() > PRESS_MAX:
            raise RuntimeError(f'Kroppen må presses {t.max() * 100:.1f} cm inn under armen ({tag}); grensen er {PRESS_MAX * 100:.1f} cm. {prof}')
        need[sel] = t
    # spre forskyvningen over nabopunktene uten å senke den under det som trengs
    me = body.data
    E = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    deg = np.bincount(E.ravel(), minlength=len(B)).astype(float)
    d = need.copy()
    for _ in range(60):
        acc = np.bincount(E[:, 0], weights=d[E[:, 1]], minlength=len(B)) + np.bincount(E[:, 1], weights=d[E[:, 0]], minlength=len(B))
        avg = acc / np.maximum(deg, 1)
        d = np.maximum(need, 0.5 * d + 0.5 * avg)
    shift = np.zeros_like(B); shift[:, 0] = -np.sign(B[:, 0]) * d
    kd = KDTree(len(B))
    for i, v in enumerate(B):
        kd.insert(v, i)
    kd.balance()
    for name, cls in list(done.items()):
        if cls != 'body' or name not in by_name:
            continue
        obj = by_name[name]
        P = base_world(obj)
        if obj == body:
            set_base_world(obj, P + shift)
            continue
        idx = np.array([kd.find(q)[1] for q in P])
        dd = np.array([kd.find(q)[2] for q in P])
        wgt = 1 - smoothstep(0.01, 0.03, dd)
        set_base_world(obj, P + shift[idx] * wgt[:, None])
    stats['spread_max_cm'] = round(float(d.max()) * 100, 2)
    return stats


report['press_under_arms'] = press_under_arms()
bpy.context.view_layer.update()


def wrap_sleeve_tops():
    """Kroppens skulderkammer dekker ermets topp (produktbildene: kamrene går over skulderen, og ermet
    kommer fram ved første ermesøm). Over sømmen mellom kammer 1 og 2 skyves kroppens flate ut til den
    ligger WRAP_GAP utenfor ermet, på ytter- og oversiden (ikke under armen). Under sømmen ligger kroppen
    inne i ermet, så overgangen er selve sømringen. Forskyvningen spres jevnt oppover og innover."""
    sleeves = {'Right': by_name['02 | Right quilted sleeve'], 'Left': by_name['02 | Left | badge arm quilted sleeve']}
    B = base_world(body)
    need = np.zeros((len(B), 3))
    stats = {}
    for tag, (c_new, u_proj, u_armpit, u_top, side, u_seam) in presses:
        SW = base_world(sleeves[tag])
        uS = u_proj(SW)
        CS = c_new(uS)
        sel = np.nonzero((np.sign(B[:, 0]) == side) & (B[:, 2] > SLEEVE_ARMPIT_Z - 0.02))[0]
        P = B[sel]
        u = u_proj(P)
        u_from = u_top - WRAP_FROM_TOP if WRAP_FROM_TOP < 0.5 else u_seam
        keep = (u > u_from + 0.002) & (u < u_top + 0.03)
        sel, P, u = sel[keep], P[keep], u[keep]
        C = c_new(np.minimum(u, u_top))
        off = P - C
        dist = np.linalg.norm(off, axis=1)
        out_dir = off / np.maximum(dist, 1e-9)[:, None]
        outward = out_dir @ np.array([side, 0, 0]) + out_dir @ np.array([0, 0, 1])
        R = np.zeros(len(P))
        for j in range(len(P)):
            m = np.abs(uS - min(u[j], u_top)) < 0.012
            if not m.any():
                continue
            o = SW[m] - CS[m]
            cosang = (o @ out_dir[j]) / np.maximum(np.linalg.norm(o, axis=1), 1e-9)
            k = cosang > 0.92
            if k.any():
                R[j] = np.linalg.norm(o[k], axis=1).max()
        ramp = smoothstep(u_from + 0.002, u_from + 0.015, u)          # null ved skuldersømmen, fullt 1,5 cm over
        short = np.where((R > 0) & (outward > -0.2), (R + WRAP_GAP - dist) * ramp, 0.0)
        short = np.maximum(short, 0.0)
        need[sel] = out_dir * short[:, None]
        stats[tag] = {'max_cm': round(float(short.max()) * 100, 2), 'points_moved': int((short > 1e-4).sum())}
    me = body.data
    E = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    deg = np.bincount(E.ravel(), minlength=len(B)).astype(float)
    mag = np.linalg.norm(need, axis=1)
    dirn = np.where(mag[:, None] > 1e-9, need / np.maximum(mag, 1e-9)[:, None], 0.0)
    d = mag.copy()
    for _ in range(25):
        acc = np.bincount(E[:, 0], weights=d[E[:, 1]], minlength=len(B)) + np.bincount(E[:, 1], weights=d[E[:, 0]], minlength=len(B))
        d = np.maximum(mag, 0.5 * d + 0.5 * acc / np.maximum(deg, 1))
        for _k in range(3):
            dx = [np.bincount(E[:, 0], weights=dirn[E[:, 1], i], minlength=len(B)) + np.bincount(E[:, 1], weights=dirn[E[:, 0], i], minlength=len(B)) for i in range(3)]
            dn = np.stack(dx, 1)
            dirn = np.where(mag[:, None] > 1e-9, dirn, dn / np.maximum(np.linalg.norm(dn, axis=1), 1e-9)[:, None] * (np.linalg.norm(dn, axis=1) > 1e-9)[:, None])
    shift = dirn * d[:, None]
    # bare oversiden: ingen forskyvning under armhulen
    shift *= smoothstep(SLEEVE_ARMPIT_Z - 0.01, SLEEVE_ARMPIT_Z + 0.03, B[:, 2])[:, None]
    kd = KDTree(len(B))
    for i, v in enumerate(B):
        kd.insert(v, i)
    kd.balance()
    for name, cls in list(done.items()):
        if cls != 'body' or name not in by_name:
            continue
        obj = by_name[name]
        P = base_world(obj)
        if obj == body:
            set_base_world(obj, P + shift)
            continue
        idx = np.array([kd.find(q)[1] for q in P])
        dd = np.array([kd.find(q)[2] for q in P])
        set_base_world(obj, P + shift[idx] * (1 - smoothstep(0.01, 0.03, dd))[:, None])
    stats['spread_max_cm'] = round(float(np.linalg.norm(shift, axis=1).max()) * 100, 2)
    return stats


report['wrap_sleeve_tops'] = wrap_sleeve_tops()
bpy.context.view_layer.update()


# ------------------------------------------------------------------ tommelhull (GM4-16): rett åpning uten kryss
def fix_thumb_hole(cuff, geo):
    c_new, frame, u_top, height = geo
    me = cuff.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    adj = {}
    for e in bm.edges:
        if e.is_boundary:
            a, b = e.verts
            adj.setdefault(a, []).append(b)
            adj.setdefault(b, []).append(a)
    seen, loops = set(), []
    for v0 in adj:
        if v0 in seen:
            continue
        loop, cur = [v0], v0
        seen.add(v0)
        while True:
            nxt = [n for n in adj[cur] if n not in seen]
            if not nxt:
                break
            cur = nxt[0]
            seen.add(cur)
            loop.append(cur)
        loops.append(loop)
    hole = min(loops, key=len)
    M = cuff.matrix_world
    W = np.array([(M @ v.co)[:] for v in hole])
    c = W.mean(0)
    up = frame(np.array([u_top - height / 2]))[2][0]
    # lokale akser i hullets plan: v langs armen, h rundt mansjetten
    Vt = np.linalg.svd(W - c)[2]
    v = Vt[0] if Vt[0] @ up > 0 else -Vt[0]     # hullets egen lengdeakse
    nrm = Vt[2]
    h = np.cross(nrm, v)
    lv, lh = (W - c) @ v, (W - c) @ h
    col = np.round(lh / (np.abs(lh).max() / 2)).astype(int)
    before = {'verts': len(hole), 'height_cm': round(float(np.ptp(lv)) * 100, 2), 'width_cm': round(float(np.ptp(lh)) * 100, 2)}
    # fyll kryssets to sidearmer
    filled = 0
    wco = {vv: np.array((M @ vv.co)[:]) for vv in hole}
    for sgn in (-1, 1):
        arm = [hole[i] for i in range(len(hole)) if col[i] == 2 * sgn]
        if len(arm) != 2:
            continue
        v_arm = np.mean([(wco[a] - c) @ v for a in arm])
        inner = sorted((hole[i] for i in range(len(hole)) if col[i] == sgn), key=lambda vv: abs((wco[vv] - c) @ v - v_arm))[:2]
        if len(inner) == 2:
            mid = np.mean([wco[q] for q in arm + inner], 0)
            quad = sorted(arm + inner, key=lambda vv: math.atan2((wco[vv] - mid) @ v, (wco[vv] - mid) @ h))
            ref = next(f for f in quad[0].link_faces)
            f = bm.faces.new(quad)
            f.material_index, f.smooth = ref.material_index, ref.smooth
            f.normal_update()
            ref.normal_update()
            if f.normal.dot(ref.normal) < 0:
                f.normal_flip()
            uv = bm.loops.layers.uv.active
            if uv:
                for lp in f.loops:
                    src = next((l2 for l2 in lp.vert.link_loops if l2.face != f), None)
                    if src:
                        lp[uv].uv = src[uv].uv
            filled += 1
    bm.verts.ensure_lookup_table()
    # ny rand: avlang åpning med avrundede ender
    rim = [vv for vv in hole if any(e.is_boundary for e in vv.link_edges)]
    Wr = np.array([(M @ vv.co)[:] for vv in rim])
    rv, rh = (Wr - c) @ v, (Wr - c) @ h
    rn = (Wr - c) @ nrm
    half = THUMB_LEN / 2
    vmax = np.abs(rv).max()
    Mi = M.inverted()
    for vv, a, b, d in zip(rim, rv, rh, rn):
        nv = a / vmax * half
        frac = abs(nv) / half
        nh = np.sign(b) * THUMB_HALF_W * math.sqrt(max(0.0, 1 - frac ** 6)) if abs(b) > 1e-5 else 0.0
        vv.co = Mi @ Vector(c + nv * v + nh * h + d * nrm)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    me.update()
    return {'before': before, 'filled_side_arms': filled, 'rim_verts': len(rim), 'height_cm': THUMB_LEN * 100, 'width_cm': THUMB_HALF_W * 200}


report['thumb_hole'] = {cuff.name: fix_thumb_hole(cuff, geo) for cuff, geo in cuffs}

bpy.context.view_layer.update()
report['classes'] = {k: sorted(n for n, c in done.items() if c == k) for k in sorted(set(done.values()))}
report['untouched'] = sorted(o.name for o in product if o.type in {'MESH', 'CURVE'} and o.name not in done)

# ------------------------------------------------------------------ øverste ermesøm ut: fem kamre, kammer 1 går til toppen
removed = sorted(n for n in by_name if n.startswith('Sleeve stitch') and n.endswith(' 0.15'))
for n in removed:
    bpy.data.objects.remove(by_name[n], do_unlink=True)
report['removed_objects'] = removed

# ------------------------------------------------------------------ brystlommene ligger utenpå den ferdige kroppen
# Lommene ble flyttet stivt, mens kroppen under er formet om etterpå: 31–41 % av tenner, bånd og kanter lå
# under kroppens flate (opptil 4,6 mm). De myke delene skyves ut langs kroppens normal til 0,8 mm utenpå,
# glattet over delen; beslagene (glider, hempe, logo, snor) ligger allerede 3–7 mm utenpå og står stivt.
B_end = base_world(body)
body.data.update()
Nb = np.empty(len(body.data.vertices) * 3, np.float32)
body.data.vertices.foreach_get('normal', Nb)
Nb = Nb.reshape(-1, 3) @ np.array(body.matrix_world.to_3x3()).T
Nb /= np.maximum(np.linalg.norm(Nb, axis=1, keepdims=True), 1e-12)
_kdE = KDTree(len(B_end))
for _i, _v in enumerate(B_end):
    _kdE.insert(_v, _i)
_kdE.balance()
HARD_WORDS = ('pull', 'slider', 'symbol', 'cord', 'stopper')
chest_fit = {}
for o in [x for x in bpy.data.objects if x.name.startswith('Chest pocket')]:
    if o.type != 'MESH' or any(w_ in o.name.lower() for w_ in HARD_WORDS):
        continue
    P = base_world(o)
    near = [_kdE.find_n(v, 4) for v in P]
    need = np.zeros(len(P))
    nrm = np.zeros((len(P), 3))
    for j, (v, nn) in enumerate(zip(P, near)):
        ids = [i for _, i, _ in nn]
        n_ = Nb[ids].mean(0)
        n_ /= max(np.linalg.norm(n_), 1e-12)
        sd = float((v - B_end[ids].mean(0)) @ n_)
        need[j] = max(0.0, 0.0008 - sd)
        nrm[j] = n_
    if need.max() <= 0:
        continue
    kdo = KDTree(len(P))
    for _i, _v in enumerate(P):
        kdo.insert(_v, _i)
    kdo.balance()
    sm = np.array([max(need[[i for _, i, _ in kdo.find_range(v, 0.006)]]) for v in P])   # glatt: største behov innen 6 mm
    set_base_world(o, P + nrm * sm[:, None])
    chest_fit[o.name] = {'max_push_mm': round(float(sm.max()) * 1000, 2), 'pushed': int((sm > 0).sum()), 'n': len(P)}
report['chest_pocket_fit'] = chest_fit

# Brystlommen følger skulderkammeret ned til kammersømmen; under sømmen gikk den videre inn i neste kammer
# og vred seg skrått innover. Prosjekteier (5. des.): «for lang vertikalt», «hele partiet som vrir seg 45
# grader innover skal helt vekk». Lommen kuttes ved sømmen (der tennene ligger dypest, nærmest kroppen):
# tenner fjernes som hele elementer, bånd og kanter kuttes rett av. Glider, hempe og snor er urørt.
chest_cut = {}
for side in ('-1', '1'):
    teeth = bpy.data.objects[f'Chest pocket {side} | closed staggered polymer teeth']
    T_ = base_world(teeth)
    zlo, zhi = float(T_[:, 2].min()), float(T_[:, 2].max())
    zs = np.linspace(zlo, zlo + 0.65 * (zhi - zlo), 24)
    depth = []
    for z_ in zs:
        m_ = np.abs(T_[:, 2] - z_) < 0.004
        depth.append(np.hypot(T_[m_, 0], T_[m_, 1]).mean() if m_.any() else np.inf)
    z_cut = float(zs[int(np.argmin(depth))]) + 0.003     # sømmen: tennene ligger nærmest kroppens akse
    removed = {}
    for o in [x for x in bpy.data.objects if x.name.startswith(f'Chest pocket {side} |') and x.type == 'MESH']:
        if any(w_ in o.name.lower() for w_ in HARD_WORDS):
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        Mw = o.matrix_world
        bm.verts.ensure_lookup_table()
        if 'teeth' in o.name:
            # hele tenner (sammenhengende elementer) under kuttet
            seen, kill = set(), []
            for v in bm.verts:
                if v in seen:
                    continue
                isl, stack = [], [v]
                seen.add(v)
                while stack:
                    w = stack.pop()
                    isl.append(w)
                    for e in w.link_edges:
                        u = e.other_vert(w)
                        if u not in seen:
                            seen.add(u)
                            stack.append(u)
                cz = sum((Mw @ w.co).z for w in isl) / len(isl)
                if cz < z_cut + 0.002:
                    kill += isl
        else:
            # r8d (prosjekteier 6. desember: «ødelagte glidelåspartier»): rett snitt i planet z = z_cut, ikke
            # sletting av punkter, som ga tagger og hakk i båndenden.
            n_l = (Mw.to_3x3().transposed() @ Vector((0, 0, 1))).normalized()
            c_l = Mw.inverted() @ Vector((0, 0, z_cut))
            bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=c_l, plane_no=n_l,
                                   clear_inner=True)
            # flater med mer enn fire hjørner deles, ellers får eksporten ikke tangenter (glTF-advarsel)
            bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
            kill = []
        n0 = len(bm.verts)
        bmesh.ops.delete(bm, geom=kill, context='VERTS')
        bm.to_mesh(o.data)
        bm.free()
        o.data.update()
        removed[o.name] = n0 - len(o.data.vertices)
    chest_cut[side] = {'z_cut': round(z_cut, 4), 'length_before_cm': round((zhi - zlo) * 100, 1),
                       'length_after_cm': round((zhi - z_cut) * 100, 1), 'removed_vertices': removed}
report['chest_pocket_cut'] = chest_cut

# ------------------------------------------------------------------ glatte kanter
# Prosjekteier 6. desember: «ruglete og stygg innsidekant». Kantene der stoffet er klippet (åpningen fra muffen
# til kragen, nederkanten, hettekantene, nakkeforet, baklommens åpning og mansjettenes tommelåpning) går i
# trapper gjennom rutenettet: avviket fra en jevn linje er like stort som punktavstanden. Kantløkkene glattes
# som LoopTools Relax (Taubin, uten krymping), men i hver formnøkkel for seg, slik at alle nøklene forblir
# samsvarende. LoopTools selv virker bare på én formnøkkel i redigeringsmodus. Hjørner og punkter der kanten
# strekkes kraftig i en nøkkel (der panelet henger fra festet), står fast.
# Hettekantene er også trappete, men dekkes av den bundne kanten; de glattes ikke, så de ikke skilles fra den.
RELAX = ('01 | continuous quilted body', 'Neck inner facing', '10 | rear pocket | inner mouth facing')


def _boundary_loops(me):
    adj = {}
    bm_ = bmesh.new()
    bm_.from_mesh(me)
    for e in bm_.edges:
        if e.is_boundary:
            a, b = e.verts[0].index, e.verts[1].index
            adj.setdefault(a, []).append(b)
            adj.setdefault(b, []).append(a)
    bm_.free()
    seen, loops = set(), []
    for s0 in adj:
        if s0 in seen or len(adj[s0]) != 2:
            continue
        L, prev, cur = [s0], None, s0
        seen.add(s0)
        while True:
            nx = [n for n in adj[cur] if n != prev and n not in seen and len(adj[n]) == 2]
            if not nx:
                break
            prev, cur = cur, nx[0]
            L.append(cur)
            seen.add(cur)
        closed = s0 in adj[cur] and len(L) > 2
        loops.append((L, closed))
    return loops


def _taubin(X, closed, pin, it=24):
    X = X.copy()
    for k in range(it):
        f = 0.5 if k % 2 == 0 else -0.53
        if closed:
            avg = (np.roll(X, 1, 0) + np.roll(X, -1, 0)) / 2
        else:
            avg = X.copy()
            avg[1:-1] = (X[:-2] + X[2:]) / 2
        d = (avg - X) * f
        d[pin] = 0.0
        X += d
    return X


relaxed = {}
for name in RELAX:
    o = bpy.data.objects.get(name)
    if o is None or o.type != 'MESH':
        continue
    me = o.data
    nv = len(me.vertices)
    kbs = list(me.shape_keys.key_blocks) if me.shape_keys else []
    Ks = []
    for kb in (kbs or [None]):
        a = np.empty(nv * 3, np.float32)
        (kb.data if kb else me.vertices).foreach_get('co', a)
        Ks.append(a.reshape(-1, 3).astype(float))
    B = Ks[0]
    moved = 0.0
    nloops = 0
    for L, closed in _boundary_loops(me):
        if len(L) < 16:
            continue
        X = B[L]
        d2 = np.linalg.norm(np.roll(X, 1, 0) - 2 * X + np.roll(X, -1, 0), axis=1)
        seg = float(np.median(np.linalg.norm(np.diff(X, axis=0), axis=1)))
        if float(np.percentile(d2, 90)) / max(seg, 1e-9) < 0.35:
            continue
        # hjørner: retningen over ±4 punkter snur mer enn 50°
        Tf = np.roll(X, -4, 0) - X
        Tb = X - np.roll(X, 4, 0)
        cosang = (Tf * Tb).sum(1) / np.maximum(np.linalg.norm(Tf, axis=1) * np.linalg.norm(Tb, axis=1), 1e-12)
        pin = cosang < math.cos(math.radians(50))
        if not closed:
            pin[:4] = True
            pin[-4:] = True
        e0 = np.linalg.norm(np.roll(X, -1, 0) - X, axis=1)
        for K in Ks[1:]:
            ek = np.linalg.norm(np.roll(K[L], -1, 0) - K[L], axis=1)
            st = ek > 2.5 * np.maximum(e0, 1e-6)
            pin |= st | np.roll(st, 1)
        for K in Ks:
            new_ = _taubin(K[L], closed, pin)
            moved = max(moved, float(np.linalg.norm(new_ - K[L], axis=1).max()))
            K[L] = new_
        nloops += 1
    if not nloops:
        continue
    for kb, K in zip((kbs or [None]), Ks):
        (kb.data if kb else me.vertices).foreach_set('co', K.astype(np.float32).ravel())
    if kbs:
        me.vertices.foreach_set('co', Ks[0].astype(np.float32).ravel())
    me.update()
    relaxed[name] = {'loops': nloops, 'keys': len(kbs), 'max_move_mm': round(moved * 1000, 2)}
report['edges_relaxed'] = relaxed

# ------------------------------------------------------------------ lagre
if 'liten_konstruksjon' in scene:
    del scene['liten_konstruksjon']
scene['liten_konstruksjon_r7'] = 'Claude 2026-12-04: plaggmål fra HANDOFF-3D-LITEN.md og omrisset i produktbildene, erme langs armen, se docs/reviews/2026-12-04-erme-langs-armen'
scene.frame_set(1)
if REPORT:
    REPORT.write_text(json.dumps(report, indent=1, ensure_ascii=False) + '\n')
bpy.ops.wm.save_as_mainfile(filepath=str(DEST), compress=True, copy=True)
print('BYGG_OK', DEST)
