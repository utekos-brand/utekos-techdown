"""Mellomgrunnen foran hytta: brygge med båt, grusplass med svart bobil, granskog og steinblokker.
Alt dette står mer enn 15 meter fra kameraet og rendres inn i panoramaet (landskap.py).

Komponenter fra eiers 3D-bibliotek (båt og grantre) brukes bare i rendrede bilder, ikke som modellfiler
i studioet. Mangler biblioteket, bygges enkle erstatninger, så skriptet fortsatt kan kjøres.
"""
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

import hytte_lib as L
import terreng as TG

rad = math.radians


_KW = {'coat': 'Coat Weight', 'transmission': 'Transmission Weight'}


def _mat(name, color, rough=.5, metal=0., **kw):
    return L.plain(name, color, rough, metal, **{_KW.get(k, k): v for k, v in kw.items()})


def _emit(name, color, strength):
    return L.emission(name, color, strength)


# ---------------------------------------------------------------- brygge
def jetty():
    J = TG.JETTY
    a, b = Vector((J['x0'], J['y0'])), Vector((J['x1'], J['y1']))
    d = (b - a)
    length = d.length
    d.normalize()
    n = Vector((-d.y, d.x))
    yaw = math.atan2(d.y, d.x)
    wood = L.wood('Bryggebord', ('#3b3630', '#5b554c', '#7d766a'), plank=(60., .14), rough=.8, grain=1.2, bump=.5, seed=3., bands=.2)
    post = L.wood('Bryggestolpe', ('#221d18', '#3a322a', '#51483c'), plank=(60., .4), rough=.85, grain=.8, bump=.6, seed=9., bands=.2)
    steel = _mat('Bryggebeslag', '#1b1c1e', .45, .9)
    objs = []
    k, pos = 0, 0.
    while pos < length - .1:
        w = .132 + .012 * L.rnd('jb', k)
        c = a + d * (pos + w / 2)
        o = L.box(f'Bryggebord {k}', (w, J['w'] + .05 * (L.rnd('jw', k) - .5), .034), (c.x, c.y, J['z'] + .004 * (L.rnd('jz', k) - .5)), wood, bevel=.004, rot=(0, 0, yaw))
        o['axes'] = 'YXZ'
        objs.append(o)
        pos += w + .008
        k += 1
    for side in (-1, 1):
        c = a + d * (length / 2) + n * side * (J['w'] / 2 - .14)
        objs.append(L.box(f'Bryggebjelke {side}', (length, .07, .17), (c.x, c.y, J['z'] - .105), post, bevel=.006, rot=(0, 0, yaw)))
    k = 0
    for t in np.arange(1.3, length, 2.45):
        for side in (-1, 1):
            c = a + d * float(t) + n * side * (J['w'] / 2 + .03)
            tall = .78 if (side == 1 and 8.5 < t < 14.) else (.06 if k % 3 else .34)
            top = J['z'] + tall
            objs.append(L.cyl(f'Bryggestolpe {k}', .078, top + 5.2, (c.x, c.y, (top - 5.2) / 2), post, seg=14, bevel=.012))
            if tall > .5:
                objs.append(L.cyl(f'Stolpehette {k}', .086, .02, (c.x, c.y, top + .008), steel, seg=14))
            k += 1
        c = a + d * float(t)
        objs.append(L.box(f'Tverrbjelke {k}', (.07, J['w'] + .2, .14), (c.x, c.y, J['z'] - .26), post, bevel=.005, rot=(0, 0, yaw)))
    # Lav bryggelykt ytterst: varmt lys som speiler seg i vannet.
    e = a + d * (length - .35) - n * (J['w'] / 2 - .16)
    objs.append(L.box('Lyktestolpe', (.07, .07, .62), (e.x, e.y, J['z'] + .33), steel, bevel=.006))
    objs.append(L.box('Lyktehus', (.11, .11, .15), (e.x, e.y, J['z'] + .7), _emit('Bryggelykt', '#ffa050', 6.), bevel=.01))
    objs.append(L.box('Lyktetak', (.15, .15, .02), (e.x, e.y, J['z'] + .79), steel, bevel=.004))
    lamp = bpy.data.lights.new('Bryggelys', 'POINT')
    lamp.energy = 34.
    lamp.color = (1., .62, .32)
    lamp.shadow_soft_size = .06
    lo = bpy.data.objects.new('Bryggelys', lamp)
    L.link(lo)
    lo.location = (e.x, e.y, J['z'] + .7)
    # Stige på enden.
    e2 = a + d * (length + .03)
    for side in (-.2, .2):
        c = e2 + n * side
        objs.append(L.cyl(f'Stigevange {side}', .017, 1.6, (c.x, c.y, J['z'] - .35), steel, seg=10))
    for i in range(4):
        objs.append(L.cyl(f'Stigetrinn {i}', .014, .4, (e2.x, e2.y, J['z'] - .12 - i * .27), steel, seg=8, rot=(0, rad(90), yaw + rad(90))))
    return objs


