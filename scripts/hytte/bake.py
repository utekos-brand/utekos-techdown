"""Baker stua eller terrassen i Cycles og pakker den for filmstudioet (assets/studio/hytte/).

    python scripts/hytte/bake.py <ut-mappe> [--scene stue|ute] [--light 2048] [--albedo 4096] [--samples 64] [--only rom,mobler]

Filene heter stue-* for stua og ute-* for terrassen. Per bakegruppe (stue: rom, mobler; ute: dekk,
terrasse, utemobler, terreng) skrives:
    stue-<gruppe>.glb          én sammenslått maske med én UV-atlas
    stue-<gruppe>-farge.webp   grunnfarge (sRGB)
    stue-<gruppe>-lys.webp     bakt lys, kodet (L / K) ** (1 / 2.2)
    stue-<gruppe>-ruhet.webp   ruhet
I tillegg stue-lys.glb (lysende flater og glass, navngitt per materiale), stue-miljo.hdr
(refleksjonskart fra figurens plass) og stue.json (koding, mål og punkter).
"""
import argparse
import json
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from mathutils import Matrix
from PIL import Image
import cv2

import hytte_lib as L
import stue

GAMMA = 2.2


def log(*a):
    print(f'[{time.strftime("%H:%M:%S")}]', *a, flush=True)


def select(objs, active=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]


def apply_transform(ob):
    ob.data.transform(ob.matrix_world)
    ob.matrix_world = Matrix.Identity(4)
    if ob.matrix_world.determinant() < 0:
        ob.data.flip_normals()


def uv_area(me):
    uv = np.empty(len(me.loops) * 2, 'f')
    me.uv_layers.active.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    total = 0.
    for p in me.polygons:
        pts = uv[p.loop_start:p.loop_start + p.loop_total]
        x, y = pts[:, 0], pts[:, 1]
        total += .5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))
    return total, uv


def unwrap(ob):
    """Egen utbretting per objekt, skalert til samme tekseltetthet × objektets vekt. Objekter merket
    uv = 'plan' har allerede en utbretting rett ovenfra (terrenget) og beholder den."""
    me = ob.data
    if ob.get('uv') != 'plan':
        while len(me.uv_layers) > 1:
            me.uv_layers.remove(me.uv_layers[-1])
        if not me.uv_layers:
            me.uv_layers.new(name='atlas')
        me.uv_layers[0].name = 'atlas'
        select([ob])
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0., area_weight=0., correct_aspect=True, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
    a3 = sum(p.area for p in me.polygons)
    a2, uv = uv_area(me)
    if a2 > 1e-12:
        uv *= math.sqrt(a3 / a2) * float(ob.get('tw', 1.))
        me.uv_layers.active.data.foreach_set('uv', uv.ravel())


def join_group(name, margin=.0028):
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.get('grp') == name]
    log(name, len(objs), 'objekter')
    for o in objs:
        if o.data.users > 1:
            o.data = o.data.copy()
        if o.modifiers:
            L.apply_mods(o)
        apply_transform(o)
        unwrap(o)
    weighted = sum(sum(p.area for p in o.data.polygons) * float(o.get('tw', 1.)) ** 2 for o in objs)
    select(objs)
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = 'Bakt ' + name
    ob['vektet'] = weighted
    ob['grp'] = name
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=margin, shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT')
    a3 = sum(p.area for p in ob.data.polygons)
    a2, _ = uv_area(ob.data)
    log(name, f'{len(ob.data.polygons)} flater, {a3:.1f} m², UV-dekning {a2 * 100:.0f} %, tetthet ved vekt 1: {math.sqrt(a2 / ob["vektet"]) * 4096:.0f} px/m i 4096')
    return ob


def target_nodes(ob, image):
    for slot in ob.material_slots:
        nt = slot.material.node_tree
        node = nt.nodes.get('bake') or nt.nodes.new('ShaderNodeTexImage')
        node.name = 'bake'
        node.image = image
        for n in nt.nodes:
            n.select = False
        node.select = True
        nt.nodes.active = node


def pixels(image):
    w, h = image.size
    a = np.empty(w * h * 4, 'f')
    image.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::-1]


