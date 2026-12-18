"""Fjorden foran hytteterrassen: fjell, fjerne strender, skumringshimmel og vann, rendret som
panorama fra kameraets plass. Studioet bruker bildene som himmelkuppel, som speiling i vannet og
som refleksjonsmiljø.

    python scripts/hytte/landskap.py <ut-mappe> [--strip 8192] [--samples 48] [--preview] [--pack] [--lib <bibliotek>]

Skriver:
    ute-panorama-0.webp, ute-panorama-1.webp
                        180° × 40° rundt blikkretningen (mot vannet), venstre og høyre halvdel,
                        kodet (L / K) ** (1 / 2.2)
    ute-vann.webp       hvor vannflaten synes i stripen (til den rolige krusningen i studioet)
    ute-himmel.hdr      hele kula i lav oppløsning (resten av kuppelen)
    ute-panorama.json   koding og utsnitt
Brygga med båt og granskogen hentes fra 3D-biblioteket (--lib) og finnes bare i de rendrede bildene.

Koordinater i Blender: X = settets x, Y = -settets z (mot vannet), Z = opp. Vannflaten ligger i LAKE.
"""
import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np

import hytte_lib as L

from terreng import EYE, LAKE, fbm, height   # noqa: E402
import terreng as TG   # noqa: E402

SUN_AZ = math.radians(-152.)      # retningen mot sola (fra +X mot +Y): bak og til venstre for kameraet
SUN_EL = math.radians(1.6)
SPAN = (math.radians(180.), math.radians(-14.), math.radians(26.))   # bredde, nedre og øvre høydevinkel
GAMMA = 2.2


def polar_terrain(n_az=2400, n_r=560, r0=3.5, r1=24000.):
    az = np.linspace(0, 2 * math.pi, n_az, endpoint=False)
    rr = r0 * (r1 / r0) ** (np.linspace(0, 1, n_r) ** 1.0)
    A, R = np.meshgrid(az, rr)
    X = EYE[0] + R * np.cos(A)
    Y = EYE[1] + R * np.sin(A)
    Z = height(X, Y)
    verts = np.stack([X, Y, Z], -1).reshape(-1, 3).astype('f4')
    i = np.arange(n_r - 1)[:, None] * n_az + np.arange(n_az)[None, :]
    j = np.arange(n_r - 1)[:, None] * n_az + (np.arange(n_az)[None, :] + 1) % n_az
    quads = np.stack([i, j, j + n_az, i + n_az], -1).reshape(-1, 4)
    me = bpy.data.meshes.new('Terreng')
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
    ob = bpy.data.objects.new('Terreng', me)
    L.link(ob)
    return ob