# ---------------------------------------------------------------- båt
def boat(lib):
    B = TG.BOAT
    path = os.path.join(lib, 'Komponenter', '03 Brygge og båt', 'pleasure_boat_01.glb') if lib else ''
    mats = {
        'boat': _mat('Båtskrog', '#e9e6df', .22, coat=.6),
        'seat': L.fabric('Båtseter', '#b9a488', weave=300., rough=.55, sheen=.1, bump=.2),
        'motor': _mat('Påhengsmotor', '#0e0f11', .3, coat=.5),
        'boat_bolts': _mat('Båtbeslag', '#b9bcc0', .3, 1.),
        'support_frame': _mat('Rekke', '#c2c5c8', .22, 1.),
        'steering_wheel': _mat('Ratt', '#101010', .45),
        'wires': _mat('Kabler', '#0c0c0c', .6),
        'wire_holder': _mat('Kabelfeste', '#141414', .5),
        'mirror': _mat('Vindskjerm', '#1a2a30', .04, transmission=.0, coat=.3),
        'fuel_storage': _mat('Tank', '#5b1512', .4),
    }
    if path and os.path.exists(path):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        new = [o for o in bpy.data.objects if o not in before]
        meshes = [o for o in new if o.type == 'MESH']
        stern = 0.
        for o in meshes:
            for i, m in enumerate(o.data.materials):
                key = (m.name.split('.')[0] if m else '')
                o.data.materials[i] = mats.get(key, mats['boat_bolts'])
            if 'motor_mesh' in o.name:
                stern = sum((o.matrix_world @ Vector(c)).y for c in o.bound_box) / 8
        root = bpy.data.objects.new('Båt', None)
        L.link(root)
        for o in new:
            if o.parent is None:
                o.parent = root
        # Baugen ut mot fjorden: motoren (akterenden) inn mot land.
        root.rotation_euler = (0, 0, B['yaw'] + (0 if stern < 0 else math.pi))
        root.location = (B['x'], B['y'], TG.LAKE + .13)
        out = meshes
    else:
        hull = L.stadium('Båtskrog', 4.9, 1.75, .62, (B['x'], B['y'], TG.LAKE + .2), mats['boat'], bevel=.12, rot=(0, 0, B['yaw'] + rad(90)))
        out = [hull]
    # Fortøyninger og fendere.
    J = TG.JETTY
    rope = L.fabric('Tau', '#c9bfa6', weave=1200., rough=.9, bump=.6)
    for k, dy in enumerate((-1.9, 1.7)):
        p0 = Vector((B['x'] - .78, B['y'] + dy, TG.LAKE + .62))
        t = (B['y'] + dy * 1.25 - J['y0']) / (J['y1'] - J['y0'])
        q = Vector((J['x0'] + (J['x1'] - J['x0']) * t + J['w'] / 2 + .03, B['y'] + dy * 1.25, J['z'] + .55))
        mid = (p0 + q) / 2 + Vector((0, 0, -.16))
        out.append(L.tube(f'Fortøyning {k}', [p0, mid, q], .011, rope, seg=8))
    fender = _mat('Fender', '#e4e1d8', .45)
    for k, dy in enumerate((-1.1, .9)):
        out.append(L.cyl(f'Fender {k}', .085, .42, (B['x'] - .95, B['y'] + dy, TG.LAKE + .34), fender, seg=16, bevel=.06))
    return out


