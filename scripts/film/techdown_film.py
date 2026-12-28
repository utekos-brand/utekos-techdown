"""Filmbilder av TechDown uten mannekeng, banesporet, i mørkt studio eller i skog med dis.

blender -b --factory-startup --enable-autoexec source/master/techdown-master-v3.blend \\
    -P scripts/film/techdown_film.py -- <ut-mappe>
    [--miljo studio|skog] [--shot <navn>] [--frame 1] [--t 0.] [--bilder 1]
    [--w 1920] [--h 1080] [--samples 160] [--lys 1.] [--exp 0.]
    [--sub 1] [--krøll .0012] [--ph .0016] [--pf 70.] [--pl .024] [--som .07] [--rute .0025] [--ruhet 1.]
    [--speil 0] [--bak 2600.] [--stoff 1] [--keep-figure]
    [--assets ~/blender/polyhaven-cc0] [--seed 7] [--dis .02] [--sol 4.] [--motlys 42000.] [--himmel .5]

Studio: hel, skra, overkropp, kamre, merke, glidelas, hette.
Skog:   skog-hel, skog-halv, skog-lav, skog-merke, miljo-sti, miljo-bregne (de to siste uten plagg).

--bilder N rendrer N bilder der kameraet går fra posisjon a til b i samme opptak (film).
--factory-startup holder brukerens tillegg ute (ett av dem lot en annen økt avslutte rendringen).
Masterfilen lagres aldri. Stoffet, lyset, skogen og den tettere flaten finnes bare i minnet.
Skogen bygges av CC0-modeller fra polyhaven.com som ligger utenfor repoet (--assets).
"""
import json
import math
import os
import random
import re
import sys

import addon_utils
import bpy
import numpy as np
from mathutils import Vector, kdtree, noise

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]


def opt(name, default, cast=float):
    return cast(argv[argv.index(name) + 1]) if name in argv else default


MILJO = opt('--miljo', 'studio', str)
SHOT = opt('--shot', 'hel' if MILJO == 'studio' else 'skog-hel', str)
FRAME = opt('--frame', 1, int)
SAMPLES = opt('--samples', 160, int)
W, H = opt('--w', 1920, int), opt('--h', 1080, int)
EXP = opt('--exp', 0.)
STOFF = opt('--stoff', 1, int)
BILDER = opt('--bilder', 1, int)
T = opt('--t', 0.)
BARE_MILJO = SHOT.startswith('miljo-')
os.makedirs(OUT, exist_ok=True)

sc = bpy.context.scene
sc.frame_set(FRAME)

# Bare plagget: mannekeng, gamle lys og kameraer ut av bildet.
PLAGG = bpy.data.collections['TechDown | product geometry']
for coll in bpy.data.collections:
    if coll.name != PLAGG.name:
        for o in coll.all_objects:
            if '--keep-figure' in argv and o.name.startswith('Mannekeng'):
                continue
            o.hide_render = True
for o in bpy.data.objects:
    if o.type in {'LIGHT', 'CAMERA'}:
        o.hide_render = True
        o.hide_viewport = True

dg = bpy.context.evaluated_depsgraph_get()


