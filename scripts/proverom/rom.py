"""Prøverommet på utekos.no: lyst rom med vindusvegg mot vinterfjorden, pusset vegg, sementgulv og
eikebenk med ullpledd. Rendres som bildet figuren står foran i prøverommet (fjord.jpg).

    blender -b --factory-startup -P scripts/proverom/rom.py -- <ut-mappe> [--height 6144] [--samples 320]
        [--lib <mappe>] [--exposure 0] [--check]

Bildet følger avtalen i prøverommets viewer.mjs (placeRoom): 2 : 3, bakveggen møter gulvet 72,4 %
ned, og vindusveggen møter gulvet langs linjen fra (19,2 %, 72,4 %) til (0, 82,4 %). Kameraet regnes
ut fra de tallene, og skriptet stopper hvis oppsettet ikke treffer dem. --check gjør bare den prøven.

Grantrærne hentes fra eiers 3D-bibliotek (--lib eller HYTTE_LIB: mappen som har
BlenderKit/Fir Tree.blend) og finnes bare i det rendrede bildet. Uten biblioteket brukes kjegler.

Koordinater: X fra vindusveggen og inn i rommet, Y mot bakveggen (bakveggen er Y = 0), Z opp,
gulvet er Z = 0. Ute er X < 0. Mål i meter.
"""
import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'hytte'))
import bmesh
import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

import hytte_lib as L
from terreng import fbm, sstep

# Avtalen med viewer.mjs, som andeler av bildet.
LINE, CORNER, EDGE = .724, .192, .824
HORIZON = .512                      # øyehøyden i bildet
ASPECT = 2 / 3
EYE_H, DEPTH = .95, 4.2             # kameraets høyde og avstand til bakveggen
W, D, H = 5.2, 7.2, 2.74            # rommet: bredde, dybde, takhøyde
LAKE = -26.
SHORE = 38.                         # så langt ute ligger stranda på vår side
SUN_AZ, SUN_EL = math.radians(40.), math.radians(16.)   # retningen lyset går, målt fra +X mot +Y
SUN = (-math.cos(SUN_AZ) * math.cos(SUN_EL), -math.sin(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_EL))   # mot sola
HAZE = (.78, .84, .93)


def optics():
    """Brennvidde (i bildehøyder), kameraets avstand fra vindusveggen og forsvinningspunktets x."""
    slope = (EDGE - LINE) / (CORNER * ASPECT)
    vanish = CORNER * ASPECT + (LINE - HORIZON) / slope
    f = (LINE - HORIZON) * DEPTH / EYE_H
    return f, (vanish - CORNER * ASPECT) * DEPTH / f, vanish / ASPECT


F, CAM_X, VANISH = optics()
CAM = (CAM_X, -DEPTH, EYE_H)


def camera(height):
    cam = bpy.data.cameras.new('Kamera')
    cam.sensor_fit = 'VERTICAL'
    cam.angle_y = 2 * math.atan(.5 / F)
    cam.clip_start, cam.clip_end = .1, 60000.
    ob = L.link(bpy.data.objects.new('Kamera', cam))
    ob.location = CAM
    ob.rotation_euler = (math.pi / 2, 0, 0)
    sc = bpy.context.scene
    sc.camera = ob
    sc.render.resolution_x, sc.render.resolution_y = round(height * ASPECT), height
    sc.render.resolution_percentage = 100

    def seen(p):
        bpy.context.view_layer.update()
        v = world_to_camera_view(sc, ob, Vector(p))
        return v.x, 1 - v.y

    # Linseforskyvning: flytt forsvinningspunktet dit avtalen har det.
    ahead = (CAM_X, 0, EYE_H)
    x0, y0 = seen(ahead)
    cam.shift_x = cam.shift_y = .1
    x1, y1 = seen(ahead)
    cam.shift_x = .1 * (VANISH - x0) / (x1 - x0)
    cam.shift_y = .1 * (HORIZON - y0) / (y1 - y0)
    return ob, seen


def contract(seen):
    """Hvor gulvlinjene havner i bildet. Stopper hvis de bommer på avtalen."""
    cx, cy = seen((0, 0, 0))
    ex, ey = seen((0, -1.2, 0))
    on_line = EDGE - (EDGE - LINE) * ex / CORNER
    got = {'hjorne': [round(cx, 4), round(cy, 4)], 'vinduslinje_avvik': round(ey - on_line, 5),
           'bakvegg_fot': round(seen((W, 0, 0))[1], 4), 'kamera': [round(c, 4) for c in CAM], 'brennvidde': round(F, 4)}
    if abs(cx - CORNER) > .002 or abs(cy - LINE) > .002 or abs(ey - on_line) > .002:
        raise SystemExit(f'Kameraet treffer ikke avtalen: {got}')
    return got