# ---------------------------------------------------------------- bobil
def _poly(name, pts, mat, thick=.004):
    """Flat flate fra en mangekant (lokale koordinater), med litt tykkelse."""
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in pts]
    f = bm.faces.new(vs)
    bm.normal_update()
    ex = bmesh.ops.extrude_face_region(bm, geom=[f])
    nrm = f.normal.copy()
    bmesh.ops.translate(bm, vec=nrm * thick, verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return L.obj_from_bm(name, bm, mat)


def van():
    """Svart, høy kassebil innredet som bobil, etter eiers referansebilde: mørke ruter, markise langs
    takkanten og lettmetallfelger. Lokalt: x framover, y mot venstre, z opp, hjulene på z = 0."""
    P = TG.PAD
    LEN, W = 5.93, 2.02
    paint = L.new_mat('Billakk svart')
    g = L.G(paint)
    fl = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=900., Detail=1., Roughness=.5)
    L.principled(g, **{'Base Color': g.mix(g.math('MULTIPLY', fl.outputs[0], .35), (.012, .013, .016, 1), (.035, .037, .045, 1)), 'Metallic': .55, 'Roughness': .24,
                       'Coat Weight': 1., 'Coat Roughness': .05})
    glass = _mat('Bilrute mørk', '#050608', .03, coat=.4)
    plastic = _mat('Bilplast', '#0b0b0c', .62)
    rubber = _mat('Dekk', '#0a0a0a', .82)
    alloy = _mat('Lettmetall', '#c9ccd0', .2, 1.)
    dark = _mat('Felgbunn', '#0a0a0b', .5, .6)
    red = L.new_mat('Baklykt')
    g = L.G(red)
    em = g.n('ShaderNodeEmission', Color=(1., .03, .02, 1), Strength=.35)
    gl = g.n('ShaderNodeBsdfGlossy', Color=(.5, .02, .02, 1), Roughness=.08)
    mx = g.n('ShaderNodeMixShader')
    g.set(mx, 0, .45)
    g.t.links.new(em.outputs[0], mx.inputs[1])
    g.t.links.new(gl.outputs[0], mx.inputs[2])
    g.out(mx)
    red['emit'] = True
    cab = L.new_mat('Bobil varmt vindu')
    g = L.G(cab)
    geo = g.n('ShaderNodeNewGeometry')
    fold = g.n('ShaderNodeTexWave', {'wave_type': 'BANDS', 'bands_direction': 'X'}, Scale=11., Distortion=1.2, Detail=2.)
    g.set(fold, 'Vector', geo.outputs['Position'])
    # Gardin bak tonet glass: dempet, varm glød med folder, og speilingen av himmelen i ruta oppå.
    # (Før lyste hele ruta som en flat, beige plate.)
    edge = g.n('ShaderNodeLayerWeight', Blend=.35)
    em = g.n('ShaderNodeEmission', Color=g.mix(fold.outputs[0], (.55, .16, .04, 1), (.95, .42, .14, 1)),
             Strength=g.math('ADD', .03, g.math('MULTIPLY', g.math('POWER', fold.outputs[0], 2.), .16)))
    gl = g.n('ShaderNodeBsdfGlossy', Color=(.75, .75, .75, 1), Roughness=.03)
    mx = g.n('ShaderNodeMixShader')
    g.set(mx, 0, g.math('ADD', .38, g.math('MULTIPLY', edge.outputs['Facing'], .45)))
    g.t.links.new(em.outputs[0], mx.inputs[1])
    g.t.links.new(gl.outputs[0], mx.inputs[2])
    g.out(mx)
    awn = _mat('Markise', '#2a2c2f', .42, .3)
    plate = _mat('Skiltplate', '#d9d9d4', .5)

    X0 = -LEN / 2
    prof = [(.07, .40), (0., .78), (0., 2.30), (.09, 2.52), (.32, 2.61), (4.05, 2.61), (4.33, 2.50), (5.03, 1.62), (5.72, 1.22), (5.90, 1.02), (5.93, .64), (5.87, .40)]
    bm = bmesh.new()
    vs = [bm.verts.new((x + X0, -W / 2, z)) for x, z in prof]
    f = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, W, 0), verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.07, segments=4, profile=.5, affect='EDGES')
    body = L.obj_from_bm('Bobil karosseri', bm, paint, smooth=True)
    axles = (1.03 + X0, 4.70 + X0)
    for ax in axles:
        for side in (-1, 1):
            cut = L.cyl('kutt', .43, .56, (ax, side * (W / 2 - .12), .36), plastic, seg=40, rot=(rad(90), 0, 0))
            L.boolean_cut(body, cut)
    L.modifier(body, 'WEIGHTED_NORMAL', keep_sharp=True)
    L.apply_mods(body)
    objs = [body]
    side_y = W / 2 + .001

    def side(name, pts, mat, s, thick=.004):
        # s = +1 venstre side, -1 høyre side
        p = [(x + X0, s * side_y, z) for x, z in (pts if s < 0 else pts[::-1])]
        objs.append(_poly(name, p, mat, thick))

    win_front = [(3.62, 1.50), (4.90, 1.50), (4.37, 2.25), (3.62, 2.25)]
    win_mid = [(2.26, 1.50), (3.50, 1.50), (3.50, 2.25), (2.26, 2.25)]
    win_rear = [(.42, 1.50), (2.14, 1.50), (2.14, 2.25), (.42, 2.25)]
    for s in (1, -1):
        side(f'Rute fører {s}', win_front, glass, s)
        side(f'Rute skyvedør {s}', win_mid, cab if s < 0 else glass, s)
        side(f'Rute bak {s}', win_rear, glass, s)
        side(f'Terskellist {s}', [(1.52, .40), (4.2, .40), (4.2, .60), (1.52, .60)], plastic, s, .012)
        side(f'Hjulbue foran {s}', [(4.22, .40), (5.2, .40), (5.2, .62), (4.22, .62)], plastic, s, .008)
        # Dørspalter: skyvedør og førerdør.
        for k, (x, z0, z1) in enumerate(((2.18, .62, 2.36), (3.56, .62, 2.36), (4.98, .66, 1.52))):
            side(f'Spalte {k} {s}', [(x, z0), (x + .007, z0), (x + .007, z1), (x, z1)], plastic, s, .0015)
        side(f'Skinne {s}', [(.36, 1.385), (2.18, 1.385), (2.18, 1.40), (.36, 1.40)], plastic, s, .003)
        side(f'Håndtak {s}', [(3.38, 1.24), (3.52, 1.24), (3.52, 1.275), (3.38, 1.275)], plastic, s, .02)
        objs.append(L.box(f'Speil {s}', (.1, .16, .24), (4.80 + X0, s * (W / 2 + .13), 1.58), plastic, bevel=.03))
    # Bakdører: to ruter, spalte i midten, lykter, støtfanger, skilt og håndtak.
    rear_x = X0 - .001
    for s in (1, -1):
        pts = [(rear_x, s * .07, 1.50), (rear_x, s * .87, 1.50), (rear_x, s * .87, 2.22), (rear_x, s * .07, 2.22)]
        objs.append(_poly(f'Bakrute {s}', pts if s < 0 else pts[::-1], glass))
        objs.append(L.box(f'Baklykt {s}', (.05, .085, .52), (X0 + .012, s * (W / 2 - .07), 1.36), red, bevel=.018))
    objs.append(L.box('Bakspalte', (.004, .008, 1.84), (rear_x, 0, 1.44), plastic))
    objs.append(L.box('Bremselys', (.03, .46, .028), (X0 + .05, 0, 2.47), red, bevel=.008))
    objs.append(L.box('Støtfanger bak', (.16, W - .04, .24), (X0 + .05, 0, .52), plastic, bevel=.045))
    objs.append(L.box('Støtfanger foran', (.2, W - .04, .34), (X0 + LEN - .08, 0, .56), plastic, bevel=.06))
    objs.append(L.box('Skilt', (.008, .52, .112), (X0 - .034, .0, .93), plate, bevel=.002))
    objs.append(L.box('Bakhåndtak', (.03, .2, .035), (X0 - .012, -.12, 1.18), plastic, bevel=.01))
    # Frontrute (synes fra siden) og tak: skinner, takluke, solcellepanel og markise på høyre side.
    n = Vector((.88, 0, .70)).normalized()
    a, b = Vector((4.345 + X0, 0, 2.47)), Vector((5.01 + X0, 0, 1.655))
    pts = [a + Vector((0, -.88, 0)) + n * .004, b + Vector((0, -.9, 0)) + n * .004, b + Vector((0, .9, 0)) + n * .004, a + Vector((0, .88, 0)) + n * .004]
    objs.append(_poly('Frontrute', [tuple(p) for p in pts], glass))
    for s in (1, -1):
        objs.append(L.box(f'Takskinne {s}', (3.3, .035, .03), (1.95 + X0, s * (W / 2 - .2), 2.655), plastic, bevel=.008))
    objs.append(L.box('Takluke', (.7, .5, .07), (1.2 + X0, .1, 2.64), plastic, bevel=.02))
    objs.append(L.box('Solcellepanel', (1.25, .68, .03), (2.75 + X0, 0, 2.66), _mat('Solcelle', '#070b16', .12, .3), bevel=.004))
    objs.append(L.box('Markisekassett', (3.55, .115, .125), (2.05 + X0, -(W / 2 + .035), 2.52), awn, bevel=.022))
    for k in (0, 1):
        objs.append(L.box(f'Markisebrakett {k}', (.06, .08, .1), (.8 + k * 2.5 + X0, -(W / 2 - .01), 2.5), plastic, bevel=.01))
    # Hjul: dekk, felgbunn og fem doble eiker.
    for ax in axles:
        for s in (-1, 1):
            y = s * (W / 2 - .135)
            objs.append(L.cyl(f'Dekk {ax:.1f} {s}', .355, .235, (ax, y, .355), rubber, seg=40, rot=(rad(90), 0, 0), bevel=.045))
            objs.append(L.cyl(f'Felgbunn {ax:.1f} {s}', .232, .2, (ax, y + s * .022, .355), dark, seg=32, rot=(rad(90), 0, 0)))
            objs.append(L.cyl(f'Felgkant {ax:.1f} {s}', .238, .03, (ax, y + s * .112, .355), alloy, seg=40, rot=(rad(90), 0, 0), r2=.226, cap=False))
            objs.append(L.cyl(f'Nav {ax:.1f} {s}', .052, .03, (ax, y + s * .112, .355), alloy, seg=20, rot=(rad(90), 0, 0), bevel=.008))
            for k in range(5):
                for off in (-.115, .115):
                    ang = k * 2 * math.pi / 5 + off
                    c = Vector((ax + math.cos(ang) * .135, y + s * .105, .355 + math.sin(ang) * .135))
                    objs.append(L.box(f'Eike {ax:.1f} {s} {k} {off}', (.185, .016, .026), c, alloy, bevel=.004, rot=(0, -ang, 0)))
    root = bpy.data.objects.new('Bobil', None)
    L.link(root)
    for o in objs:
        o.parent = root
    root.location = (P['x'], P['y'], P['z'] + .012)
    root.rotation_euler = (0, 0, rad(42.))
    # Varmt lys under markisen: en liten lyspøl på grusen ved skyvedøra.
    lamp = bpy.data.lights.new('Markiselys', 'AREA')
    lamp.shape = 'RECTANGLE'
    lamp.size, lamp.size_y = 1.6, .05
    lamp.energy = 12.
    lamp.color = (1., .6, .3)
    lo = bpy.data.objects.new('Markiselys', lamp)
    L.link(lo)
    lo.parent = root
    lo.location = (2.3 + X0, -(W / 2 + .1), 2.44)
    return objs


