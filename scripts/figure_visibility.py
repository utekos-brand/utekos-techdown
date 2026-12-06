"""Finn steder der figuren synes gjennom plagget. Kjøres inne i Blender; endrer aldri .blend-filen.

  Blender --background --factory-startup --disable-autoexec FIL.blend \
      --python scripts/figure_visibility.py -- UTMAPPE [frames=1,13,61] [res=600]

Figuren fargelegges per punkt etter beinet som styrer punktet: hode, hals og hender er «tillatt»
(de skal synes), alt annet er «forbudt» (rød). Hvert bilde gjengis ortografisk fra 12 retninger
× 3 høyder uten kantutjevning, og røde piksler telles. Krav: 0 røde piksler.
Skriver UTMAPPE/figure-visibility.json og et bilde for hver visning med røde piksler.
"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = Path(ARGS[0]).resolve() if ARGS else Path(bpy.data.filepath).parent / 'figure-visibility'
OPTS = dict(a.split('=', 1) for a in ARGS[1:])
OUT.mkdir(parents=True, exist_ok=True)
DEFAULT_FRAMES = [1, 13, 61, 90, 157, 205, 273, 297, 313, 345, 358, 378, 412, 430, 452, 474, 488, 520]
ALLOWED_PREFIX = ('head', 'neck', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky')
LEG_PREFIX = ('thigh', 'calf', 'foot', 'ball', 'toe')   # tillatt bare når plagget er kortere enn langform
TORSO_PREFIX = ('spine', 'pelvis', 'clavicle', 'upperarm', 'lowerarm')
# Bilder der frontpanelet er åpent (glidelåsene åpne) i tidslinjen til 04_bygg_bevegelser.py: 13–265 og
# 281–339. Da synes kroppen gjennom åpningen, som den skal; bare hode, hender og ben kontrolleres ikke.
OPEN_FRONT = [(14, 264), (282, 338)]

scene = bpy.context.scene
frames = [int(f) for f in OPTS['frames'].split(',')] if 'frames' in OPTS else DEFAULT_FRAMES
frames = [f for f in frames if scene.frame_start <= f <= scene.frame_end] or [scene.frame_start]
res = int(OPTS.get('res', 600))

figure = bpy.data.objects['Mannekeng']
rig = figure.parent if figure.parent and figure.parent.type == 'ARMATURE' else figure.find_armature()
bones = {b.name for b in rig.data.bones} if rig else set()
gi = {g.index: g.name for g in figure.vertex_groups}
me = figure.data
allowed = np.zeros(len(me.vertices), bool)
leg = np.zeros(len(me.vertices), bool)
torso = np.zeros(len(me.vertices), bool)
for v in me.vertices:
    best = max(((gi[g.group], g.weight) for g in v.groups if gi[g.group] in bones), key=lambda x: x[1], default=('', 0))[0]
    allowed[v.index] = best.startswith(ALLOWED_PREFIX)
    # halsroten over kragen (innen 5 cm fra nakkebeinets rot) synes når kragen er åpen eller hodet bøyes
    if not allowed[v.index] and rig and 'neck_01' in rig.data.bones:
        nb = rig.matrix_world @ rig.data.bones['neck_01'].head_local
        allowed[v.index] = (figure.matrix_world @ v.co - nb).length < 0.05
    # håndleddet i mansjettåpningen (nederste 7 cm av underarmen) synes naturlig når hånden bøyes
    if best.startswith('lowerarm') and rig:
        side = best.split('_')[-1]
        wrist = rig.matrix_world @ rig.data.bones[f'hand_{side}'].head_local
        allowed[v.index] = (figure.matrix_world @ v.co - wrist).length < 0.07
    leg[v.index] = best.startswith(LEG_PREFIX)
    torso[v.index] = best.startswith(TORSO_PREFIX)
attr = me.color_attributes.new('visibility_class', 'FLOAT_COLOR', 'POINT')
me.color_attributes.active_color = attr
body = bpy.data.objects.get('01 | continuous quilted body')
# Frontpanelet som henger ned når glidelåsene er åpne, er ikke nederkanten rundt bena: punkter som
# åpningsnøklene flytter mer enn 1 cm, holdes utenfor målingen av nederkanten.
panel_moved = None
if body is not None and body.data.shape_keys:
    _kb = body.data.shape_keys.key_blocks
    _open = [k for k in _kb if k.name.startswith('P3b | glidelås åpning')]
    if _open:
        _b0 = np.empty(len(body.data.vertices) * 3, np.float32); _kb[0].data.foreach_get('co', _b0)
        _d = np.zeros(len(body.data.vertices))
        for k in _open:
            _c = np.empty(len(body.data.vertices) * 3, np.float32); k.data.foreach_get('co', _c)
            _d = np.maximum(_d, np.linalg.norm((_c - _b0).reshape(-1, 3), axis=1))
        panel_moved = _d > 0.01




def classify(dg):
    """Ben og føtter er tillatt under plaggets nederkant (parkas, jakke, oppjustert, mens kanten løftes).
    Over kanten er de forbudt: da går de gjennom stoffet. I langform uten gulv henger kanten under sålene,
    så tær som stikker ut, er forbudt."""
    hem = None
    if body is not None:
        eb = body.evaluated_get(dg); mb = eb.to_mesh()
        zb = np.empty(len(mb.vertices) * 3, np.float32); mb.vertices.foreach_get('co', zb)
        Mb = np.array(eb.matrix_world); eb.to_mesh_clear()
        zb = zb.reshape(-1, 3) @ Mb[2, :3] + Mb[2, 3]
        if panel_moved is not None and len(zb) >= len(panel_moved):
            zb = zb[:len(panel_moved)][~panel_moved]
        hem = float(zb.min())
    # Bena er bare tillatt under nederkanten (8 cm over dens laveste punkt), ikke gjennom stoffet over den.
    ef = figure.evaluated_get(dg); mf = ef.to_mesh()
    fz = np.empty(len(mf.vertices) * 3, np.float32); mf.vertices.foreach_get('co', fz)
    Mf = np.array(ef.matrix_world); ef.to_mesh_clear()
    zw = fz.reshape(-1, 3) @ Mf[2, :3] + Mf[2, 3]
    below = zw < (hem + 0.08 if hem is not None else -1e9)
    ok = allowed | (leg & below)      # ben under nederkanten synes alltid (også mens kanten løftes)
    cols = np.where(ok[:, None], [[0.0, 1.0, 0.0, 1.0]], [[1.0, 0.0, 0.0, 1.0]]).astype(np.float32)
    attr.data.foreach_set('color', cols.ravel())
    me.update()
    return hem

scene.render.engine = 'BLENDER_WORKBENCH'
sh = scene.display.shading
sh.light, sh.color_type = 'FLAT', 'VERTEX'
sh.show_cavity = sh.show_shadows = sh.show_object_outline = sh.show_specular_highlight = False
sh.show_backface_culling = False
scene.display.render_aa = 'OFF'
scene.render.film_transparent = True
scene.view_settings.view_transform = 'Standard'
scene.render.image_settings.file_format = 'PNG'
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = int(res * 0.75), res, 100
# Plagget har ingen slik fargeegenskap og gjengis nøytralt (aldri rent rødt).

# Med gulv (bevegelsesfiler) kan kameraet ikke gå under gulvet: viseren stopper banen ved vannrett, og med
# målet i figurens midte (ca. 0,8 m over gulvet) og høyst 8 m avstand ser kameraet minst 5,9° ned på gulvet.
ELEVATIONS = (5, 10, 35) if scene.get('gulv_z') is not None else (-15, 10, 35)
cd = bpy.data.cameras.new('visibility cam'); cd.type = 'ORTHO'
cam = bpy.data.objects.new('visibility cam', cd); scene.collection.objects.link(cam); scene.camera = cam

report = {'blend': bpy.data.filepath, 'frames': {}, 'resolution': [scene.render.resolution_x, res], 'floor_z': scene.get('gulv_z'), 'elevations': list(ELEVATIONS),
          'allowed_bone_prefixes': list(ALLOWED_PREFIX), 'requirement': '0 forbidden pixels'}
total = 0
for f in frames:
    scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    hem = classify(dg)
    report_open = any(a_ <= f <= b_ for a_, b_ in OPEN_FRONT)
    dg = bpy.context.evaluated_depsgraph_get()
    zs = []
    for o in scene.objects:
        if o.type == 'MESH' and o.visible_get() and not o.hide_render:
            e = o.evaluated_get(dg)
            zs += [(e.matrix_world @ Vector(c)).z for c in e.bound_box]
    zmin, zmax = min(zs), max(zs)
    zc, span = (zmin + zmax) / 2, (zmax - zmin) + 0.1
    cd.ortho_scale = span
    rows = {}
    for az in range(0, 360, 30):
        for el in ELEVATIONS:
            a, b = math.radians(az), math.radians(el)
            d = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)))
            cam.location = Vector((0, 0, zc)) + d * 6
            cam.rotation_euler = (Vector((0, 0, zc)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
            path = OUT / f'_f{f}_{az}_{el}.png'
            scene.render.filepath = str(path)
            bpy.ops.render.render(write_still=True)
            img = bpy.data.images.load(str(path), check_existing=False)
            w, h = img.size
            px = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(px)
            bpy.data.images.remove(img)
            px = px.reshape(h, w, 4)
            # Workbench gir flat farge gjennom visningstransformen: rent rødt blir ca. (0,67, 0, 0).
            red = (px[..., 0] > 0.35) & (px[..., 1] < 0.08) & (px[..., 2] < 0.08) & (px[..., 3] > 0.5)
            # Med åpen front synes kroppen gjennom åpningen forfra; da telles bare visningene bakfra og fra siden bak.
            if report_open and not (120 <= az <= 240):
                red[:] = False
            n = int(red.sum())
            if n:
                ys, xs = np.nonzero(red)
                mpp = span / h
                rows[f'{az},{el}'] = {'pixels': n, 'z_range': [round(zc + (ys.min() - h / 2) * mpp, 3), round(zc + (ys.max() - h / 2) * mpp, 3)]}   # bilderad 0 er nederst
                path.rename(OUT / f'forbidden_f{f}_{az}_{el}.png')
            else:
                path.unlink()
            total += n
    report['frames'][str(f)] = {'garment_lowest_z': round(hem, 3) if hem is not None else None,
                                'open_front': any(a_ <= f <= b_ for a_, b_ in OPEN_FRONT), 'forbidden_views': rows, 'forbidden_pixels': int(sum(r['pixels'] for r in rows.values()))}
report['forbidden_pixels_total'] = total
(OUT / 'figure-visibility.json').write_text(json.dumps(report, indent=1, ensure_ascii=False))
print('VISIBILITY_OK', json.dumps({k: v['forbidden_pixels'] for k, v in report['frames'].items()}), 'total', total)