def forest(count=240000, seed=7):
    """Granskog på liene: enkle trær som én maske. Bare siluetter og tekstur på avstand."""
    rng = np.random.default_rng(seed)
    pts = []
    tries = 0
    while len(pts) < count and tries < 60:
        tries += 1
        n = count * 2
        r = 230 + (7200 - 230) * rng.random(n) ** 1.35
        a = rng.uniform(-.2, math.pi + .2, n) if tries % 3 else rng.uniform(0, 2 * math.pi, n)
        x, y = EYE[0] + r * np.cos(a), EYE[1] + r * np.sin(a)
        z = height(x, y)
        e = 3.
        slope = np.hypot(height(x + e, y) - z, height(x, y + e) - z) / e
        dens = .65 * fbm(x / 420, y / 420, 3, 77) + .35 * fbm(x / 90, y / 90, 3, 79)
        ok = (r > 230) & (z > LAKE + 1.5) & (z < 560 + 160 * dens) & (slope < 1.25) & (dens > .36) & (rng.random(n) < np.clip(1.25 - z / 560, .04, 1))
        for k in np.nonzero(ok)[0]:
            pts.append((x[k], y[k], z[k], r[k]))
            if len(pts) >= count:
                break
    pts = np.array(pts)
    m = len(pts)
    seg = 5
    hgt = rng.uniform(8, 17, m)
    wid = hgt * rng.uniform(.17, .27, m)
    ang = np.arange(seg) * 2 * math.pi / seg
    base = np.stack([np.cos(ang), np.sin(ang), np.zeros(seg)], -1)
    V = np.empty((m, seg + 1, 3), 'f4')
    V[:, :seg] = pts[:, None, :3] + base[None] * wid[:, None, None]
    V[:, :seg, 2] += hgt[:, None] * .12
    V[:, seg] = pts[:, :3]
    V[:, seg, 2] += hgt
    idx = np.arange(m)[:, None] * (seg + 1)
    tri = np.stack([idx + np.arange(seg)[None], idx + (np.arange(seg)[None] + 1) % seg, idx + seg + 0 * np.arange(seg)[None]], -1).reshape(-1, 3)
    me = bpy.data.meshes.new('Skog')
    me.vertices.add(V.size // 3)
    me.vertices.foreach_set('co', V.ravel())
    me.loops.add(tri.size)
    me.loops.foreach_set('vertex_index', tri.ravel().astype('i4'))
    me.polygons.add(len(tri))
    me.polygons.foreach_set('loop_start', np.arange(0, tri.size, 3, dtype='i4'))
    me.polygons.foreach_set('loop_total', np.full(len(tri), 3, 'i4'))
    me.update(calc_edges=True)
    ob = bpy.data.objects.new('Skog', me)
    L.link(ob)
    return ob


# ---------------------------------------------------------------- materialer
HAZE = (.26, .31, .44)


def eye_distance(g, pos):
    d = g.n('ShaderNodeVectorMath', {'operation': 'DISTANCE'})
    g.set(d, 0, pos)
    d.inputs[1].default_value = EYE
    return d.outputs['Value']


def with_haze(g, bsdf, scale=7500., strength=.55):
    """Luftperspektiv: flaten glir mot disfargen med avstanden fra kameraet. Disen er tettest lavt
    over vannet, så strandlinjen på den andre siden får et lyst slør."""
    pos = g.n('ShaderNodeNewGeometry').outputs['Position']
    z = g.xyz(pos)[2]
    dist = eye_distance(g, pos)
    low = g.math('ADD', 1., g.math('MULTIPLY', 2.6, g.math('POWER', 2.718, g.math('DIVIDE', g.math('SUBTRACT', LAKE, z), 55.))))
    depth = g.math('MULTIPLY', g.math('DIVIDE', g.math('MAXIMUM', g.math('SUBTRACT', dist, 60.), 0.), scale), low)
    fog = g.math('SUBTRACT', 1., g.math('POWER', 2.718, g.math('MULTIPLY', depth, -1.)))
    em = g.n('ShaderNodeEmission', Color=(*HAZE, 1), Strength=strength)
    mix = g.n('ShaderNodeMixShader')
    g.set(mix, 0, fog)
    g.t.links.new(bsdf.outputs[0], mix.inputs[1])
    g.t.links.new(em.outputs[0], mix.inputs[2])
    g.out(mix)


def terrain_material():
    """Én flate for alt land: slipt granitt, lav, mose og lyng nær hytta (svaberget), og fjell med
    lynghei, skog og snø lenger unna. Blandes etter avstanden fra kameraets plass."""
    m = L.new_mat('Fjell')
    g = L.G(m)
    geo = g.n('ShaderNodeNewGeometry')
    pos = geo.outputs['Position']
    x, y, z = g.xyz(pos)
    nz = g.xyz(geo.outputs['Normal'])[2]
    dist = eye_distance(g, pos)
    nearfac = g.math('SUBTRACT', 1., g.n('ShaderNodeMapRange', {'interpolation_type': 'SMOOTHSTEP'}, Value=dist, **{'From Min': 70., 'From Max': 230.}).outputs[0])

    def noise(scale, detail=4., rough=.6, vec=None, dist_=0.):
        return g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=scale, Detail=detail, Roughness=rough, Distortion=dist_, Vector=vec or pos).outputs[0]

    # ---- fjernt: som før
    big = noise(.004, 6.)
    fine = noise(.05, 5., .65)
    strata = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=4., Roughness=.6)
    g.set(strata, 'Vector', g.vec(g.math('MULTIPLY', x, .002), g.math('MULTIPLY', y, .002), g.math('MULTIPLY', z, .03)))
    rock = g.ramp(g.math('ADD', g.math('MULTIPLY', strata.outputs[0], .6), g.math('MULTIPLY', fine, .4)),
                  [(.3, (.035, .033, .034, 1)), (.55, (.085, .078, .074, 1)), (.8, (.15, .135, .12, 1))])
    heath = g.ramp(fine, [(.3, (.05, .036, .018, 1)), (.7, (.13, .085, .035, 1))])
    wood = g.ramp(fine, [(.3, (.006, .011, .008, 1)), (.7, (.018, .028, .016, 1))])
    zz = g.math('ADD', z, g.math('MULTIPLY', g.math('SUBTRACT', big, .5), 260.))
    steep = g.ramp(nz, [(.52, (1, 1, 1)), (.74, (0, 0, 0))])
    low = g.ramp(g.math('DIVIDE', zz, 1000.), [(.5, (1, 1, 1)), (.68, (0, 0, 0))])
    far = g.mix(low, heath, wood)
    far = g.mix(steep, far, rock)
    snow = g.math('MULTIPLY', g.ramp(g.math('DIVIDE', zz, 1000.), [(.93, (0, 0, 0)), (1.12, (1, 1, 1))]), g.ramp(nz, [(.45, (0, 0, 0)), (.7, (1, 1, 1))]))
    far = g.mix(g.math('MULTIPLY', snow, .85), far, (.62, .64, .68, 1))

    # ---- nært: svaberg (slipt gneis med sprekker, lav og mose)
    a = g.math('ADD', g.math('MULTIPLY', x, .82), g.math('MULTIPLY', y, .57))       # langs isskuringen
    bb = g.math('SUBTRACT', g.math('MULTIPLY', y, .82), g.math('MULTIPLY', x, .57))  # på tvers
    warp = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=.55, Detail=3., Roughness=.5, Vector=pos).outputs['Color']
    wp = g.n('ShaderNodeVectorMath', {'operation': 'MULTIPLY_ADD'})
    g.set(wp, 0, warp)
    wp.inputs[1].default_value = (.55, .55, .3)
    wp.inputs[2].default_value = (-.27, -.27, -.15)
    wx, wy, wz = g.xyz(wp.outputs[0])

    def edge(sa, sb, scale, ox=0.):
        """Avstand til nærmeste sprekk i et sett parallelle sprekker (strukket Voronoi)."""
        v = g.vec(g.math('ADD', g.math('MULTIPLY', g.math('ADD', a, wx), sa), ox), g.math('MULTIPLY', g.math('ADD', bb, wy), sb), g.math('MULTIPLY', g.math('ADD', z, wz), .45))
        return g.n('ShaderNodeTexVoronoi', {'voronoi_dimensions': '3D', 'feature': 'DISTANCE_TO_EDGE'}, Scale=scale, Vector=v).outputs['Distance']

    def band(v, lo, hi):
        """1 nær null, 0 utenfor hi."""
        return g.math('SUBTRACT', 1., g.n('ShaderNodeMapRange', {'interpolation_type': 'SMOOTHSTEP'}, Value=v, **{'From Min': lo, 'From Max': hi}).outputs[0])

    e1 = edge(.34, 1.05, 1.)                                  # hovedsprekker på skrå mot vannet
    e2 = edge(1.25, .38, .8, 7.)                              # tverrsprekker, bare her og der
    cross = g.ramp(noise(.35, 2., .5), [(.46, (0, 0, 0)), (.56, (1, 1, 1))])
    solid = g.math('SUBTRACT', 1., g.n('ShaderNodeAttribute', {'attribute_name': 'stein'}).outputs['Fac'])   # 0 på løse steiner
    crack = g.math('MULTIPLY', g.math('MAXIMUM', band(e1, .006, .02), g.math('MULTIPLY', band(e2, .005, .016), cross)), solid)
    lip = g.math('MULTIPLY', g.math('MAXIMUM', band(e1, .02, .075), g.math('MULTIPLY', band(e2, .016, .06), cross)), solid)  # kanten rundt sprekken

    # Gneisbånd: lyse og mørke lag på tvers, med kvartsårer.
    wave = g.n('ShaderNodeTexWave', {'wave_type': 'BANDS', 'bands_direction': 'X', 'wave_profile': 'SIN'}, Scale=1.,
               Distortion=4.5, Detail=4., **{'Detail Scale': 1.2}, Vector=g.vec(g.math('MULTIPLY', g.math('ADD', bb, g.math('MULTIPLY', wx, 1.6)), .14), z, 0.)).outputs['Fac']
    vein = g.n('ShaderNodeTexWave', {'wave_type': 'BANDS', 'bands_direction': 'X', 'wave_profile': 'SIN'}, Scale=1.,
               Distortion=2., Detail=2., Vector=g.vec(g.math('MULTIPLY', g.math('ADD', bb, g.math('MULTIPLY', wy, 2.4)), .9), z, 0.)).outputs['Fac']
    vein = g.math('MULTIPLY', solid, g.math('MULTIPLY', g.ramp(vein, [(.955, (0, 0, 0)), (.985, (1, 1, 1))]), g.ramp(noise(.6, 2., .5), [(.5, (0, 0, 0)), (.62, (1, 1, 1))])))
    tone = noise(.22, 4., .55)                      # store felt i berget
    grainy = noise(38., 3., .7)                     # korn
    streak = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=4., Roughness=.6)
    g.set(streak, 'Vector', g.vec(g.math('MULTIPLY', a, 2.6), g.math('MULTIPLY', bb, .22), g.math('MULTIPLY', z, 1.5)))
    shade = g.math('ADD', g.math('MULTIPLY', tone, .4), g.math('ADD', g.math('MULTIPLY', wave, .3), g.math('ADD', g.math('MULTIPLY', streak.outputs[0], .18), g.math('MULTIPLY', grainy, .12))))
    granite = g.ramp(shade, [(.3, (.036, .033, .034, 1)), (.48, (.075, .068, .064, 1)), (.62, (.118, .104, .094, 1)), (.76, (.15, .132, .118, 1))])
    granite = g.mix(g.math('MULTIPLY', vein, .7), granite, (.2, .195, .185, 1))
    # Skorpelav: runde flekker med mørk rand (kartlav), grå-grønne og lyse rosetter.
    land_ = g.ramp(g.math('SUBTRACT', z, LAKE), [(.55, (0, 0, 0)), (1.1, (1, 1, 1))])
    lichen_zone = g.math('MULTIPLY', g.math('MULTIPLY', g.ramp(noise(.45, 3., .6), [(.5, (0, 0, 0)), (.6, (1, 1, 1))]), land_), g.math('SUBTRACT', 1., lip))
    # Kolonier med flikete kant: koordinatene vris med støy, størrelsen varierer mye.
    lw = g.n('ShaderNodeVectorMath', {'operation': 'MULTIPLY_ADD'})
    g.set(lw, 0, g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=7., Detail=4., Roughness=.65, Vector=pos).outputs['Color'])
    lw.inputs[1].default_value = (.09, .09, .09)
    g.set(lw, 2, pos)
    for scale, dens, cols in ((3.4, .4, ((.11, .115, .045, 1), (.13, .135, .112, 1), (.165, .162, .15, 1))),
                              (9., .26, ((.12, .124, .102, 1), (.155, .153, .142, 1), (.1, .104, .042, 1)))):
        vo = g.n('ShaderNodeTexVoronoi', {'voronoi_dimensions': '3D', 'feature': 'F1'}, Scale=scale, Randomness=1., Vector=lw.outputs[0])
        rnd = g.xyz(vo.outputs['Color'])
        r = g.math('ADD', .08, g.math('MULTIPLY', g.math('POWER', rnd[0], 1.8), .4))
        dd = g.math('DIVIDE', vo.outputs['Distance'], r)
        spot = g.math('MULTIPLY', band(dd, .82, 1.), g.math('MULTIPLY', g.ramp(rnd[1], [(1 - dens, (0, 0, 0)), (1 - dens + .02, (1, 1, 1))]), lichen_zone))
        rim = g.math('MULTIPLY', spot, g.ramp(dd, [(.72, (0, 0, 0)), (.86, (1, 1, 1))]))
        lc = g.ramp(rnd[2], [(.33, cols[0]), (.34, cols[1]), (.66, cols[1]), (.67, cols[2])], interp='CONSTANT')
        lc = g.mix(g.math('MULTIPLY', noise(60., 2., .7), .35), lc, (.03, .03, .025, 1))     # rosettens korn
        granite = g.mix(spot, granite, lc)
        granite = g.mix(g.math('MULTIPLY', rim, g.ramp(rnd[2], [(.32, (1, 1, 1)), (.34, (0, 0, 0))])), granite, (.015, .015, .014, 1))
    # Oransje messinglav like over tangranda.
    shore = g.math('MULTIPLY', g.ramp(g.math('SUBTRACT', z, LAKE), [(.35, (0, 0, 0)), (.55, (1, 1, 1)), (1.4, (1, 1, 1)), (2.2, (0, 0, 0))]),
                   g.ramp(noise(3.2, 3., .7, dist_=.5), [(.62, (0, 0, 0)), (.68, (1, 1, 1))]))
    granite = g.mix(g.math('MULTIPLY', shore, .85), granite, (.3, .11, .025, 1))
    # Svart strandlav i et belte over vannet, mørke rennestriper og fukt i sprekkene.
    black = g.ramp(g.math('ADD', g.math('SUBTRACT', z, LAKE), g.math('MULTIPLY', g.math('SUBTRACT', noise(2., 3., .6), .5), .5)), [(.08, (1, 1, 1)), (.42, (0, 0, 0))])
    granite = g.mix(g.math('MULTIPLY', black, .9), granite, (.009, .009, .01, 1))
    dark = g.ramp(noise(1.1, 5., .7, dist_=1.2), [(.6, (0, 0, 0)), (.68, (1, 1, 1))])
    granite = g.mix(g.math('MULTIPLY', dark, .45), granite, (.014, .014, .015, 1))
    granite = g.mix(g.math('MULTIPLY', lip, .35), granite, (.026, .025, .024, 1))
    # Lyng og mose i søkk og langs sprekkene på flatene.
    patch = g.math('ADD', g.math('MULTIPLY', noise(.3, 4., .6), .7), g.math('ADD', g.math('MULTIPLY', noise(1.7, 3., .6), .2), g.math('MULTIPLY', noise(9., 3., .7), .1)))
    flat = g.ramp(nz, [(.8, (0, 0, 0)), (.95, (1, 1, 1))])
    hollow = g.math('MULTIPLY', g.ramp(patch, [(.53, (0, 0, 0)), (.55, (1, 1, 1))]), g.math('ADD', .25, g.math('MULTIPLY', solid, .75)))
    seam = g.math('MULTIPLY', lip, g.ramp(noise(2.2, 3., .6), [(.42, (0, 0, 0)), (.5, (1, 1, 1))]))
    veg = g.math('MULTIPLY', g.math('MAXIMUM', hollow, seam), g.math('MULTIPLY', flat, land_))
    tuft = noise(26., 3., .75)
    heather = g.ramp(tuft, [(.3, (.016, .014, .011, 1)), (.55, (.04, .036, .018, 1)), (.8, (.075, .05, .052, 1))])
    moss = g.ramp(tuft, [(.3, (.014, .024, .008, 1)), (.75, (.05, .07, .018, 1))])
    grass = g.ramp(noise(90., 2., .8), [(.3, (.05, .045, .022, 1)), (.7, (.11, .095, .045, 1))])
    cover = g.mix(g.ramp(noise(.9, 2., .5), [(.45, (0, 0, 0)), (.6, (1, 1, 1))]), heather, moss)
    cover = g.mix(g.math('MULTIPLY', seam, .7), cover, grass)
    near = g.mix(veg, granite, cover)
    near = g.mix(g.math('MULTIPLY', crack, g.math('SUBTRACT', 1., veg)), near, (.006, .006, .006, 1))
    # Grusplassen.
    pd = g.n('ShaderNodeVectorMath', {'operation': 'DISTANCE'})
    g.set(pd, 0, g.vec(x, g.math('MULTIPLY', g.math('SUBTRACT', y, TG.PAD['y']), .8), 0.))
    pd.inputs[1].default_value = (TG.PAD['x'], 0., 0.)
    onpad = g.math('SUBTRACT', 1., g.n('ShaderNodeMapRange', {'interpolation_type': 'SMOOTHSTEP'}, Value=pd.outputs['Value'], **{'From Min': TG.PAD['r'] * .8, 'From Max': TG.PAD['r'] * 1.12}).outputs[0])
    gravel = g.ramp(noise(55., 2., .8), [(.3, (.028, .026, .024, 1)), (.7, (.085, .078, .07, 1))])
    near = g.mix(onpad, near, gravel)
    # Våt stripe i vannkanten og mørkt under vann.
    wet = g.ramp(g.math('SUBTRACT', z, LAKE), [(.02, (1, 1, 1)), (.42, (0, 0, 0))])
    near = g.mix(g.math('MULTIPLY', wet, .62), near, (.012, .012, .012, 1))

    col = g.mix(nearfac, far, near)
    rough = g.math('SUBTRACT', g.math('ADD', .88, g.math('MULTIPLY', g.math('MAXIMUM', veg, crack), .1)), g.math('MULTIPLY', g.math('MULTIPLY', wet, nearfac), .6))
    relief = g.math('ADD', g.math('MULTIPLY', grainy, .006), g.math('ADD', g.math('MULTIPLY', noise(7., 4., .65), .04),
                    g.math('ADD', g.math('MULTIPLY', g.math('MULTIPLY', tuft, veg), .07), g.math('MULTIPLY', g.math('ADD', g.math('MULTIPLY', crack, .9), g.math('MULTIPLY', lip, .25)), -.022))))
    hgt = g.math('ADD', g.math('MULTIPLY', g.math('MULTIPLY', fine, 6.), g.math('SUBTRACT', 1., nearfac)), g.math('MULTIPLY', nearfac, relief))
    bump = g.n('ShaderNodeBump', Strength=.75, Distance=1.)
    g.set(bump, 'Height', hgt)
    b = g.n('ShaderNodeBsdfPrincipled')
    g.set(b, 'Base Color', col)
    g.set(b, 'Roughness', rough)
    g.set(b, 'Normal', bump.outputs[0])
    with_haze(g, b)
    return m