# ---------------------------------------------------------------- skog og stein
FIRS = [  # x, y, skala, dreining
    (9.3, 15.2, 1.12, 20), (12.8, 11.4, .92, 140), (11.4, 21.5, .78, 260), (14.6, 26.5, 1.05, 80), (17.5, 17., 1.25, 310), (16.2, 8.2, 1.0, 200),
    (21., 24., .95, 30), (24., 13., 1.2, 100), (19.5, 31., .8, 170), (27., 28., 1.1, 240), (30., 19., 1.3, 12), (13.7, 6.3, .62, 77),
    (-9.4, 22.5, 1.05, 60), (-12.6, 17.2, 1.2, 190), (-15.5, 25., .9, 300), (-19., 20., 1.15, 110), (-11., 12.5, .7, 250), (-23., 27.5, 1.0, 40),
    (-17., 9., 1.3, 140), (-26., 15., 1.1, 220), (34., 31., 1.2, 5), (38., 22., 1.0, 95), (-31., 24., 1.25, 160), (-8.6, 28.5, .66, 15),
]


def firs(lib):
    path = os.path.join(lib, 'BlenderKit', 'Fir Tree.blend') if lib else ''
    src = None
    if path and os.path.exists(path):
        with bpy.data.libraries.load(path, link=False) as (a, b):
            b.objects = [n for n in a.objects if n == 'Fir']
        src = b.objects[0] if b.objects else None
    if src is not None:
        me = src.data
        # Fjern bakkeflaten som følger med treet.
        gi = [i for i, m in enumerate(me.materials) if m and m.name.startswith('ground')]
        if gi:
            bm = bmesh.new()
            bm.from_mesh(me)
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in gi], context='FACES')
            bm.to_mesh(me)
            bm.free()
    else:
        green = _mat('Gran enkel', '#0d1a10', .9)
        o = L.cyl('gran', 1.9, 7.6, (0, 0, 4.3), green, seg=9, r2=.05)
        me = o.data
        bpy.data.objects.remove(o)
    out = []
    for k, (x, y, s, yaw) in enumerate(FIRS):
        z = float(TG.height(np.array(x), np.array(y)))
        o = bpy.data.objects.new(f'Gran {k}', me)
        L.link(o)
        o.location = (x, y, z - .12 * s)
        o.scale = (s, s, s * (1.02 + .14 * L.rnd('fh', k)))
        o.rotation_euler = (rad(2.5 * (L.rnd('fa', k) - .5)), rad(2.5 * (L.rnd('fb', k) - .5)), rad(yaw))
        out.append(o)
    return out


