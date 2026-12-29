"""Hytteterrassen ute: dekke, hyttevegg med skyvedør, takutstikk, benk med ved, to hvilestoler, bord,
lykter og svaberget nærmest hytta. Scenen bygges oppå landskapet (landskap.py), så lyset er det samme
som i panoramaet av fjorden.

    python scripts/hytte/ute.py preview ut.jpg [bredde] [samples] [studio|benk|stoler|bred|topp]
    python scripts/hytte/ute.py blend ute.blend

Koordinater i Blender: X = settets x, Y = -settets z (mot vannet), Z = opp. Figuren står i origo.
Bakegrupper: «terrasse» (dekke og hytte), «utemobler» (benk, ved, stoler, bord, lykter) og «terreng»
(svaberget ut til 15 m fra kameraet). Baking og eksport ligger i bake.py (--scene ute).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector

import hytte_lib as L
from hytte_lib import box, cyl, plane, lathe, cushion, pillow, stadium, tube, split_log, rnd
import terreng as TG
import landskap
import mellom
import stue
from stue import grp, M

rad = math.radians

WALL, EDGE, FRONT, BACK, CORNER = TG.WALL, TG.EDGE, TG.FRONT, TG.BACK, TG.CORNER
X1 = stue.X1                    # stueveggens innside
D = stue.DOOR                   # skyvedøra: y0, y1, h
OVERHANG = 1.32                 # takutstikket ut fra veggen
EAVE = 2.46                     # underkant takutstikk ytterst
SLOPE = .2955                   # takets fall (16,5°)
ROOF_AT_WALL = EAVE + OVERHANG * SLOPE
BENCH = dict(y0=.96, y1=2.44, depth=.5, seat=.44)
ROUND = .25                     # rundingen i benkenden, gjentatt i bordplaten og armlenene
LEAF = dict(width=1.16, open=.62)   # skyvefløyen: bredde og hvor langt den står på gløtt
NEAR = 15.5                     # svaberget er geometri ut til denne avstanden fra kameraets plass
CHAIRS = (dict(x=1.15, y=1.6, yaw=rad(-12.), throw=True), dict(x=2.48, y=1.45, yaw=rad(20.), throw=False))
TABLE = (1.82, 1.9)


class U:
    pass


def materials():
    stue.materials()
    U.deck = L.wood('Terrassebord', ('#33261d', '#544033', '#77604d'), rough=.5, grain=1.0, bump=.4, vary=.3, bands=.36)
    U.clad = L.wood('Kledning', ('#1a1613', '#2a231e', '#3a312a'), rough=.72, grain=1.25, bump=.55, vary=.14)
    U.soffit = L.wood('Himling ute', ('#5a4028', '#7a5a3c', '#977552'), plank=(60., .118), rough=.6, grain=1.1, bump=.2, bands=.14)
    U.teak = L.wood('Teak', ('#6a4a2f', '#8c6845', '#ac875d'), rough=.5, grain=1.15, bump=.25, vary=.1)
    U.oak = L.wood('Eik ute', ('#5f462f', '#86663f', '#a88458'), rough=.48, grain=1.2, bump=.25)
    U.frame = L.plain('Svart profil', '#0b0b0c', rough=.42, metal=.85)
    U.roof = L.plain('Tak', '#101112', rough=.55, metal=.6)
    U.core = L.plain('Veggkjerne', '#070707', rough=.9)
    U.canvas = L.fabric('Utestoff', '#d8d0c0', weave=1100., rough=.92, bump=.35, mottle=.06)
    U.wool = L.substance('Ullpledd ute', 'kart-pledd', 2.2, lambda: L.fabric('Ullpledd ute', '#7d6a55', weave=480., rough=.95, bump=.7, mottle=.16),
                         rough=1.1, normal=.7)
    U.rust = L.fabric('Rustpute ute', '#93482a', weave=700., rough=.95, bump=.6, mottle=.12)
    U.thermos = L.plain('Termos', '#1c2b2d', rough=.36)
    U.spot = L.emission('Spot ute', '#ffc890', 26.)
    U.warm = L.emission('Stuelys', '#ff9a55', 3.2)
    # Tynt glass til prøvebilder: speiling etter innfallsvinkel, ellers gjennomsiktig.
    m = L.new_mat('Glass ute')
    g = L.G(m)
    fr = g.n('ShaderNodeFresnel', IOR=1.5)
    tr = g.n('ShaderNodeBsdfTransparent', Color=(.93, .95, .96, 1))
    gl = g.n('ShaderNodeBsdfGlossy', Color=(1, 1, 1, 1), Roughness=.0)
    mix = g.n('ShaderNodeMixShader')
    g.set(mix, 0, fr.outputs[0])
    g.t.links.new(tr.outputs[0], mix.inputs[1])
    g.t.links.new(gl.outputs[0], mix.inputs[2])
    g.out(mix)
    U.glass = m


def light(name, kind, loc, power, color, **kw):
    return stue.light(name, kind, loc, power, color, **kw)


# ---------------------------------------------------------------- dekket
def drop_faces(ob, test):
    """Fjerner flater som aldri synes, så de ikke tar plass i den bakte teksturen."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if test(f)], context='FACES')
    bm.to_mesh(ob.data)
    bm.free()