def forest_material():
    m = L.new_mat('Granskog')
    g = L.G(m)
    geo = g.n('ShaderNodeNewGeometry')
    n = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=.02, Detail=2., Roughness=.5, Vector=geo.outputs['Position'])
    col = g.ramp(n.outputs[0], [(.3, (.004, .008, .006, 1)), (.7, (.014, .022, .012, 1))])
    b = g.n('ShaderNodeBsdfDiffuse', Color=col)
    with_haze(g, b)
    return m


def water_material():
    m = L.new_mat('Fjordvann')
    g = L.G(m)
    geo = g.n('ShaderNodeNewGeometry')
    pos = geo.outputs['Position']
    x, y, z = g.xyz(pos)
    # Krusninger: lange dønninger på tvers av blikket, finere nær land. Dempes med avstanden.
    w1 = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=3., Roughness=.55)
    g.set(w1, 'Vector', g.vec(g.math('MULTIPLY', x, .012), g.math('MULTIPLY', y, .09), 0.))
    w2 = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=2., Roughness=.5)
    g.set(w2, 'Vector', g.vec(g.math('MULTIPLY', x, .0025), g.math('MULTIPLY', y, .02), 3.))
    calm = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=2., Roughness=.5)
    g.set(calm, 'Vector', g.vec(g.math('MULTIPLY', x, .0009), g.math('MULTIPLY', y, .004), 7.))
    hgt = g.math('ADD', g.math('MULTIPLY', w1.outputs[0], .5), w2.outputs[0])
    bump = g.n('ShaderNodeBump', Distance=.35)
    g.set(bump, 'Height', hgt)
    g.set(bump, 'Strength', g.ramp(calm.outputs[0], [(.38, (.05, .05, .05)), (.62, (.55, .55, .55))]))
    gl = g.n('ShaderNodeBsdfGlossy', Color=(.92, .94, .96, 1), Roughness=.035)
    g.set(gl, 'Normal', bump.outputs[0])
    deep = g.n('ShaderNodeBsdfDiffuse', Color=(.006, .012, .018, 1))
    fr = g.n('ShaderNodeFresnel', IOR=1.34)
    g.set(fr, 'Normal', bump.outputs[0])
    mix = g.n('ShaderNodeMixShader')
    g.set(mix, 0, g.math('MAXIMUM', fr.outputs[0], .06))
    g.t.links.new(deep.outputs[0], mix.inputs[1])
    g.t.links.new(gl.outputs[0], mix.inputs[2])
    with_haze(g, mix, scale=12000., strength=.5)
    return m


