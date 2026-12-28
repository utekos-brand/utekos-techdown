"""Felles hjelpere for hyttescenen i Blender (bpy som modul, Blender 5.x).

Koordinater: studioets sett bruker x mot høyre, y opp og z mot kameraet. I Blender er
X = x, Y = -z og Z = y. Alle mål er i meter.
"""
import math
import os
import sys
import zlib

import bmesh
import bpy
import numpy as np
from mathutils import Vector


ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))


def argv():
    """Argumentene til skriptet, også når det kjøres i Blender (blender -b -P skript.py -- ...)."""
    return sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]


def library():
    """Mappen som holder eiers 3D-komponenter (Komponenter/ og BlenderKit/). Settes med HYTTE_LIB,
    ellers ~/blender. Mangler den, bygges scenene uten båt og grantrær."""
    return os.environ.get('HYTTE_LIB') or os.path.expanduser('~/blender')


def out_path(name):
    """Standard utfil under build/hytte/ i prosjektet (ikke sporet av Git)."""
    path = os.path.join(ROOT, 'build', 'hytte', name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    return path


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.render.engine = 'CYCLES'
    device(sc)
    return sc


def device(sc):
    """Cycles på CPU, eller på GPU når HYTTE_DEVICE er satt (OPTIX på renderpoden, METAL på Mac).
    Finnes ikke enheten, stopper skriptet: et stille fall til CPU på poden koster leie for ingenting."""
    kind = os.environ.get('HYTTE_DEVICE', '').upper()
    sc.cycles.device = 'CPU'
    if kind in ('', 'CPU'):
        return 'CPU'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = kind
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == kind
    names = [d.name for d in prefs.devices if d.use]
    if not names:
        raise RuntimeError(f'Fant ingen {kind}-enhet for Cycles')
    sc.cycles.device = 'GPU'
    print('DEVICES', bpy.app.version_string, kind, names, flush=True)
    return kind


# ---------------------------------------------------------------- noder
class G:
    """Liten nodebygger: G(mat).n('ShaderNodeTexNoise', Scale=4)."""

    def __init__(self, mat):
        self.t = mat.node_tree
        self.t.nodes.clear()

    def n(self, kind, _p=None, **inputs):
        node = self.t.nodes.new(kind)
        for k, v in (_p or {}).items():
            setattr(node, k, v)
        for k, v in inputs.items():
            self.set(node, k, v)
        return node

    def set(self, node, key, v):
        sock = node.inputs[key] if not isinstance(key, bpy.types.NodeSocket) else key
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        elif isinstance(v, bpy.types.Node):
            self.t.links.new(v.outputs[0], sock)
        else:
            sock.default_value = v

    def math(self, op, a, b=None, clamp=False):
        node = self.n('ShaderNodeMath', {'operation': op, 'use_clamp': clamp})
        self.set(node, 0, a)
        if b is not None:
            self.set(node, 1, b)
        return node.outputs[0]

    def mix(self, fac, a, b, blend='MIX'):
        node = self.n('ShaderNodeMix', {'data_type': 'RGBA', 'blend_type': blend})
        self.set(node, 0, fac)
        self.set(node, 6, a)
        self.set(node, 7, b)
        return node.outputs[2]

    def ramp(self, fac, stops, interp='LINEAR'):
        node = self.n('ShaderNodeValToRGB')
        cr = node.color_ramp
        cr.interpolation = interp
        while len(cr.elements) < len(stops):
            cr.elements.new(.5)
        for e, (pos, col) in zip(cr.elements, stops):
            e.position = pos
            e.color = col if len(col) == 4 else (*col, 1)
        self.set(node, 0, fac)
        return node.outputs[0]

    def xyz(self, vec):
        node = self.n('ShaderNodeSeparateXYZ')
        self.set(node, 0, vec)
        return node.outputs

    def vec(self, x, y, z):
        node = self.n('ShaderNodeCombineXYZ')
        for i, v in enumerate((x, y, z)):
            self.set(node, i, v)
        return node.outputs[0]

    def coords(self):
        """Fastfrosne lokalkoordinater (se freeze): a langs fibrene, b på tvers, c i dybden."""
        return self.n('ShaderNodeAttribute', {'attribute_name': 'pref'}).outputs['Vector']

    def out(self, bsdf):
        o = self.n('ShaderNodeOutputMaterial')
        self.t.links.new(bsdf.outputs[0], o.inputs[0])
        return o


def srgb(hexcol):
    h = hexcol.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return (*lin, 1)


def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m


def principled(g, **kw):
    b = g.n('ShaderNodeBsdfPrincipled')
    for k, v in kw.items():
        g.set(b, k, v)
    g.out(b)
    return b


def plain(name, color, rough=.6, metal=0, **kw):
    m = new_mat(name)
    g = G(m)
    principled(g, **{'Base Color': srgb(color) if isinstance(color, str) else color,
                     'Roughness': rough, 'Metallic': metal, **kw})
    return m


def emission(name, color, strength):
    m = new_mat(name)
    g = G(m)
    e = g.n('ShaderNodeEmission', Color=srgb(color), Strength=strength)
    g.out(e)
    m['emit'] = True
    return m


def wood(name, tones, plank=None, rough=.45, grain=1.0, bump=.25, seed=0., coat=0., bands=.3, vary=0.):
    """Treverk i objektkoordinater. tones = (mørk, mellom, lys) hex. plank = (lengde, bredde)
    gir bord med fuger og egen tone og åretegning per bord."""
    m = new_mat(name)
    g = G(m)
    a, b, c = g.xyz(g.coords())   # a langs fibrene
    rnd = 0.
    gap = None
    if plank:
        br = g.n('ShaderNodeTexBrick', {'offset': .37, 'offset_frequency': 2, 'squash': 1.},
                 Color1=(0, 0, 0, 1), Color2=(1, 1, 1, 1), Mortar=(0, 0, 0, 1), Scale=1., Bias=0.,
                 **{'Mortar Size': .003, 'Mortar Smooth': .25, 'Brick Width': plank[0], 'Row Height': plank[1]})
        g.set(br, 'Vector', g.vec(a, b, 0.))
        rnd = br.outputs['Color']
        gap = br.outputs['Fac']
    r1 = g.math('MULTIPLY', rnd, 53.7) if plank else seed
    # Åretegning: tette, nesten rette årer langs fibrene, med slake buer der bordet er flaskskåret.
    warp = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=2., Roughness=.5)
    g.set(warp, 'Vector', g.vec(g.math('MULTIPLY', a, .55), g.math('ADD', g.math('MULTIPLY', b, 3.), r1), g.math('ADD', g.math('MULTIPLY', c, 3.), r1)))
    wv = g.n('ShaderNodeTexWave', {'wave_type': 'BANDS', 'bands_direction': 'X', 'wave_profile': 'SAW'},
             Scale=42. * grain, Distortion=0., Detail=1.5, **{'Detail Scale': 2., 'Detail Roughness': .55})
    bx = g.math('ADD', g.math('ADD', b, r1), g.math('MULTIPLY', g.math('SUBTRACT', warp.outputs[0], .5), .085))
    g.set(wv, 'Vector', g.vec(bx, g.math('MULTIPLY', a, .012), g.math('MULTIPLY', c, .7)))
    streak = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=5., Roughness=.62)
    g.set(streak, 'Vector', g.vec(g.math('MULTIPLY', a, .9), g.math('ADD', g.math('MULTIPLY', b, 85.), r1), g.math('MULTIPLY', c, 85.)))
    cloud = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=2., Roughness=.5)
    g.set(cloud, 'Vector', g.vec(g.math('MULTIPLY', a, .7), g.math('ADD', g.math('MULTIPLY', b, 6.), r1), g.math('MULTIPLY', c, 6.)))
    pores = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=1., Roughness=.5)
    g.set(pores, 'Vector', g.vec(g.math('MULTIPLY', a, 30.), g.math('MULTIPLY', b, 1100.), g.math('MULTIPLY', c, 1100.)))
    f = g.math('ADD', g.math('ADD', g.math('MULTIPLY', wv.outputs[0], bands), g.math('MULTIPLY', streak.outputs[0], .45)), g.math('MULTIPLY', cloud.outputs[0], .55 - bands))
    col = g.ramp(f, [(.26, srgb(tones[0])), (.5, srgb(tones[1])), (.76, srgb(tones[2]))])
    pore = g.ramp(pores.outputs[0], [(.3, (.62, .62, .62)), (.42, (1, 1, 1))])
    col = g.mix(1., col, pore, 'MULTIPLY')
    if vary:
        # Egen tone per bord (objekt), se freeze().
        tone = g.n('ShaderNodeAttribute', {'attribute_name': 'tone'}).outputs['Fac']
        col = g.mix(1., col, g.ramp(tone, [(0, (1 - vary,) * 3), (.55, (1., 1., 1.)), (1, (1 + vary * .7, 1 + vary * .62, 1 + vary * .5))]), 'MULTIPLY')
    if plank:
        tint = g.ramp(g.math('FRACT', g.math('MULTIPLY', rnd, 7.31)), [(0, (.74, .72, .70)), (.5, (1, .99, .98)), (1, (1.16, 1.1, 1.02))])
        col = g.mix(1., col, tint, 'MULTIPLY')
        col = g.mix(gap, col, (.035, .028, .022, 1))
    height = g.math('ADD', g.math('MULTIPLY', f, .25), g.math('MULTIPLY', pores.outputs[0], .12))
    if plank:
        height = g.math('SUBTRACT', height, g.math('MULTIPLY', gap, 2.5))
    bp = g.n('ShaderNodeBump', Strength=bump, Distance=.004)
    g.set(bp, 'Height', height)
    rg = g.math('ADD', rough, g.math('MULTIPLY', g.math('SUBTRACT', f, .5), .12))
    principled(g, **{'Base Color': col, 'Roughness': rg, 'Normal': bp.outputs[0], 'Coat Weight': coat, 'Coat Roughness': .15})
    return m