# ---------------------------------------------------------------- materialer
def noise(g, vec, scale, detail=3., rough=.6, distortion=0.):
    n = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=scale, Detail=detail, Roughness=rough, Distortion=distortion)
    g.set(n, 'Vector', vec)
    return n.outputs[0]


def scaled(c, k):
    return tuple(min(1., v * k) for v in c[:3]) + (1,)


def trowelled(g, base, clouds, small, fine, low, high, mark=.16):
    """Fargen i en sparklet flate. Skyene alene leses som jevn maling: det er flekkene på
    håndsbredde og det fine kornet som gjør at flaten ser ut som puss eller sement."""
    dark = g.ramp(clouds, [(.44, scaled(base, low)), (.56, scaled(base, high - mark))])
    light = g.ramp(clouds, [(.44, scaled(base, low + mark)), (.56, scaled(base, high))])
    detail = g.ramp(g.math('ADD', g.math('MULTIPLY', small, .68), g.math('MULTIPLY', fine, .32)), [(.44, (0, 0, 0)), (.56, (1, 1, 1))])
    return g.mix(detail, dark, light)


def floor_material():
    """Mikrosement: slipt og lett blank, med skyer i tonen og fine porer."""
    m = L.new_mat('Mikrosement')
    g = L.G(m)
    co = g.coords()
    big = noise(g, co, .5, 5., .62, .9)
    mid = noise(g, co, 3.4, 4., .65)
    small = noise(g, co, 19., 5., .7, .6)
    fine = noise(g, co, 210., 2., .5)
    base = L.srgb('#cfbda5')
    col = trowelled(g, base, g.math('ADD', g.math('MULTIPLY', big, .6), g.math('MULTIPLY', mid, .4)), small, fine, .72, 1.08)
    bp = g.n('ShaderNodeBump', Strength=.3, Distance=.004)
    g.set(bp, 'Height', g.math('ADD', g.math('ADD', mid, g.math('MULTIPLY', small, .5)), g.math('MULTIPLY', fine, .25)))
    rough = g.ramp(g.math('ADD', g.math('MULTIPLY', mid, .7), g.math('MULTIPLY', big, .3)), [(.3, (.3, .3, .3)), (.72, (.52, .52, .52))])
    L.principled(g, **{'Base Color': col, 'Roughness': rough, 'Normal': bp.outputs[0]})
    return m


def plaster_material(name, color, bump=1.):
    """Sparklet kalkpuss: skyer i tonen etter stålbrettet og fine porer, så veggen ikke står flat."""
    m = L.new_mat(name)
    g = L.G(m)
    co = g.coords()
    big = noise(g, co, 1.1, 4., .6, 1.2)
    mid = noise(g, co, 6., 4., .62, .5)
    fine = noise(g, co, 150., 2., .5)
    base = L.srgb(color)
    a, b, c = g.xyz(co)
    small = noise(g, g.vec(g.math('MULTIPLY', a, .4), b, c), 22., 5., .7, .8)      # lange strøk langs veggen
    col = trowelled(g, base, g.math('ADD', g.math('MULTIPLY', big, .6), g.math('MULTIPLY', mid, .4)), small, fine, .86, 1.05, .1)
    bp = g.n('ShaderNodeBump', Strength=bump, Distance=.006)
    g.set(bp, 'Height', g.math('ADD', g.math('ADD', big, g.math('MULTIPLY', mid, .6)), g.math('ADD', g.math('MULTIPLY', small, .5), g.math('MULTIPLY', fine, .15))))
    L.principled(g, **{'Base Color': col, 'Roughness': .88, 'Normal': bp.outputs[0]})
    return m