# Steiner nærmere enn NEAR_STONES fra kameraets plass er geometri i studioet (ute.py) og holdes utenfor
# panoramaet. Ingen stein eller gran står i overgangen mellom de to (12,8–16,5 m).
NEAR_STONES = 12.8
BOULDERS = [  # x, y, radius, flathet, frø
    (4.6, 5.3, .55, .6, 1), (5.9, 4.1, .3, .7, 2), (6.0, 5.9, .85, .55, 3), (-.6, 12.4, .42, .5, 4), (2.4, 12.4, .7, .5, 5), (8.4, 10.5, 1.1, .6, 6),
    (-3.9, 6.6, .5, .55, 7), (-6.6, 11.2, .9, .5, 8), (4.3, 14.8, .6, .6, 9), (1.4, 16.9, .38, .6, 10), (7.6, 2.2, .46, .65, 11), (10.9, 8.6, .7, .6, 12),
    (2.6, 27.6, .5, .6, 13), (11.9, 30.4, .65, .55, 14), (-2.2, 19.2, .6, .5, 15), (-7.4, 18.3, .8, .55, 16),
]


def boulders(mat):
    out = []
    for x, y, r, flat, seed in BOULDERS:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1.)
        co = np.array([v.co[:] for v in bm.verts])
        nrm = co / np.linalg.norm(co, axis=1)[:, None]
        d = TG.fbm(nrm[:, 0] * 1.4 + seed * 3.1 + nrm[:, 2] * .9, nrm[:, 1] * 1.4 - seed * 1.7 + nrm[:, 2] * .6, 4, 80 + seed) - .5
        e = TG.fbm(nrm[:, 0] * 5. + seed, nrm[:, 1] * 5. + nrm[:, 2] * 4., 3, 90 + seed, ridged=True) - .4
        rr = r * (1 + .55 * d + .1 * e)
        for v, n_, q in zip(bm.verts, nrm, rr):
            v.co = (n_[0] * q * 1.15, n_[1] * q, n_[2] * q * flat)
        o = L.obj_from_bm(f'Stein {seed}', bm, mat, smooth=True)
        # Merket følger med når steinene slås sammen med berget: fjellmaterialet gir steinene lav, ikke sprekker.
        o.data.attributes.new('stein', 'FLOAT', 'POINT').data.foreach_set('value', np.ones(len(o.data.vertices), 'f4'))
        z = float(TG.height(np.array(x), np.array(y)))
        o.location = (x, y, z + r * flat * .22)
        o.rotation_euler = (0, 0, seed * 1.3)
        out.append(o)
    return out


def build(lib, rock):
    """Alt i mellomgrunnen. Returnerer objektene samlet per del."""
    return {'brygge': jetty(), 'båt': boat(lib), 'bobil': van(), 'gran': firs(lib), 'stein': boulders(rock)}