def fabric(name, color, weave=900., nub=.0, rough=.95, sheen=.3, bump=.5, mottle=.12):
    """Vevd stoff: fin vev som bump, lett fargevariasjon. nub > 0 gir bouclé/ull-nupper."""
    m = new_mat(name)
    g = G(m)
    co = g.coords()
    n1 = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=6., Detail=3., Roughness=.6, Vector=co)
    fine = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=weave, Detail=1., Roughness=.5, Vector=co)
    base = srgb(color)
    dark = tuple(c * (1 - mottle * 2.2) for c in base[:3]) + (1,)
    lite = tuple(min(1, c * (1 + mottle)) for c in base[:3]) + (1,)
    col = g.ramp(n1.outputs[0], [(.3, dark), (.7, lite)])
    col = g.mix(.35, col, g.ramp(fine.outputs[0], [(.3, dark), (.7, lite)]))
    h = fine.outputs[0]
    if nub:
        vor = g.n('ShaderNodeTexVoronoi', {'feature': 'F1'}, Scale=nub, Randomness=1., Vector=co)
        h = g.math('SUBTRACT', g.math('MULTIPLY', h, .4), vor.outputs['Distance'])
        col = g.mix(.45, col, g.ramp(vor.outputs['Distance'], [(0., lite), (.6, dark)]))
    bp = g.n('ShaderNodeBump', Strength=bump, Distance=.003 if not nub else .006)
    g.set(bp, 'Height', h)
    principled(g, **{'Base Color': col, 'Roughness': rough, 'Normal': bp.outputs[0],
                     'Sheen Weight': sheen, 'Sheen Roughness': .5})
    return m