def glass_material(view=.38):
    """Vindusglass uten brytning: speiler rommet svakt og slipper lyset rett gjennom. Utsikten dempes
    for kameraet (view), slik en fotograf eksponerer ute og inne hver for seg: lyset inn er uendret."""
    m = L.new_mat('Glass')
    g = L.G(m)
    lp = g.n('ShaderNodeLightPath')
    fr = g.n('ShaderNodeFresnel', IOR=1.5)
    passes = g.math('MAXIMUM', lp.outputs['Is Shadow Ray'], lp.outputs['Is Diffuse Ray'])
    fac = g.math('MULTIPLY', g.math('MULTIPLY', fr.outputs[0], .55), g.math('SUBTRACT', 1., passes))
    mix = g.n('ShaderNodeMixShader')
    g.set(mix, 0, fac)
    clear = g.n('ShaderNodeBsdfTransparent')
    g.set(clear, 'Color', g.mix(passes, (view, view, view, 1), (.985, .995, .99, 1)))
    g.t.links.new(clear.outputs[0], mix.inputs[1])
    g.t.links.new(g.n('ShaderNodeBsdfGlossy', Color=(1, 1, 1, 1), Roughness=0.).outputs[0], mix.inputs[2])
    g.out(mix)
    return m


def hazed(g, bsdf, strength, scale=30000.):
    """Luftperspektiv: flaten glir mot disfargen med avstanden, tettest lavt over vannet."""
    pos = g.n('ShaderNodeNewGeometry').outputs['Position']
    d = g.n('ShaderNodeVectorMath', {'operation': 'DISTANCE'})
    g.set(d, 0, pos)
    d.inputs[1].default_value = CAM
    low = g.math('ADD', 1., g.math('MULTIPLY', 2.2, g.math('POWER', 2.718, g.math('DIVIDE', g.math('SUBTRACT', LAKE, g.xyz(pos)[2]), 70.))))
    depth = g.math('MULTIPLY', g.math('DIVIDE', g.math('MAXIMUM', g.math('SUBTRACT', d.outputs['Value'], 150.), 0.), scale), low)
    fog = g.math('SUBTRACT', 1., g.math('POWER', 2.718, g.math('MULTIPLY', depth, -1.)))
    mix = g.n('ShaderNodeMixShader')
    g.set(mix, 0, fog)
    g.t.links.new(bsdf.outputs[0], mix.inputs[1])
    g.t.links.new(g.n('ShaderNodeEmission', Color=(*HAZE, 1), Strength=strength).outputs[0], mix.inputs[2])
    g.out(mix)


def land_material(haze):
    """Snø nær huset; lenger unna snøfjell med bart berg i det bratte og granskog i liene."""
    m = L.new_mat('Vinterland')
    g = L.G(m)
    geo = g.n('ShaderNodeNewGeometry')
    pos = geo.outputs['Position']
    z = g.xyz(pos)[2]
    nz = g.xyz(geo.outputs['Normal'])[2]
    d = g.n('ShaderNodeVectorMath', {'operation': 'DISTANCE'})
    g.set(d, 0, pos)
    d.inputs[1].default_value = CAM
    away = g.ramp(g.math('DIVIDE', d.outputs['Value'], 3000.), [(.25, (0, 0, 0)), (.6, (1, 1, 1))])
    wide = noise(g, g.n('ShaderNodeVectorMath', {'operation': 'SCALE'}, Vector=pos, Scale=.0035).outputs[0], 1., 6., .62)
    mid = noise(g, g.n('ShaderNodeVectorMath', {'operation': 'SCALE'}, Vector=pos, Scale=.006).outputs[0], 1., 4., .6)
    drift = noise(g, pos, .55, 4., .6, .4)
    grain = noise(g, pos, 9., 3., .6)
    steep = g.math('ADD', g.math('SUBTRACT', 1., nz), g.math('MULTIPLY', g.math('SUBTRACT', mid, .5), .22))
    rock = g.math('MULTIPLY', g.ramp(steep, [(.2, (0, 0, 0)), (.36, (1, 1, 1))]), away)
    alt = g.math('ADD', g.math('DIVIDE', g.math('SUBTRACT', z, LAKE), 1000.), g.math('MULTIPLY', g.math('SUBTRACT', wide, .5), .5))
    trees = g.math('MULTIPLY', g.ramp(alt, [(.22, (1, 1, 1)), (.5, (0, 0, 0))]), g.math('MULTIPLY', away, g.ramp(steep, [(.3, (1, 1, 1)), (.5, (.3, .3, .3))])))
    snow = g.ramp(drift, [(.3, (.74, .79, .88, 1)), (.7, (.9, .92, .95, 1))])
    stone = g.ramp(mid, [(.3, (.03, .034, .042, 1)), (.7, (.1, .105, .115, 1))])
    wood = g.ramp(mid, [(.38, (.016, .028, .024, 1)), (.62, (.3, .33, .37, 1))])
    col = g.mix(rock, snow, stone)
    col = g.mix(g.math('MULTIPLY', trees, .9), col, wood)
    bp = g.n('ShaderNodeBump', Strength=.35, Distance=.08)
    g.set(bp, 'Height', g.math('ADD', drift, g.math('MULTIPLY', grain, .18)))
    b = g.n('ShaderNodeBsdfPrincipled')
    for k, v in {'Base Color': col, 'Roughness': g.mix(rock, (.55, .55, .55, 1), (.85, .85, .85, 1)), 'Normal': bp.outputs[0]}.items():
        g.set(b, k, v)
    hazed(g, b, haze)
    return m