def bake(ob, kind, size, samples, **kw):
    img = bpy.data.images.new(f'{ob.name}-{kind}', size, size, alpha=True, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    target_nodes(ob, img)
    select([ob])
    sc = bpy.context.scene
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = False
    sc.cycles.use_denoising = False
    t = time.time()
    bpy.ops.object.bake(margin=0, use_clear=True, **kw)
    a = pixels(img)
    bpy.data.images.remove(img)
    log(ob.name, kind, f'{size}px {samples} spp: {time.time() - t:.0f} s')
    return a


def fill(rgb, mask, rounds=12):
    """Trekker fargene ut over kantene på UV-øyene, så filtrering ikke henter svart."""
    rgb = rgb * mask[..., None]
    m = mask.astype('f')
    for _ in range(rounds):
        b = cv2.blur(rgb, (3, 3))
        bm = cv2.blur(m, (3, 3))
        new = (m < .5) & (bm > 1e-4)
        rgb[new] = b[new] / bm[new][:, None]
        m[new] = 1.
    return rgb


_oidn = None


def denoise(rgb):
    """Støyfjerning for lyskart med Intel Open Image Denoise (filteret RTLightmap)."""
    global _oidn
    if _oidn is None:
        import ctypes
        import importlib.util
        lib = os.path.join(os.path.dirname(importlib.util.find_spec('oidn').origin), 'lib.linux.x64', 'libtbb.so.12')
        if os.path.exists(lib):
            ctypes.CDLL(lib, mode=ctypes.RTLD_GLOBAL)
        import oidn
        _oidn = oidn
    o = _oidn
    src = np.ascontiguousarray(rgb, dtype=np.float32)
    out = np.zeros_like(src)
    dev = o.NewDevice()
    o.CommitDevice(dev)
    f = o.NewFilter(dev, 'RTLightmap')
    h, w = src.shape[:2]
    o.SetSharedFilterImage(f, 'color', src, o.FORMAT_FLOAT3, w, h)
    o.SetSharedFilterImage(f, 'output', out, o.FORMAT_FLOAT3, w, h)
    o.CommitFilter(f)
    o.ExecuteFilter(f)
    o.ReleaseFilter(f)
    o.ReleaseDevice(dev)
    return out


def to_srgb(lin):
    lin = np.clip(lin, 0, 1)
    return np.where(lin <= .0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - .055)


def webp(path, rgb01, quality):
    Image.fromarray((np.clip(rgb01, 0, 1) * 255 + .5).astype('u1')).save(path, 'WEBP', quality=quality, method=6)
    return os.path.getsize(path)


def export_glb(path, objs, materials='EXPORT'):
    select(objs)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_texcoords=True, export_normals=True, export_materials=materials,
                              export_apply=False, export_cameras=False, export_lights=False,
                              export_animations=False, export_attributes=False)
    return os.path.getsize(path)