def sky(strength=1.):
    """Skumringshimmel: sola har nettopp gått ned bak oss. Foran ligger jordskyggen blå langs
    horisonten, med Venus-beltet i rosa over, og tynne skyer som ennå fanger lyset."""
    w = bpy.data.worlds.new('Skumring ute')
    w.use_nodes = True
    g = L.G(w)
    d = g.n('ShaderNodeVectorMath', {'operation': 'NORMALIZE'}, Vector=g.n('ShaderNodeTexCoord').outputs['Generated']).outputs[0]
    x, y, z = g.xyz(d)
    el = g.math('DIVIDE', g.math('ARCSINE', z), math.pi / 2)               # -1..1
    e01 = g.math('ADD', g.math('MULTIPLY', el, .5), .5)
    # Sett fra sola (anti = 1 foran oss, over vannet).
    sx, sy = math.cos(SUN_AZ), math.sin(SUN_AZ)
    hor = g.math('SQRT', g.math('MAXIMUM', g.math('SUBTRACT', 1., g.math('MULTIPLY', z, z)), 1e-6))
    toward = g.math('DIVIDE', g.math('ADD', g.math('MULTIPLY', x, sx), g.math('MULTIPLY', y, sy)), hor)   # 1 mot sola
    anti = g.ramp(g.math('ADD', g.math('MULTIPLY', toward, -.5), .5), [(.15, (0, 0, 0)), (.8, (1, 1, 1))])
    front = g.ramp(e01, [(.40, (.015, .02, .03, 1)), (.498, (.16, .2, .31, 1)), (.512, (.24, .28, .42, 1)), (.532, (.60, .41, .45, 1)), (.556, (.66, .50, .56, 1)),
                         (.59, (.46, .52, .72, 1)), (.70, (.24, .35, .64, 1)), (1., (.10, .17, .42, 1))])
    back = g.ramp(e01, [(.40, (.02, .02, .025, 1)), (.498, (.9, .42, .14, 1)), (.515, (1.25, .72, .30, 1)), (.55, (.95, .74, .50, 1)), (.62, (.48, .58, .74, 1)),
                        (.74, (.24, .36, .66, 1)), (1., (.10, .17, .42, 1))])
    col = g.mix(anti, back, front)
    # Tynne skyer: støy på et plan høyt over oss, strukket i én retning.
    px = g.math('DIVIDE', x, g.math('MAXIMUM', z, .04))
    py = g.math('DIVIDE', y, g.math('MAXIMUM', z, .04))
    cn = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=6., Roughness=.6, Distortion=.6)
    g.set(cn, 'Vector', g.vec(g.math('MULTIPLY', g.math('ADD', px, g.math('MULTIPLY', py, .35)), .16), g.math('MULTIPLY', py, .55), 1.7))
    wisp = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=4., Roughness=.65)
    g.set(wisp, 'Vector', g.vec(g.math('MULTIPLY', px, .5), g.math('MULTIPLY', py, 2.2), 4.))
    cover = g.math('MULTIPLY', g.ramp(g.math('ADD', g.math('MULTIPLY', cn.outputs[0], .75), g.math('MULTIPLY', wisp.outputs[0], .25)), [(.52, (0, 0, 0)), (.72, (1, 1, 1))]),
                   g.ramp(e01, [(.525, (0, 0, 0)), (.57, (1, 1, 1)), (.9, (1, 1, 1)), (1., (.3, .3, .3))]))
    lit = g.mix(anti, (1.5, .78, .42, 1), (.95, .56, .50, 1))            # undersiden fanger sollyset
    shade = g.mix(.5, col, (.30, .30, .40, 1))
    cloud = g.mix(g.ramp(wisp.outputs[0], [(.3, (0, 0, 0)), (.7, (1, 1, 1))]), shade, lit)
    col = g.mix(g.math('MULTIPLY', cover, .8), col, cloud)
    bg = g.n('ShaderNodeBackground', Color=col, Strength=strength)
    out = g.n('ShaderNodeOutputWorld')
    g.t.links.new(bg.outputs[0], out.inputs[0])
    bpy.context.scene.world = w
    return w