def water_material(haze):
    m = L.new_mat('Fjordvann')
    g = L.G(m)
    x, y, _ = g.xyz(g.n('ShaderNodeNewGeometry').outputs['Position'])
    w1 = noise(g, g.vec(g.math('MULTIPLY', x, .05), g.math('MULTIPLY', y, .012), 0.), 1., 3., .55)
    w2 = noise(g, g.vec(g.math('MULTIPLY', x, .009), g.math('MULTIPLY', y, .002), 3.), 1., 2., .5)
    calm = noise(g, g.vec(g.math('MULTIPLY', x, .0012), g.math('MULTIPLY', y, .0006), 7.), 1., 2., .5)
    bump = g.n('ShaderNodeBump', Distance=.3)
    g.set(bump, 'Height', g.math('ADD', g.math('MULTIPLY', w1, .5), w2))
    g.set(bump, 'Strength', g.ramp(calm, [(.38, (.04, .04, .04)), (.62, (.4, .4, .4))]))
    gl = g.n('ShaderNodeBsdfGlossy', Color=(.74, .84, .96, 1), Roughness=.04)
    g.set(gl, 'Normal', bump.outputs[0])
    fr = g.n('ShaderNodeFresnel', IOR=1.34)
    g.set(fr, 'Normal', bump.outputs[0])
    mix = g.n('ShaderNodeMixShader')
    g.set(mix, 0, g.math('MAXIMUM', fr.outputs[0], .08))
    g.t.links.new(g.n('ShaderNodeBsdfDiffuse', Color=(.012, .03, .045, 1)).outputs[0], mix.inputs[1])
    g.t.links.new(gl.outputs[0], mix.inputs[2])
    hazed(g, mix, haze, scale=36000.)
    return m


def snowed(mat):
    """Legger snø i klatter på oversiden av et ferdig materiale, så greinene under står grønne.
    Utklipp (nåler) beholder formen."""
    t = mat.node_tree
    out = next((n for n in t.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None)
    if out is None or not out.inputs['Surface'].links:
        return
    target = out.inputs['Surface']
    top = target.links[0].from_node
    if top.type == 'MIX_SHADER':
        sides = [s for s in top.inputs[1:] if s.links]
        clear = [s for s in sides if s.links[0].from_node.type == 'BSDF_TRANSPARENT']
        if clear and len(sides) == 2:
            target = next(s for s in sides if s not in clear)
    src = target.links[0].from_socket
    geo = t.nodes.new('ShaderNodeNewGeometry')
    sep = t.nodes.new('ShaderNodeSeparateXYZ')
    t.links.new(geo.outputs['Normal'], sep.inputs[0])
    nt = t.nodes.new('ShaderNodeTexNoise')
    nt.inputs['Scale'].default_value = 1.5
    nt.inputs['Detail'].default_value = 3.
    t.links.new(geo.outputs['Position'], nt.inputs['Vector'])
    add = t.nodes.new('ShaderNodeMath')
    add.operation = 'MULTIPLY_ADD'
    t.links.new(nt.outputs[0], add.inputs[0])
    add.inputs[1].default_value = 1.
    up = t.nodes.new('ShaderNodeMath')
    up.operation = 'MULTIPLY'
    t.links.new(sep.outputs[2], up.inputs[0])
    up.inputs[1].default_value = .25
    t.links.new(up.outputs[0], add.inputs[2])
    ramp = t.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .72, .8
    t.links.new(add.outputs[0], ramp.inputs[0])
    white = t.nodes.new('ShaderNodeBsdfDiffuse')
    white.inputs['Color'].default_value = (.84, .87, .93, 1)
    mix = t.nodes.new('ShaderNodeMixShader')
    t.links.new(ramp.outputs[0], mix.inputs[0])
    t.links.new(src, mix.inputs[1])
    t.links.new(white.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], target)