def substance_dir():
    """Mappen med teksturkart rendret fra Adobe Substance 3D Designer (sbsrender), én undermappe per
    materiale med basecolor.png, roughness.png og normal.png. Settes med HYTTE_SUBSTANCE. Kartene
    sjekkes ikke inn; uten dem brukes de prosedyrale materialene."""
    return os.environ.get('HYTTE_SUBSTANCE', '')


def substance(name, kart, scale, fallback, tint=None, rough=1., normal=.6):
    """Materiale fra Substance-kart i boksprojeksjon på de fastfrosne koordinatene (pref, meter).
    scale = antall gjentak per meter. tint ganger grunnfargen. Mangler kartene, kalles fallback()."""
    d = os.path.join(substance_dir(), kart) if substance_dir() else ''
    if not d or not os.path.exists(os.path.join(d, 'basecolor.png')):
        return fallback()
    m = new_mat(name)
    g = G(m)
    co = g.n('ShaderNodeVectorMath', {'operation': 'SCALE'})
    g.set(co, 0, g.coords())
    co.inputs['Scale'].default_value = scale

    def tex(fn, data):
        img = bpy.data.images.load(os.path.join(d, fn), check_existing=True)
        if data:
            img.colorspace_settings.name = 'Non-Color'
        t = g.n('ShaderNodeTexImage', {'image': img, 'projection': 'BOX', 'projection_blend': .25})
        g.set(t, 'Vector', co.outputs[0])
        return t.outputs['Color']

    col = tex('basecolor.png', False)
    if tint:
        col = g.mix(1., col, srgb(tint), blend='MULTIPLY')
    r = g.math('MULTIPLY', tex('roughness.png', True), rough, clamp=True)
    nm = g.n('ShaderNodeNormalMap', Strength=normal)
    g.set(nm, 'Color', tex('normal.png', True))
    principled(g, **{'Base Color': col, 'Roughness': r, 'Normal': nm.outputs[0],
                     'Sheen Weight': .3, 'Sheen Roughness': .5})
    return m


def stone(name, color, vein='#ffffff', rough=.5, scale=3., veins=.25, speck=.2, bump=.15):
    m = new_mat(name)
    g = G(m)
    co = g.coords()
    n = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=scale, Detail=6., Roughness=.62, Distortion=.6, Vector=co)
    v = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=scale * .7, Detail=8., Roughness=.7, Distortion=2.2, Vector=co)
    sp = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=420., Detail=2., Roughness=.6, Vector=co)
    base = srgb(color)
    dark = tuple(c * .72 for c in base[:3]) + (1,)
    col = g.ramp(n.outputs[0], [(.3, dark), (.72, base)])
    vm = g.ramp(v.outputs[0], [(.47, (0, 0, 0)), (.5, (1, 1, 1)), (.53, (0, 0, 0))])
    col = g.mix(g.math('MULTIPLY', vm, veins), col, srgb(vein))
    col = g.mix(speck, col, g.ramp(sp.outputs[0], [(.35, dark), (.65, base)]))
    bp = g.n('ShaderNodeBump', Strength=bump, Distance=.002)
    g.set(bp, 'Height', g.math('ADD', n.outputs[0], g.math('MULTIPLY', sp.outputs[0], .3)))
    principled(g, **{'Base Color': col, 'Roughness': rough, 'Normal': bp.outputs[0]})
    return m