def sunlight():
    """Det siste sollyset: lavt, varmt, og skygget av åsene bak oss, så bare fjellsidene høyt oppe lyser."""
    d = bpy.data.lights.new('Sol', 'SUN')
    d.energy = 9.5
    d.color = (1., .46, .26)
    d.angle = math.radians(1.2)
    ob = bpy.data.objects.new('Sol', d)
    L.link(ob)
    dirv = (math.cos(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_EL))
    from mathutils import Vector
    ob.rotation_euler = Vector(dirv).to_track_quat('Z', 'Y').to_euler()
    # Åskam bak oss som kaster skyggen: en lang, ujevn skjerm på tvers av solretningen.
    n = 400
    dist = 9000.
    cx, cy = EYE[0] + dirv[0] * dist, EYE[1] + dirv[1] * dist
    tx, ty = -math.sin(SUN_AZ), math.cos(SUN_AZ)
    s = np.linspace(-26000, 26000, n)
    top = 215 + dist * math.tan(SUN_EL) + 150 * (fbm(s / 5200 + 2.3, s * 0 + .5, 5, 61, ridged=True) - .5) + 60 * (fbm(s / 900, s * 0 + 3.5, 4, 63) - .5)
    verts = []
    for k in range(n):
        verts += [(cx + tx * s[k], cy + ty * s[k], -200.), (cx + tx * s[k], cy + ty * s[k], float(top[k]))]
    faces = [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(n - 1)]
    me = bpy.data.meshes.new('Skyggekam')
    me.from_pydata(verts, [], faces)
    kam = bpy.data.objects.new('Skyggekam', me)
    L.link(kam)
    kam.visible_camera = False
    kam.visible_glossy = False
    kam.visible_diffuse = False
    return ob