def probe(path, pos, size=512, samples=96):
    """Refleksjonskart fra figurens plass. Midten av bildet vender mot +X (three.js: +X)."""
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('Sonde')
    cam.type = 'PANO'
    cam.panorama_type = 'EQUIRECTANGULAR'
    ob = bpy.data.objects.new('Sonde', cam)
    L.link(ob)
    ob.location = pos
    ob.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
    sc.camera = ob
    sc.render.resolution_x, sc.render.resolution_y = size, size // 2
    sc.render.resolution_percentage = 100
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.use_denoising = True
    sc.render.image_settings.file_format = 'HDR'
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(ob)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--scene', default='stue', choices=('stue', 'ute'))
    ap.add_argument('--light', type=int, default=2048)
    ap.add_argument('--albedo', type=int, default=4096)
    ap.add_argument('--samples', type=int, default=64)
    ap.add_argument('--only', default='')
    ap.add_argument('--blend', default='')
    ap.add_argument('--lib', default=L.library())
    a = ap.parse_args(L.argv())
    os.makedirs(a.out, exist_ok=True)
    pre = a.scene
    # Punkter studioet trenger (i settets koordinater: x, y opp, z = -Y).
    def pt(v):
        return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]
    if a.scene == 'stue':
        sc = stue.build()
        names = ('rom', 'mobler')
        meta = {'koding': {'gamma': GAMMA}, 'grupper': {}, 'rom': {'x0': stue.X0, 'x1': stue.X1, 'z0': -stue.Y1, 'z1': -stue.Y0, 'h': stue.H},
                'figur': {'x': stue.FIG[0], 'z': -stue.FIG[1]}, 'punkter': {}}
        meta['punkter']['bal'] = pt(bpy.data.objects['Bål'].location)
        S = stue.SOFA
        meta['punkter']['sofa'] = {'x': S['cx'] - .46, 'y': .47, 'z': -(S['yb'] - S['depth'] + .34), 'yaw': 0.}
        front = -math.pi / 2 + stue.STOVE['face']
        meta['ovn'] = {'x': stue.STOVE['x'], 'z': -stue.STOVE['y'],
                       'fx': round(math.cos(front), 4), 'fz': round(-math.sin(front), 4)}
        probe_at, probe_size = (stue.FIG[0], stue.FIG[1], 1.15), 512
    else:
        import ute
        sc = ute.build(a.lib)
        names = ('dekk', 'terrasse', 'utemobler', 'terreng')
        meta = {'koding': {'gamma': GAMMA}, 'grupper': {}, 'punkter': {}, **ute.meta()}
        probe_at, probe_size = (0., 0., 1.15), 1024
    sc.render.engine = 'CYCLES'
    sc.cycles.bake_type = 'DIFFUSE'
    bpy.context.view_layer.update()
    meta['punkter']['flammer'] = [{'navn': o.name, 'p': pt(o.matrix_world.translation), 's': round(o.scale[0], 3), 'lys': o.name.startswith('Lysflamme') or o.name.endswith(' flamme')}
                                  for o in sc.objects if o.get('flame')]

    groups = {}
    for name in names:
        groups[name] = join_group(name, .0028 if a.scene == 'stue' else .0016)
    if a.blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend))

    for name in (a.only.split(',') if a.only else names):
        ob = groups[name]
        alb = bake(ob, 'farge', a.albedo, 6, type='DIFFUSE', pass_filter={'COLOR'})
        rough = bake(ob, 'ruhet', a.albedo // (2 if a.scene == 'stue' else 4), 2, type='ROUGHNESS')
        light = bake(ob, 'lys', a.light, a.samples, type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
        np.save(os.path.join(a.out, f'raa-{pre}-{name}-lys.npy'), light.astype('f2'))
        mask = alb[..., 3] > .5
        sizes = {}
        sizes['farge'] = webp(os.path.join(a.out, f'{pre}-{name}-farge.webp'), to_srgb(fill(alb[..., :3], mask, 16)), 86)
        rm = rough[..., 3] > .5
        sizes['ruhet'] = webp(os.path.join(a.out, f'{pre}-{name}-ruhet.webp'), fill(rough[..., :3], rm, 8), 84)
        lm = light[..., 3] > .5
        lit = denoise(fill(np.nan_to_num(light[..., :3]), lm, 10))
        k = float(np.percentile(lit[lm], 99.9)) * 1.05
        sizes['lys'] = webp(os.path.join(a.out, f'{pre}-{name}-lys.webp'), (np.clip(lit, 0, k) / k) ** (1 / GAMMA), 92)
        meta['grupper'][name] = {'k': round(k, 4), 'trekanter': sum(len(p.vertices) - 2 for p in ob.data.polygons), 'bytes': sizes}
        log(name, 'K =', round(k, 3), sizes)
    # Refleksjonskartet rendres mens alle originalmaterialene fortsatt sitter på flatene.
    probe(os.path.join(a.out, f'{pre}-miljo.hdr'), probe_at, size=probe_size)

    # Først nå, etter alle bakepass og refleksjonskartet, byttes materialene ut for eksport.
    for name in (a.only.split(',') if a.only else names):
        ob = groups[name]
        # Én flate, ett materiale: studioet setter inn det bakte materialet etter navn.
        ob.data.materials.clear()
        ob.data.materials.append(bpy.data.materials.new('bakt-' + name))
        for extra_attr in ('pref', 'tone'):
            if extra_attr in ob.data.attributes:
                ob.data.attributes.remove(ob.data.attributes[extra_attr])
        meta['grupper'][name]['bytes']['glb'] = export_glb(os.path.join(a.out, f'{pre}-{name}.glb'), [ob])

    # Lysende flater, glass og skyvefløy: eksporteres med materialnavn, studioet gir dem egne materialer.
    extra = [o for o in sc.objects if o.type == 'MESH' and o.get('grp') in ('lys', 'glass', 'dør')]
    for o in extra:
        o.hide_render = False
        for extra_attr in ('pref', 'tone'):
            if extra_attr in o.data.attributes:
                o.data.attributes.remove(o.data.attributes[extra_attr])
    meta['lys_bytes'] = export_glb(os.path.join(a.out, f'{pre}-lys.glb'), extra)
    for o in extra:
        if o.get('grp') == 'glass' or o.get('glass'):
            o.hide_render = True
    meta['materialer'] = {m.name: {'farge': [round(c, 4) for c in m.node_tree.nodes['Emission'].inputs['Color'].default_value[:3]],
                                   'styrke': m.node_tree.nodes['Emission'].inputs['Strength'].default_value}
                          for m in bpy.data.materials if m.get('emit') and m.users}
    # Med --only beholdes verdiene for gruppene som ikke ble bakt på nytt.
    path = os.path.join(a.out, f'{pre}.json')
    if a.only and os.path.exists(path):
        with open(path) as f:
            meta['grupper'] = {**json.load(f).get('grupper', {}), **meta['grupper']}
    with open(path, 'w') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    log('ferdig')


if __name__ == '__main__':
    main()