# ---------------------------------------------------------------- landskapet ute
def ground(x, y):
    """Lia foran vindusveggen: en smal snøkant ved huset, så bratt ned mot fjorden 40 m ute. Bratt nok
    til at vannet synes over grantoppene, også i utsnittet store skjermer viser (under horisonten)."""
    x, y = np.asarray(x, 'f8'), np.asarray(y, 'f8')
    d = np.maximum(-x, 0.)
    s = np.maximum(d - 1., 0.)
    z = -.38 - .03 * d - .75 * s * s / (s + 2.)
    z += sstep(d, 1., 7.) * ((fbm(x / 15., y / 15., 4, 3) - .5) * (.25 + .05 * d) + (fbm(x / 3.2, y / 3.2, 3, 5) - .5) * .14)
    return z + (fbm(y / 46., y * 0 + .4, 3, 7) - .5) * .05 * d


def mountains(x, y):
    """Fjorden: seks kilometer bred, med lave åser på den andre siden (der sola står) og et høyt
    massiv innerst. Massivet vender mot oss og mot sola, så det er snøflatene i lys vi ser."""
    x, y = np.asarray(x, 'f8'), np.asarray(y, 'f8')
    d = -x
    shore = 6200. + 700. * (fbm(y / 4200. + 1.7, y * 0 + .3, 3, 11) - .5)
    head = 9300. + 900. * (fbm(x / 2600., x * 0 + 4.2, 3, 17) - .5) + .12 * np.maximum(d - 3500., 0.)
    wet = np.minimum(np.minimum(d - SHORE - 3., shore - d), head - y)      # > 0 er vann
    land = sstep(-wet, 0., 2600.)
    ridged = fbm(x / 4200. + 3.1, y / 4200. + 1.3, 9, 23, ridged=True)
    soft = fbm(x / 9000. + .7, y / 9000. + 5.1, 3, 29)
    amp = 380. + 900. * sstep(y, 6500., 11500.)
    peak = 1500. * np.exp(-((x + 3700.) ** 2 + (y - 13400.) ** 2) / (2 * 2300. ** 2)) * (.5 + ridged)
    z = LAKE + land * (amp * (.3 + .95 * ridged) * (.6 + .8 * soft) + peak) + 10. * sstep(-wet, 0., 80.)
    return np.where(wet > 0, LAKE - 30. * sstep(wet, 0., 200.), z)


def height(x, y):
    x, y = np.asarray(x, 'f8'), np.asarray(y, 'f8')
    return np.where(x > -SHORE - 3., ground(np.minimum(x, 0.), y), mountains(x, y))


def bearing(x, y):
    """Grader til venstre for blikkretningen, sett fra kameraet."""
    return np.degrees(np.arctan2(CAM[0] - x, y - CAM[1]))


def grid(name, X, Y, Z, mat):
    n_r, n_c = X.shape
    verts = np.stack([X, Y, Z], -1).reshape(-1, 3).astype('f4')
    i = np.arange(n_r - 1)[:, None] * n_c + np.arange(n_c - 1)[None, :]
    quads = np.stack([i, i + 1, i + n_c + 1, i + n_c], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts))
    me.vertices.foreach_set('co', verts.ravel())
    me.loops.add(quads.size)
    me.loops.foreach_set('vertex_index', quads.ravel().astype('i4'))
    me.polygons.add(len(quads))
    me.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4, dtype='i4'))
    me.polygons.foreach_set('loop_total', np.full(len(quads), 4, 'i4'))
    me.polygons.foreach_set('use_smooth', np.ones(len(quads), bool))
    me.update(calc_edges=True)
    me.validate()
    me.materials.append(mat)
    return L.link(bpy.data.objects.new(name, me))


SEEN = (12., 27.)      # kilen av landskapet som synes gjennom glasset (16 til 23 grader), med margin


