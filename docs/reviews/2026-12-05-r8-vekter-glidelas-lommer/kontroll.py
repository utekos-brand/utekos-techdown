"""Tilleggskontroll av konstruksjonsstudien. Leser bare; lagrer aldri .blend-filen.

Revisjon 7 (docs/reviews/2026-12-04-erme-langs-armen): ermet henger nå skrått langs armen og tett inntil
kroppen, og kroppens skulderkammer dekker ermets kammer 1. Tre definisjoner er derfor gjort strengere,
og de gamle verdiene rapporteres ved siden av («_old»), så endringer kan spores til definisjonen:
- Armhule: punktet der ermets underlinje (siden mot kroppen) forlater rørlinjen med mer enn 5 mm, ikke
  «laveste ermepunkt innen 1 cm fra kroppen» (det glir nedover når ermet ligger inntil kroppen).
- Kamre og bredde måles langs ermets akse (kurve gjennom sømringenes midtpunkter), ikke loddrett.
- GM4-20 (halssøm → skuldersøm): til ermets toppkant (kammer 1s øvre ende, der det er sydd til kroppen),
  ikke til øverste synlige sømring.

  Blender --background --factory-startup FIL.blend --python docs/reviews/2026-12-03-liten-konstruksjonsmaal/kontroll.py -- UT.json

Mål i cm. Supplerer utekos-fit-studio-discovery/scripts/measure_construction.py der den metoden ikke
måler det plaggmålet beskriver (armhule → mansjettkant, snorkanalens egen søm, bue i stedet for korde).
"""
import hashlib
import json
from pathlib import Path
import sys

import bmesh
import bpy
import numpy as np
from mathutils.kdtree import KDTree

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'scripts'))
from garment_state import snapshot  # noqa: E402

OUT = Path(sys.argv[sys.argv.index('--') + 1])
scene = bpy.context.scene
scene.frame_set(1)
deps = bpy.context.evaluated_depsgraph_get()
cm = lambda v: round(float(v) * 100, 2)  # noqa: E731


def pts(name):
    ob = bpy.data.objects[name]
    ev = ob.evaluated_get(deps)
    me = ev.to_mesh()
    P = np.array([v.co[:] for v in me.vertices]).reshape(-1, 3)
    M = np.array(ev.matrix_world)
    ev.to_mesh_clear()
    return P @ M[:3, :3].T + M[:3, 3]


def hull(xy):
    p = sorted(set(map(tuple, np.round(xy, 5))))

    def cr(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for q in p:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], q) <= 0:
            lo.pop()
        lo.append(q)
    for q in reversed(p):
        while len(up) >= 2 and cr(up[-2], up[-1], q) <= 0:
            up.pop()
        up.append(q)
    h = np.array(lo[:-1] + up[:-1])
    return float(np.linalg.norm(h - np.roll(h, -1, 0), axis=1).sum())


res = {'file': bpy.data.filepath, 'sha256': hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest()}
B = pts('01 | continuous quilted body')
hem = float(B[:, 2].min())
back = B[(np.abs(B[:, 0]) < 0.004) & (B[:, 1] > 0.04)]
front = B[(np.abs(B[:, 0]) < 0.004) & (B[:, 1] < -0.04)]
hood = pts('04 | hood outer shell')
neck_cb = float(hood[(np.abs(hood[:, 0]) < 0.0001) & (hood[:, 1] > 0.04), 2].min())
res['back_length_hood_seam_to_hem'] = cm(neck_cb - back[:, 2].min())
res['front_top_above_hem'] = cm(front[:, 2].max() - hem)
res['hood_height_above_cb_seam'] = cm(hood[:, 2].max() - neck_cb)


def girth(z, tol=0.004):
    s = B[np.abs(B[:, 2] - z) < tol]
    return {'z': round(z, 4), 'flat_width': cm(hull(s[:, :2]) / 2), 'x_width': cm(np.ptp(s[:, 0])), 'y_depth': cm(np.ptp(s[:, 1]))}