def build(lib='', stand_in=False, near_hole=0.):
    """Hele landskapet. lib er mappen med eiers komponenter (båt og grantre); uten den brukes enkle
    erstatninger. stand_in legger inn dekket og hytteveggen som enkle flater (bare til prøvebilder)."""
    import mellom
    sc = L.reset()
    rock = terrain_material()
    # near_hole: terrassen (ute.py) har sitt eget rutenett for berget nærmest hytta.
    terr = polar_terrain(r0=near_hole) if near_hole else polar_terrain()
    terr.data.materials.append(rock)
    fo = forest()
    fo.data.materials.append(forest_material())
    bm_size = 40000.
    water = L.plane('Fjord', bm_size, bm_size, (0, 0, LAKE), water_material())
    parts = mellom.build(lib, rock)
    for o in parts['brygge']:
        L.freeze(o)
    if stand_in:
        dark = L.plain('Dekke prøve', '#3a2f27', .6)
        L.box('Dekke prøve', (TG.EDGE - TG.WALL, TG.FRONT - TG.BACK, .12), ((TG.EDGE + TG.WALL) / 2, (TG.FRONT + TG.BACK) / 2, -.06), dark)
        L.box('Vegg prøve', (5.4, TG.CORNER - TG.BACK, 2.9), (TG.WALL - 2.7, (TG.CORNER + TG.BACK) / 2, 1.2), L.plain('Vegg prøve', '#141210', .8))
    sky(1.5)
    sunlight()
    sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 3
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.cycles.sample_clamp_indirect = 6.
    return sc, water