def landscape(haze, fine=1.):
    land = land_material(haze)
    # Kilen som synes: tett rutenett helt fra glasset til fjellene.
    th = np.radians(np.linspace(*SEEN, round(900 * fine)))
    # Tettest der fjellene står: der er hver rute ellers flere hundre meter lang innover, og
    # bratte sider blir til loddrette striper.
    rr = np.concatenate([3. * 100. ** np.linspace(0, 1, round(240 * fine), endpoint=False),
                         np.linspace(300., 8600., round(70 * fine), endpoint=False),
                         np.linspace(8600., 26000., round(1300 * fine))])
    T, R = np.meshgrid(th, rr)
    X, Y = CAM[0] - R * np.sin(T), CAM[1] + R * np.cos(T)
    grid('Utsikt', X, Y, height(X, Y), land)
    # Resten gir bare lys, skygge og speiling, og ligger litt lavere der kilen dekker.
    for name, xs, ys, drop in (('Li', np.arange(-110., .7, 1.), np.arange(-90., 61., 1.), .25),
                               ('Fjell', np.arange(-16000., 1501., 60.), np.arange(-9000., 21001., 60.), 30.)):
        X, Y = np.meshgrid(xs, ys)
        b = bearing(X, Y)
        inside = (b > SEEN[0] - .4) & (b < SEEN[1] + .4) & (Y > CAM[1])
        if name == 'Fjell':
            inside |= (X > -112.) & (X < 2.) & (Y > -92.) & (Y < 62.)
        grid(name, X, Y, height(X, Y) - np.where(inside, drop, 0.), land)
    L.plane('Fjord', 60000., 60000., (-8000., 4000., LAKE), water_material(haze))


# Graner i utsikten: (grader til venstre, meter ut fra vindusveggen, toppens høyde over gulvet).
# De første står nær og høyt til venstre og rammer inn utsikten; så faller toppene mot høyre, der
# fjorden åpner seg. De siste står nede i lia og fyller bak.
FIRS = [(24.3, 9., 3.4), (21.4, 14., -1.2), (18.7, 17., -3.), (17., 22., -6.5),
        (19.9, 25., -9.), (22.6, 24., -7.5), (16.4, 29., -12.), (20.8, 31., -13.), (24.6, 19., -3.5), (18., 31., -14.),
        (23.4, 30., -11.), (15.4, 26., -10.)]
# Greiner mellom sola og vinduet, 6 m ute: (høyde, tykkelse, stigning over ti meter). Ujevne med
# vilje, ellers ligner skyggene en persienne. Se boughs().
BOUGHS = ((4.55, .3, .25), (3.75, .14, -.2), (3.3, .22, .1), (2.35, .26, -.3), (1.9, .1, .2))


def fir_mesh(lib):
    path = os.path.join(lib, 'BlenderKit', 'Fir Tree.blend') if lib else ''
    if path and os.path.exists(path):
        with bpy.data.libraries.load(path, link=False) as (a, b):
            b.objects = [n for n in a.objects if n == 'Fir']
        if b.objects:
            me = b.objects[0].data
            gi = [i for i, m in enumerate(me.materials) if m and m.name.startswith('ground')]
            if gi:
                bm = bmesh.new()
                bm.from_mesh(me)
                bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in gi], context='FACES')
                bm.to_mesh(me)
                bm.free()
            for m in me.materials:
                if m and m.use_nodes and not m.name.startswith('ground'):
                    snowed(m)
            return me, 8.
    print('GRAN: fant ikke biblioteket, bruker kjegler', flush=True)
    green = L.plain('Gran enkel', '#0f1d14', .9)
    snowed(green)
    o = L.cyl('gran', 1.9, 7.6, (0, 0, 4.2), green, seg=11, r2=.04)
    me = o.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, 4.2))
    bm.to_mesh(me)
    bm.free()
    bpy.data.objects.remove(o)
    return me, 8.


def firs(lib):
    me, tall = fir_mesh(lib)
    spots = []
    for k, (deg, out, top) in enumerate(FIRS):
        t = (out + CAM[0]) / math.sin(math.radians(deg))
        x, y = CAM[0] - t * math.sin(math.radians(deg)), CAM[1] + t * math.cos(math.radians(deg))
        z = float(ground(x, y))
        spots.append((x, y, z, min(14., max(4., top - z))))
    for k, (x, y, z, h) in enumerate(spots):
        o = L.link(bpy.data.objects.new(f'Gran {k}', me))
        s = h / tall
        o.location = (x, y, z - .1 * s)
        o.scale = (s * (.92 + .16 * L.rnd('fw', k)),) * 2 + (s,)
        o.rotation_euler = (0, 0, 2 * math.pi * L.rnd('fy', k))


def boughs():
    """Skyggegitter utenfor bildet: tunge grangreiner mellom sola og vinduet, som en grein foran lampa
    på et filmsett. De synes ikke, men gir de myke, skrå lysstripene over vegg og gulv."""
    from mathutils import Matrix
    bm = bmesh.new()
    for k, (zb, r, rise) in enumerate(BOUGHS):
        for j in range(26):
            if L.rnd('gap', 31 * k + j) < .2:
                continue
            y = -19. + .85 * j + .3 * L.rnd('gy', 31 * k + j)
            z = zb + rise * (y + 9.) / 10. + .12 * (L.rnd('gz', 31 * k + j) - .5)
            rr = r * (.5 + L.rnd('gr', 31 * k + j))
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1., matrix=Matrix.Translation((-6., y, z)) @ Matrix.Diagonal((.3, .8, rr, 1.)))
    ob = L.obj_from_bm('Greiner', bm)
    ob.visible_camera = ob.visible_glossy = ob.visible_diffuse = ob.visible_transmission = False
    return ob