seam_z = {}
for ob in bpy.data.objects:
    if ob.name.startswith(('Body seam', 'Lower section joining seam')):
        P = pts(ob.name)
        f = P[(np.abs(P[:, 0]) < 0.02) & (P[:, 1] < 0)]
        if len(f):
            seam_z[ob.name] = round(float(f[:, 2].mean()), 4)
res['seam_z_front_centre'] = dict(sorted(seam_z.items(), key=lambda kv: kv[1]))
zs = sorted(set(seam_z.values()))
res['chamber_heights_hem_up'] = [cm(b - a) for a, b in zip(zs, zs[1:])]
ch = [v for n, v in seam_z.items() if n.startswith('Lower section')]
res['drawcord_channel'] = {'z': [min(ch), max(ch)], 'height': cm(max(ch) - min(ch)),
                           'flat_width_at_lower_seam': girth(min(ch))['flat_width'], 'flat_width_at_upper_seam': girth(max(ch))['flat_width'],
                           'flat_width_mid_channel': girth((min(ch) + max(ch)) / 2)['flat_width']}
res['hem_plus_5cm'] = girth(hem + 0.05)
res['girth_profile'] = [girth(z) for z in np.arange(0.25, 1.70, 0.05)]

# -- ermet: armhule = laveste ermepunkt som ligger inntil kroppen (1 cm), over ermets midte
S = pts('02 | Right quilted sleeve')
C = pts('03 | Right cuff with thumb opening')
kd = KDTree(len(B))
for i, p in enumerate(B):
    kd.insert(p, i)
kd.balance()
d = np.array([kd.find(p)[2] for p in S])
upper = S[:, 2] > (S[:, 2].min() + S[:, 2].max()) / 2
arm = S[(d < 0.01) & upper]
armpit = arm[np.argmin(arm[:, 2])]
below = (S[:, 2] < armpit[2] - 0.01) & (S[:, 2] > S[:, 2].min() + 0.02)
rim = C[C[:, 2] < C[:, 2].min() + 0.004]
inner = rim[np.argmax(rim[:, 0] * -np.sign(S[:, 0].mean()))]
res['sleeve'] = {'armpit': [round(float(v), 4) for v in armpit], 'cuff_outer_edge_z': round(float(C[:, 2].min()), 4),
                 'armpit_to_cuff_edge_vertical': cm(armpit[2] - C[:, 2].min()),
                 'armpit_to_cuff_edge_straight_underside': cm(np.linalg.norm(armpit - inner)),
                 'min_gap_to_body_below_armpit': cm(d[below].min()),
                 'top_vertex': [round(float(v), 4) for v in S[np.argmax(S[:, 2])]],
                 'overall_width_sleeve_to_sleeve': cm(2 * np.abs(S[:, 0]).max())}
rings = {}
for ob in bpy.data.objects:
    if ob.name.startswith(('Sleeve stitch Right', 'Cuff edge Right')):
        P = pts(ob.name)
        rings[ob.name] = {'z': round(float(P[:, 2].mean()), 4), 'flat_width': cm(hull(P[:, :2]) / 2)}
order = sorted(rings, key=lambda n: rings[n]['z'])
res['sleeve']['rings_cuff_up'] = [{'name': n, **rings[n]} for n in order]
st = [n for n in order if n.startswith('Sleeve stitch')]
res['sleeve']['chamber_lengths_cuff_up_straight'] = [cm(rings[b]['z'] - rings[a]['z']) for a, b in zip(st, st[1:])]
res['sleeve']['armpit_to_lower_end_of_chamber_2'] = cm(armpit[2] - rings[st[3]]['z'])
res['sleeve']['armpit_to_sleeve_end'] = cm(armpit[2] - rings[st[0]]['z'])
arcs, mids = [], []
side = np.sign(S[:, 0].mean())
for a, b in zip(st, st[1:]):
    za, zb = rings[a]['z'], rings[b]['z']
    band = S[(S[:, 2] >= za) & (S[:, 2] <= zb)]
    cx = band[:, 0].mean()
    outer = band[(band[:, 0] - cx) * side > 0.6 * np.abs(band[:, 0] - cx).max()]
    outer = outer[np.abs(outer[:, 1] - band[:, 1].mean()) < 0.012]
    o = outer[np.argsort(outer[:, 2])]
    q = np.round(o[:, 2] / 0.004).astype(int)
    prof = np.array([o[q == k].mean(0) for k in np.unique(q)])
    arcs.append(cm(np.linalg.norm(np.diff(prof[:, [0, 2]], axis=0), axis=1).sum()))
    mid = S[np.abs(S[:, 2] - (za + zb) / 2) < 0.006]
    mids.append(cm(hull(mid[:, :2]) / 2))