def bounds(names=None, prefix=None):
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in PLAGG.all_objects:
        if o.type != 'MESH' or o.hide_render:
            continue
        if names and o.name not in names:
            continue
        if prefix and not o.name.startswith(prefix):
            continue
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        mw = e.matrix_world
        step = max(1, len(me.vertices) // 4000)
        for i in range(0, len(me.vertices), step):
            p = mw @ me.vertices[i].co
            lo = Vector(map(min, lo, p))
            hi = Vector(map(max, hi, p))
        e.to_mesh_clear()
    return lo, hi


lo, hi = bounds()
mid = (lo + hi) / 2
size = hi - lo
cx, cy, cz = mid
top = hi.z
info = {'lo': [round(x, 3) for x in lo], 'hi': [round(x, 3) for x in hi], 'miljo': MILJO}

# ---------------------------------------------------------------- stoffet
# Sømrynker: tetthet (per meter), rekkevidde fra sømmen (m), hvor langstrakte de er (0-1) og høyde (m).
PLEAT = (opt('--pf', 70.), opt('--pl', .024), opt('--pk', .7), opt('--ph', .0016))
SOM = opt('--som', .07)
LUMP = opt('--lump', .004)
KROLL = opt('--krøll', .0012)
SKALA = opt('--skala', 11.)
RUHET = opt('--ruhet', 1.)
RUTE = opt('--rute', .0025)
SUB = opt('--sub', 1, int)


def nylon(mat):
    """Sateng-nylon: rynker ved sømmene, ujevn fylling, myke folder og vevd rutenett.

    Formen flyttes på ordentlig (forskyvning), ikke bare som skygge. Fargen røres ikke.
    """
    nt = mat.node_tree
    p = next(n for n in nt.nodes if n.bl_idname == 'ShaderNodeBsdfPrincipled')
    out = next(n for n in nt.nodes if n.bl_idname == 'ShaderNodeOutputMaterial')
    n = nt.nodes.new
    link = nt.links.new
    tc = n('ShaderNodeTexCoord')
    geo = n('ShaderNodeNewGeometry')
    sep = n('ShaderNodeSeparateXYZ')
    link(tc.outputs['Object'], sep.inputs[0])

    def math_(op, a, b=None, c=None):
        m = n('ShaderNodeMath')
        m.operation = op
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                m.inputs[i].default_value = v
            else:
                link(v, m.inputs[i])
        return m.outputs[0]

    def noise_(scale, detail=2., rough=.55, dist=0., kind='FBM'):
        t = n('ShaderNodeTexNoise')
        t.noise_type = kind
        t.inputs['Scale'].default_value = scale
        t.inputs['Detail'].default_value = detail
        t.inputs['Roughness'].default_value = rough
        t.inputs['Distortion'].default_value = dist
        link(tc.outputs['Object'], t.inputs['Vector'])
        return t.outputs['Fac']

    def centred(sock, amount):
        return math_('MULTIPLY', math_('SUBTRACT', sock, .5), amount)

    # 1 Sømmene: rynkene står på tvers av sømmen, er størst inntil den og dør ut i feltet.
    def attr(name, sock):
        a_ = n('ShaderNodeAttribute')
        a_.attribute_name = name
        return a_.outputs[sock]

    def dot(a_, b_):
        v = n('ShaderNodeVectorMath')
        v.operation = 'DOT_PRODUCT'
        link(a_, v.inputs[0])
        link(b_, v.inputs[1])
        return v.outputs['Value']

    near = attr('som_f', 'Fac')
    # Rommet presses sammen på tvers av sømmen, så mønsteret blir langstrakt den veien.
    tp = n('ShaderNodeCombineXYZ')
    for k, ax in enumerate('XYZ'):
        link(math_('MULTIPLY', dot(attr(f'som_t{k + 1}', 'Vector'), tc.outputs['Object']), PLEAT[2]), tp.inputs[ax])
    qv = n('ShaderNodeVectorMath')
    qv.operation = 'SUBTRACT'
    link(tc.outputs['Object'], qv.inputs[0])
    link(tp.outputs[0], qv.inputs[1])
    q = qv.outputs['Vector']

    def stretched(scale, detail, rough=.5):
        t = n('ShaderNodeTexNoise')
        t.inputs['Scale'].default_value = scale
        t.inputs['Detail'].default_value = detail
        t.inputs['Roughness'].default_value = rough
        link(q, t.inputs['Vector'])
        return t.outputs['Fac']

    # Der retningen er usikker, dempes rynkene, så det ikke blir krøllet papir.
    tr = None
    for k, ax in enumerate('XYZ'):
        sx = n('ShaderNodeSeparateXYZ')
        link(attr(f'som_t{k + 1}', 'Vector'), sx.inputs[0])
        tr = sx.outputs[ax] if tr is None else math_('ADD', tr, sx.outputs[ax])
    sure = math_('MULTIPLY_ADD', tr, .7, .3)
    fine = math_('MULTIPLY', centred(stretched(PLEAT[0], 0.), 2. * PLEAT[3]), near)
    wide = math_('MULTIPLY', centred(stretched(PLEAT[0] * .37, .5), 2.6 * PLEAT[3]), math_('POWER', near, 1. / 2.6))
    pleat = math_('MULTIPLY', math_('ADD', fine, wide), sure)
    # 2 Ujevn fylling, 3 myke folder med skarpe rygger, 4 små bulker
    lump = centred(noise_(7., 1.5, .5), LUMP * 2)
    fold = centred(noise_(SKALA, 3., .55, .7, 'RIDGED_MULTIFRACTAL'), KROLL)
    dent = centred(noise_(34., 2., .6, .4), KROLL * .6)
    # Inntil stikninger ligger stoffet i ro, så trådene ikke forsvinner ned i det.
    height = math_('MULTIPLY', math_('ADD', pleat, math_('ADD', lump, math_('ADD', fold, dent))),
                   math_('SUBTRACT', 1., attr('som_s', 'Fac')))
    disp = n('ShaderNodeDisplacement')
    disp.inputs['Midlevel'].default_value = 0.
    disp.inputs['Scale'].default_value = 1.
    link(height, disp.inputs['Height'])
    link(disp.outputs['Displacement'], out.inputs['Displacement'])
    mat.displacement_method = 'BOTH'

    # 5 Vevd rutenett, lagt på fra tre kanter så det ikke strekkes, og tonet bort på avstand.
    absn = n('ShaderNodeVectorMath')
    absn.operation = 'ABSOLUTE'
    link(geo.outputs['Normal'], absn.inputs[0])
    w = n('ShaderNodeSeparateXYZ')
    link(absn.outputs[0], w.inputs[0])
    weights = [math_('POWER', w.outputs[k], 16.) for k in 'XYZ']
    planes = (('Y', 'Z'), ('X', 'Z'), ('X', 'Y'))
    total, wsum = None, None
    for wt, (u, v) in zip(weights, planes):
        comb = n('ShaderNodeCombineXYZ')
        link(math_('MULTIPLY', sep.outputs[u], 1. / RUTE), comb.inputs['X'])
        link(math_('MULTIPLY', sep.outputs[v], 1. / RUTE), comb.inputs['Y'])
        g = n('ShaderNodeTexBrick')
        g.offset = 0.
        g.inputs['Scale'].default_value = 1.
        g.inputs['Brick Width'].default_value = 1.
        g.inputs['Row Height'].default_value = 1.
        g.inputs['Mortar Size'].default_value = .07
        g.inputs['Mortar Smooth'].default_value = .4
        g.inputs['Color1'].default_value = g.inputs['Color2'].default_value = (0, 0, 0, 1)
        g.inputs['Mortar'].default_value = (1, 1, 1, 1)
        link(comb.outputs[0], g.inputs['Vector'])
        part_ = math_('MULTIPLY', g.outputs['Color'], wt)
        total = part_ if total is None else math_('ADD', total, part_)
        wsum = wt if wsum is None else math_('ADD', wsum, wt)
    grid = math_('DIVIDE', total, wsum)
    camd = n('ShaderNodeCameraData')
    fade = n('ShaderNodeMapRange')
    fade.inputs['From Min'].default_value = .5
    fade.inputs['From Max'].default_value = 2.4
    fade.inputs['To Min'].default_value = 1.
    fade.inputs['To Max'].default_value = 0.
    link(camd.outputs['View Distance'], fade.inputs['Value'])
    bump = n('ShaderNodeBump')
    bump.inputs['Distance'].default_value = .00018
    link(math_('MULTIPLY', fade.outputs['Result'], .9), bump.inputs['Strength'])
    link(grid, bump.inputs['Height'])
    old = p.inputs['Normal'].links[0].from_socket if p.inputs['Normal'].is_linked else None
    if old:
        link(old, bump.inputs['Normal'])
    link(bump.outputs['Normal'], p.inputs['Normal'])

    # Sateng: blankt, men ikke lakk. Trådene i rutenettet er litt blankere.
    r = p.inputs['Roughness']
    base = r.links[0].from_socket if r.is_linked else r.default_value
    rough = math_('MULTIPLY', base, RUHET)
    link(math_('SUBTRACT', rough, math_('MULTIPLY', math_('MULTIPLY', grid, fade.outputs['Result']), .08)), r)
    p.inputs['Coat Weight'].default_value = 0.
    p.inputs['Sheen Weight'].default_value = .03
    p.inputs['Sheen Roughness'].default_value = .35


def smooth(a, b, x):
    t = min(1., max(0., (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def stikninger():
    """Punktene i alle stikninger, så stoffet kan holdes i ro inntil dem."""
    pts = []
    for o in PLAGG.all_objects:
        if o.type != 'MESH' or o.hide_render:
            continue
        if not any(sl.material and sl.material.name.startswith('Stitch thread') for sl in o.material_slots):
            continue
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        step = max(1, len(me.vertices) // 6000)
        pts += [mw @ me.vertices[i].co for i in range(0, len(me.vertices), step)]
        ev.to_mesh_clear()
    if not pts:
        return None
    kd = kdtree.KDTree(len(pts))
    for i, p_ in enumerate(pts):
        kd.insert(p_, i)
    kd.balance()
    return kd


STING = stikninger() if STOFF and not BARE_MILJO else None


def somfelt(o):
    """Nærhet til søm og retningen på tvers av sømmen, per punkt, som attributter i minnet.

    Sømmene finnes der flaten er innsvinget. Nærheten faller jevnt utover flaten (1 i sømmen, mot 0 i
    feltet). Retningen lagres som tensor, så den har ikke fortegn og får ingen skjøter.
    Masteren lagres ikke, så dette forsvinner når Blender lukkes.
    """
    e = o.evaluated_get(dg)
    me = e.to_mesh()
    nv = len(me.vertices)
    same = nv == len(o.data.vertices)
    f = np.zeros(nv, 'f')
    st = np.zeros(nv, 'f')
    t = np.zeros((nv, 3, 3), 'f')
    if same:
        co = np.empty(nv * 3, 'f')
        me.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3)
        no = np.empty(nv * 3, 'f')
        me.vertex_normals.foreach_get('vector', no)
        no = no.reshape(-1, 3)
        ed = np.empty(len(me.edges) * 2, 'i')
        me.edges.foreach_get('vertices', ed)
        ed = ed.reshape(-1, 2)
        i0, i1 = ed[:, 0], ed[:, 1]
        d = co[i1] - co[i0]
        ln = np.linalg.norm(d, axis=1) + 1e-9
        c = np.zeros(nv)
        cnt = np.zeros(nv)
        np.add.at(c, i0, (no[i0] * d).sum(1) / ln)
        np.add.at(c, i1, -(no[i1] * d).sum(1) / ln)
        np.add.at(cnt, i0, 1)
        np.add.at(cnt, i1, 1)
        cnt = np.maximum(cnt, 1)
        c /= cnt
        f = np.clip((c - SOM * .5) / SOM, 0., 1.).astype('f')
        # Nærheten brer seg langs flaten og avtar med avstanden.
        w = np.exp(-ln / PLEAT[1]).astype('f')
        for _ in range(48):
            np.maximum.at(f, i0, f[i1] * w)
            np.maximum.at(f, i1, f[i0] * w)
        # Retning på tvers av sømmen: dit nærheten avtar raskest, langs flaten.
        dh = (d / ln[:, None]).astype('f')
        gr = np.zeros((nv, 3), 'f')
        np.add.at(gr, i0, dh * ((f[i1] - f[i0]) / ln)[:, None])
        np.add.at(gr, i1, dh * ((f[i1] - f[i0]) / ln)[:, None])
        gr -= no * (gr * no).sum(1)[:, None]
        t = gr[:, :, None] * gr[:, None, :]
        for _ in range(30):
            acc = t.copy()
            np.add.at(acc, i0, t[i1])
            np.add.at(acc, i1, t[i0])
            t = acc / (cnt[:, None, None] + 1.)
        # Én tydelig retning per punkt. Der retningene spriker, blir mønsteret rundt i stedet for stripete.
        w3, v3 = np.linalg.eigh(t.astype('f8'))
        g1 = v3[:, :, 2]
        coh = (w3[:, 2] - w3[:, 1]) / np.maximum(w3[:, 2] + w3[:, 1], 1e-20)
        t = (g1[:, :, None] * g1[:, None, :] * coh[:, None, None]).astype('f')
        if STING is not None:
            mw = e.matrix_world
            for v in range(nv):
                _p, _j, dd = STING.find(mw @ Vector(co[v]))
                st[v] = 1. - smooth(.004, .016, dd)
    e.to_mesh_clear()
    for name in ('som_f', 'som_s', 'som_t1', 'som_t2', 'som_t3'):
        if name in o.data.attributes:
            o.data.attributes.remove(o.data.attributes[name])
    if same:
        o.data.attributes.new('som_f', 'FLOAT', 'POINT').data.foreach_set('value', f)
        o.data.attributes.new('som_s', 'FLOAT', 'POINT').data.foreach_set('value', st)
        for k in range(3):
            o.data.attributes.new(f'som_t{k + 1}', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', t[:, k, :].ravel())
    return round(float((f > .5).mean()), 3)


if STOFF and not BARE_MILJO:
    cloth = [m for m in bpy.data.materials if m.name.startswith('Havdyp |') and 'inner facing' not in m.name]
    for mat in cloth:
        nylon(mat)
    if '--vis-som' in argv:
        # Kontrollbilde: sømmene lyse, feltet mørkt.
        for mat in cloth:
            nt = mat.node_tree
            at = nt.nodes.new('ShaderNodeAttribute')
            at.attribute_name = 'som_f'
            em = nt.nodes.new('ShaderNodeEmission')
            nt.links.new(at.outputs['Fac'], em.inputs['Color'])
            out = next(n for n in nt.nodes if n.bl_idname == 'ShaderNodeOutputMaterial')
            nt.links.new(em.outputs[0], out.inputs['Surface'])
    info['som'] = {}
    for o in PLAGG.all_objects:
        if o.type != 'MESH' or o.hide_render:
            continue
        if not any(s.material in cloth for s in o.material_slots):
            continue
        info['som'][o.name[:18]] = somfelt(o)
        # Tettere flate der stoffet skal forskyves. Bare i minnet.
        if SUB < 1 or not 2000 < len(o.data.polygons) < 100000:
            continue
        md = o.modifiers.new('Film tetthet', 'SUBSURF')
        md.levels = md.render_levels = SUB
        md.subdivision_type = 'CATMULL_CLARK'
if BARE_MILJO:
    for o in PLAGG.all_objects:
        o.hide_render = True


# ---------------------------------------------------------------- lys
def area(name, loc, target, size_, power, color=(1, 1, 1), spread=math.pi, dis=1.):
    d = bpy.data.lights.new(name, 'AREA')
    d.shape = 'RECTANGLE'
    d.size, d.size_y = size_
    d.energy = power
    d.color = color
    d.spread = spread
    d.volume_factor = dis
    o = bpy.data.objects.new(name, d)
    sc.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    # Lampene skal lyse, ikke synes som flater i bildet.
    o.visible_camera = False
    return o


# Forsiden vender mot -Y.
K = opt('--lys', 1.)
# Lyset kan speiles, så motivet alltid står på den belyste siden.
S = -1. if opt('--speil', 1 if SHOT.endswith('merke') else 0, int) else 1.


def studio():
    # Ett stort, mykt hovedlys fra siden: brede glanslys i satengen og tydelig overgang til skygge.
    area('Hovedlys', (cx - 2.1 * S, cy - 1.9, cz + .6), (cx, cy, cz + .2), (1.8, 2.6), 330. * K, (1, .97, .93), math.radians(120))
    # Høyt glanslys bakfra som legger en lys stripe øverst på hvert kammer.
    area('Glans', (cx - .4 * S, cy + 1.2, top + 1.3), (cx, cy - .1, cz + .3), (1.8, .5), 240. * K, (.92, .96, 1), math.radians(90))
    area('Kant', (cx + 1.5 * S, cy + 1.8, cz + .3), (cx, cy, cz + .1), (.25, 2.6), 46. * K, (.8, .88, 1), math.radians(50))
    area('Fyll', (cx + 2.4 * S, cy - 2., cz), (cx, cy, cz), (2., 2.4), 14. * K, (.72, .82, 1))

    # Bakvegg: mørk grå, med en myk lysdam bak plagget som skiller det fra bakgrunnen.
    bg = bpy.data.materials.new('Bakvegg')
    bg.use_nodes = True
    pb = next(n for n in bg.node_tree.nodes if n.bl_idname == 'ShaderNodeBsdfPrincipled')
    pb.inputs['Base Color'].default_value = (.05, .052, .058, 1)
    pb.inputs['Roughness'].default_value = .9
    bpy.ops.mesh.primitive_plane_add(size=30, location=(cx, cy + 4.2, cz), rotation=(math.radians(90), 0, 0))
    bpy.context.object.data.materials.append(bg)
    glow = bpy.data.lights.new('Bakdam', 'SPOT')
    glow.energy = opt('--bak', 2600.) * K
    glow.spot_size = math.radians(84)
    glow.spot_blend = 1.
    glow.shadow_soft_size = 1.2
    go = bpy.data.objects.new('Bakdam', glow)
    sc.collection.objects.link(go)
    go.location = (cx + .6 * S, cy + 1.2, cz - 1.4)
    go.rotation_euler = (Vector((cx - .2 * S, cy + 4.2, cz + .35)) - go.location).to_track_quat('-Z', 'Y').to_euler()

    world = bpy.data.worlds.new('Studio')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (.004, .0045, .005, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.
    sc.world = world


# ---------------------------------------------------------------- skog
ASSETS = os.path.expanduser(opt('--assets', '~/blender/polyhaven-cc0', str))
rng = random.Random(opt('--seed', 7, int))


def hoyde(x, y):
    """Skogbunnen: flat der plagget står, småkupert rundt og stigende langt ute."""
    r = math.hypot(x - cx, y - cy)
    n = noise.fractal(Vector((x * .045, y * .045, 3.1)), 1., 2., 4)
    hill = max(0., r - 26.) ** 2 * .011
    small = noise.noise(Vector((x * .33, y * .33, 1.7))) * .07
    return smooth(2., 9., r) * (n * .85 + hill) + small * smooth(.7, 2.6, r)


def hent(asset, pick=None, materials=None):
    path = os.path.join(ASSETS, asset, asset + '_2k.blend')
    texts = len(bpy.data.texts)
    with bpy.data.libraries.load(path, link=False) as (src, dst):
        if materials:
            dst.materials = [m for m in src.materials if m in materials]
        else:
            dst.objects = [n for n in src.objects if pick(n)]
    # Ingen skript følger med inn fra nedlastede filer.
    assert len(bpy.data.texts) == texts, 'tekstblokk fulgte med fra ' + asset
    got = dst.materials if materials else dst.objects
    for idb in got:
        ad = getattr(idb, 'animation_data', None)
        if ad:
            for dr in list(ad.drivers):
                ad.drivers.remove(dr)
    return {i.name: i for i in got if i}


def skog():
    coll = bpy.data.collections.new('Skog | Poly Haven CC0')
    sc.collection.children.link(coll)

    def sett(src, x, y, rz=None, s=1., dz=0., tilt=0.):
        o = bpy.data.objects.new(src.name + ' i', src.data)
        o.location = (x, y, hoyde(x, y) + dz)
        o.rotation_euler = (rng.uniform(-tilt, tilt), rng.uniform(-tilt, tilt),
                            rng.uniform(0, math.tau) if rz is None else rz)
        o.scale = (s,) * 3
        coll.objects.link(o)
        return o

    # Bakken: skannet skogbunn, flislagt, med ordentlig relieff nær kameraet.
    side = 170.
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=190, y_subdivisions=190, size=side, location=(cx, cy, 0))
    ground = bpy.context.object
    ground.name = 'Skogbunn'
    for v in ground.data.vertices:
        v.co.z = hoyde(v.co.x + cx, v.co.y + cy)
    for pl in ground.data.polygons:
        pl.use_smooth = True
    gm = hent('forest_ground_04', materials=['forest_ground_04'])['forest_ground_04']
    nt = gm.node_tree
    nt.nodes['Mapping'].inputs['Scale'].default_value = (side / 3.15, side / 3.15, 1)
    dn = next(n for n in nt.nodes if n.bl_idname == 'ShaderNodeDisplacement')
    dn.inputs['Scale'].default_value = opt('--bunn', .11)
    dn.inputs['Midlevel'].default_value = .5
    gm.displacement_method = 'BOTH'
    # Store flekker i fargen bryter opp flisene.
    pb = next(n for n in nt.nodes if n.bl_idname == 'ShaderNodeBsdfPrincipled')
    src_col = pb.inputs['Base Color'].links[0].from_socket
    tcn = nt.nodes.new('ShaderNodeTexCoord')
    ns = nt.nodes.new('ShaderNodeTexNoise')
    ns.inputs['Scale'].default_value = .09
    ns.inputs['Detail'].default_value = 3.
    nt.links.new(tcn.outputs['Object'], ns.inputs['Vector'])
    rmp = nt.nodes.new('ShaderNodeValToRGB')
    rmp.color_ramp.elements[0].position = .35
    rmp.color_ramp.elements[0].color = (.50, .56, .44, 1)
    rmp.color_ramp.elements[1].position = .7
    rmp.color_ramp.elements[1].color = (1.0, .97, .9, 1)
    nt.links.new(ns.outputs['Fac'], rmp.inputs['Fac'])
    mx = nt.nodes.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    mx.blend_type = 'MULTIPLY'
    mx.inputs['Factor'].default_value = 1.
    nt.links.new(src_col, mx.inputs['A'])
    nt.links.new(rmp.outputs['Color'], mx.inputs['B'])
    nt.links.new(mx.outputs['Result'], pb.inputs['Base Color'])
    ground.data.materials.append(gm)
    md = ground.modifiers.new('Bunn', 'SUBSURF')
    md.subdivision_type = 'CATMULL_CLARK'
    md.levels = md.render_levels = 1
    md.use_adaptive_subdivision = True
    md.adaptive_space = 'PIXEL'
    md.adaptive_pixel_size = opt('--dice', 2.)

    # Trær: gran i tre former. De nærmeste i full oppløsning, resten lettere.
    fir = hent('fir_tree_01', lambda n: re.fullmatch(r'fir_tree_01_[abc]_LOD[01]', n))
    sap = hent('fir_sapling_medium', lambda n: re.fullmatch(r'fir_sapling_medium_[abc]_LOD[01]', n))
    trees = []

    def free(x, y, mind):
        # Fri sikt mellom kamera og plagg, og en lys åpning i disen rett bak plagget.
        dx, dy = x - cx, y - cy
        if -13. < dy < 1.8 and abs(dx) < 3.2 + max(0., -dy) * .12:
            return False
        if 1.8 <= dy < 16. and abs(dx - .26 * dy) < 1.5 + dy * .05:
            return False
        return all((x - tx) ** 2 + (y - ty) ** 2 > mind * mind for tx, ty in trees)

    def ring(count, r0, r1, mind, kinds, lod_near, smin, smax, tilt=.03):
        tries = 0
        placed = 0
        while placed < count and tries < count * 60:
            tries += 1
            r = math.sqrt(rng.uniform(r0 * r0, r1 * r1))
            a = rng.uniform(0, math.tau)
            x, y = cx + r * math.cos(a), cy + r * math.sin(a)
            if not free(x, y, mind):
                continue
            k = rng.choice(kinds)
            near = math.hypot(x - cx, y - (cy - 5.)) < lod_near
            src = k[0] if near else k[1]
            sett(src, x, y, s=rng.uniform(smin, smax), dz=-.08, tilt=tilt)
            trees.append((x, y))
            placed += 1
        return placed

    fk = [(fir[f'fir_tree_01_{c}_LOD0'], fir[f'fir_tree_01_{c}_LOD1']) for c in 'abc']
    sk = [(sap[f'fir_sapling_medium_{c}_LOD0'], sap[f'fir_sapling_medium_{c}_LOD1']) for c in 'abc']
    info['traer'] = [ring(46, 4.5, 20., 3.0, fk, 13., .85, 1.25),
                     ring(120, 20., 46., 3.4, fk, 0., .9, 1.35),
                     ring(90, 46., 80., 4.0, fk, 0., 1., 1.5),
                     ring(34, 5., 30., 2.4, sk, 12., .55, 1.0, .05)]

    # Stein, stubbe og vindfall rundt plagget og utover.
    rocks = list(hent('rock_moss_set_01', lambda n: 'rock' in n).values()) + \
        list(hent('rock_moss_set_02', lambda n: 'rock' in n).values())
    for o in rocks:
        o.location = (0, 0, 0)
    near_rocks = [(1.7, .8, 0, .6), (-2.0, 1.8, 3, .5), (2.9, -2.4, 7, .6), (-3.6, -2.9, 9, .6), (.9, 3.6, 11, .9)]
    for x, y, i, s in near_rocks:
        r = sett(rocks[i % len(rocks)], cx + x, cy + y, s=s, tilt=.12)
        r.location.z -= .22 * s * rocks[i % len(rocks)].dimensions.z
        trees.append((cx + x, cy + y))
    for _ in range(26):
        r_ = math.sqrt(rng.uniform(5. ** 2, 34. ** 2))
        a = rng.uniform(0, math.tau)
        x, y = cx + r_ * math.cos(a), cy + r_ * math.sin(a)
        if not free(x, y, 1.5):
            continue
        src = rng.choice(rocks)
        s = rng.uniform(.5, 1.5)
        r = sett(src, x, y, s=s, tilt=.15)
        r.location.z -= .25 * s * src.dimensions.z
    stump = hent('tree_stump_01', lambda n: True)['tree_stump_01']
    sett(stump, cx - 2.6, cy + 3.0, s=.9)
    sett(stump, cx + 5.5, cy + 6.5, s=1.1)
    log = hent('dead_tree_trunk', lambda n: True)['dead_tree_trunk']
    sett(log, cx + 3.3, cy + 2.4, rz=.5, s=1.5, dz=.12)
    sett(log, cx - 6., cy + 8., rz=2.2, s=1.9, dz=.14)

    # Bregner: tett rundt stein og trær nær kameraet, tynnere utover.
    ferns = list(hent('fern_02', lambda n: True).values())
    n_f = 0
    anchors = [(cx + x, cy + y) for x, y, *_ in near_rocks] + [t for t in trees if math.hypot(t[0] - cx, t[1] - cy) < 16.]
    for ax, ay in anchors:
        for _ in range(rng.randint(5, 10)):
            a = rng.uniform(0, math.tau)
            d = rng.uniform(.4, 1.7)
            x, y = ax + d * math.cos(a), ay + d * math.sin(a)
            if math.hypot(x - cx, y - cy) < .75:
                continue
            sett(rng.choice(ferns), x, y, s=rng.uniform(.9, 1.9), tilt=.12)
            n_f += 1
    for _ in range(420):
        r_ = math.sqrt(rng.uniform(1.2 ** 2, 24. ** 2))
        a = rng.uniform(0, math.tau)
        x, y = cx + r_ * math.cos(a), cy + r_ * math.sin(a)
        # Klynger: bregner står der støyen er høy.
        if noise.noise(Vector((x * .22, y * .22, 9.))) < rng.uniform(-.25, .35):
            continue
        sett(rng.choice(ferns), x, y, s=rng.uniform(.8, 1.7), tilt=.12)
        n_f += 1
    info['bregner'] = n_f

    # Dis: tettest ved bakken, tynnere oppover.
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, cy, 26.))
    box = bpy.context.object
    box.name = 'Dis'
    box.scale = (190, 190, 60)
    fm = bpy.data.materials.new('Dis')
    fm.use_nodes = True
    fnt = fm.node_tree
    fnt.nodes.clear()
    fout = fnt.nodes.new('ShaderNodeOutputMaterial')
    vol = fnt.nodes.new('ShaderNodeVolumeScatter')
    vol.inputs['Anisotropy'].default_value = opt('--aniso', .6)
    vol.inputs['Color'].default_value = (.93, .96, 1., 1)
    geo = fnt.nodes.new('ShaderNodeNewGeometry')
    sepz = fnt.nodes.new('ShaderNodeSeparateXYZ')
    fnt.links.new(geo.outputs['Position'], sepz.inputs[0])
    ex = fnt.nodes.new('ShaderNodeMath')
    ex.operation = 'MULTIPLY'
    ex.inputs[1].default_value = -1. / opt('--dishoyde', 9.)
    fnt.links.new(sepz.outputs['Z'], ex.inputs[0])
    ee = fnt.nodes.new('ShaderNodeMath')
    ee.operation = 'EXPONENT'
    fnt.links.new(ex.outputs[0], ee.inputs[0])
    # Disen ligger som en banke bak plagget. Foran er lufta nesten klar, så plagget står rent.
    bank = fnt.nodes.new('ShaderNodeMapRange')
    bank.interpolation_type = 'SMOOTHSTEP'
    bank.inputs['From Min'].default_value = cy + opt('--disfra', 2.)
    bank.inputs['From Max'].default_value = cy + opt('--distil', 20.)
    bank.inputs['To Min'].default_value = opt('--disforan', .12)
    bank.inputs['To Max'].default_value = 1.
    fnt.links.new(sepz.outputs['Y'], bank.inputs['Value'])
    dm = fnt.nodes.new('ShaderNodeMath')
    dm.operation = 'MULTIPLY'
    dm.inputs[1].default_value = opt('--dis', .02)
    fnt.links.new(ee.outputs[0], dm.inputs[0])
    db = fnt.nodes.new('ShaderNodeMath')
    db.operation = 'MULTIPLY'
    fnt.links.new(dm.outputs[0], db.inputs[0])
    fnt.links.new(bank.outputs['Result'], db.inputs[1])
    fnt.links.new(db.outputs[0], vol.inputs['Density'])
    fnt.links.new(vol.outputs[0], fout.inputs['Volume'])
    box.data.materials.append(fm)

    # Himmellys fra skannet tåkeskog, og lav sol bakfra som lyser opp disen mellom stammene.
    world = bpy.data.worlds.new('Skog')
    world.use_nodes = True
    wnt = world.node_tree
    env = wnt.nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(os.path.join(ASSETS, 'misty_pines', 'misty_pines_4k.exr'))
    wtc = wnt.nodes.new('ShaderNodeTexCoord')
    wmap = wnt.nodes.new('ShaderNodeMapping')
    wmap.inputs['Rotation'].default_value = (0, 0, math.radians(opt('--himmelrot', 0.)))
    wnt.links.new(wtc.outputs['Generated'], wmap.inputs['Vector'])
    wnt.links.new(wmap.outputs['Vector'], env.inputs['Vector'])
    bgn = wnt.nodes['Background']
    bgn.inputs['Strength'].default_value = opt('--himmel', .5) * K / .3
    # Himmellyset gjøres kjøligere og mindre farget, som dagslys gjennom tåke.
    hsv = wnt.nodes.new('ShaderNodeHueSaturation')
    hsv.inputs['Saturation'].default_value = opt('--himmelmetning', .45)
    wnt.links.new(env.outputs['Color'], hsv.inputs['Color'])
    tint = wnt.nodes.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    tint.blend_type = 'MULTIPLY'
    tint.inputs['Factor'].default_value = 1.
    tint.inputs['B'].default_value = (.88, .96, 1., 1)
    wnt.links.new(hsv.outputs['Color'], tint.inputs['A'])
    wnt.links.new(tint.outputs['Result'], bgn.inputs['Color'])
    sc.world = world

    # Høy sol gir lysflekker på bakken. En kraftig lyskaster bakfra under trekronene gir stråler i disen
    # og en lys kant på plagget, slik en filmlampe ville gjort i skogen.
    sun = bpy.data.lights.new('Sol', 'SUN')
    sun.energy = opt('--sol', 4.) * K / .3
    sun.angle = math.radians(3.)
    sun.color = (1., .95, .86)
    so = bpy.data.objects.new('Sol', sun)
    sc.collection.objects.link(so)
    el, az = math.radians(opt('--solhoyde', 52.)), math.radians(opt('--solretning', 38.))
    travel = Vector((-math.sin(az) * S, -math.cos(az), -math.tan(el))).normalized()
    so.rotation_euler = travel.to_track_quat('-Z', 'Y').to_euler()
    spot = bpy.data.lights.new('Motlys', 'SPOT')
    spot.energy = opt('--motlys', 42000.) * K / .3
    spot.spot_size = math.radians(46.)
    spot.spot_blend = .6
    spot.shadow_soft_size = .5
    spot.color = (1., .94, .84)
    po = bpy.data.objects.new('Motlys', spot)
    sc.collection.objects.link(po)
    po.location = (cx + 8.5 * S, cy + 17., 11.5)
    po.rotation_euler = (Vector((cx - .6 * S, cy - 1.5, .9)) - po.location).to_track_quat('-Z', 'Y').to_euler()

    # Formet lys på plagget, som i studioet, men uten å lyse opp disen.
    area('Hovedlys', (cx - 2.3 * S, cy - 2.2, cz + .7), (cx, cy, cz + .2), (1.9, 2.6), opt('--hoved', 420.) * K, (1, .97, .93), math.radians(120), 0.)
    area('Fyll', (cx + 2.4 * S, cy - 2.2, cz), (cx, cy, cz), (2., 2.4), opt('--fyll', 20.) * K, (.75, .85, 1), math.pi, 0.)
    area('Kant', (cx + 1.4 * S, cy + 1.9, cz + .6), (cx, cy, cz + .2), (.4, 2.6), opt('--kant', 110.) * K, (1., .95, .86), math.radians(60), 0.)


if MILJO == 'skog':
    skog()
else:
    studio()

# ---------------------------------------------------------------- kamera
cam_d = bpy.data.cameras.new('Film')
cam = bpy.data.objects.new('Film', cam_d)
sc.collection.objects.link(cam)
sc.camera = cam
cam_d.sensor_width = 36.
cam_d.dof.use_dof = True
plagg_navn = {o.name for o in PLAGG.all_objects}


def aim(pos, target, lens, fstop, focus=None):
    pos, target = Vector(pos), Vector(target)
    cam.location = pos
    cam.rotation_euler = (target - pos).to_track_quat('-Z', 'Y').to_euler()
    cam_d.lens = lens
    cam_d.dof.aperture_fstop = fstop
    aim_at = Vector(focus) if focus is not None else target
    cam_d.dof.focus_distance = (aim_at - pos).length
    if BARE_MILJO:
        return
    # Skarpt der siktelinjen faktisk treffer stoffet, ikke en bregne foran.
    d = (aim_at - pos).normalized()
    start = pos.copy()
    dgr = bpy.context.evaluated_depsgraph_get()
    for _ in range(24):
        hit, loc, _n, _i, ob, _m = sc.ray_cast(dgr, start, d)
        if not hit:
            break
        if ob.name in plagg_navn or ob.original.name in plagg_navn:
            cam_d.dof.focus_distance = (loc - pos).length
            info['fokus'] = round(cam_d.dof.focus_distance, 3)
            break
        start = loc + d * .01


def part(prefix):
    a, b = bounds(prefix=prefix)
    return (a + b) / 2


def fit(height, lens, margin=1.16):
    v = 2 * math.atan(36. * H / max(W, H) / 2 / lens)
    return height * margin / 2 / math.tan(v / 2)


def mix(a, b, t):
    return Vector(a).lerp(Vector(b), t)


def shot(t):
    """Stiller kameraet for opptaket. t går fra 0 (a) til 1 (b) i samme kamerabevegelse."""
    # I film er kameraet alt i bevegelse når klippet starter; i stillbilder brukes en myk overgang.
    e = t if BILDER > 1 else t * t * (3 - 2 * t)
    c = Vector((cx, cy, cz))
    if SHOT == 'hel':
        d = fit(size.z, 85.)
        aim(mix((cx - .22 * d, cy - .975 * d, cz - .25), (cx - .16 * d, cy - .95 * d, cz - .1), e), c, 85., 5.6)
    elif SHOT == 'skra':
        d = fit(size.z, 85., 1.1)
        aim(mix((cx - .56 * d, cy - .83 * d, cz - .1), (cx - .50 * d, cy - .84 * d, cz + .05), e), c, 85., 5.6)
    elif SHOT == 'overkropp':
        aim(mix((cx - 1.25, cy - 2.6, hi.z - .62), (cx - 1.08, cy - 2.4, hi.z - .58), e), (cx, cy, hi.z - .48), 85., 2.8,
            (cx - .1, lo.y + .05, hi.z - .48))
    elif SHOT in ('merke', 'skog-merke'):
        p = part('07 | oval sleeve badge')
        aim(p + mix((.50, -.46, .08), (.44, -.52, .05), e), p + Vector((-.02, 0, -.01)), 100., 4. if MILJO == 'studio' else 2.8, p)
    elif SHOT == 'glidelas':
        p = part('Zipper pull 1')
        aim(p + mix((-.16, -.62, .16), (-.12, -.54, .13), e), p + Vector((0, 0, -.03)), 100., 4., p)
    elif SHOT == 'kamre':
        p = Vector((cx + .02, cy, cz - .25))
        aim(p + mix((-.62, -.95, -.22), (-.52, -.99, -.17), e), p, 85., 4.)
    elif SHOT == 'hette':
        p = part('04 | hood outer shell')
        aim(p + mix((-.75, -1.25, .06), (-.62, -1.31, .1), e), p + Vector((0, 0, -.06)), 100., 2.8, p + Vector((0, -.1, 0)))
    elif SHOT == 'skog-hel':
        # Rolig innkjøring mot plagget mellom stammene.
        aim(mix((cx - 1.9, cy - 7.2, .92), (cx - 1.6, cy - 6.0, .98), e), (cx + .5, cy, 1.14), 40., 2., c)
    elif SHOT == 'skog-halv':
        aim(mix((cx - 1.55, cy - 4.3, 1.5), (cx - 1.2, cy - 4.0, 1.56), e), (cx + .12, cy, hi.z - .52), 85., 2., (cx - .1, lo.y + .05, hi.z - .5))
    elif SHOT == 'skog-lav':
        aim(mix((cx - 1.5, cy - 3.9, .32), (cx - 1.15, cy - 3.6, .42), e), (cx + .1, cy, 1.3), 35., 2.8, c)
    elif SHOT == 'miljo-sti':
        aim(mix((cx + 5.5, cy - 15., 1.5), (cx + 5.1, cy - 13.2, 1.55), e), (cx + 1.5, cy + 12., 3.4), 28., 4., (cx + 2., cy + 2., 1.5))
    elif SHOT == 'miljo-bregne':
        aim(mix((cx + 1.2, cy - 1.6, .34), (cx + 1.32, cy - 1.45, .36), e), (cx + 1.75, cy + .5, .55), 85., 2.2, (cx + 1.6, cy + .2, .5))
    else:
        raise SystemExit('ukjent opptak: ' + SHOT)


info['shot'] = SHOT
# Bilder som verken er pakket i filen eller finnes på disk gir rosa flater; de skal meldes, ikke skjules.
info['mangler'] = sorted({os.path.basename(i.filepath) for i in bpy.data.images
                          if i.source == 'FILE' and not i.packed_file and i.filepath
                          and not os.path.exists(bpy.path.abspath(i.filepath, library=i.library))})

# ---------------------------------------------------------------- render
addon_utils.enable('cycles', default_set=True)
sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
dev = os.environ.get('FILM_DEVICE', os.environ.get('HYTTE_DEVICE', 'METAL'))
try:
    pr.compute_device_type = dev
    pr.get_devices()
    for d in pr.devices:
        d.use = True
    sc.cycles.device = 'GPU'
except Exception as e:  # noqa: BLE001
    info['device_error'] = str(e)
sc.cycles.samples = SAMPLES
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = opt('--terskel', .015)
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 8
if MILJO == 'skog':
    sc.cycles.transparent_max_bounces = 32
    sc.cycles.volume_bounces = opt('--disspr', 1, int)
    sc.cycles.dicing_camera = cam
sc.render.use_persistent_data = BILDER > 1
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.resolution_percentage = 100
sc.render.film_transparent = False
sc.render.use_motion_blur = False
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = EXP
sc.view_settings.gamma = 1.
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_depth = '8'
first, last = opt('--fra', 1, int), opt('--til', BILDER, int)
for i in range(first, last + 1):
    shot(T if BILDER == 1 else (i - 1) / (BILDER - 1))
    name = f'{SHOT}-{FRAME:04d}.png' if BILDER == 1 else f'{SHOT}-{i:04d}.png'
    sc.render.filepath = os.path.join(OUT, name)
    if BILDER > 1 and os.path.exists(sc.render.filepath):
        continue
    bpy.ops.render.render(write_still=True)
print('FILM ' + json.dumps(info))
