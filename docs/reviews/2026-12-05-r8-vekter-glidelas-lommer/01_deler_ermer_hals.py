"""Revisjon 7 (4. desember 2026): samme skript som revisjon 5/6, med konstruksjonsstudien der ermet følger armen
(techdown-parkas-liten-konstruksjon-r8.blend, docs/reviews/2026-12-05-r8-vekter-glidelas-lommer) som kilde.

Revisjon 5, trinn 1: som revisjon 4, men ermet skyves mindre sammen (mansjetten bæres over hånden).

  Blender --background --factory-startup source/studies/techdown-parkas-liten-konstruksjon.blend \
    --python docs/reviews/2026-12-05-r8-vekter-glidelas-lommer/01_deler_ermer_hals.py -- DEST.blend RAPPORT.json [shorten=0.121]

Grunnlag: prosjekteier 3. desember 2026 svarte «Ja» på «Skal jeg flytte kjeden til konstruksjonsstudien
nå, med ny identitetslås for armmerket?». Kilden er grunnformen etter plaggmålene
(docs/reviews/2026-12-03-liten-konstruksjonsmaal). Tre ting gjøres her, som i revisjon 2 og 3:
- «Hood panel stitch ±0.038» fjernes (prosjekteier 2. desember: gjenstandene bak på hetta finnes ikke).
  Overarmslomma er allerede fjernet i konstruksjonsstudien.
- Ermene skyves sammen for en bruker på 157 cm. Merket sitter nå i ermekammer 2, så bare partiet under
  merket forkortes: nedre del av kammer 2 og kammer 3–5. Mansjetten og sømmene følger med. Merket,
  logoen, merkekanten og alt over dem er urørt.
- Nedre del av «Hood opening | bound fabric edge» følger frontpanelet når glidelåsene åpnes
  (prosjekteier 3. desember: «tråd bak halsen»).
Kilden lagres ikke.
"""
import hashlib
import json
import math
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils.kdtree import KDTree

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'scripts'))
from garment_state import snapshot, compare  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:]
DEST, REPORT = Path(ARGS[0]).resolve(), Path(ARGS[1]).resolve()
P = dict(a.split('=') for a in ARGS[2:])
SHORTEN = float(P.get('shorten', 0.121))     # hvor mye ermet forkortes (m)
BULGE = float(P.get('bulge', 0.007))         # hvor mye fyldigere hvert kammer blir på det meste (m)
PIVOT_BELOW_BADGE = float(P.get('pivot_below_badge', 0.018))   # forkortelsen starter så langt under merkekanten (m)
SOURCE = ROOT / 'source/studies/techdown-parkas-liten-konstruksjon-r8.blend'
SOURCE_SHA256 = P.get('source_sha256', 'e376ec7e192b59921adf7ec6882c1bdb6dea715e6f5a48339c6ecd90a3a74e45')
if Path(bpy.data.filepath).resolve() != SOURCE.resolve():
    raise RuntimeError('Åpne techdown-parkas-liten-konstruksjon-r8.blend før bygging')
if hashlib.sha256(SOURCE.read_bytes()).hexdigest() != SOURCE_SHA256:
    raise RuntimeError('Konstruksjonsstudien er bygget på nytt; kontroller merket og identitetslåsen før kjeden kjøres')
if DEST.exists():
    raise RuntimeError(f'DEST finnes allerede: {DEST}')
scene = bpy.context.scene
scene.frame_set(1)
before = snapshot()
report = {'source': str(SOURCE), 'source_sha256': SOURCE_SHA256, 'shorten_m': SHORTEN, 'bulge_m': BULGE}

# ------------------------------------------------------------- deler som ikke finnes på plagget
REMOVE = ['Hood panel stitch -0.038', 'Hood panel stitch 0.038']
assert not [o.name for o in bpy.data.objects if o.name.startswith('Upper-arm')], 'overarmslomma skal være fjernet i kilden'
for name in REMOVE:
    obj = bpy.data.objects[name]
    assert not obj.children, name
    data = obj.data
    bpy.data.objects.remove(obj)
    if data.users == 0:
        bpy.data.curves.remove(data)
bpy.context.view_layer.update()
report['removed'] = REMOVE


def points(obj):
    M = np.array(obj.matrix_world)
    if obj.type == 'MESH':
        a = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
        obj.data.vertices.foreach_get('co', a)
        L = a.reshape(-1, 3).astype(float)
    else:
        L = []
        for s in obj.data.splines:
            if s.type == 'BEZIER':
                for p in s.bezier_points:
                    L += [p.handle_left[:], p.co[:], p.handle_right[:]]
            else:
                L += [p.co[:3] for p in s.points]
        L = np.array(L, dtype=float)
    return L @ M[:3, :3].T + M[:3, 3]


