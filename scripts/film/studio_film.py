"""Filmbilder av TechDown uten mannekeng, banesporet i et mørkt studio.

blender -b source/master/techdown-master-v3.blend -P scripts/film/studio_film.py -- <ut-mappe>
    [--shot hel|skra|overkropp|kamre|merke|glidelas|hette] [--frame 1]
    [--w 1920] [--h 1080] [--samples 160] [--lys 1.] [--exp 0.]
    [--sub 1] [--krøll .0012] [--ph .0022] [--p1 .49] [--rute .0025] [--ruhet .64]
    [--speil 0] [--bak 2600.] [--stoff 1] [--keep-figure]

Masterfilen lagres aldri. Stoffet, lyset og den tettere flaten finnes bare i minnet.
Oppskrift brukt 28.12.2026 (ikke godkjent av eier): --lys .3 --krøll .0022 --ph .003 --p1 .494, og --sub 2 i nærbilder.
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]


def opt(name, default, cast=float):
    return cast(argv[argv.index(name) + 1]) if name in argv else default


SHOT = opt('--shot', 'hel', str)
FRAME = opt('--frame', 1, int)
SAMPLES = opt('--samples', 160, int)
W, H = opt('--w', 1920, int), opt('--h', 1080, int)
EXP = opt('--exp', 0.)
STOFF = opt('--stoff', 1, int)
os.makedirs(OUT, exist_ok=True)

sc = bpy.context.scene
sc.frame_set(FRAME)

# Bare plagget: mannekeng, gamle lys og kameraer ut av bildet.
for coll in bpy.data.collections:
    if coll.name != 'TechDown | product geometry':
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
    for o in bpy.data.objects:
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
info = {'lo': [round(x, 3) for x in lo], 'hi': [round(x, 3) for x in hi]}

# ---------------------------------------------------------------- stoffet
PLEAT = (opt('--p0', .40), opt('--p1', .49), opt('--pn', 120.), opt('--ph', .0022))
LUMP = opt('--lump', .004)
KROLL = opt('--krøll', .0012)
SKALA = opt('--skala', 11.)
RUHET = opt('--ruhet', .64)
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

    def noise(scale, detail=2., rough=.55, dist=0., kind='FBM'):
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

    # 1 Sømmene: der flaten er innsvinget. Rynkene står på tvers av sømmen og dør ut i feltet.
    ramp = n('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'EASE'
    ramp.color_ramp.elements[0].position = PLEAT[0]
    ramp.color_ramp.elements[0].color = (1, 1, 1, 1)
    ramp.color_ramp.elements[1].position = PLEAT[1]
    ramp.color_ramp.elements[1].color = (0, 0, 0, 1)
    link(geo.outputs['Pointiness'], ramp.inputs['Fac'])
    ang = math_('ARCTAN2', sep.outputs['Y'], sep.outputs['X'])
    phase = math_('MULTIPLY_ADD', noise(9., 3., .6), 30., math_('MULTIPLY', ang, PLEAT[2]))
    amp = math_('MULTIPLY', noise(22., 1.), 2.)
    pleat = math_('MULTIPLY', math_('MULTIPLY', math_('SINE', phase), amp),
                  math_('MULTIPLY', ramp.outputs['Color'], PLEAT[3]))
    # 2 Ujevn fylling, 3 myke folder med skarpe rygger, 4 små bulker
    lump = centred(noise(7., 1.5, .5), LUMP * 2)
    fold = centred(noise(SKALA, 3., .55, .7, 'RIDGED_MULTIFRACTAL'), KROLL)
    dent = centred(noise(34., 2., .6, .4), KROLL * .6)
    height = math_('ADD', pleat, math_('ADD', lump, math_('ADD', fold, dent)))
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


if STOFF:
    cloth = [m for m in bpy.data.materials if m.name.startswith('Havdyp |') and 'inner facing' not in m.name]
    for mat in cloth:
        nylon(mat)
    # Tettere flate der stoffet skal forskyves. Bare i minnet.
    for o in bpy.data.collections['TechDown | product geometry'].all_objects:
        if o.type != 'MESH' or o.hide_render or SUB < 1:
            continue
        if not any(s.material in cloth for s in o.material_slots):
            continue
        if not 2000 < len(o.data.polygons) < 100000:
            continue
        md = o.modifiers.new('Film tetthet', 'SUBSURF')
        md.levels = md.render_levels = SUB
        md.subdivision_type = 'CATMULL_CLARK'

# ---------------------------------------------------------------- studio
def area(name, loc, target, size, power, color=(1, 1, 1), spread=math.pi):
    d = bpy.data.lights.new(name, 'AREA')
    d.shape = 'RECTANGLE'
    d.size, d.size_y = size
    d.energy = power
    d.color = color
    d.spread = spread
    o = bpy.data.objects.new(name, d)
    sc.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o


cx, cy, cz = mid
top = hi.z
# Forsiden vender mot -Y.
K = opt('--lys', 1.)
# Lyset kan speiles, så motivet alltid står på den belyste siden.
S = -1. if opt('--speil', 1 if SHOT == 'merke' else 0, int) else 1.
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
wall = bpy.context.object
wall.data.materials.append(bg)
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

# ---------------------------------------------------------------- kamera
cam_d = bpy.data.cameras.new('Film')
cam = bpy.data.objects.new('Film', cam_d)
sc.collection.objects.link(cam)
sc.camera = cam
cam_d.sensor_width = 36.
cam_d.dof.use_dof = True


def aim(pos, target, lens, fstop, focus=None):
    cam.location = pos
    cam.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam_d.lens = lens
    cam_d.dof.aperture_fstop = fstop
    cam_d.dof.focus_distance = (Vector(focus or target) - Vector(pos)).length
    # Skarpt der siktelinjen faktisk treffer stoffet.
    aim_at = Vector(focus or target)
    d = (aim_at - Vector(pos)).normalized()
    hit, loc, *_ = sc.ray_cast(bpy.context.evaluated_depsgraph_get(), Vector(pos), d)
    if hit:
        cam_d.dof.focus_distance = (loc - Vector(pos)).length
        info['fokus'] = round(cam_d.dof.focus_distance, 3)


def part(prefix):
    a, b = bounds(prefix=prefix)
    return (a + b) / 2


def fit(height, lens, margin=1.16):
    v = 2 * math.atan(36. * H / max(W, H) / 2 / lens)
    return height * margin / 2 / math.tan(v / 2)


if SHOT == 'hel':
    d = fit(size.z, 85.)
    aim((cx - .22 * d, cy - .975 * d, cz - .25), (cx, cy, cz), 85., 5.6)
elif SHOT == 'skra':
    d = fit(size.z, 85., 1.1)
    aim((cx - .56 * d, cy - .83 * d, cz - .1), (cx, cy, cz), 85., 5.6)
elif SHOT == 'overkropp':
    t = Vector((cx, cy, hi.z - .48))
    aim((cx - 1.25, cy - 2.6, hi.z - .62), t, 85., 2.8, (cx - .1, lo.y + .05, hi.z - .48))
elif SHOT == 'merke':
    t = part('07 | oval sleeve badge')
    aim(t + Vector((.50, -.46, .08)), t + Vector((-.02, 0, -.01)), 100., 4., t)
elif SHOT == 'glidelas':
    t = part('Zipper pull 1')
    aim(t + Vector((-.16, -.62, .16)), t + Vector((0, 0, -.03)), 100., 4., t)
elif SHOT == 'kamre':
    t = Vector((cx + .02, cy, cz - .25))
    aim(t + Vector((-.62, -.95, -.22)), t, 85., 4.)
elif SHOT == 'hette':
    t = part('04 | hood outer shell')
    aim(t + Vector((-.75, -1.25, .06)), t + Vector((0, 0, -.06)), 100., 2.8, t + Vector((0, -.1, 0)))
info['shot'] = SHOT

# ---------------------------------------------------------------- render
sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
dev = os.environ.get('HYTTE_DEVICE', 'METAL')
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
sc.cycles.adaptive_threshold = .015
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 8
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
sc.render.filepath = os.path.join(OUT, f'{SHOT}-{FRAME:04d}.png')
bpy.ops.render.render(write_still=True)
print('FILM ' + json.dumps(info))