res['sleeve']['chamber_lengths_cuff_up_arc_over_puff'] = arcs
res['sleeve']['chamber_mid_flat_widths_cuff_up'] = mids
b3 = S[np.abs(S[:, 2] - (armpit[2] - 0.025)) < 0.006]
res['sleeve']['flat_width_2_5cm_below_armpit'] = cm(hull(b3[:, :2]) / 2)
ce = [n for n in order if n.startswith('Cuff edge')]
res['cuff'] = {'height_between_edge_rings': cm(rings[ce[1]]['z'] - rings[ce[0]]['z']), 'object_height': cm(np.ptp(C[:, 2])),
               'opening_flat_width_outer_ring': rings[ce[0]]['flat_width']}
ob = bpy.data.objects['03 | Right cuff with thumb opening']
bm = bmesh.new()
bm.from_mesh(ob.data)
adj = {}
for e in bm.edges:
    if e.is_boundary:
        a, b = e.verts
        adj.setdefault(a.index, []).append(b.index)
        adj.setdefault(b.index, []).append(a.index)
bm.verts.ensure_lookup_table()
seen, loops = set(), []
for s0 in adj:
    if s0 in seen:
        continue
    lp, st_ = [], [s0]
    seen.add(s0)
    while st_:
        i = st_.pop()
        lp.append(i)
        for j in adj[i]:
            if j not in seen:
                seen.add(j)
                st_.append(j)
    loops.append(lp)
holeL = min(loops, key=len)
H = np.array([(ob.matrix_world @ bm.verts[i].co)[:] for i in holeL])
sv = np.linalg.svd(H - H.mean(0))[1]
res['thumb_opening'] = {'boundary_verts': len(holeL), 'length': cm(np.ptp((H - H.mean(0)) @ np.linalg.svd(H - H.mean(0))[2][0])),
                        'width': cm(np.ptp((H - H.mean(0)) @ np.linalg.svd(H - H.mean(0))[2][1])), 'boundary_loops_in_cuff': len(loops)}
bm.free()

# -- muff, baklomme, glidelås, hette
def run_len(name):
    P = pts(name)
    q = np.round(P[:, 0] / 0.004).astype(int)
    L = np.array([P[q == k].mean(0) for k in np.unique(q)])
    return cm(np.linalg.norm(np.diff(L, axis=0), axis=1).sum()), cm(np.ptp(P[:, 0]))


ms = sorted((n for n in bpy.data.objects.keys() if n.startswith('Muff horizontal seam')), key=lambda n: pts(n)[:, 2].mean())
M = pts('05 | insulated hand muff')
res['muff'] = {'bottom_seam_along_curve_and_chord': run_len(ms[0]), 'top_seam_along_curve_and_chord': run_len(ms[-1]),
               'z_range': [round(float(M[:, 2].min()), 4), round(float(M[:, 2].max()), 4)], 'height': cm(np.ptp(M[:, 2]))}