def set_points(obj, W):
    M = np.linalg.inv(np.array(obj.matrix_world))
    L = W @ M[:3, :3].T + M[:3, 3]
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


# ------------------------------------------------------------- ermene
BADGE = ('07 | original SVG logo decal', '07 | oval sleeve badge | ORIGINAL logo and wordmark', 'Badge sewn edge')
badge_low = min(float(points(bpy.data.objects[n])[:, 2].min()) for n in BADGE)
SIDES = {'l': ('02 | Left | badge arm quilted sleeve', '03 | Left | badge arm cuff with thumb opening',
               'Sleeve stitch Left | badge arm ', 'Cuff edge Left'),
         'r': ('02 | Right quilted sleeve', '03 | Right cuff with thumb opening', 'Sleeve stitch Right ', 'Cuff edge Right')}
STITCH = ('0.31', '0.48', '0.65', '0.82', '1.00')
report['sleeves'] = {}
for side, (sleeve_n, cuff_n, stitch_p, edge_p) in SIDES.items():
    for o in bpy.data.objects:
        if o.name.startswith((sleeve_n, cuff_n, stitch_p, edge_p)):
            assert not getattr(o.data, 'shape_keys', None), f'{o.name} har formnøkler'
    cen = {k: points(bpy.data.objects[stitch_p + k]).mean(0) for k in STITCH}
    C = points(bpy.data.objects[cuff_n])
    cuff_end = C[C[:, 2] < C[:, 2].min() + 0.004].mean(0)
    ax = cuff_end - cen['0.31']
    ax /= np.linalg.norm(ax)
    # Forkortelsen starter like under merket (samme høyde på begge ermer), så merket og stoffet under det står stille.
    P0 = cen['0.31'] + ((cen['0.31'][2] - (badge_low - PIVOT_BELOW_BADGE)) / -ax[2]) * ax
    assert cen['0.48'][2] + 0.02 < P0[2] < badge_low - 0.01, (P0, badge_low)
    uk = [0.0] + [float((cen[k] - P0) @ ax) for k in STITCH[1:]]
    U_S = uk[-1]
    c = 1 - SHORTEN / U_S
    assert 0.5 < c < 1, c
    S_ = points(bpy.data.objects[sleeve_n])
    u_s = (S_ - P0) @ ax
    perp_s = (S_ - P0) - np.outer(u_s, ax)
    grid = np.linspace(-0.02, U_S + 0.08, 60)
    cen_line = np.array([perp_s[np.abs(u_s - g) < 0.012].mean(0) if (np.abs(u_s - g) < 0.012).any() else [0, 0, 0] for g in grid])

    def mapped(W):
        u = (W - P0) @ ax
        perp = (W - P0) - np.outer(u, ax)
        cl = np.stack([np.interp(u, grid, cen_line[:, i]) for i in range(3)], 1)
        g = np.where(u < 0, u, np.where(u < U_S, c * u, c * U_S + (u - U_S)))
        bump = np.zeros(len(W))
        for a, b in zip(uk, uk[1:]):
            s = (u >= a) & (u <= b)
            bump[s] = np.sin(math.pi * (u[s] - a) / (b - a)) ** 2
        rad = perp - cl
        r = np.maximum(np.linalg.norm(rad, axis=1), 1e-9)
        return P0 + np.outer(g, ax) + cl + rad * (1 + BULGE * bump / r)[:, None]

    moved = {}
    for o in bpy.data.objects:
        if o.name.startswith((sleeve_n, cuff_n, stitch_p, edge_p)) and o.type in {'MESH', 'CURVE'}:
            W = points(o)
            Q = mapped(W)
            if np.abs(Q - W).max() > 1e-7:
                set_points(o, Q)
                moved[o.name] = round(float(np.linalg.norm(Q - W, axis=1).max()) * 100, 2)
    C2 = points(bpy.data.objects[cuff_n])
    report['sleeves'][side] = {'axis': ax.round(4).tolist(), 'pivot': P0.round(4).tolist(), 'chambers_u_m': [round(x, 4) for x in uk],
                               'compression': round(c, 4), 'moved_max_cm': moved,
                               'cuff_end_before': cuff_end.round(4).tolist(),
                               'cuff_end_after': C2[C2[:, 2] < C2[:, 2].min() + 0.004].mean(0).round(4).tolist()}

# ------------------------------------------------------------- hettekanten følger frontpanelet
body = bpy.data.objects['01 | continuous quilted body']
edge = bpy.data.objects['Hood opening | bound fabric edge']
OPEN = [f'P3b | glidelås åpning {k:02d}/16' for k in range(1, 17)]
bk = body.data.shape_keys.key_blocks
Mb = np.array(body.matrix_world)