def plaster(name, color, rough=.9, bump=.25):
    m = new_mat(name)
    g = G(m)
    co = g.coords()
    n = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=2.2, Detail=5., Roughness=.6, Vector=co)
    f = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=60., Detail=3., Roughness=.6, Vector=co)
    base = srgb(color)
    col = g.ramp(n.outputs[0], [(.3, tuple(c * .9 for c in base[:3]) + (1,)), (.7, base)])
    bp = g.n('ShaderNodeBump', Strength=bump, Distance=.002)
    g.set(bp, 'Height', g.math('ADD', n.outputs[0], g.math('MULTIPLY', f.outputs[0], .25)))
    principled(g, **{'Base Color': col, 'Roughness': rough, 'Normal': bp.outputs[0]})
    return m


# ---------------------------------------------------------------- geometri
def link(ob, coll=None):
    (coll or bpy.context.scene.collection).objects.link(ob)
    return ob


def obj_from_bm(name, bm, mat=None, smooth=False, coll=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    link(ob, coll)
    if mat:
        me.materials.append(mat)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return ob


def box(name, size, loc, mat=None, bevel=0., seg=2, rot=(0, 0, 0), coll=None, smooth=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, profile=.5, affect='EDGES')
    ob = obj_from_bm(name, bm, mat, smooth=bool(bevel) if smooth is None else smooth, coll=coll)
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def plane(name, sx, sy, loc, mat=None, rot=(0, 0, 0), coll=None):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=.5)
    bmesh.ops.scale(bm, vec=(sx, sy, 1), verts=bm.verts)
    ob = obj_from_bm(name, bm, mat, coll=coll)
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def cyl(name, r, h, loc, mat=None, seg=32, r2=None, rot=(0, 0, 0), bevel=0., coll=None, cap=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if bevel:
        edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=3, profile=.5, affect='EDGES')
    ob = obj_from_bm(name, bm, mat, smooth=True, coll=coll)
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def lathe(name, profile, loc, mat=None, seg=48, coll=None, rot=(0, 0, 0)):
    """Dreid form: profile = [(radius, høyde), ...] nedenfra og opp."""
    bm = bmesh.new()
    rings = []
    for r, h in profile:
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), h)) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    if profile[0][0] > 1e-5:
        bm.faces.new(list(reversed(rings[0])))
    if profile[-1][0] > 1e-5:
        bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    ob = obj_from_bm(name, bm, mat, smooth=True, coll=coll)
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def modifier(ob, kind, **kw):
    md = ob.modifiers.new(kind.lower(), kind)
    for k, v in kw.items():
        setattr(md, k, v)
    return md


def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)
    return ob