def sky(strength):
    w = bpy.data.worlds.new('Vinterhimmel')
    w.use_nodes = True
    g = L.G(w)
    tex = g.n('ShaderNodeTexSky', {'sky_type': 'MULTIPLE_SCATTERING', 'sun_disc': False, 'sun_elevation': SUN_EL,
                                   'sun_rotation': math.atan2(SUN[0], SUN[1]), 'aerosol_density': 1.5})
    # Tynne skyer høyt oppe, strukket langs fjorden.
    d = g.n('ShaderNodeVectorMath', {'operation': 'NORMALIZE'}, Vector=g.n('ShaderNodeTexCoord').outputs['Generated']).outputs[0]
    x, y, z = g.xyz(d)
    up = g.math('MAXIMUM', z, .05)
    px, py = g.math('DIVIDE', x, up), g.math('DIVIDE', y, up)
    cn = noise(g, g.vec(g.math('MULTIPLY', px, .5), g.math('MULTIPLY', py, .16), 1.7), 1., 6., .62, .7)
    cover = g.math('MULTIPLY', g.ramp(cn, [(.5, (0, 0, 0)), (.74, (1, 1, 1))]), g.ramp(z, [(.02, (0, 0, 0)), (.1, (1, 1, 1))]))
    lit = g.mix(1., tex.outputs[0], (2.6, 2.3, 2.0, 1), 'MULTIPLY')
    bg = g.n('ShaderNodeBackground', Color=g.mix(g.math('MULTIPLY', cover, .7), tex.outputs[0], lit), Strength=strength)
    g.t.links.new(bg.outputs[0], g.n('ShaderNodeOutputWorld').inputs[0])
    bpy.context.scene.world = w


def sunlight(strength):
    """Lav vintersol gjennom tynt slør: varm, og myk nok til at skyggene ikke blir harde."""
    d = bpy.data.lights.new('Sol', 'SUN')
    d.energy = strength
    d.color = (1., .84, .64)
    d.angle = math.radians(1.4)
    ob = L.link(bpy.data.objects.new('Sol', d))
    ob.rotation_euler = Vector(SUN).to_track_quat('Z', 'Y').to_euler()