def key_world(key):
    a = np.empty(len(key.data) * 3, dtype=np.float32)
    key.data.foreach_get('co', a)
    return a.reshape(-1, 3).astype(float) @ Mb[:3, :3].T + Mb[:3, 3]


B0 = key_world(bk[0])
E0 = points(edge)
moving = np.linalg.norm(key_world(bk[OPEN[-1]]) - B0, axis=1) > 0.02      # frontpanelet
pv = np.where(moving)[0]
kd = KDTree(len(pv))
for j, i in enumerate(pv):
    kd.insert(B0[i], j)
kd.balance()
near = [kd.find(v) for v in E0]
dist = np.array([n[2] for n in near])
idx = pv[np.array([n[1] for n in near])]
# Delen av kanten som ligger på frontpanelets øvre kant, følger panelet. Kanten deles ved glidelåsene:
# ellers strekkes den som to tråder fra hetta ned til det hengende panelet.
on_panel = dist < 0.010
assert not getattr(edge.data, 'shape_keys', None)
sp = edge.data.splines[0]
assert len(edge.data.splines) == 1 and sp.type == 'POLY' and sp.use_cyclic_u and len(sp.points) == len(E0)
n_pts = len(E0)
starts = [i for i in range(n_pts) if on_panel[i] and not on_panel[i - 1]]
assert len(starts) == 1, starts                      # én sammenhengende del
i0 = starts[0]
run = int(on_panel.sum())
order = [(i0 + k) % n_pts for k in range(n_pts)]     # først delen på panelet, så buen rundt hetta
old = [(tuple(pt.co), pt.radius, pt.tilt) for pt in sp.points]
mat, res = sp.material_index, sp.resolution_u
edge.data.splines.remove(sp)
for part in (order[:run], order[run:]):
    ns = edge.data.splines.new('POLY')
    ns.points.add(len(part) - 1)
    ns.use_cyclic_u, ns.material_index, ns.resolution_u = False, mat, res
    for pt, i in zip(ns.points, part):
        pt.co, pt.radius, pt.tilt = old[i]
E0, idx, dist = E0[order], idx[order], dist[order]
w = np.zeros(n_pts)
w[:run] = 1.0
assert np.allclose(points(edge), E0, atol=1e-6)
edge.shape_key_add(name='Basis', from_mix=False)
Me = np.linalg.inv(np.array(edge.matrix_world))
src = body.data.shape_keys.animation_data.drivers
for name in OPEN:
    d = key_world(bk[name]) - B0
    Q = E0 + d[idx] * w[:, None]
    k = edge.shape_key_add(name=name, from_mix=False)
    L = Q @ Me[:3, :3].T + Me[:3, 3]
    i = 0
    for pt in k.data:
        if hasattr(pt, 'handle_left'):
            pt.handle_left, pt.co, pt.handle_right = L[i], L[i + 1], L[i + 2]
            i += 3
        else:
            pt.co = L[i]
            i += 1
    fc0 = src.find(f'key_blocks["{name}"].value')
    drv = k.driver_add('value').driver
    drv.type = fc0.driver.type
    for v0 in fc0.driver.variables:
        v = drv.variables.new()
        v.name, v.type = v0.name, v0.type
        for t0, t in zip(v0.targets, v.targets):
            t.id_type, t.id, t.data_path = t0.id_type, t0.id, t0.data_path
    drv.expression = fc0.driver.expression
report['hood_edge'] = {'points': int(len(E0)), 'points_following_front_panel': int((w > 0).sum()),
                       'x_range_following': [float(E0[w > 0, 0].min()), float(E0[w > 0, 0].max())] if (w > 0).any() else None,
                       'max_drop_m': float(np.linalg.norm((key_world(bk[OPEN[-1]]) - B0)[idx] * w[:, None], axis=1).max())}

after = snapshot()
changed = sorted(compare(before, after))
allowed = tuple(n for v in SIDES.values() for n in v) + ('Hood opening | bound fabric edge',) + tuple(REMOVE)
report['changed'] = changed
report['changed_outside_scope'] = [n for n in changed if not n.startswith(allowed)]
assert not report['changed_outside_scope'], report['changed_outside_scope']
assert not set(BADGE) & set(changed), 'merket, logoen eller merkekanten er endret'
report['badge_lowest_z'] = badge_low
report['product_objects'] = len(bpy.data.collections['TechDown | product geometry'].objects)
scene['r5_kjede'] = 'Claude 2026-12-03: mansjetten over hånden, se docs/reviews/2026-12-05-r8-vekter-glidelas-lommer'
json.dump(report, open(REPORT, 'w'), indent=1, ensure_ascii=False, default=float)
bpy.ops.wm.save_as_mainfile(filepath=str(DEST), compress=True, copy=True)
print('DELER_ERMER_HALS_OK', DEST)