def cushion(name, size, loc, mat, crown=.035, soft=.05, rot=(0, 0, 0), seed=0, wrinkle=.004, coll=None, taper=0.):
    """Løs pute: avrundet kasse med krone på flatene, myke kanter og svake folder."""
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=7, use_grid_fill=True)
    for v in bm.verts:
        u, w, t = v.co.x / (sx / 2), v.co.y / (sy / 2), v.co.z / (sz / 2)
        # Kronen: flatene buler ut, mest på midten.
        k = (1 - u * u) * (1 - w * w)
        v.co.z += math.copysign(crown * k, t) if abs(t) > .98 else 0
        e = (1 - u * u) * (1 - t * t) * crown * .45
        v.co.y += math.copysign(e, w) if abs(w) > .98 else 0
        e = (1 - w * w) * (1 - t * t) * crown * .45
        v.co.x += math.copysign(e, u) if abs(u) > .98 else 0
        if taper:
            v.co.z *= 1 - taper * (w * .5 + .5)
    ob = obj_from_bm(name, bm, mat, smooth=True, coll=coll)
    modifier(ob, 'BEVEL', width=soft, segments=4, limit_method='ANGLE', angle_limit=math.radians(50))
    modifier(ob, 'SUBSURF', levels=1, render_levels=1)
    if wrinkle:
        tex = bpy.data.textures.new(name + '-fold', 'CLOUDS')
        tex.noise_scale = .12
        tex.noise_depth = 2
        md = modifier(ob, 'DISPLACE', strength=wrinkle * 4, mid_level=.5)
        md.texture = tex
        md.texture_coords = 'GLOBAL'
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def join(objs, name=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    if name:
        ob.name = name
    return ob


def S(x, y, z):
    """Sett-koordinater (x, y opp, z mot kamera) til Blender."""
    return Vector((x, -z, y))


def camera(name, eye, target, fov_v=29., res=(1920, 1080)):
    cam = bpy.data.cameras.new(name)
    cam.sensor_fit = 'VERTICAL'
    cam.angle_y = math.radians(fov_v)
    cam.clip_start = .05
    cam.clip_end = 2000
    ob = bpy.data.objects.new(name, cam)
    link(ob)
    ob.location = eye
    d = (Vector(target) - Vector(eye)).normalized()
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc = bpy.context.scene
    sc.camera = ob
    sc.render.resolution_x, sc.render.resolution_y = res
    return ob


def render(path, samples=48, res=None, exposure=0.):
    sc = bpy.context.scene
    if res:
        sc.render.resolution_x, sc.render.resolution_y = res
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.exposure = exposure
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.image_settings.quality = 90
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- frys og flere former


def rnd(key, k=0):
    """Fast tilfeldig tall 0..1 fra en nøkkel."""
    return (zlib.crc32(f'{key}/{k}'.encode()) % 100003) / 100003.


def freeze(ob, axes=None):
    """Bruker modifikatorene og lagrer lokalkoordinatene i «pref»: a langs fibrene, b på tvers,
    c i dybden. Uten axes (f.eks. 'ZYX') velges aksene etter størrelse, lengst først. Etterpå kan
    objektet flyttes, roteres og slås sammen med andre uten at materialet endrer seg."""
    if ob.type != 'MESH':
        return ob
    if ob.modifiers:
        apply_mods(ob)
    me = ob.data
    n = len(me.vertices)
    co = np.empty(n * 3, 'f')
    me.vertices.foreach_get('co', co)
    co = co.reshape(n, 3)
    ax = axes or ob.get('axes')
    order = ['XYZ'.index(c) for c in ax] if ax else list(np.argsort(-(co.max(0) - co.min(0))))
    pref = co[:, order] + np.array([rnd(ob.name, 1), rnd(ob.name, 2), rnd(ob.name, 3)], 'f') * 7.
    attr = me.attributes.get('pref') or me.attributes.new('pref', 'FLOAT_VECTOR', 'POINT')
    attr.data.foreach_set('vector', pref.astype('f').ravel())
    # «tone»: ett tilfeldig tall per objekt, så hvert bord kan få sin egen farge etter sammenslåing.
    tone = me.attributes.get('tone') or me.attributes.new('tone', 'FLOAT', 'POINT')
    tone.data.foreach_set('value', np.full(n, rnd(ob.name, 4), 'f'))
    return ob


def freeze_all():
    for ob in list(bpy.context.scene.objects):
        if ob.type == 'MESH' and 'pref' not in ob.data.attributes:
            freeze(ob)


def stadium(name, length, width, thick, loc, mat, bevel=.008, seg=20, rot=(0, 0, 0), coll=None, ends=(True, True)):
    """Plate med halvrunde ender (samme rundingsmotiv som benken ute). Lengde langs X."""
    r = width / 2
    pts = []
    for k in range(seg + 1):
        a = -math.pi / 2 + math.pi * k / seg
        pts.append((length / 2 - r + r * math.cos(a), r * math.sin(a)) if ends[0] else None)
    if not ends[0]:
        pts = [(length / 2, -r), (length / 2, r)]
    left = []
    for k in range(seg + 1):
        a = math.pi / 2 + math.pi * k / seg
        left.append((-length / 2 + r + r * math.cos(a), r * math.sin(a)))
    if not ends[1]:
        left = [(-length / 2, r), (-length / 2, -r)]
    pts += left
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, -thick / 2)) for x, y in pts]
    f = bm.faces.new(vs)
    res = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in res['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, thick))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=3, profile=.5, affect='EDGES')
    ob = obj_from_bm(name, bm, mat, smooth=True, coll=coll)
    modifier(ob, 'EDGE_SPLIT', split_angle=math.radians(40))
    ob.location = loc
    ob.rotation_euler = rot
    ob['axes'] = 'XYZ'
    return ob


def pillow(name, w, h, t, loc, mat, rot=(0, 0, 0), seg=12, coll=None, pinch=.07):
    """Pyntepute: to flater sydd sammen i kanten, fyldig på midten, med hjørner som stikker ut."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=seg, use_grid_fill=True)
    for v in bm.verts:
        u, q, s = v.co.x, v.co.y, v.co.z
        f = max(0., (1 - u ** 4) * (1 - q ** 4)) ** .55
        v.co.x = u * w / 2 * (1 - pinch * (1 - q * q))
        v.co.y = q * h / 2 * (1 - pinch * (1 - u * u))
        v.co.z = math.copysign(t / 2 * f, s) if abs(s) > 1e-6 else 0
        if abs(abs(u) - 1) < 1e-6 or abs(abs(q) - 1) < 1e-6:
            v.co.z = 0
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    ob = obj_from_bm(name, bm, mat, smooth=True, coll=coll)
    tex = bpy.data.textures.new(name + '-fold', 'CLOUDS')
    tex.noise_scale = .16
    md = modifier(ob, 'DISPLACE', strength=.02, mid_level=.5)
    md.texture = tex
    md.texture_coords = 'LOCAL'
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def tube(name, pts, r, mat, seg=12, coll=None, nurbs=True, cyclic=False):
    """Rør langs en bane (liste av punkter)."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    sp = cu.splines.new('NURBS' if nurbs else 'POLY')
    sp.points.add(len(pts) - 1)
    for p, co in zip(sp.points, pts):
        p.co = (*co, 1)
    if nurbs:
        sp.use_endpoint_u = not cyclic
        sp.order_u = min(4, len(pts))
    sp.use_cyclic_u = cyclic
    cu.bevel_depth = r
    cu.bevel_resolution = max(1, seg // 4)
    cu.resolution_u = 10
    cu.use_fill_caps = True
    tmp = bpy.data.objects.new(name + '-kurve', cu)
    link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(cu)
    ob = bpy.data.objects.new(name, me)
    link(ob, coll)
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    return ob


def curtain(name, x0, x1, y, z0, z1, mat, folds=7, amp=.05, seed=0, coll=None):
    """Lett lingardin: stående folder som blir litt dypere nedover."""
    nx, nz = folds * 14, 12
    bm = bmesh.new()
    rows = []
    for i in range(nx + 1):
        u = i / nx
        ph = 2 * math.pi * folds * u + 1.3 * math.sin(5.1 * u + seed) + seed
        col = []
        for k in range(nz + 1):
            w = k / nz
            a = amp * (.55 + .45 * (1 - w)) * (1 + .35 * math.sin(3.3 * u + seed * 2.1))
            col.append(bm.verts.new((x0 + (x1 - x0) * u + .25 * a * math.cos(ph), y + a * math.sin(ph) + .006 * math.sin(9 * w + ph), z0 + (z1 - z0) * w)))
        rows.append(col)
    for a, b in zip(rows, rows[1:]):
        for k in range(nz):
            bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
    ob = obj_from_bm(name, bm, mat, smooth=True, coll=coll)
    ob['axes'] = 'ZXY'
    return ob


def split_log(name, r, length, loc, bark, core, kind=0, spin=0., rot=(0, 0, 0), coll=None, seg=14):
    """Bjørkekubbe langs lokal X. kind 0 = rund, 1 = halv, 2 = kvart/tredjedel. Bark på rundingen,
    lyst ved i kløyvflater og ender."""
    span = (2 * math.pi, math.pi, math.pi * .6)[kind]
    n = seg if kind == 0 else max(5, int(seg * span / (2 * math.pi)) + 1)
    ring = []
    for k in range(n + (0 if kind == 0 else 1)):
        a = spin + span * k / n
        rr = r * (1 + .07 * math.sin(3 * a + rnd(name, 5) * 6) + .04 * (rnd(name, 20 + k) - .5))
        ring.append((rr * math.cos(a), rr * math.sin(a)))
    if kind:
        ring.append((r * .04 * math.cos(spin + span / 2), r * .04 * math.sin(spin + span / 2)))
    bm = bmesh.new()
    a = [bm.verts.new((-length / 2 + .012 * (rnd(name, 40 + i) - .5), y, z)) for i, (y, z) in enumerate(ring)]
    b = [bm.verts.new((length / 2 + .012 * (rnd(name, 60 + i) - .5), y, z)) for i, (y, z) in enumerate(ring)]
    m = len(ring)
    nb = n if kind == 0 else n          # antall barkflater
    for k in range(m):
        f = bm.faces.new((a[k], a[(k + 1) % m], b[(k + 1) % m], b[k]))
        f.material_index = 0 if k < nb else 1
        f.smooth = k < nb
    caps = []
    for cap in (list(reversed(a)), b):
        f = bm.faces.new(cap)
        f.material_index = 1
        caps.append(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.select = f in caps
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    # Til endeveden (birch_core): lokale koordinater rundt kubbens akse, radius og hvilke flater som er ender.
    nv = len(me.vertices)
    co = np.empty(nv * 3, 'f')
    me.vertices.foreach_get('co', co)
    me.attributes.new('ring', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', co)
    me.attributes.new('logr', 'FLOAT', 'POINT').data.foreach_set('value', np.full(nv, r, 'f'))
    sel = np.zeros(len(me.polygons), bool)
    me.polygons.foreach_get('select', sel)
    me.attributes.new('ende', 'FLOAT', 'FACE').data.foreach_set('value', sel.astype('f'))
    me.materials.append(bark)
    me.materials.append(core)
    ob = bpy.data.objects.new(name, me)
    link(ob, coll)
    ob.location = loc
    ob.rotation_euler = rot
    ob['axes'] = 'XYZ'
    return ob


def boolean_cut(ob, cutter, op='DIFFERENCE'):
    md = ob.modifiers.new('bool', 'BOOLEAN')
    md.operation = op
    md.object = cutter
    md.solver = 'EXACT'
    apply_mods(ob)
    bpy.data.objects.remove(cutter)
    return ob


def birch_bark(name):
    m = new_mat(name)
    g = G(m)
    a, b, c = g.xyz(g.coords())
    ang = g.math('ARCTAN2', c, b)
    dash = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=2., Roughness=.6)
    g.set(dash, 'Vector', g.vec(g.math('MULTIPLY', a, 70.), g.math('MULTIPLY', ang, 1.6), 0.))
    blot = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=3., Roughness=.65)
    g.set(blot, 'Vector', g.vec(g.math('MULTIPLY', a, 9.), g.math('MULTIPLY', ang, 2.2), 3.))
    col = g.ramp(dash.outputs[0], [(.30, (.02, .018, .015)), (.42, (.78, .76, .70))])
    col = g.mix(g.ramp(blot.outputs[0], [(.60, (0, 0, 0)), (.72, (1, 1, 1))]), col, (.09, .07, .055, 1))
    warm = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=3., Detail=2., Roughness=.5, Vector=g.coords())
    col = g.mix(g.math('MULTIPLY', warm.outputs[0], .35), col, (.80, .66, .50, 1), 'MULTIPLY')
    bp = g.n('ShaderNodeBump', Strength=.5, Distance=.003)
    g.set(bp, 'Height', dash.outputs[0])
    principled(g, **{'Base Color': col, 'Roughness': .75, 'Normal': bp.outputs[0]})
    return m


def birch_core(name):
    """Kløyvd bjørk og endeved: kremgul med årringer rundt lengdeaksen. Endene får tørkesprekker,
    mørkere kant mot barken, grålig forvitring og noen kubber en brunlig kjerne; hver kubbe sin tone
    («tone» fra freeze). Koordinater rundt aksen, radius og endeflater kommer fra split_log."""
    m = new_mat(name)
    g = G(m)
    a, b, c = g.xyz(g.n('ShaderNodeAttribute', {'attribute_name': 'ring'}).outputs['Vector'])
    rad = g.math('SQRT', g.math('ADD', g.math('MULTIPLY', b, b), g.math('MULTIPLY', c, c)))
    r = g.n('ShaderNodeAttribute', {'attribute_name': 'logr'}).outputs['Fac']
    rn = g.math('DIVIDE', rad, g.math('MAXIMUM', r, .01))
    rand = g.n('ShaderNodeAttribute', {'attribute_name': 'tone'}).outputs['Fac']
    n = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=1., Detail=3., Roughness=.6)
    g.set(n, 'Vector', g.vec(g.math('MULTIPLY', a, 2.), g.math('MULTIPLY', b, 30.), g.math('MULTIPLY', c, 30.)))
    dn = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=2.2, Detail=2., Roughness=.5)
    g.set(dn, 'Vector', g.vec(g.math('MULTIPLY', b, 14.), g.math('MULTIPLY', c, 14.), g.math('MULTIPLY', rand, 9.)))
    rings = g.math('SINE', g.math('ADD', g.math('MULTIPLY', rad, 360.), g.math('MULTIPLY', dn.outputs[0], 14.)))
    f = g.math('ADD', g.math('MULTIPLY', rings, .055), n.outputs[0])
    col = g.ramp(f, [(.25, srgb('#a9824f')), (.55, srgb('#cfae7c')), (.85, srgb('#e3cb9f'))])
    # Brunlig falsk kjerne i omtrent hver tredje kubbe.
    heart = g.math('MULTIPLY', g.math('LESS_THAN', rand, .33), g.math('SUBTRACT', 1., g.math('POWER', g.math('MINIMUM', g.math('DIVIDE', rn, .45), 1.), 3.)))
    col = g.mix(g.math('MULTIPLY', heart, .7), col, srgb('#7a5236'), 'MULTIPLY')
    # Mørk kant innerst mot barken (kambium) og grå forvitring i flekker.
    rim = g.math('POWER', g.math('MINIMUM', g.math('MAXIMUM', g.math('DIVIDE', g.math('SUBTRACT', rn, .86), .14), 0.), 1.), 1.5)
    col = g.mix(g.math('MULTIPLY', rim, .75), col, srgb('#5a4330'))
    wn = g.n('ShaderNodeTexNoise', {'noise_dimensions': '3D'}, Scale=18., Detail=3., Roughness=.55, Vector=g.coords())
    weather = g.math('MULTIPLY', g.math('MAXIMUM', g.math('SUBTRACT', wn.outputs[0], .5), 0.), g.math('MULTIPLY', rand, 3.2))
    col = g.mix(g.math('MINIMUM', weather, .6), col, srgb('#8f8a80'))
    # Tørkesprekker fra midten og ut, bare på endeflatene (normalen langs fibrene).
    cap = g.n('ShaderNodeAttribute', {'attribute_name': 'ende'}).outputs['Fac']
    ang = g.math('ARCTAN2', c, b)
    wob = g.n('ShaderNodeTexNoise', {'noise_dimensions': '1D'}, Scale=3., Detail=2.)
    g.set(wob, 'W', g.math('MULTIPLY', rn, 3.))
    count = g.math('ADD', 2., g.math('FLOOR', g.math('MULTIPLY', rand, 4.)))
    s_ = g.math('ABSOLUTE', g.math('SINE', g.math('ADD', g.math('MULTIPLY', ang, count), g.math('ADD', g.math('MULTIPLY', wob.outputs[0], 1.4), g.math('MULTIPLY', rand, 40.)))))
    width = g.math('MULTIPLY', .05, g.math('SUBTRACT', 1., g.math('MULTIPLY', rn, .4)))
    crack = g.math('MULTIPLY', g.math('MULTIPLY', g.math('LESS_THAN', s_, width), cap), g.math('GREATER_THAN', rn, .12))
    col = g.mix(crack, col, srgb('#2c2016'))
    # Egen tone per kubbe.
    tone = g.math('ADD', .74, g.math('MULTIPLY', rand, .34))
    col = g.mix(1., col, g.vec(tone, tone, tone), 'MULTIPLY')
    bp = g.n('ShaderNodeBump', Strength=.45, Distance=.003)
    g.set(bp, 'Height', g.math('SUBTRACT', f, g.math('MULTIPLY', crack, 1.5)))
    principled(g, **{'Base Color': col, 'Roughness': .78, 'Normal': bp.outputs[0]})
    return m