# ---------------------------------------------------------------- rommet
def slab(name, x0, x1, y0, y1, z0, z1, mat, bevel=0.):
    return L.box(name, (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat, bevel=bevel)


def room():
    t = .2
    puss = plaster_material('Puss', '#ead6b9')
    eik = L.wood('Eik', ('#b39069', '#c6a47b', '#d6b891'), rough=.5, grain=1.7, bump=.18, bands=.18, vary=.05)
    walls = [slab('Gulv', -.12, W, -D, 0, -.25, 0, floor_material()),
             slab('Bakvegg', -.07, W + t, 0, t, -.25, H + t, puss),
             slab('Høyre vegg', W, W + t, -D, 0, 0, H, puss),
             slab('Vegg bak kamera', -.07, W + t, -D - t, -D, -.25, H + t, puss),
             slab('Tak', -.09, W + t, -D, 0, H, H + t, L.plaster('Tak', '#f0e5d5', rough=.92, bump=.08))]
    # Vindusveggen: eikeramme fra gulv til tak, med stolper for hver 1,75 m.
    top, sill = H - .16, .045
    slab('Bunnlist', -.07, .07, -D, 0, 0, sill, eik, .003)
    slab('Overligger', -.09, .2, -D, 0, top, H, eik, .003)
    slab('Hjørnestolpe', -.07, .1, -.14, 0, 0, H, eik, .003)
    for k, y in enumerate((-1.75, -3.5, -5.25, -D + .05)):
        slab(f'Stolpe {k}', -.07, .07, y - .045, y + .045, sill, top, eik, .003)
    L.plane('Glass', top - sill, D - .14, (0, -(D + .14) / 2, (top + sill) / 2), glass_material(), rot=(0, math.pi / 2, 0))
    # Svevende eikebenk langs bakveggen, med et ullpledd over forkanten.
    bench = slab('Benk', 1.75, W, -.5, 0, .34, .43, eik, .004)
    return walls, bench


def throw(bench, walls):
    wool = L.fabric('Ullpledd', '#e4d6bf', weave=420., nub=170., rough=.97, sheen=.65, bump=1.2, mottle=.08)
    hang = .36

    def shape(x, y):
        """Lagt i løse folder: sammenskjøvet på tvers, og skjevt over kanten."""
        t = y + .37 - hang + .22 * x             # < 0 henger, > 0 ligger på benken
        fold = .042 * math.sin(2 * math.pi * x / .33 + .7 + 2.2 * y) + .018 * math.sin(2 * math.pi * x / .12 + 9. * x)
        fold *= min(1., max(0., (.3 - y) / .14))      # flatt der pleddet ligger fast, bakerst på benken
        xs = .55 * x
        if t >= 0:
            return xs, t + .014, .012 + .6 * (fold + .06)
        return xs, -.03 + fold * min(1., -5. * t), t

    ob = L.cloth_drape('Ullpledd', (.72, .74), (2.03, -.5, .434), wool, [bench, walls[0], walls[1]], rot=(0, 0, math.radians(-10.)),
                       seg=.016, frames=80, thick=.014, mass=.4, stiff=8., bend=.35, shape=shape,
                       pin=lambda x, y: y > .31)
    # Frynser langs kanten som henger.
    nx = round(.72 / .016)
    mw = ob.matrix_world
    strands = []
    for i in range(nx + 1):
        p = mw @ ob.data.vertices[i].co
        for k in range(2):
            dx, dy = (L.rnd('fx', 2 * i + k) - .5) * .012, (L.rnd('fz', 2 * i + k) - .5) * .008
            end = .05 + .02 * L.rnd('fl', 2 * i + k)
            strands.append(L.tube(f'frynse {i}-{k}', [(p.x + dx * .2, p.y, p.z + .004), (p.x + dx * .6, p.y + dy * .5, p.z - end * .5),
                                                      (p.x + dx, p.y + dy, p.z - end)], .0021, wool, seg=6))
    L.join(strands, 'Frynser')
    return ob


def build(lib, sun=2.8, world=.1, haze=.5, fine=1.):
    sc = L.reset()
    walls, bench = room()
    throw(bench, walls)
    L.freeze_all()
    landscape(haze, fine)
    firs(lib)
    boughs()
    sky(world)
    sunlight(sun)
    cy = sc.cycles
    cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces = 10, 6, 4
    cy.transmission_bounces, cy.transparent_max_bounces = 4, 12
    cy.caustics_reflective = cy.caustics_refractive = False
    cy.sample_clamp_indirect = 8.
    return sc


def render(path, samples, exposure):
    sc = bpy.context.scene
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = .012
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = exposure
    # Hvitbalanse mot himmellyset fra vinduet, så rommet står varmt som i dagens bilde.
    sc.view_settings.use_white_balance = True
    sc.view_settings.white_balance_temperature = 6600.
    sc.view_settings.white_balance_tint = 8.
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.image_settings.quality = 95
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--height', type=int, default=6144)
    ap.add_argument('--samples', type=int, default=320)
    ap.add_argument('--lib', default=L.library())
    ap.add_argument('--exposure', type=float, default=1.)
    ap.add_argument('--sun', type=float, default=2.8)
    ap.add_argument('--world', type=float, default=.1)
    ap.add_argument('--haze', type=float, default=.5)
    ap.add_argument('--fine', type=float, default=1., help='tettheten i landskapets rutenett (lavere til prøvebilder)')
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args(L.argv())
    if a.check:
        L.reset()
        print('AVTALE', json.dumps(contract(camera(a.height)[1])), flush=True)
        return
    os.makedirs(a.out, exist_ok=True)
    build(a.lib, a.sun, a.world, a.haze, a.fine)
    got = contract(camera(a.height)[1])
    print('AVTALE', json.dumps(got), flush=True)
    render(os.path.join(a.out, 'rom.jpg'), a.samples, a.exposure)
    with open(os.path.join(a.out, 'rom.json'), 'w') as f:
        json.dump({'bilde': 'rom.jpg', 'storrelse': [round(a.height * ASPECT), a.height], 'avtale': {'linje': LINE, 'hjorne': CORNER, 'kant': EDGE},
                   'malt': got, 'sol': a.sun, 'himmel': a.world, 'eksponering': a.exposure, 'prover': a.samples}, f, indent=1)


if __name__ == '__main__':
    main()