P = pts('10 | rear pocket | unquilted outer panel')
thb = np.arctan2(P[:, 0], P[:, 1])
arcw = []
for z in np.linspace(P[:, 2].min() + 0.04, P[:, 2].max() - 0.05, 6):
    r = P[np.abs(P[:, 2] - z) < 0.006]
    r = r[np.argsort(np.arctan2(r[:, 0], r[:, 1]))]
    q = np.round(np.arctan2(r[:, 0], r[:, 1]) / 0.02).astype(int)
    L = np.array([r[q == k].mean(0) for k in np.unique(q)])
    arcw.append(cm(np.linalg.norm(np.diff(L[:, :2], axis=0), axis=1).sum()))
res['rear_pocket'] = {'height_hem_to_top': cm(P[:, 2].max() - hem), 'panel_height': cm(np.ptp(P[:, 2])), 'width_along_back_by_height': arcw,
                      'x_extent_chord': cm(np.ptp(P[:, 0]))}
T = pts('06 | zipper teeth')
tops = [s_[np.argmax(s_[:, 2])] for s_ in (T[T[:, 0] > 0.003], T[T[:, 0] < -0.003])]
low = T[np.argmin(T[:, 2])]
R_ = T[T[:, 0] < -0.003]
q = np.round(R_[:, 2] / 0.006).astype(int)
L = np.array([R_[q == k].mean(0) for k in np.unique(q)])
sep = []
for z in np.arange(low[2] + 0.01, tops[0][2], 0.05):
    band = T[np.abs(T[:, 2] - z) < 0.004]
    a, b = band[band[:, 0] > 0].mean(0), band[band[:, 0] < 0].mean(0)
    s = B[np.abs(B[:, 2] - z) < 0.004]
    f = s[(s[:, 1] < 0) & (s[:, 0] < a[0]) & (s[:, 0] > b[0])]
    f = f[np.argsort(f[:, 0])]
    qx = np.round(f[:, 0] / 0.006).astype(int)
    fm = np.array([f[qx == k].mean(0) for k in np.unique(qx)])
    sep.append({'z': round(float(z), 3), 'above_hem': cm(z - hem), 'chord': cm(np.linalg.norm(a - b)),
                'arc_over_front': cm(np.linalg.norm(np.diff(np.vstack([b, fm, a])[:, :2], axis=0), axis=1).sum())})
res['front_zip'] = {'top_to_top': cm(np.linalg.norm(tops[0] - tops[1])), 'lowest_tooth_above_hem': cm(low[2] - hem),
                    'vertical_span': cm(np.mean([t[2] for t in tops]) - low[2]), 'tooth_path_one_side': cm(np.linalg.norm(np.diff(L, axis=0), axis=1).sum()),
                    'sideways_run_derived': cm(np.sqrt(max(np.linalg.norm(np.diff(L, axis=0), axis=1).sum() ** 2 - (np.mean([t[2] for t in tops]) - low[2]) ** 2, 0))),
                    'separation': sep}
HL = pts('04 | hood dark inner lining')
nk = (tops[0] + tops[1]) / 2
cen = HL[np.abs(HL[:, 0]) < 0.01]
crown = cen[np.argmax(cen[:, 2])]
res['hood'] = {'neck_top_mid': [round(float(v), 4) for v in nk], 'inner_crown_highest': [round(float(v), 4) for v in crown],
               'neck_top_to_inner_crown_straight': cm(np.linalg.norm(crown - nk))}
ns = pts('Body seam 1.745')
top = S[np.argmax(S[:, 2])]
same = ns[np.sign(ns[:, 0]) == np.sign(top[0])]
ring = pts(st[-1])     # øverste ermesøm = skuldersømmen (overgangen til ermet); partiet over er ikke et kammer
res['shoulder'] = {'neck_seam_to_shoulder_seam_ring': cm(np.linalg.norm(same[:, None, :] - ring[None, :, :], axis=2).min()),
                   'neck_seam_to_sleeve_top_vertex': cm(np.linalg.norm(same - top, axis=1).min()),
                   'shoulder_part_above_seam_height': cm(S[:, 2].max() - rings[st[-1]]['z']), 'sleeve_chambers': len(st) - 1}