def deck():
    bw, gap, th = .138, .006, .028
    x, k = WALL + .012, 0
    while x + bw <= EDGE + 1e-6:
        y, j = BACK, 0
        while y < FRONT - 1e-6:
            ln = (1.5 + 2.7 * rnd('dl', k)) if j == 0 else (3.2 + 1.6 * rnd('dj', k * 7 + j))
            if FRONT - (y + ln) < .7:
                ln = FRONT - y
            cy = y + ln / 2
            near = cy > -3.4
            with grp('dekk', 1.1 if near else .55):
                o = box(f'Dekkbord {k}.{j}', (bw, ln - .004, th), (x + bw / 2, cy, -th / 2 - .0012 * rnd('dz', k * 7 + j)), U.deck, bevel=.004)
                o['axes'] = 'YXZ'
                drop_faces(o, lambda f: f.normal.z < -.3)       # undersiden synes aldri
            y += ln
            j += 1
        x += bw + gap
        k += 1
    with grp('dekk', .6):
        # Kantbord og sokkel: dekket hviler på berget.
        box('Kantbord foran', (EDGE - WALL + .03, .028, .2), ((EDGE + WALL) / 2 + .015, FRONT + .014, -.1), U.deck, bevel=.004)['axes'] = 'XZY'
        box('Kantbord side', (.028, FRONT - BACK + .03, .2), (EDGE + .014, (FRONT + BACK) / 2 + .015, -.1), U.deck, bevel=.004)['axes'] = 'YZX'
    with grp('terrasse', .6):
        box('Sokkel foran', (EDGE - WALL - .1, .04, .5), ((EDGE + WALL) / 2, FRONT - .06, -.44), U.core)
        box('Sokkel side', (.04, FRONT - BACK - .1, .5), (EDGE - .06, (FRONT + BACK) / 2, -.44), U.core)
        box('Sokkel bak', (EDGE - WALL, .04, .5), ((EDGE + WALL) / 2, BACK + .03, -.44), U.core)
    with grp('dekk', .8):
        # Ett bredt trinn ned på berget langs høyre side.
        o = box('Trinn', (.4, 3.6, .045), (EDGE + .23, 1.2, -.2), U.deck, bevel=.006)
        o['axes'] = 'YXZ'
    with grp('terrasse', .6):
        box('Trinn vange a', (.36, .04, .2), (EDGE + .21, -.5, -.32), U.core)
        box('Trinn vange b', (.36, .04, .2), (EDGE + .21, 2.9, -.32), U.core)


# ---------------------------------------------------------------- hytta
def pane(name, y0, y1, z0, z1, x, group, tw=1.):
    """Glassfelt i slank, svart ramme. Rammen og glasset legges i hver sin gruppe."""
    w, d = .046, .03
    with grp(group, tw):
        box(name + ' stolpe a', (d, w, z1 - z0), (x, y0 + w / 2, (z0 + z1) / 2), U.frame, bevel=.003)
        box(name + ' stolpe b', (d, w, z1 - z0), (x, y1 - w / 2, (z0 + z1) / 2), U.frame, bevel=.003)
        box(name + ' topp', (d, y1 - y0 - 2 * w, w), (x, (y0 + y1) / 2, z1 - w / 2), U.frame, bevel=.003)
        box(name + ' bunn', (d, y1 - y0 - 2 * w, w), (x, (y0 + y1) / 2, z0 + w / 2), U.frame, bevel=.003)
    with grp('glass' if group != 'dør' else 'dør'):
        g = plane(name + ' glass', z1 - z0 - 2 * w + .01, y1 - y0 - 2 * w + .01, (x, (y0 + y1) / 2, (z0 + z1) / 2), U.glass, rot=(0, math.pi / 2, 0))
        g['glass'] = 1
    return g