def cloth_drape(name, size, loc, mat, colliders, rot=(0, 0, 0), seg=.018, frames=70, thick=.012,
                mass=.35, stiff=12., bend=.9, pin=None, coll=None, wobble=0., shape=None, friction=5.):
    """Stoff lagt med Blenders stoffsimulering: et rektangel (size = bredde x lengde) slippes fra loc
    og faller over colliders til det ligger i ro. Resultatet fryses til vanlig geometri med tykkelse.
    pin(x, y) -> True holder et punkt fast (lokale koordinater i rektangelet).
    shape(x, y) -> (x, y, z) gir stoffet en startform (f.eks. allerede lagt over en stolrygg), så
    simuleringen bare legger det til ro med naturlige folder."""
    w, h = size
    nx, ny = max(2, round(w / seg)), max(2, round(h / seg))
    bm = bmesh.new()
    rows = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            x, y = -w / 2 + w * i / nx, -h / 2 + h * j / ny
            z = wobble * math.sin(9.1 * x + 3.7 * y) * math.sin(5.3 * y)
            row.append(bm.verts.new(shape(x, y) if shape else (x, y, z)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(nx):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    grid = [(-w / 2 + w * (k % (nx + 1)) / nx, -h / 2 + h * (k // (nx + 1)) / ny) for k in range(len(bm.verts))]
    ob = obj_from_bm(name, bm, mat, smooth=True, coll=coll)
    ob.location = loc
    ob.rotation_euler = rot
    if pin:
        vg = ob.vertex_groups.new(name='fest')
        vg.add([i for i, v in enumerate(ob.data.vertices) if pin(*grid[i])], 1., 'REPLACE')
    sc = bpy.context.scene
    added = []
    for c in colliders:
        if c.type != 'MESH':
            continue
        md = c.modifiers.new('kollisjon', 'COLLISION')
        c.collision.thickness_outer = .004
        c.collision.cloth_friction = max(8., friction)
        added.append((c, md))
    cl = ob.modifiers.new('stoff', 'CLOTH')
    st = cl.settings
    st.quality = 12
    st.mass = mass
    st.tension_stiffness = st.compression_stiffness = stiff
    st.shear_stiffness = stiff * .6
    st.bending_stiffness = bend
    st.air_damping = 2.
    if pin:
        st.vertex_group_mass = 'fest'
    cs = cl.collision_settings
    cs.use_collision = True
    cs.friction = friction
    cs.distance_min = .004
    cs.use_self_collision = True
    cs.self_distance_min = .004
    cs.collision_quality = 6
    cl.point_cache.frame_start = 1
    cl.point_cache.frame_end = frames
    sc.frame_start, sc.frame_end = 1, frames
    bpy.context.view_layer.update()
    bpy.context.evaluated_depsgraph_get().update()
    for f in range(1, frames + 1):
        sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)
    ob.vertex_groups.clear()
    for c, md in added:
        c.modifiers.remove(md)
    sc.frame_set(1)
    modifier(ob, 'SOLIDIFY', thickness=thick, offset=0.)
    modifier(ob, 'SUBSURF', levels=1, render_levels=1)
    return ob