cp = {}
for n in bpy.data.objects.keys():
    if 'polymer teeth' in n and n.startswith('Chest pocket'):
        P = pts(n)
        o = P[np.argsort(P[:, 2])]
        cp[n] = {'top_to_bottom_tooth': cm(np.linalg.norm(o[-10:].mean(0) - o[:10].mean(0))), 'z_range': [round(float(P[:, 2].min()), 4), round(float(P[:, 2].max()), 4)]}
res['chest_pocket_zips'] = cp

# -- kvalitet og struktur
prod = [o for o in bpy.data.collections['TechDown | product geometry'].objects]
q = {'objects': len(prod), 'upper_arm_pocket_objects': [o.name for o in prod if o.name.startswith('Upper-arm')], 'tris': 0, 'zero_area_faces': {}, 'invalid_drivers': 0}
for o in prod:
    if o.type == 'MESH':
        ev = o.evaluated_get(deps)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        q['tris'] += len(me.loop_triangles)
        z = sum(1 for t in me.loop_triangles if t.area < 1e-12)
        if z:
            q['zero_area_faces'][o.name] = z
        ev.to_mesh_clear()
    for idb in (o, getattr(o.data, 'shape_keys', None) if o.data else None):
        ad = getattr(idb, 'animation_data', None) if idb else None
        if ad:
            q['invalid_drivers'] += sum(1 for dr in ad.drivers if not dr.is_valid)
q['shape_key_counts'] = {o.name: len(o.data.shape_keys.key_blocks) for o in prod if o.data and getattr(o.data, 'shape_keys', None)}
q['frame_range'] = [scene.frame_start, scene.frame_end]
res['quality'] = q
snap = snapshot()
res['identity_lock_candidates'] = {n: hashlib.sha256(json.dumps(snap[n], sort_keys=True).encode()).hexdigest()
                                   for n in ('07 | original SVG logo decal', '07 | oval sleeve badge | ORIGINAL logo and wordmark', 'Badge sewn edge')}
res['badge_local_geometry'] = {n: {'source_vertices': snap[n].get('source', {}).get('vertices'), 'evaluated_vertices': snap[n]['evaluated']['vertices'],
                                   'uvs': snap[n].get('source', {}).get('uvs')} for n in res['identity_lock_candidates']}
# ---------------------------------------------------------------- r7: definisjoner langs ermets akse
ringc = [pts(n).mean(0) for n in st]                       # mansjett → skulder
axis_pts = np.array([C[C[:, 2] < C[:, 2].min() + 0.004].mean(0)] + ringc)
seg_ = np.diff(axis_pts, axis=0)
cum = np.concatenate([[0.0], np.cumsum(np.linalg.norm(seg_, axis=1))])


def along(P):
    """Buelengde langs aksen og avstand fra den, for hvert punkt."""
    best_u, best_d = np.full(len(P), np.inf), np.full(len(P), np.inf)
    for i in range(len(seg_)):
        L2 = seg_[i] @ seg_[i]
        t = np.clip(((P - axis_pts[i]) @ seg_[i]) / L2, 0, 1)
        Q = axis_pts[i] + np.outer(t, seg_[i])
        d_ = np.linalg.norm(P - Q, axis=1)
        m_ = d_ < best_d
        best_d[m_], best_u[m_] = d_[m_], cum[i] + t[m_] * np.sqrt(L2)
    return best_u, best_d


uS, dS = along(S)
side_ = np.sign(S[:, 0].mean())
# underlinjen: punktene på ermets side mot kroppen (minst |x| relativt til aksen), per 1 cm langs aksen
under = []
for u0 in np.arange(0.02, cum[-1] + 0.12, 0.01):
    band = S[np.abs(uS - u0) < 0.006]
    if len(band) < 6:
        continue
    k = np.argmin(band[:, 0] * side_)
    under.append((u0, band[k]))
