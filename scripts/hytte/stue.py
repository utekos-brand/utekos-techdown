"""Stua i hytta ved terrassen: bygges her, forhåndsvises i Cycles og bakes for filmstudioet.

Bruk (bpy som Python-modul, Blender 5.x):
    python scripts/hytte/stue.py preview ut.jpg [bredde] [samples]
    python scripts/hytte/stue.py blend stue.blend

Koordinater i Blender: X = settets x, Y = -settets z (mot vannet), Z = opp. Mål i meter.
Baking og eksport ligger i bake.py, som bygger scenen med build().
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh

import hytte_lib as L
from hytte_lib import box, cyl, plane, lathe, cushion, pillow, stadium, tube, curtain, split_log, rnd

rad = math.radians

# ---------------------------------------------------------------- rommet
X0, X1 = -6.6, -1.78        # venstre vegg, veggen mot terrassen
Y0, Y1 = -7.3, 2.5          # veggen bak kameraet, glassgavlen mot vannet
H = 2.75
DOOR = dict(y0=-1.62, y1=.62, h=2.12)   # skyvedøra mot terrassen (settets z = -Y)
FIG = (-3.4, -.9)           # der figuren står inne
EYE = (-3.4, -5.75, 1.06)   # studioets standardkamera når figuren står inne
SOFA = dict(cx=-4.65, yb=2.2, length=2.8, depth=1.02)
STOVE = dict(x=-2.42, y=1.82, face=rad(-24), r=.24)
TABLE = (-4.65, .32)

_group = [None, 1.]


class grp:
    """Merker alle objekter som lages i blokken med bakegruppe og teksel-vekt."""

    def __init__(self, name, tw=1.):
        self.name, self.tw = name, tw

    def __enter__(self):
        self.before = set(bpy.data.objects.keys())

    def __exit__(self, *a):
        for name in set(bpy.data.objects.keys()) - self.before:
            ob = bpy.data.objects[name]
            ob['grp'] = self.name
            if 'tw' not in ob:
                ob['tw'] = self.tw


class M:
    pass


def materials():
    M.floor = L.wood('Eikegulv', ('#5a422e', '#84633f', '#a5825a'), plank=(2.3, .21), rough=.42, grain=.9, bump=.2)
    M.panel = L.wood('Veggpanel', ('#745a41', '#957756', '#b19472'), plank=(60., .135), rough=.55, grain=1.1, bump=.2, bands=.14)
    M.ceil = L.wood('Takpanel', ('#806447', '#a2835f', '#bea07b'), plank=(60., .135), rough=.6, grain=1.1, bump=.15, bands=.14)
    M.beam = L.wood('Bjelke', ('#2a1c12', '#463020', '#644630'), rough=.6, grain=1.3, bump=.3)
    M.smoke = L.wood('Røkt eik', ('#2b1d13', '#4a3322', '#6b4c33'), rough=.4, grain=1.2, bump=.2)
    M.oak = L.wood('Lys eik', ('#8a6540', '#b08a5c', '#cfae80'), rough=.45, grain=1.2, bump=.2)
    M.boucle = L.fabric('Bouclé', '#d3c9b8', nub=260., rough=.95, bump=.9, mottle=.09)
    M.linen = L.fabric('Lin', '#e9e2d4', weave=1400., rough=.9, bump=.3, mottle=.05)
    M.rust = L.fabric('Rust ull', '#9c4a28', weave=700., rough=.95, bump=.6, mottle=.12)
    M.moss = L.fabric('Mose fløyel', '#465040', weave=1800., rough=.8, bump=.25, mottle=.1, sheen=.8)
    # Strikk og pledd fra Substance Designer når kartene finnes (HYTTE_SUBSTANCE), ellers prosedyralt.
    M.cream = L.substance('Kremstrikk', 'kart-f25', 5., lambda: L.fabric('Kremstrikk', '#e8dfcd', nub=120., rough=.95, bump=1., mottle=.06),
                          tint='#f4ead6', normal=.8)
    M.throw = L.substance('Ullpledd', 'kart-pledd', 2.2, lambda: L.fabric('Ullpledd', '#8a6d4f', weave=500., rough=.95, bump=.7, mottle=.14),
                          rough=1.1, normal=.7)
    M.rug = rug_material('Ullteppe')
    M.steel = L.plain('Svart stål', '#161616', rough=.5)
    M.cast = L.stone('Støpejern', '#1b1b1b', vein='#262626', rough=.6, scale=30., veins=.0, speck=.4, bump=.3)
    # Sotet ildfast stein: lys stein ble bakt som en lys ferskenfarget flate bak flammene.
    M.brick = L.stone('Ildfast', '#3b3028', vein='#1e1814', rough=.9, scale=8., veins=.1, speck=.3, bump=.3)
    M.slate = L.stone('Skifer', '#2b2d2f', vein='#4a4d50', rough=.55, scale=5., veins=.12, speck=.25, bump=.25)
    M.brass = L.plain('Messing', '#a47f3c', rough=.35)
    M.ceramic = L.stone('Steingods', '#d6cfc0', vein='#b9b0a0', rough=.4, scale=40., veins=.0, speck=.35, bump=.1)
    M.ceramic_dark = L.stone('Steingods mørk', '#2f3836', vein='#3d4846', rough=.35, scale=40., veins=.0, speck=.3, bump=.1)
    M.coffee = L.plain('Kaffe', '#1a0f08', rough=.1)
    M.wax = L.plain('Stearin', '#efe6d2', rough=.6)
    M.book1 = L.plain('Bok blå', '#3c4750', rough=.7)
    M.book2 = L.plain('Bok sand', '#cfc4ae', rough=.7)
    M.pages = L.plain('Boksider', '#ece5d6', rough=.9)
    M.char = L.stone('Forkullet', '#0b0908', vein='#1a1410', rough=.9, scale=20., veins=.3, speck=.3, bump=.5)
    M.bark = L.birch_bark('Never')
    M.core = L.birch_core('Bjørkeved')
    M.deck = L.plain('Terrasse ute', '#5b5650', rough=.8)
    M.ground = L.plain('Berg ute', '#3c3d3b', rough=.9)
    # Selvlysende flater. Styrken her gir lyset i bakingen; i studioet tegnes de som lysende flater.
    M.shade = L.emission('Lampeskjerm', '#ffa85e', 4.5)
    M.led = L.emission('LED-list', '#ffb066', 30.)
    M.spot = L.emission('Spot', '#ffd2a0', 40.)
    M.ember = L.emission('Glør', '#ff5a14', 22.)
    M.flame = L.emission('Flamme', '#ff9a3c', 30.)
    M.candle = L.emission('Lysflamme', '#ffb45a', 60.)
    M.dummy = L.plain('Statist', '#1c2a3a', rough=.8)


def rug_material(name):
    """Håndknyttet ullteppe: kremhvit bunn med ujevne, mørke rutelinjer."""
    m = L.new_mat(name)
    g = L.G(m)
    co = g.coords()
    a, b, c = g.xyz(co)
    wob = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=2.3, Detail=2., Roughness=.5, Vector=co)
    w = g.math('MULTIPLY', g.math('SUBTRACT', wob.outputs[0], .5), .22)
    lines = []
    for sgn in (1., -1.):
        d = g.math('ADD', g.math('ADD', a, g.math('MULTIPLY', b, sgn)), w)
        f = g.math('ABSOLUTE', g.math('SUBTRACT', g.math('FRACT', g.math('DIVIDE', d, .62)), .5))
        lines.append(g.math('LESS_THAN', f, .022))
    line = g.math('MAXIMUM', lines[0], lines[1])
    pile = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=900., Detail=1., Roughness=.5, Vector=co)
    tuft = g.n('ShaderNodeTexVoronoi', {'feature': 'F1'}, Scale=320., Randomness=1., Vector=co)
    mott = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=3., Detail=3., Roughness=.6, Vector=co)
    base = g.ramp(mott.outputs[0], [(.3, L.srgb('#cfc5b2')), (.7, L.srgb('#e6ddcc'))])
    base = g.mix(.3, base, g.ramp(pile.outputs[0], [(.3, L.srgb('#bdb29e')), (.7, L.srgb('#eee6d6'))]))
    soft = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=60., Detail=2., Roughness=.6, Vector=co)
    fac = g.math('MULTIPLY', line, g.ramp(soft.outputs[0], [(.25, (.35, .35, .35)), (.6, (1, 1, 1))]))
    col = g.mix(g.math('MULTIPLY', fac, .82), base, L.srgb('#3a322a'))
    bp = g.n('ShaderNodeBump', Strength=.9, Distance=.006)
    g.set(bp, 'Height', g.math('SUBTRACT', g.math('MULTIPLY', pile.outputs[0], .5), tuft.outputs['Distance']))
    L.principled(g, **{'Base Color': col, 'Roughness': .97, 'Normal': bp.outputs[0], 'Sheen Weight': .5, 'Sheen Roughness': .6})
    return m


# ---------------------------------------------------------------- skallet
def wall_plane(name, u0, u1, z0, z1, fixed, normal, mat, tw=None):
    """Veggflate med stående bord. normal: '+X', '-X', '+Y', '-Y'. u er Y for X-vegger, X for Y-vegger."""
    w, h = u1 - u0, z1 - z0
    if w < .005 or h < .005:
        return None
    if normal in ('+X', '-X'):
        s = 1 if normal == '+X' else -1
        ob = plane(name, h, w, (fixed, (u0 + u1) / 2, (z0 + z1) / 2), mat, rot=(0, s * math.pi / 2, 0))
        ob['axes'] = 'XYZ'
    else:
        s = -1 if normal == '+Y' else 1
        ob = plane(name, w, h, ((u0 + u1) / 2, fixed, (z0 + z1) / 2), mat, rot=(s * math.pi / 2, 0, 0))
        ob['axes'] = 'YXZ'
    if tw is not None:
        ob['tw'] = tw
    return ob


def shell():
    SPLIT = -3.2      # bak denne linja (mot kameraet) er flatene sjelden i bildet
    cx = (X0 + X1) / 2
    with grp('rom'):
        for name, y0, y1, tw in (('Gulv foran', SPLIT, Y1, 1.15), ('Gulv bak', Y0, SPLIT, .3)):
            ob = plane(name, X1 - X0, y1 - y0, (cx, (y0 + y1) / 2, 0), M.floor)
            ob['axes'] = 'YXZ'
            ob['tw'] = tw
        for name, y0, y1, tw in (('Tak foran', SPLIT, Y1, .6), ('Tak bak', Y0, SPLIT, .2)):
            ob = plane(name, X1 - X0, y1 - y0, (cx, (y0 + y1) / 2, H), M.ceil, rot=(math.pi, 0, 0))
            ob['axes'] = 'XYZ'
            ob['tw'] = tw
        wall_plane('Vegg venstre foran', SPLIT, Y1, 0, H, X0, '+X', M.panel, 1.)
        wall_plane('Vegg venstre bak', Y0, SPLIT, 0, H, X0, '+X', M.panel, .3)
        wall_plane('Vegg bak kamera', X0, X1, 0, H, Y0, '+Y', M.panel, .2)
        D = DOOR
        wall_plane('Vegg dør gavl', D['y1'], Y1, 0, H, X1, '-X', M.panel, 1.)
        wall_plane('Vegg dør over', D['y0'], D['y1'], D['h'], H, X1, '-X', M.panel, 1.)
        wall_plane('Vegg dør nær', SPLIT, D['y0'], 0, H, X1, '-X', M.panel, .9)
        wall_plane('Vegg dør bak', Y0, SPLIT, 0, H, X1, '-X', M.panel, .3)
        # Dørsmyg i røkt eik: foringen mellom stua og karmen ute.
        box('Smyg gavl', (.2, .03, D['h']), (X1 + .1, D['y1'] + .015, D['h'] / 2), M.smoke, bevel=.003)['axes'] = 'ZXY'
        box('Smyg nær', (.2, .03, D['h']), (X1 + .1, D['y0'] - .015, D['h'] / 2), M.smoke, bevel=.003)['axes'] = 'ZXY'
        box('Smyg over', (.2, D['y1'] - D['y0'] + .06, .03), (X1 + .1, (D['y0'] + D['y1']) / 2, D['h'] + .015), M.smoke, bevel=.003)
        # Glassgavlen: slanke, svarte profiler rundt tre store ruter fra gulv til tak.
        box('Gavl stolpe v', (.12, .12, H), (X0 + .06, Y1 - .06, H / 2), M.steel, bevel=.004)
        box('Gavl stolpe h', (.12, .12, H), (X1 - .06, Y1 - .06, H / 2), M.steel, bevel=.004)
        box('Gavl bunn', (X1 - X0, .12, .06), (cx, Y1 - .06, .03), M.steel, bevel=.004)
        box('Gavl topp', (X1 - X0, .12, .16), (cx, Y1 - .06, H - .08), M.steel, bevel=.004)
        for k, x in enumerate((-4.99, -3.39)):
            box(f'Gavl sprosse {k}', (.05, .1, H - .22), (x, Y1 - .05, .06 + (H - .22) / 2), M.steel, bevel=.004)
        # Fotlist i eik langs panelveggene.
        box('Fotlist venstre', (.014, Y1 - SPLIT - .12, .07), (X0 + .007, (SPLIT + Y1 - .12) / 2, .035), M.oak, bevel=.003)
        box('Fotlist dør gavl', (.014, Y1 - .12 - D['y1'], .07), (X1 - .007, (D['y1'] + Y1 - .12) / 2, .035), M.oak, bevel=.003)
        box('Fotlist dør nær', (.014, D['y0'] - SPLIT, .07), (X1 - .007, (SPLIT + D['y0']) / 2, .035), M.oak, bevel=.003)
    # Takbjelker på tvers av rommet, mørk eik.
    with grp('rom', .8):
        y = 2.0
        k = 0
        while y > Y0:
            ob = box(f'Bjelke {k}', (X1 - X0, .13, .2), (cx, y, H - .1), M.beam, bevel=.006)
            ob['tw'] = .8 if y > SPLIT else .25
            y -= 1.25
            k += 1
    # Omgivelser som bare gir lys og refleks i bakingen.
    with grp('omgivelser'):
        plane('Terrasse ute', 4., 12., (X1 + .26 + 2., -2., -.02), M.deck)
        plane('Berg ute', 60., 40., (-4., Y1 + 20.2, -.6), M.ground)


def spots():
    """Innfelte spotter i taket: små lysende skiver, og lyskjegler som vasker vegger og møbler."""
    pts = [(-6.05, 1.45, 143), (-5.3, 1.375, 165), (-4.0, 1.375, 165), (-2.9, 1.375, 110),
           (-5.6, .1, 165), (-4.0, .1, 165), (-2.35, .1, 132), (-5.0, -1.15, 154), (-3.4, -1.15, 143), (-2.2, -1.15, 110),
           (-5.0, -3.6, 165), (-3.0, -3.6, 165), (-2.2, -2.4, 121), (-6.1, -1.15, 132)]
    for k, (x, y, w) in enumerate(pts):
        with grp('lys'):
            cyl(f'Spot ring {k}', .045, .012, (x, y, H - .004), M.steel, seg=20)
            cyl(f'Spot {k}', .032, .006, (x, y, H - .012), M.spot, seg=20)
        light(f'Spotlys {k}', 'SPOT', (x, y, H - .03), w, (1., .76, .52), size=.03, spot=rad(80), blend=.7)


def light(name, kind, loc, power, color, size=.05, spot=None, blend=.5, rot=(0, 0, 0), shape=None):
    d = bpy.data.lights.new(name, kind)
    d.energy = power
    d.color = color
    if kind == 'AREA':
        d.shape = 'RECTANGLE'
        d.size, d.size_y = shape
    else:
        d.shadow_soft_size = size
    if spot:
        d.spot_size = spot
        d.spot_blend = blend
    ob = bpy.data.objects.new(name, d)
    L.link(ob)
    ob.location = loc
    ob.rotation_euler = rot
    ob['grp'] = 'lamper'
    return ob


# ---------------------------------------------------------------- sofaen
def sofa():
    cx, yb, Ln, D = SOFA['cx'], SOFA['yb'], SOFA['length'], SOFA['depth']
    yf = yb - D
    arm, back = .2, .22
    z0, bh = .1, .17
    top = z0 + bh
    with grp('mobler', 1.25):
        box('Sofa sokkel', (Ln - .16, D - .16, z0), (cx, yb - D / 2, z0 / 2), M.smoke, bevel=.004)
        # Rammen ender inne i armene: ellers skjærer forkanten gjennom armens front og gir en mørk, takket søm i bakingen.
        cushion('Sofa ramme', (Ln - 2 * arm + .06, D, bh), (cx, yb - D / 2, z0 + bh / 2), M.boucle, crown=.004, soft=.035, wrinkle=0)
        for s in (-1, 1):
            cushion(f'Sofa arm {s}', (arm, D - .01, .5), (cx + s * (Ln / 2 - arm / 2), yb - D / 2, z0 + .27), M.boucle, crown=.014, soft=.075, wrinkle=.002)
        cushion('Sofa rygg', (Ln - 2 * arm + .03, back, .6), (cx, yb - back / 2, z0 + .32), M.boucle, crown=.012, soft=.075, wrinkle=.002)
        n = 3
        w = (Ln - 2 * arm) / n
        sd = D - back
        for i in range(n):
            x = cx - (Ln / 2 - arm) + w * (i + .5)
            cushion(f'Sofa sete {i}', (w - .006, sd + .035, .2), (x, yf + sd / 2 - .012, top + .09), M.boucle, crown=.032, soft=.065, wrinkle=.004)
            cushion(f'Sofa ryggpute {i}', (w - .02, .21, .47), (x, yb - back - .075, top + .19 + .2), M.boucle, crown=.055, soft=.085,
                    rot=(rad(-11 - 2 * rnd('rp', i)), 0, rad(2 * (rnd('rq', i) - .5))), wrinkle=.006)
        # Pyntepute i rust, kremstrikk og en avlang i mosegrønn fløyel.
        zs = top + .2
        xl = cx - (Ln / 2 - arm)
        xr = cx + (Ln / 2 - arm)
        pillow('Pute rust', .52, .52, .17, (xl + .27, yb - back - .27, zs + .235), M.rust, rot=(rad(72), rad(4), rad(-16)))
        pillow('Pute krem', .44, .44, .15, (xl + .63, yb - back - .35, zs + .2), M.cream, rot=(rad(66), rad(-5), rad(9)))
        pillow('Pute mose', .62, .34, .14, (xr - .5, yb - back - .37, zs + .15), M.moss, rot=(rad(64), rad(3), rad(8)))
        pillow('Pute krem 2', .5, .5, .16, (xr - .2, yb - back - .17, zs + .235), M.cream, rot=(rad(78), rad(-3), rad(20)))
        drape('Pledd', cx + Ln / 2 - arm, top + .2 + .035, z0 + .52 + .02, arm, yf + .12, .62, M.throw)


def drape(name, x_in, z_seat, z_arm, arm, y0, width, mat):
    """Ullpledd lagt over sofaens høyre arm: fra setet, opp over armen og ned på utsiden."""
    path = [(x_in - .34, z_seat), (x_in - .12, z_seat + .004), (x_in - .03, z_seat + .03), (x_in - .012, z_seat + .1),
            (x_in - .008, z_arm - .05), (x_in + .03, z_arm + .012), (x_in + arm / 2, z_arm + .02), (x_in + arm - .03, z_arm + .012),
            (x_in + arm + .01, z_arm - .05), (x_in + arm + .014, z_arm - .22), (x_in + arm + .016, z_arm - .36)]
    # Jevn opp banen.
    fine = []
    for (xa, za), (xb, zb) in zip(path, path[1:]):
        for k in range(4):
            t = k / 4
            fine.append((xa + (xb - xa) * t, za + (zb - za) * t))
    fine.append(path[-1])
    ny = 26
    bm = bmesh.new()
    rows = []
    for j in range(ny + 1):
        v = j / ny
        row = []
        for i, (x, z) in enumerate(fine):
            u = i / (len(fine) - 1)
            fold = .008 * math.sin(v * 17 + u * 5) + .005 * math.sin(v * 41 + u * 13)
            skew = .03 * math.sin(u * 3.1) + (.02 * math.sin(u * 9 + 1) if j in (0, ny) else 0)
            row.append(bm.verts.new((x + (fold if .32 < u < .52 or u > .8 else 0) * (1 if u > .8 else -1),
                                     y0 + width * v + skew, z + (fold if u <= .32 or .52 <= u <= .8 else 0) + .004)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(len(fine) - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    ob = L.obj_from_bm(name, bm, mat, smooth=True)
    L.modifier(ob, 'SOLIDIFY', thickness=.014, offset=1.)
    L.modifier(ob, 'SUBSURF', levels=1, render_levels=1)
    return ob


# ---------------------------------------------------------------- bord, teppe og småting
def table_and_rug():
    tx, ty = TABLE
    with grp('mobler', 1.1):
        ob = box('Teppe', (3.5, 2.5, .02), (tx + .12, .22, .01), M.rug, bevel=.007, seg=2)
        ob['axes'] = 'XYZ'
    with grp('mobler', 1.2):
        stadium('Bord plate', 1.3, .64, .045, (tx, ty, .33), M.smoke, bevel=.012)
        stadium('Bord sokkel', .92, .36, .3, (tx, ty, .155), M.smoke, bevel=.006)
        stadium('Brett', .46, .26, .012, (tx - .28, ty + .02, .359), M.steel, bevel=.004)
    with grp('mobler', 1.6):
        cup('Kopp lys', (tx - .37, ty + .0, .365), M.ceramic, coffee=True)
        cup('Kopp mørk', (tx - .2, ty + .05, .365), M.ceramic_dark, coffee=True, h=.075, r=.043)
        # To bøker og et lite fat.
        for k, (mat, w, d, rz) in enumerate(((M.book2, .3, .22, 8), (M.book1, .26, .19, -6))):
            z = .3535 + .012 + k * .03
            box(f'Bok {k} perm', (w, d, .028), (tx + .3, ty - .03, z + .002), mat, bevel=.003, rot=(0, 0, rad(rz)))
            box(f'Bok {k} sider', (w - .012, d - .004, .022), (tx + .3 + .004, ty - .03, z + .002), M.pages, rot=(0, 0, rad(rz)))
        lathe('Fat', [(0, 0), (.05, 0), (.085, .012), (.11, .035), (.105, .037), (.082, .017), (.05, .007), (0, .007)], (tx + .08, ty + .13, .3535), M.ceramic_dark)
    # Blokklys i messingfat.
    for k, (dx, dy, hh) in enumerate(((.02, -.14, .11), (.11, -.1, .075))):
        with grp('mobler', 1.6):
            cyl(f'Lys fat {k}', .045, .008, (tx + dx, ty + dy, .357), M.brass, seg=24)
            cyl(f'Lys {k}', .03, hh, (tx + dx, ty + dy, .361 + hh / 2), M.wax, seg=24, bevel=.004)
        with grp('lys'):
            flame = lathe(f'Lysflamme {k}', [(0, 0), (.006, .006), (.0075, .014), (.004, .028), (0, .04)], (tx + dx, ty + dy, .361 + hh + .006), M.candle, seg=10)
            flame['flame'] = 1
        light(f'Lyslys {k}', 'POINT', (tx + dx, ty + dy, .361 + hh + .03), 1.4, (1., .6, .28), size=.012)


def cup(name, loc, mat, coffee=False, h=.082, r=.04):
    t = .0035
    prof = [(0, 0), (r * .62, 0), (r * .7, .004), (r * .95, h * .35), (r, h * .7), (r * .98, h), (r * .98 - t, h),
            (r - t, h * .7), (r * .95 - t, h * .35), (r * .66, .008), (0, .008)]
    lathe(name, prof, loc, mat, seg=40)
    if coffee:
        cyl(name + ' kaffe', r * .97 - t, .002, (loc[0], loc[1], loc[2] + h * .8), M.coffee, seg=32)


# ---------------------------------------------------------------- vedovnen
def arc_panel(name, r, a0, a1, z0, z1, mat, hole=None, thick=.008, seg=28, zseg=12):
    """Buet plate på en sylinder (vinkler i radianer rundt Z, 0 = +X). hole = (a0, a1, z0, z1)."""
    bm = bmesh.new()
    grid = [[bm.verts.new((r * math.cos(a0 + (a1 - a0) * i / seg), r * math.sin(a0 + (a1 - a0) * i / seg), z0 + (z1 - z0) * k / zseg))
             for k in range(zseg + 1)] for i in range(seg + 1)]
    for i in range(seg):
        for k in range(zseg):
            am = a0 + (a1 - a0) * (i + .5) / seg
            zm = z0 + (z1 - z0) * (k + .5) / zseg
            if hole and hole[0] < am < hole[1] and hole[2] < zm < hole[3]:
                continue
            bm.faces.new((grid[i][k], grid[i + 1][k], grid[i + 1][k + 1], grid[i][k + 1]))
    for v in [v for v in bm.verts if not v.link_faces]:
        bm.verts.remove(v)
    ob = L.obj_from_bm(name, bm, mat, smooth=True)
    if thick:
        L.modifier(ob, 'SOLIDIFY', thickness=thick, offset=1.)
        L.modifier(ob, 'EDGE_SPLIT', split_angle=rad(50))
    return ob


def stove():
    sx, sy, face, R = STOVE['x'], STOVE['y'], STOVE['face'], STOVE['r']
    front = -math.pi / 2 + face          # retningen ovnsdøra peker (lokalt -Y, dreid mot sofaen)
    ca, sa = math.cos(front), math.sin(front)
    top = 1.26
    with grp('mobler', 1.2):
        # Skiferplate under ovnen, med samme runding som bordet.
        stadium('Ovn plate', 1.25, .95, .014, (sx + .02, sy - .12, .007), M.slate, bevel=.004, rot=(0, 0, face))
        prof = [(0, 0), (R - .012, 0), (R, .012), (R, top - .012), (R - .012, top), (.082, top), (.082, top - .03),
                (R - .028, top - .03), (R - .028, .03), (0, .03)]
        body = lathe('Ovn', prof, (0, 0, 0), M.cast, seg=64)
        body.data.materials.append(M.brick)
        for p in body.data.polygons:
            c = p.center
            rr = math.hypot(c.x, c.y)
            if rr > .05 and (p.normal.x * c.x + p.normal.y * c.y) / rr < -.5 and .56 < c.z < top - .04:
                p.material_index = 1
        # Åpninger: brennkammer med glassdør og vedrom under.
        for z, hh in ((.83, .46), (.31, .36)):
            cut = box('kutt', (.36, .3, hh), (ca * R, sa * R, z), M.cast, rot=(0, 0, face))
            L.boolean_cut(body, cut)
        body.location = (sx, sy, .014)
        for p in body.data.polygons:
            p.use_smooth = True
        L.modifier(body, 'EDGE_SPLIT', split_angle=rad(35))
        for name, z in (('Ovn bunn brennkammer', .56), ('Ovn bunn vedrom', .12)):
            cyl(name, R - .03, .03, (sx, sy, z + .014), M.cast, seg=48)
        half = math.asin(.18 / R)
        door = arc_panel('Ovn dør', R + .004, front - half - .1, front + half + .1, .575, 1.085, M.steel,
                         hole=(front - half + .02, front + half - .02, .625, 1.035), seg=36, zseg=20)
        door.location = (sx, sy, .014)
        tube('Ovn håndtak', [(sx + (R + .03) * math.cos(front + half + .04), sy + (R + .03) * math.sin(front + half + .04), z) for z in (.72, .8, .9, .98)], .007, M.steel)
        cyl('Ovn røyk', .078, H - top - .01, (sx, sy, .014 + top + (H - top - .014) / 2), M.cast, seg=40)
        cyl('Ovn røykkrage', .095, .03, (sx, sy, top + .03), M.cast, seg=40, bevel=.004)
        cyl('Ovn takkrage', .13, .012, (sx, sy, H - .006), M.steel, seg=40)
        # Ved i vedrommet under brennkammeret, endeveden ut.
        k = 0
        for row, zc in enumerate((.20, .285, .36)):
            for j in range(3 - (row == 2)):
                off = (j - (1 if row < 2 else .5)) * .105
                rr = .044 + .012 * rnd('ovnved', k)
                px = sx + ca * .03 - sa * off
                py = sy + sa * .03 + ca * off
                split_log(f'Ovnved {k}', rr, .34, (px, py, zc), M.bark, M.core, kind=int(rnd('ok', k) * 3), spin=rnd('os', k) * 6,
                          rot=(rnd('or', k) * 6, 0, front))
                k += 1
        # Kubber som brenner: forkullet, med glør under.
        for k, (off, dz, ang) in enumerate(((-.06, .0, 14), (.06, .005, -18), (.0, .075, 6))):
            split_log(f'Bål kubbe {k}', .04, .26, (sx - sa * off, sy + ca * off, .63 + dz), M.char, M.char, kind=0, rot=(0, rad(8 * (k - 1)), front + math.pi / 2 + rad(ang)))
    with grp('lys'):
        cyl('Glør', R - .06, .02, (sx, sy, .595), M.ember, seg=24)
        for k, (off, dz, s) in enumerate(((-.05, 0, 1.), (.05, .01, .8), (.0, .05, 1.15))):
            fl = lathe(f'Flamme {k}', [(0, 0), (.035, .03), (.045, .08), (.03, .16), (.012, .22), (0, .27)], (sx - sa * off, sy + ca * off, .64 + dz), M.flame, seg=12)
            fl.scale = (s, s, s)
            fl['flame'] = 1
    with grp('glass'):
        g = arc_panel('Ovn glass', R - .002, front - half + .02, front + half - .02, .625, 1.035, M.dummy, thick=0, seg=24, zseg=2)
        g.location = (sx, sy, .014)
    light('Bål', 'POINT', (sx + ca * .02, sy + sa * .02, .8), 95., (1., .42, .13), size=.07)


# ---------------------------------------------------------------- vedstabelen i veggen
def wood_wall():
    """Innbygd vedhylle i røkt eik på venstre vegg, fylt med kløyvd bjørk og lyst fra en skjult list."""
    y0, y1, depth = 1.28, Y1 - .12, .42
    xf = X0 + depth
    with grp('mobler', 1.):
        box('Vedhylle side', (depth, .045, H - .2), (X0 + depth / 2, y0 + .0225, (H - .2) / 2), M.smoke, bevel=.004)['axes'] = 'ZXY'
        box('Vedhylle topp', (depth, y1 - y0, .32), (X0 + depth / 2, (y0 + y1) / 2, H - .2 - .16 + .0), M.smoke, bevel=.004)
        box('Vedhylle bunn', (depth, y1 - y0 - .045, .14), (X0 + depth / 2, (y0 + .045 + y1) / 2, .07), M.smoke, bevel=.004)
        box('Vedhylle rygg', (.02, y1 - y0 - .045, H - .66), (X0 + .012, (y0 + .045 + y1) / 2, .14 + (H - .66) / 2), M.smoke)['axes'] = 'ZYX'
    with grp('mobler', .55):
        z = .14
        k = 0
        row = 0
        while z < H - .66 - .1:
            rr_row = .05 + .012 * rnd('rad', row)
            y = y0 + .045 + .012 + (rr_row if row % 2 else .5 * rr_row)
            while y < y1 - rr_row - .01:
                rr = rr_row * (.86 + .28 * rnd('vr', k))
                ln = .33 + .05 * (rnd('vl', k) - .5)
                kind = min(2, int(rnd('vk', k) * 3.4))
                split_log(f'Ved {k}', rr, ln, (xf - .03 - ln / 2 + .03 * (rnd('vx', k) - .5), y + rr * .95, z + rr_row * .96), M.bark, M.core,
                          kind=kind, spin=rnd('vs', k) * 6.28, rot=(0, 0, rad(4 * (rnd('vz', k) - .5))))
                y += rr * 1.93
                k += 1
            z += rr_row * 1.86
            row += 1
    with grp('lys'):
        box('LED ved', (.012, y1 - y0 - .08, .008), (xf - .03, (y0 + y1) / 2, H - .52 - .006), M.led)
    light('LED vedlys', 'AREA', (xf - .04, (y0 + y1) / 2, H - .54), 8., (1., .66, .36), shape=(.02, y1 - y0 - .1), rot=(0, rad(-12), 0))


# ---------------------------------------------------------------- lamper og gardiner
def floor_lamp(x, y):
    with grp('mobler', 1.):
        cyl('Lampe fot', .15, .018, (x, y, .009), M.steel, seg=40, bevel=.004)
        tube('Lampe stang', [(x, y, .018), (x, y, .7), (x, y, 1.22), (x + .04, y, 1.4), (x + .16, y, 1.5), (x + .3, y, 1.52)], .009, M.brass)
    sx = x + .33
    with grp('lys'):
        lathe('Lampe skjerm', [(.19, 0), (.15, .24)], (sx, y, 1.3), M.shade, seg=40)
    with grp('mobler', 1.):
        cyl('Lampe topp', .15, .004, (sx, y, 1.542), M.linen, seg=40)
    light('Lampe lys', 'POINT', (sx, y, 1.4), 26., (1., .68, .4), size=.06)


def curtains():
    with grp('mobler', .8):
        curtain('Gardin venstre', X0 + .14, X0 + .62, Y1 - .2, .02, H - .04, M.linen, folds=7, amp=.045, seed=1.)
        curtain('Gardin høyre', X1 - .46, X1 - .13, Y1 - .2, .02, H - .04, M.linen, folds=5, amp=.04, seed=2.6)
        box('Gardinskinne', (X1 - X0 - .24, .02, .018), ((X0 + X1) / 2, Y1 - .2, H - .03), M.steel)


# ---------------------------------------------------------------- scenen
def world(strength=1.):
    w = bpy.data.worlds.new('Skumring')
    w.use_nodes = True
    g = L.G(w)
    co = g.n('ShaderNodeTexCoord').outputs['Generated']
    z = g.xyz(g.n('ShaderNodeVectorMath', {'operation': 'NORMALIZE'}, **{'Vector': co}).outputs[0])[2]
    col = g.ramp(z, [(.46, (.012, .014, .018, 1)), (.5, (.62, .52, .50, 1)), (.56, (.34, .40, .58, 1)), (.75, (.12, .19, .40, 1)), (1., (.05, .09, .24, 1))])
    bg = g.n('ShaderNodeBackground', Color=col, Strength=strength)
    out = g.n('ShaderNodeOutputWorld')
    g.t.links.new(bg.outputs[0], out.inputs[0])
    bpy.context.scene.world = w


def dummy():
    """Statist der figuren står. Bare til forhåndsvisning, aldri med i bakingen."""
    with grp('statist'):
        cushion('Statist', (.5, .3, 1.72), (FIG[0], FIG[1], .86), M.dummy, crown=.02, soft=.12, wrinkle=0)


def build(with_dummy=False):
    sc = L.reset()
    materials()
    shell()
    spots()
    sofa()
    table_and_rug()
    stove()
    wood_wall()
    floor_lamp(X0 + .34, .92)
    curtains()
    world(2.4)
    if with_dummy:
        dummy()
    L.freeze_all()
    sc.cycles.max_bounces = 8
    sc.cycles.diffuse_bounces = 5
    sc.cycles.sample_clamp_indirect = 8.
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    for ob in sc.objects:
        if ob.get('grp') == 'glass':
            ob.hide_render = True
    return sc


if __name__ == '__main__':
    args = L.argv()
    mode = args[0] if args else 'preview'
    out = args[1] if len(args) > 1 else L.out_path('stue.blend' if mode == 'blend' else 'stue.jpg')
    if mode == 'blend':
        build()
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out))
    else:
        width = int(args[2]) if len(args) > 2 else 960
        samples = int(args[3]) if len(args) > 3 else 48
        view = args[4] if len(args) > 4 else 'studio'
        build(with_dummy=view == 'studio')
        if view == 'studio':
            L.camera('Studio', EYE, (EYE[0], 0, 1.0), res=(width, width * 9 // 16))
        elif view == 'sofa':
            L.camera('Sofa', (-3.2, -1.6, 1.25), (SOFA['cx'], SOFA['yb'] - .5, .55), fov_v=40., res=(width, width * 9 // 16))
        elif view == 'ovn':
            L.camera('Ovn', (-3.9, -.6, 1.1), (STOVE['x'], STOVE['y'], .7), fov_v=36., res=(width, width * 9 // 16))
        elif view == 'ved':
            L.camera('Ved', (-3.6, 1.0, 1.4), (X0 + .4, 1.85, 1.2), fov_v=44., res=(width, width * 9 // 16))
        L.render(os.path.abspath(out), samples=samples)