def cabin():
    top = ROOF_AT_WALL + .03
    # Veggkjernen mellom stua og kledningen (stenger for lyset), med åpning for døra.
    with grp('terrasse', .2):
        xc, th = (X1 + .005 + WALL - .03) / 2, (WALL - .03) - (X1 + .005)
        box('Kjerne nær', (th, D['y0'] - .06 - (BACK - .3), top + .15), (xc, (D['y0'] - .06 + BACK - .3) / 2, (top - .15) / 2), U.core)
        box('Kjerne gavl', (th, CORNER - (D['y1'] + .06), top + .15), (xc, (CORNER + D['y1'] + .06) / 2, (top - .15) / 2), U.core)
        box('Kjerne over dør', (th, D['y1'] - D['y0'] + .12, top - D['h'] - .06), (xc, (D['y0'] + D['y1']) / 2, (top + D['h'] + .06) / 2), U.core)
        # Hyttas øvrige yttervegger og gavltrekant, så den er tett fra alle kanter.
        box('Vegg venstre', (.26, CORNER - BACK + .6, top + .15), (stue.X0 - .13, (CORNER + BACK - .6) / 2, (top - .15) / 2), U.clad)['axes'] = 'ZYX'
        box('Vegg bak', (WALL - stue.X0 + .26, .26, top + .15), ((WALL + stue.X0 - .26) / 2, stue.Y0 - .13, (top - .15) / 2), U.clad)['axes'] = 'ZXY'
        box('Gavl bjelke', (WALL - stue.X0 + .26, .12, .14), ((WALL + stue.X0 - .26) / 2, CORNER - .06, stue.H + .07), U.frame, bevel=.004)
        ridge_x = (WALL + stue.X0 - .26) / 2
        ridge_z = ROOF_AT_WALL + (WALL - ridge_x) * SLOPE
        bm = bmesh.new()
        tri = [(stue.X0 - .26, ROOF_AT_WALL), (WALL, ROOF_AT_WALL), (ridge_x, ridge_z)]
        a = [bm.verts.new((x, CORNER - .1, z)) for x, z in tri]
        b = [bm.verts.new((x, CORNER, z)) for x, z in tri]
        bm.faces.new(a)
        bm.faces.new(list(reversed(b)))
        for i in range(3):
            bm.faces.new((a[i], b[i], b[(i + 1) % 3], a[(i + 1) % 3]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        L.obj_from_bm('Gavltrekant', bm, U.clad)
    # Stående, mørk kledning: annethvert bord ligger litt dypere.
    k, y = 0, CORNER - .0625
    while y > BACK - .3:
        over_door = D['y0'] - .1 < y < D['y1'] + .1
        z0 = D['h'] + .06 if over_door else -.12
        deep = .007 * (k % 2)
        with grp('terrasse', 1. if y > -2.4 else .45):
            o = box(f'Kledning {k}', (.022, .118, top - z0), (WALL - .011 - deep, y, (top + z0) / 2), U.clad, bevel=.003)
            o['axes'] = 'ZYX'
        y -= .125
        k += 1
    with grp('terrasse', .8):
        for i, x in enumerate((X1 + .07, X1 + .195)):
            box(f'Kledning gavl {i}', (.118, .022, top + .12), (x, CORNER - .011, (top - .12) / 2), U.clad, bevel=.003)['axes'] = 'ZXY'
        box('Hjørnebord', (.03, .03, top + .12), (WALL - .013, CORNER - .013, (top - .12) / 2), U.clad, bevel=.003)['axes'] = 'ZXY'
    # Dørkarm i svart aluminium, fast felt og skyvefløy.
    with grp('terrasse', 1.1):
        xk = WALL - .05
        box('Karm nær', (.12, .06, D['h'] + .06), (xk, D['y0'] - .03, (D['h'] + .06) / 2), U.frame, bevel=.004)
        box('Karm gavl', (.12, .06, D['h'] + .06), (xk, D['y1'] + .03, (D['h'] + .06) / 2), U.frame, bevel=.004)
        box('Karm topp', (.12, D['y1'] - D['y0'], .06), (xk, (D['y0'] + D['y1']) / 2, D['h'] + .03), U.frame, bevel=.004)
        box('Terskel', (.12, D['y1'] - D['y0'], .016), (xk, (D['y0'] + D['y1']) / 2, .006), U.frame, bevel=.003)
    pane('Fastfelt', D['y0'], D['y0'] + 1.14, .014, D['h'], WALL - .068, 'terrasse', 1.1)
    y1 = D['y1'] - LEAF['open']
    pane('dorblad', y1 - LEAF['width'], y1, .014, D['h'], WALL - .03, 'dør')
    with grp('dør'):
        cyl('dorblad grep', .011, .46, (WALL + .012, y1 - .023, 1.06), U.frame, seg=14, bevel=.004)
        for dz in (-.19, .19):
            cyl(f'dorblad grepfeste {dz}', .006, .034, (WALL - .004, y1 - .023, 1.06 + dz), U.frame, seg=10, rot=(0, math.pi / 2, 0))
    # Takutstikket: himling i varmt tre med tre nedfelte spotter, forkantbord, renne og tak.
    y_lo, y_hi = BACK - .5, CORNER + .45
    ang = math.atan(SLOPE)
    with grp('terrasse', .6):
        run = OVERHANG / math.cos(ang)
        o = box('Himling', (run, y_hi - y_lo, .02), (WALL + OVERHANG / 2, (y_lo + y_hi) / 2, (ROOF_AT_WALL + EAVE) / 2 - .01), U.soffit, rot=(0, ang, 0))
        o['axes'] = 'YXZ'
    with grp('terrasse', .35):
        box('Forkantbord', (.03, y_hi - y_lo, .2), (WALL + OVERHANG + .012, (y_lo + y_hi) / 2, EAVE + .05), U.clad, bevel=.004)['axes'] = 'YZX'
        cyl('Takrenne', .055, y_hi - y_lo, (WALL + OVERHANG + .085, (y_lo + y_hi) / 2, EAVE + .1), U.roof, seg=16, rot=(math.pi / 2, 0, 0))
        box('Vindski', (run + .1, .03, .2), (WALL + OVERHANG / 2, y_hi + .012, (ROOF_AT_WALL + EAVE) / 2 + .07), U.clad, bevel=.004, rot=(0, ang, 0))['axes'] = 'XZY'
    with grp('terrasse', .15):
        ridge_x = (WALL + stue.X0 - .26) / 2
        half = WALL + OVERHANG + .04 - ridge_x
        for side in (1, -1):
            cx = ridge_x + side * half / 2
            zc = EAVE + (half / 2 - .04) * SLOPE + .02 + .04
            box(f'Takflate {side}', (half / math.cos(ang), y_hi - y_lo + .06, .07), (cx, (y_lo + y_hi) / 2, zc), U.roof, rot=(0, side * ang, 0))
    for i, y in enumerate((-3.3, -.5, 1.75)):
        x = WALL + .62
        z = ROOF_AT_WALL - .62 * SLOPE - .021
        with grp('terrasse', .5):
            cyl(f'Spot ring {i}', .05, .01, (x, y, z + .002), U.frame, seg=24, rot=(0, ang, 0))
        with grp('lys'):
            cyl(f'Spot ute {i}', .036, .006, (x, y, z - .004), U.spot, seg=20, rot=(0, ang, 0))
        light(f'Spotlys ute {i}', 'SPOT', (x, y, z - .02), 210., (1., .74, .5), size=.03, spot=rad(86), blend=.75)
    # Stua bak døra, som varm bakgrunn: gir lysskjæret ut på dekket (den bakte stua vises i studioet).
    with grp('statist'):
        plane('Stuelys', 2.75, 5.5, (X1 - 1.5, -.4, 1.375), U.warm, rot=(0, math.pi / 2, 0))
        plane('Stuegulv', X1 - stue.X0, 9.6, ((X1 + stue.X0) / 2, (stue.Y0 + stue.Y1) / 2, 0), M.floor)


# ---------------------------------------------------------------- benk, ved og lykter
def bench():
    B = BENCH
    xc = WALL + B['depth'] / 2
    length = B['y1'] - B['y0']
    with grp('utemobler', 1.1):
        o = stadium('Benk sete', length, B['depth'], .055, (xc, (B['y0'] + B['y1']) / 2, B['seat'] - .0275), U.oak, bevel=.009, rot=(0, 0, math.pi / 2), ends=(False, True))
        box('Benk vange gavl', (B['depth'] - .06, .04, B['seat'] - .055), (xc - .01, B['y1'] - .04, (B['seat'] - .055) / 2), U.oak, bevel=.004)['axes'] = 'ZXY'
        box('Benk vange nær', (B['depth'] - .06, .04, B['seat'] - .055), (xc - .01, B['y0'] + ROUND + .01, (B['seat'] - .055) / 2), U.oak, bevel=.004)['axes'] = 'ZXY'
        box('Benk rygg', (.02, length - ROUND - .09, B['seat'] - .07), (WALL + .02, (B['y0'] + ROUND + .03 + B['y1'] - .06) / 2, (B['seat'] - .07) / 2), U.core)
        box('Benk bunn', (B['depth'] - .08, length - ROUND - .09, .02), (xc - .02, (B['y0'] + ROUND + .03 + B['y1'] - .06) / 2, .012), U.oak, bevel=.003)['axes'] = 'YXZ'
    # Kløyvd bjørk under benken, endeveden ut mot terrassen.
    y0, y1 = B['y0'] + ROUND + .035, B['y1'] - .065
    xf = WALL + B['depth'] - .04
    with grp('utemobler', .7):
        z, k, row = .024, 0, 0
        while z < B['seat'] - .055 - .07:
            rr_row = .047 + .01 * rnd('urad', row)
            y = y0 + .008 + (rr_row if row % 2 else .5 * rr_row)
            while y < y1 - rr_row - .006:
                rr = rr_row * (.86 + .28 * rnd('uvr', k))
                ln = .36 + .05 * (rnd('uvl', k) - .5)
                kind = min(2, int(rnd('uvk', k) * 3.4))
                split_log(f'Uteved {k}', rr, ln, (xf - ln / 2 + .03 * (rnd('uvx', k) - .5), y + rr * .95, z + rr_row * .96), M.bark, M.core,
                          kind=kind, spin=rnd('uvs', k) * 6.28, rot=(0, 0, rad(4 * (rnd('uvz', k) - .5))))
                y += rr * 1.93
                k += 1
            z += rr_row * 1.86
            row += 1
    # Sittepute, pledd og en pute mot veggen.
    with grp('utemobler', 1.1):
        cushion('Benkpute', (B['depth'] - .06, length - ROUND - .12, .06), (xc, (B['y0'] + ROUND + B['y1']) / 2 + .02, B['seat'] + .03), U.canvas, crown=.014, soft=.022, seed=3)
        cushion('Benk pledd', (.3, .36, .05), (xc + .03, B['y0'] + ROUND + .32, B['seat'] + .088), U.wool, crown=.012, soft=.02, seed=5, wrinkle=.006, rot=(0, 0, rad(7)))
        cushion('Benk pledd topp', (.28, .33, .028), (xc + .035, B['y0'] + ROUND + .325, B['seat'] + .124), U.wool, crown=.008, soft=.012, seed=6, wrinkle=.006, rot=(0, 0, rad(5)))
        pillow('Benk pute', .44, .4, .13, (WALL + .2, B['y1'] - .3, B['seat'] + .25), U.rust, rot=(rad(78), 0, rad(52)))


def lantern(name, x, y, s=.2, h=.44, candle=.16):
    """Gulvlykt i svart stål og glass med et kubbelys."""
    t = .013
    with grp('utemobler', 1.3):
        box(name + ' bunn', (s, s, .018), (x, y, .009), U.frame, bevel=.003)
        box(name + ' topp', (s, s, .016), (x, y, h), U.frame, bevel=.003)
        for i, (sx, sy) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
            box(f'{name} stolpe {i}', (t, t, h), (x + sx * (s - t) / 2, y + sy * (s - t) / 2, h / 2), U.frame, bevel=.002)
        cyl(name + ' tak', s * .69, .06, (x, y, h + .037), U.frame, seg=4, r2=.03, rot=(0, 0, math.pi / 4))
        ring = [(x + .034 * math.cos(a), y, h + .1 + .034 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 14, endpoint=False)]
        tube(name + ' hank', ring, .004, U.frame, seg=8, cyclic=True)
        cyl(name + ' lys', s * .23, candle, (x, y, .018 + candle / 2), M.wax, seg=24, bevel=.005)
        cyl(name + ' veke', .002, .012, (x, y, .018 + candle + .004), U.core, seg=6)
    with grp('glass'):
        for i, (dx, dy, rz) in enumerate(((0, -1, 0), (1, 0, 90), (0, 1, 0), (-1, 0, 90))):
            g = plane(f'{name} glass {i}', s - 2 * t, h - .03, (x + dx * (s / 2 - .004), y + dy * (s / 2 - .004), h / 2 + .005), U.glass, rot=(math.pi / 2, 0, rad(rz)))
            g['glass'] = 1
    with grp('lys'):
        f = lathe(name + ' flamme', [(0, 0), (.008, .008), (.0105, .019), (.006, .038), (0, .056)], (x, y, .018 + candle + .01), M.candle, seg=10)
        f['flame'] = 1
    light(name + ' lyslys', 'POINT', (x, y, .018 + candle + .04), 5., (1., .58, .26), size=.014)


# ---------------------------------------------------------------- hvilestoler og bord
def drape(name, path, x0, width, mat, seed=0.):
    """Pledd lagt langs en bane i stolens YZ-plan (liste av (y, z, n), der n = 1 betyr at foldene går i z)."""
    fine = []
    for (ya, za, na), (yb, zb, nb) in zip(path, path[1:]):
        for k in range(4):
            t = k / 4
            fine.append((ya + (yb - ya) * t, za + (zb - za) * t, na))
    fine.append(path[-1])
    nx = 22
    bm = bmesh.new()
    rows = []
    for j in range(nx + 1):
        v = j / nx
        row = []
        for i, (y, z, n) in enumerate(fine):
            u = i / (len(fine) - 1)
            fold = .007 * math.sin(v * 15 + u * 5 + seed) + .004 * math.sin(v * 37 + u * 11 + seed * 2)
            skew = .025 * math.sin(u * 3.1 + seed) + (.014 * math.sin(u * 9 + 1) if j in (0, nx) else 0)
            row.append(bm.verts.new((x0 + width * v + skew, y + (0 if n else fold), z + (fold if n else 0))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(len(fine) - 1):
            bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ob = L.obj_from_bm(name, bm, mat, smooth=True)
    L.modifier(ob, 'SOLIDIFY', thickness=.012, offset=0.)
    L.modifier(ob, 'SUBSURF', levels=1, render_levels=1)
    return ob


def chair(name, x, y, yaw, throw=False):
    """Hvilestol i oljet teak (Adirondack-form): skrått sete av spiler, tilbakelent vifteformet rygg
    og brede armlener med rund forkant. Lokalt: x mot høyre, y framover, z opp."""
    parts = []
    a = math.atan2(.29, .88)                       # setets fall bakover
    F = Vector((0, .30, .345))                     # vangenes forkant (senterlinje)
    u = Vector((0, -math.cos(a), -math.sin(a)))    # bakover langs vangen
    n = Vector((0, -math.sin(a), math.cos(a)))     # opp fra vangen
    rec = rad(25.)                                 # ryggens helling
    P0 = Vector((0, -.2, .2))                      # der ryggspilene starter
    bdir = Vector((0, -math.sin(rec), math.cos(rec)))
    fwd = Vector((0, math.cos(rec), math.sin(rec)))

    def add(o, axes=None):
        if axes:
            o['axes'] = axes
        parts.append(o)
        return o

    for s in (-1, 1):
        c = F + u * .44
        add(box(f'{name} vange {s}', (.026, .98, .12), (s * .265, c.y, c.z), U.teak, bevel=.005, rot=(a, 0, 0)), 'YZX')
        add(box(f'{name} forbein {s}', (.026, .1, .5), (s * .292, .3, .25), U.teak, bevel=.005), 'ZYX')
        arm = stadium(f'{name} armlene {s}', .8, .125, .022, (s * .33, .02, .511), U.teak, bevel=.006, rot=(0, 0, math.pi / 2), ends=(True, False))
        add(arm)
        add(box(f'{name} armstøtte {s}', (.022, .14, .09), (s * .316, .31, .455), U.teak, bevel=.004), 'YZX')
    for k in range(6):
        c = F + u * (.02 + .095 * k + .0425) + n * (.06 + .0105)
        add(box(f'{name} setespile {k}', (.556, .085, .02), (0, c.y, c.z), U.teak, bevel=.005, rot=(a, 0, 0)), 'XYZ')
    add(box(f'{name} forkant', (.556, .022, .075), (0, .352, .372), U.teak, bevel=.005), 'XZY')
    base = Matrix.Translation(P0) @ Matrix.Rotation(rec, 4, 'X')    # ryggen lener bakover (mot -y), som bdir
    for k in range(-3, 4):
        ln = .8 - .018 * k * k
        o = box(f'{name} ryggspile {k}', (.066, .018, ln), (0, 0, 0), U.teak, bevel=.005)
        o.matrix_world = base @ Matrix.Translation((k * .073, 0, 0)) @ Matrix.Rotation(rad(-1.5 * k), 4, 'Y') @ Matrix.Translation((0, 0, ln / 2))
        add(o, 'ZXY')
    for i, (s, w, h) in enumerate(((.1, .504, .07), (.345, .79, .06), (.63, .56, .055))):
        o = box(f'{name} ryggbord {i}', (w, .028, h), (0, 0, 0), U.teak, bevel=.005)
        o.matrix_world = base @ Matrix.Translation((0, -.023, s))
        add(o, 'XZY')
    # Sittepute i lyst utestoff.
    c = F + u * .27 + n * (.06 + .021 + .025 + .014)     # puta buler 12 mm ned: løftet klar av spilene
    add(cushion(f'{name} pute', (.5, .47, .05), (0, c.y, c.z), U.canvas, crown=.012, soft=.02, seed=int(rnd(name, 3) * 7), rot=(a, 0, 0)))
    if throw:
        # Brettet ullpledd sluppet over ryggen med stoffsimulering: faller over toppen, legger seg mot
        # spilene foran og henger rett ned bak.
        # Spilene er tynne med smale spalter, så stoffet kolliderer mot én tett, tykk plate med samme
        # trappede topp som spilene (flere overlappende klosser får stoffet til å smette gjennom).
        top = P0 + bdir * .8
        prof = [(-.29, -.02)]
        for k in range(-3, 4):
            ln = .8 - .018 * k * k + .008
            prof += [(k * .073 - .0365, ln), (k * .073 + .0365, ln)]
        prof += [(.29, -.02)]
        bm = bmesh.new()
        fr = [bm.verts.new((x, .01, z)) for x, z in prof]
        bk = [bm.verts.new((x, -.06, z)) for x, z in prof]
        bm.faces.new(fr)
        bm.faces.new(bk[::-1])
        for a in range(len(prof)):
            b = (a + 1) % len(prof)
            bm.faces.new((fr[a], bk[a], bk[b], fr[b]))
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        proxy = L.obj_from_bm(f'{name} kollisjon', bm, U.teak)
        proxy.matrix_world = base
        proxies = [proxy]
        solid = proxies + [o for o in parts if o.type == 'MESH' and 'pute' in o.name]
        # Startform: lagt over toppen, framsiden langs spilene og baksiden rett ned; simuleringen gir foldene.
        front, back, gap = .6, .38, .03

        def over_back(x, y):
            t = y + (front + back) / 2            # 0 nederst foran, front + back nederst bak
            ripple = .012 * math.sin(14 * x + 3 * t) + .008 * math.sin(31 * x - 7 * t)
            if t <= front:
                p = top - bdir * (front - t) + fwd * (gap + ripple)
            else:
                p = top + fwd * gap + Vector((0, -(gap + .04) * min(1., (t - front) / .06), 0)) - Vector((0, 0, t - front)) + Vector((0, ripple, 0))
            return (x + .02 * math.sin(2.2 * t), p.y, p.z)
        add(L.cloth_drape(f'{name} pledd', (.46, front + back), (-.03, 0, 0), U.wool, solid, shape=over_back,
                          thick=.016, mass=.5, stiff=20., bend=6., friction=40., frames=30))
        for o in proxies:
            bpy.data.objects.remove(o)
    else:
        add(pillow(f'{name} ryggpute', .4, .3, .11, (P0 + bdir * .27 + fwd * .075)[:], U.rust, rot=(rad(90) + rec, 0, 0)))   # puta står langs ryggen (bdir)
    root = bpy.data.objects.new(name, None)
    L.link(root)
    for o in parts:
        L.freeze(o)
        o.parent = root
    root.location = (x, y, 0)
    root.rotation_euler = (0, 0, yaw)
    return parts


def side_table():
    x, y = TABLE
    top = .43
    with grp('utemobler', 1.3):
        cyl('Bord plate ute', ROUND, .032, (x, y, top - .016), U.teak, seg=64, bevel=.009)['axes'] = 'XYZ'
        cyl('Bord søyle', .028, top - .05, (x, y, (top - .03) / 2 + .005), U.frame, seg=24)
        cyl('Bord fot', .17, .012, (x, y, .006), U.frame, seg=48, bevel=.004)
        cyl('Bord krage', .07, .012, (x, y, top - .038), U.frame, seg=32, bevel=.003)
    with grp('utemobler', 1.9):
        stue.cup('Kopp ute lys', (x - .09, y - .1, top), M.ceramic, coffee=True)
        stue.cup('Kopp ute mørk', (x + .1, y - .06, top), M.ceramic_dark, coffee=True, h=.075, r=.043)
        # Termos: matt, mørk kropp med stålkork og hank.
        prof = [(0, 0), (.04, 0), (.043, .006), (.043, .2), (.04, .214), (.03, .228), (.03, .25), (.026, .256), (0, .256)]
        lathe('Termos', prof, (x + .02, y + .11, top), U.thermos, seg=40)
        cyl('Termos kork', .0305, .024, (x + .02, y + .11, top + .262), M.steel, seg=32, bevel=.004)
        hank = [(x + .02 + .043 * math.cos(rad(200)) * k, y + .11 + .043 * math.sin(rad(200)) * k, top + z) for k, z in ((1., .19), (1.75, .185), (1.9, .13), (1.75, .07), (1., .06))]
        tube('Termos hank', hank, .006, U.thermos, seg=10)


# ---------------------------------------------------------------- svaberget nærmest hytta
def near_terrain(step=.12, sector=68., close=7.):
    """Berget fra dekket og ut til NEAR meter fra kameraets plass, som eget rutenett. Lenger ute tar
    panoramaet over. Flatene under hytta og dekket er tatt bort. Bare delen kameraet kan se (vifta
    mot vannet og det nærmeste rundt dekket) bakes og følger med til studioet; resten står igjen i
    scenen så lyset og refleksjonene blir riktige."""
    ex, ey = TG.EYE[0], TG.EYE[1]
    half = NEAR + .2
    n = int(round(2 * half / step)) + 1
    xs = np.linspace(ex - half, ex + half, n)
    ys = np.linspace(ey - half, ey + half, n)
    X, Y = np.meshgrid(xs, ys)
    Z = TG.height(X, Y)
    grid = np.stack([X, Y, Z], -1).reshape(-1, 3).astype('f4')
    i = (np.arange(n - 1)[:, None] * n + np.arange(n - 1)[None, :]).ravel()
    quads = np.stack([i, i + 1, i + n + 1, i + n], -1)
    cx, cy = grid[quads, 0].mean(1), grid[quads, 1].mean(1)
    dist = np.hypot(cx - ex, cy - ey)
    keep = dist < NEAR
    keep &= ~((cx > stue.X0 - .1) & (cx < EDGE - .22) & (cy > BACK + .2) & (cy < FRONT - .22))
    seen = (np.abs(np.degrees(np.arctan2(cx - ex, cy - ey))) < sector) | (dist < close)

    def part(name, pick, bake):
        q = quads[pick]
        used = np.unique(q)
        remap = np.full(len(grid), -1, 'i4')
        remap[used] = np.arange(len(used))
        verts, q = grid[used], remap[q]
        me = bpy.data.meshes.new(name)
        me.vertices.add(len(verts))
        me.vertices.foreach_set('co', verts.ravel())
        me.loops.add(q.size)
        me.loops.foreach_set('vertex_index', q.ravel().astype('i4'))
        me.polygons.add(len(q))
        me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype='i4'))
        me.polygons.foreach_set('loop_total', np.full(len(q), 4, 'i4'))
        me.polygons.foreach_set('use_smooth', np.ones(len(q), bool))
        me.update(calc_edges=True)
        ob = bpy.data.objects.new(name, me)
        L.link(ob)
        me.materials.append(bpy.data.materials['Fjell'])
        if bake:
            # UV rett ovenfra: jevn tetthet over hele flaten.
            uv = me.uv_layers.new(name='atlas')
            lv = q.ravel()
            uvs = np.stack([(verts[lv, 0] - (ex - half)) / (2 * half), (verts[lv, 1] - (ey - half)) / (2 * half)], -1)
            uv.data.foreach_set('uv', uvs.astype('f4').ravel())
            ob['grp'] = 'terreng'
            ob['tw'] = 1.
            ob['uv'] = 'plan'
        return ob

    part('Svaberg bak', keep & ~seen, False)
    return part('Svaberg', keep & seen, True)


def tag_boulders():
    """Steinene innenfor svaberget følger terrenggruppen; resten står bare i panoramaet."""
    for ob in bpy.context.scene.objects:
        if ob.name.startswith('Stein '):
            d = math.hypot(ob.location.x - TG.EYE[0], ob.location.y - TG.EYE[1])
            if d < mellom.NEAR_STONES:
                ob['grp'] = 'terreng'
                ob['tw'] = .9


def dummy():
    with grp('statist'):
        cushion('Statist', (.5, .3, 1.78), (0, 0, .89), M.dummy, crown=.02, soft=.12, wrinkle=0)


def furnish():
    """Selve settet: dekk, hytte, benk med ved, lykter, hvilestoler og bord."""
    materials()
    deck()
    cabin()
    bench()
    lantern('Lykt stor', WALL + .25, .7, s=.2, h=.46, candle=.17)
    lantern('Lykt liten', WALL + .56, .9, s=.15, h=.31, candle=.1)
    for i, c in enumerate(CHAIRS):
        with grp('utemobler', 1.):
            chair(f'Stol {i}', c['x'], c['y'], c['yaw'], c['throw'])
    side_table()


def build(lib='', with_dummy=False, glass=False):
    sc, water = landskap.build(lib, near_hole=NEAR - .25)
    furnish()
    near_terrain()
    tag_boulders()
    if with_dummy:
        dummy()
    for ob in sc.objects:
        if ob.type == 'MESH' and ob.get('grp') and 'pref' not in ob.data.attributes and ob.name != 'Svaberg':
            L.freeze(ob)
    bpy.context.view_layer.update()
    sc.cycles.max_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 3
    sc.cycles.transparent_max_bounces = 8
    for ob in sc.objects:
        if ob.get('glass') and not glass:
            ob.hide_render = True
    return sc


def build_set():
    """Bare settet under samme himmel, uten landskapet og komponentene fra biblioteket: en liten
    .blend som kan åpnes og endres i Blender. Kameraet står som i studioet."""
    sc = L.reset()
    landskap.sky(1.5)
    landskap.sunlight()
    furnish()
    for ob in sc.objects:
        if ob.type == 'MESH' and ob.get('grp') and 'pref' not in ob.data.attributes:
            L.freeze(ob)
    eye, target, fov = VIEWS['studio']
    L.camera('Studio', eye, target, fov_v=fov, res=(1920, 1080))
    sc.cycles.samples = 64
    sc.view_settings.exposure = .5
    return sc


def meta():
    """Mål og punkter studioet trenger (settets koordinater: x, y opp, z = -Y)."""
    c = CHAIRS[0]
    face = (-math.sin(c['yaw']), math.cos(c['yaw']))            # stolens retning i Blender (x, y)
    return {
        'kamera': [TG.EYE[0], TG.EYE[2], -TG.EYE[1]],
        'naer': NEAR, 'lake': TG.LAKE,
        'vegg': WALL, 'kant': EDGE, 'front': -FRONT,
        'dor': {'z0': -D['y1'], 'z1': -D['y0'], 'h': D['h'], 'gang': LEAF['width'] - LEAF['open']},
        'sete': {'x': c['x'] + face[0] * .06, 'z': -(c['y'] + face[1] * .06), 'yaw': math.atan2(face[0], -face[1]), 'height': .36},
        'bord': {'x': TABLE[0], 'z': -TABLE[1], 'h': .43},
    }


VIEWS = {
    'studio': (TG.EYE, (0, 0, 1.0), 29.),
    'benk': ((.9, -1.2, 1.25), (WALL + .3, 1.5, .45), 38.),
    'stoler': ((.3, -1.6, 1.3), (1.8, 1.7, .45), 36.),
    'bred': ((2.6, -8.2, 1.9), (0, 1., .9), 40.),
    'topp': ((4.5, -5.5, 6.5), (.5, 0, 0), 42.),
    'berg': ((1.9, 1.2, 1.35), (5.5, 8.5, -1.), 42.),
    'dor': ((.6, -2.6, 1.3), (WALL, -.3, 1.1), 40.),
}


if __name__ == '__main__':
    args = L.argv()
    mode = args[0] if args else 'preview'
    out = args[1] if len(args) > 1 else L.out_path({'blend': 'ute.blend', 'sett': 'terrasse-sett.blend'}.get(mode, 'ute.jpg'))
    lib = L.library()
    if mode == 'blend':
        build(lib, glass=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out))
    elif mode == 'sett':
        build_set()
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out), compress=True)
    else:
        width = int(args[2]) if len(args) > 2 else 960
        samples = int(args[3]) if len(args) > 3 else 32
        view = args[4] if len(args) > 4 else 'studio'
        build(lib, with_dummy=view in ('studio', 'bred'), glass=True)
        eye, target, fov = VIEWS[view]
        L.camera(view, eye, target, fov_v=fov, res=(width, width * 9 // 16))
        bpy.context.scene.camera.data.clip_end = 60000.
        L.render(os.path.abspath(out), samples=samples, exposure=float(os.environ.get('HYTTE_EXP', '.5')))