def pano_camera(lon=None, lat=None):
    cam = bpy.data.cameras.new('Panorama')
    cam.type = 'PANO'
    cam.panorama_type = 'EQUIRECTANGULAR'
    cam.clip_start = 1.
    cam.clip_end = 60000.
    if lon:
        cam.longitude_min, cam.longitude_max = lon
    if lat:
        cam.latitude_min, cam.latitude_max = lat
    ob = bpy.data.objects.new('Panorama', cam)
    L.link(ob)
    ob.location = EYE
    return ob


def render_linear(path, res, samples):
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = .02
    sc.cycles.use_denoising = True
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '16'
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    w, h = img.size
    a = np.empty(w * h * 4, 'f')
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    return a.reshape(h, w, 4)[::-1, :, :3]


def water_mask(path, res):
    """Hvor vannflaten synes i stripen (0..1), til den levende krusningen i studioet."""
    sc = bpy.context.scene
    keep = {}
    for o in sc.objects:
        if o.type in ('MESH', 'CURVE') and o.name != 'Fjord':
            keep[o.name] = o.is_holdout
            o.is_holdout = True
    white = L.emission('Maske', '#ffffff', 1.)
    fjord = bpy.data.objects['Fjord']
    old = fjord.data.materials[0]
    fjord.data.materials[0] = white
    world = sc.world
    sc.world = None
    lights = [o for o in sc.objects if o.type == 'LIGHT']
    for o in lights:
        o.hide_render = True
    sc.cycles.use_denoising = False
    sc.cycles.use_adaptive_sampling = False
    sc.cycles.samples = 6
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    w, h = img.size
    a = np.empty(w * h * 4, 'f')
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    fjord.data.materials[0] = old
    sc.world = world
    for o in lights:
        o.hide_render = False
    for name, v in keep.items():
        sc.objects[name].is_holdout = v
    return np.clip(a.reshape(h, w, 4)[::-1, :, 0], 0, 1)