# Armhulen: høyeste punkt på underlinjen som fortsatt ligger utenfor kroppen. Over armhulen går ermets
# underside inn i kroppen (sømmen mot kroppens side). Innenfor/utenfor avgjøres med stråletelling.
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
_bo = bpy.data.objects['01 | continuous quilted body'].evaluated_get(deps)
_bm = bmesh.new(); _bm.from_mesh(_bo.to_mesh()); _bm.transform(_bo.matrix_world)
_bt = BVHTree.FromBMesh(_bm)


def inside_body(p):
    n_ = 0
    for dvec in (Vector((0, 0, 1)), Vector((0, 1, 0))):
        q_, k_ = Vector(p), 0
        while k_ < 60:
            hit = _bt.ray_cast(q_, dvec)
            if hit[0] is None:
                break
            k_ += 1; q_ = hit[0] + dvec * 1e-5
        n_ += k_ % 2
    return n_ == 2


U = np.array([u for u, _ in under]); P_ = np.array([p for _, p in under])
outside = np.array([not inside_body(p) for p in P_])
first_in = np.nonzero(~outside & (U > 0.25))[0]
k_arm = (first_in[0] - 1) if len(first_in) else len(U) - 1
armpit7 = P_[k_arm]
u_armpit7 = float(U[k_arm])
gap_check = cm(kd.find(armpit7)[2])
rim_in = inner
res['r7'] = {
    'axis_ring_count': len(st), 'axis_length_cuff_to_top_ring': cm(cum[-1]),
    'armpit': [round(float(v), 4) for v in armpit7], 'armpit_old': res['sleeve']['armpit'],
    'armpit_gap_to_body_cm': gap_check,
    'chamber_lengths_cuff_up_along_axis': [cm(b - a) for a, b in zip(cum[1:], cum[2:])],
    'sleeve_chambers_visible_below_top_seam': len(st) - 1, 'sleeve_chambers_total_incl_chamber_1_under_shoulder': len(st),
    'armpit_to_cuff_outer_edge_along_axis': cm(u_armpit7),
    'armpit_to_cuff_outer_edge_straight': cm(np.linalg.norm(armpit7 - rim_in)),
}
# GM4-14: snitt vinkelrett på aksen 2,5 cm under armhulen
u14 = u_armpit7 - 0.025
i14 = int(np.clip(np.searchsorted(cum, u14) - 1, 0, len(seg_) - 1))
tdir = seg_[i14] / np.linalg.norm(seg_[i14])
c14 = axis_pts[i14] + tdir * (u14 - cum[i14])
sl = S[np.abs((S - c14) @ tdir) < 0.005]
e1 = np.cross(tdir, [0, 1, 0]); e1 /= np.linalg.norm(e1); e2 = np.cross(tdir, e1)
res['r7']['flat_width_2_5cm_below_armpit_perpendicular'] = cm(hull(np.stack([(sl - c14) @ e1, (sl - c14) @ e2], 1)) / 2)
res['r7']['flat_width_2_5cm_below_armpit_old'] = res['sleeve']['flat_width_2_5cm_below_armpit']
# GM3-01 ved den nye armhulen
res['r7']['chest_flat_width_at_armpit'] = girth(float(armpit7[2]) - 0.01)
# GM4-20: halssømmen til ermets toppkant (kammer 1s øvre ende). Toppkanten = ermets punkter innen 1,5 cm
# fra den øverste enden langs aksen (kuppelen over er skjult i skulderkammeret og regnes ikke).
u_all = uS
top_u = float(np.percentile(u_all, 99.5))
top_ring = S[(u_all > top_u - 0.03) & (u_all < top_u - 0.015)]
res['r7']['gm4_20_neck_seam_to_sleeve_top'] = res['shoulder']['neck_seam_to_sleeve_top_vertex']
res['r7']['gm4_20_old_neck_seam_to_top_ring'] = res['shoulder']['neck_seam_to_shoulder_seam_ring']
OUT.write_text(json.dumps(res, indent=1, ensure_ascii=False) + '\n')
print('KONTROLL_OK', OUT)