def load_exr(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    a = np.empty(w * h * 4, 'f')
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    return a.reshape(h, w, 4)[::-1]


def pack(out, strip=None, mask=None):
    """Pakker stripen for studioet: to fliser (venstre og høyre halvdel, så ingen tekstur er bredere
    enn 4096), vannmasken i kvart oppløsning og målene i ute-panorama.json. Kan kjøres på nytt alene
    (--pack) fra ute-panorama.npy og ute-maske.exr."""
    from PIL import Image
    import cv2
    if strip is None:
        strip = np.load(os.path.join(out, 'ute-panorama.npy')).astype('f4')
        mask = np.clip(load_exr(os.path.join(out, 'ute-maske.exr'))[:, :, 0], 0, 1)
    h, w = strip.shape[:2]
    k = float(np.percentile(strip, 99.95)) * 1.05
    enc = ((np.clip(strip, 0, k) / k) ** (1 / GAMMA) * 255 + .5).astype('u1')
    sizes = {}
    for i in range(2):
        path = os.path.join(out, f'ute-panorama-{i}.webp')
        Image.fromarray(enc[:, i * w // 2:(i + 1) * w // 2]).save(path, 'WEBP', quality=90, method=6)
        sizes[os.path.basename(path)] = os.path.getsize(path)
    small = cv2.resize(mask.astype('f4'), (w // 4, h // 4), interpolation=cv2.INTER_AREA)
    path = os.path.join(out, 'ute-vann.webp')
    Image.fromarray((small * 255 + .5).astype('u1')).convert('RGB').save(path, 'WEBP', quality=80, method=6)
    sizes[os.path.basename(path)] = os.path.getsize(path)
    width, lat0, lat1 = SPAN
    meta = {'gamma': GAMMA, 'k': round(k, 4), 'bredde': width, 'ned': lat0, 'opp': lat1, 'px': [w, h], 'lake': LAKE, 'haze': HAZE,
            'eye': list(EYE), 'sol': {'az': SUN_AZ, 'el': SUN_EL}, 'bytes': sizes}
    with open(os.path.join(out, 'ute-panorama.json'), 'w') as f:
        json.dump(meta, f, indent=1)
    return k


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--strip', type=int, default=8192)
    ap.add_argument('--samples', type=int, default=48)
    ap.add_argument('--preview', action='store_true')
    ap.add_argument('--pack', action='store_true')
    ap.add_argument('--res', default='1280x720')
    ap.add_argument('--exposure', type=float, default=.5)
    ap.add_argument('--blend', default='')
    ap.add_argument('--lib', default=L.library())
    a = ap.parse_args(L.argv())
    os.makedirs(a.out, exist_ok=True)
    if a.pack:
        print('pakket, K', pack(a.out))
        return
    sc, water = build(a.lib, stand_in=a.preview)
    if a.preview:
        # Vanlig kamera som i studioet (bred film), for å vurdere landskapet.
        res = tuple(int(v) for v in a.res.split('x'))
        L.camera('Studio', EYE, (EYE[0], 0, 1.0), res=res)
        bpy.context.scene.camera.data.clip_end = 60000.
        L.render(os.path.join(a.out, 'landskap-forhandsvisning.jpg'), samples=a.samples, exposure=a.exposure)
        if a.blend:
            bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend))
        return
    if a.blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend))
    # Steinene nærmest hytta er egen geometri i studioet og skal ikke stå i panoramaet også.
    import mellom
    for o in sc.objects:
        if o.name.startswith('Stein ') and math.hypot(o.location.x - EYE[0], o.location.y - EYE[1]) < mellom.NEAR_STONES:
            o.hide_render = True
    # Hele kula, lav oppløsning. Midten av bildet vender mot +X (three.js: +X).
    cam = pano_camera()
    cam.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
    sc.camera = cam
    full = render_linear(os.path.join(a.out, 'ute-himmel.exr'), (2048, 1024), a.samples)
    import cv2
    cv2.imwrite(os.path.join(a.out, 'ute-himmel.hdr'), np.ascontiguousarray(full[:, :, ::-1], 'f4'))
    # Stripen rundt blikkretningen (+Y i Blender, -z i studioet).
    width, lat0, lat1 = SPAN
    cam.data.longitude_min, cam.data.longitude_max = -width / 2, width / 2
    cam.data.latitude_min, cam.data.latitude_max = lat0, lat1
    cam.rotation_euler = (math.pi / 2, 0, 0)
    h = int(round(a.strip * (lat1 - lat0) / width / 16)) * 16
    strip = render_linear(os.path.join(a.out, 'ute-panorama.exr'), (a.strip, h), a.samples)
    np.save(os.path.join(a.out, 'ute-panorama.npy'), strip.astype('f2'))
    mask = water_mask(os.path.join(a.out, 'ute-maske.exr'), (a.strip, h))
    k = pack(a.out, strip, mask)
    print('ferdig', a.strip, h, 'K', k)


if __name__ == '__main__':
    main()
