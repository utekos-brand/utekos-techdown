"""Sammenlign modellens ytre omriss med omrisset i ekte produktbilder. Kjøres inne i Blender.

  Blender --background --factory-startup --disable-autoexec FIL.blend \
      --python scripts/photo_silhouette.py -- UTMAPPE [frame=N] [ids=front-full,back-parkas]

Leser references/silhouette-calibration.json. Skriver UTMAPPE/silhouette-report.json og ett
overleggsbilde per sammenligning (grå = begge, blå = bare modell, oransje = bare bilde,
rød kant = bildets omriss). Endrer aldri .blend-filen.

Bildet gir form og proporsjoner, ikke fysiske mål. Skalaen settes etter hettas bredde og topp,
som er den delen modell og bilde deler uten tvil. Avvik oppgis i cm per side i modellens skala;
positivt tall betyr at modellen stikker lenger ut enn bildet.
"""
import hashlib
import json
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
CAL = json.loads((ROOT / 'references/silhouette-calibration.json').read_text())
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = Path(ARGS[0]).resolve() if ARGS else ROOT / 'build/silhouette'
OPTS = dict(a.split('=', 1) for a in ARGS[1:])
OUT.mkdir(parents=True, exist_ok=True)
PPM = float(CAL['render']['px_per_m'])


# ---------- binære masker med numpy (scipy finnes ikke i Blenders Python) ----------

def dilate(m):
    out = m.copy()
    out[1:] |= m[:-1]; out[:-1] |= m[1:]; out[:, 1:] |= m[:, :-1]; out[:, :-1] |= m[:, 1:]
    return out


def erode(m):
    return ~dilate(~m)


def reconstruct(seed, mask):
    """Geodetisk rekonstruksjon: alt i masken som henger sammen med frøet."""
    cur = seed & mask
    while True:
        nxt = cur
        for _ in range(16):
            nxt = dilate(nxt) & mask
        if np.array_equal(nxt, cur):
            return cur
        cur = nxt


def clean(mask):
    """Lukking, største sammenhengende del rundt massesenteret, fylte hull."""
    m = erode(dilate(dilate(dilate(mask))))
    m = erode(erode(m))
    ys, xs = np.nonzero(m)
    cy, cx = ys.mean(), xs.mean()
    i = np.argmin((ys - cy) ** 2 + (xs - cx) ** 2)
    seed = np.zeros_like(m); seed[ys[i], xs[i]] = True
    part = reconstruct(seed, m)
    border = np.zeros_like(part)
    border[0, :] = border[-1, :] = border[:, 0] = border[:, -1] = True
    outside = reconstruct(border & ~part, ~part)
    return ~outside, float(part.sum() / max(m.sum(), 1))


def load_pixels(path, height=None):
    img = bpy.data.images.load(str(path), check_existing=False)
    if height and img.size[1] > height:
        img.scale(int(round(img.size[0] * height / img.size[1])), height)
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)[::-1]          # rad 0 øverst


def photo_mask(path, distance):
    px = load_pixels(path, int(CAL['render']['photo_working_height_px']))
    rgb, alpha = px[..., :3], px[..., 3]
    if alpha.min() < 0.98:
        raw = alpha > 0.5
    else:
        edge = np.concatenate([rgb[:12].reshape(-1, 3), rgb[:, :12].reshape(-1, 3), rgb[:, -12:].reshape(-1, 3)])
        bg = np.median(edge, 0)
        raw = np.linalg.norm(rgb - bg, axis=2) > distance
    return clean(raw)


# ---------- modellens maske ----------

def product_objects(scene):
    hide = CAL['render']['hide_name_contains']
    coll = bpy.data.collections.get('TechDown | product geometry')
    pool = set(coll.all_objects) if coll else set(scene.objects)
    return [o for o in scene.objects if o.type in {'MESH', 'CURVE'} and o in pool and o.visible_get()
            and not o.hide_render and not any(h.lower() in o.name.lower() for h in hide)]


def render_mask(scene, view, frame):
    scene.frame_set(frame)
    keep = set(product_objects(scene))
    for o in scene.objects:
        if o.type in {'MESH', 'CURVE', 'SURFACE', 'FONT', 'GPENCIL', 'VOLUME'} and o not in keep:
            o.hide_render = True
    dg = bpy.context.evaluated_depsgraph_get()
    zs = []
    for o in keep:
        e = o.evaluated_get(dg)
        zs += [(e.matrix_world @ Vector(c)).z for c in e.bound_box]
    zmin, zmax = min(zs), max(zs)
    scene.render.engine = 'BLENDER_WORKBENCH'
    sh = scene.display.shading
    sh.light, sh.color_type, sh.single_color = 'FLAT', 'SINGLE', (1, 1, 1)
    sh.show_cavity = sh.show_shadows = sh.show_object_outline = False
    scene.display.render_aa = 'OFF'
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    span = (zmax - zmin) + 0.2
    rx, ry = int(round(1.0 * PPM)), int(round(span * PPM))
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = rx, ry, 100
    cd = bpy.data.cameras.new('silhouette cam'); cd.type = 'ORTHO'; cd.ortho_scale = max(rx, ry) / PPM
    cam = bpy.data.objects.new('silhouette cam', cd); scene.collection.objects.link(cam); scene.camera = cam
    zc = (zmin + zmax) / 2
    cam.location = Vector((0, -6 if view == 'front' else 6, zc))
    cam.rotation_euler = (Vector((0, 0, zc)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    path = OUT / f'_model-{view}-{frame}.png'
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    px = load_pixels(path)
    path.unlink()
    bpy.data.objects.remove(cam); bpy.data.cameras.remove(cd)
    return px[..., 3] > 0.5, zc, ry


# ---------- justering og avvik ----------

def hood(mask):
    """Hettens topp, bredde og midtlinje.

    Hetta er radene fra toppen til bredden første gang passerer 1,6 x hettens største bredde
    hittil, tidligst 6 % av plaggets høyde under toppen (så de smale toppradene ikke avslutter
    søket)."""
    rows = np.nonzero(mask.any(1))[0]
    top, bottom = rows[0], rows[-1]
    min_rows = int(0.06 * (bottom - top))
    widths, centres = [], []
    for y in range(top, bottom + 1):
        xs = np.nonzero(mask[y])[0]
        w = xs[-1] - xs[0] + 1 if len(xs) else 0
        if len(widths) > min_rows and w > 1.6 * max(widths):
            break
        widths.append(w); centres.append((xs[0] + xs[-1]) / 2 if len(xs) else np.nan)
    widths = np.array(widths, float)
    upper = np.array(centres[:max(1, int(0.7 * len(centres)))])
    return top, float(widths.max()), float(np.nanmedian(upper))


def edges(mask, y):
    if y < 0 or y >= mask.shape[0]:
        return None
    xs = np.nonzero(mask[y])[0]
    return (xs[0], xs[-1]) if len(xs) else None


def outer_contour(mask, top, depth):
    """Ytre omriss ned til `depth` rader under toppen: radenes ytterpunkter og kolonnenes øverste punkt.
    Indre kanter (glipe mellom arm og kropp) tas ikke med."""
    pts = set()
    for y in range(top, min(mask.shape[0], top + depth)):
        e = edges(mask, y)
        if e:
            pts.add((y, e[0])); pts.add((y, e[1]))
    sub = mask[top:top + depth]
    cols = np.nonzero(sub.any(0))[0]
    for x in cols:
        pts.add((top + int(np.argmax(sub[:, x])), int(x)))
    return np.array(sorted(pts), float)


def compare(cfg, model, pm):
    mt, mw, mc = hood(model)
    pt, pw, pc = hood(pm)
    s = mw / pw                                    # modellpiksler per bildepiksel
    # Høyde: hettas breddeprofil (3–21 cm under toppen) passes inn med en loddrett forskyvning på
    # høyst ±6 cm. Toppen alene er ikke stabil når hetta står spissere i bildet.
    def wprof(m, top, scale, off):
        out = []
        for cm in range(3, 22):
            y = int(round(top + (cm / 100 * PPM + off) / scale))
            e = edges(m, y)
            out.append((e[1] - e[0]) * scale if e else 0.0)
        return np.array(out)
    mprof = wprof(model, mt, 1.0, 0.0)
    offs = np.arange(-0.06, 0.0605, 0.0025) * PPM
    errs = [np.abs(wprof(pm, pt, s, o) - mprof).mean() for o in offs]
    v_off = float(offs[int(np.argmin(errs))])
    pt = pt + v_off / s
    v_off_cm = round(v_off / PPM * 100, 2)
    bands = CAL['bands_cm_below_hood_top']
    depth = int((max(b[1] for b in bands.values()) + 4) / 100 * PPM)
    mpts = outer_contour(model, mt, depth)
    p_top = int(np.nonzero(pm.any(1))[0][0])
    ppts = outer_contour(pm, p_top, int(depth / s + max(0.0, pt - p_top)) + 2)
    ppts = np.c_[mt + (ppts[:, 0] - pt) * s, mc + (ppts[:, 1] - pc) * s]     # i modellpiksler
    h, w = model.shape
    yy = np.clip(np.round(pt + (mpts[:, 0] - mt) / s).astype(int), 0, pm.shape[0] - 1)
    xx = np.clip(np.round(pc + (mpts[:, 1] - mc) / s).astype(int), 0, pm.shape[1] - 1)
    inside = pm[yy, xx]
    dist = np.empty(len(mpts))
    for i in range(0, len(mpts), 512):
        d = mpts[i:i + 512, None, :] - ppts[None, :, :]
        dist[i:i + 512] = np.sqrt((d ** 2).sum(-1)).min(1)
    signed = np.where(inside, -dist, dist) / PPM * 100       # cm, + = modellen stikker ut
    d_cm = (mpts[:, 0] - mt) / PPM * 100
    side = np.where(mpts[:, 1] < mc, 'image_left', 'image_right')
    out = {}
    for name, (lo, hi) in bands.items():
        band = {}
        for k in ('image_left', 'image_right'):
            v = signed[(d_cm >= lo) & (d_cm < hi) & (side == k)]
            if not len(v):
                continue
            a = np.abs(v)
            band[k] = dict(p95_abs_cm=round(float(np.percentile(a, 95)), 1), max_abs_cm=round(float(a.max()), 1),
                           p95_out_cm=round(float(np.percentile(np.maximum(v, 0), 95)), 1),
                           p95_in_cm=round(float(np.percentile(np.maximum(-v, 0), 95)), 1),
                           mean_cm=round(float(v.mean()), 1), min_cm=round(float(v.min()), 1), max_cm=round(float(v.max()), 1))
        if not band:
            continue
        tol = CAL['proposed_tolerance_cm_per_side'].get(name)
        if tol is not None:
            sides = [band[k] for k in ('image_left', 'image_right') if k in band]
            band['proposed_tolerance_cm'] = tol
            band['within_proposed_tolerance'] = bool(all(b['p95_out_cm'] <= tol['out'] and b['p95_in_cm'] <= tol['in']
                                                         for b in sides))
        out[name] = band
    # bredder per høyde (2 cm trinn), for å se hvor omrisset avviker
    profile = []
    for cm in range(0, int(max(v[1] for v in bands.values())) + 1, 2):
        y = int(mt + cm / 100 * PPM)
        a = edges(model, y); e = edges(pm, int(round(pt + (y - mt) / s)))
        if a is None or e is None:
            continue
        profile.append(dict(cm_below_hood_top=cm, model_half_left=round((mc - a[0]) / PPM * 100, 1),
                            model_half_right=round((a[1] - mc) / PPM * 100, 1),
                            photo_half_left=round((pc - e[0]) * s / PPM * 100, 1), photo_half_right=round((e[1] - pc) * s / PPM * 100, 1)))
    return dict(scale_model_px_per_photo_px=round(float(s), 5), hood_width_model_cm=round(mw / PPM * 100, 1),
                vertical_offset_cm=v_off_cm, metric='Avstand fra modellens ytre omriss til bildets ytre omriss, p95 per side og bånd',
                bands=out, width_profile=profile), (mt, mc, pt, pc, s)


def overlay(model, pm, align, path):
    mt, mc, pt, pc, s = align
    h, w = model.shape
    yy, xx = np.mgrid[0:h, 0:w]
    py = np.round(pt + (yy - mt) / s).astype(int); px = np.round(pc + (xx - mc) / s).astype(int)
    ok = (py >= 0) & (py < pm.shape[0]) & (px >= 0) & (px < pm.shape[1])
    ph = np.zeros_like(model); ph[ok] = pm[py[ok], px[ok]]
    img = np.zeros((h, w, 4), np.float32); img[..., 3] = 1
    img[model & ph, :3] = (.78, .78, .8); img[model & ~ph, :3] = (.27, .43, .86); img[ph & ~model, :3] = (.9, .47, .16)
    img[ph & ~erode(erode(ph)), :3] = (1, .16, .16)
    for cm in range(0, 90, 6):
        y = int(mt + cm / 100 * PPM)
        if y < h:
            img[y, :25, :3] = 1
    im = bpy.data.images.new(path.stem, w, h, alpha=True)
    im.pixels.foreach_set(img[::-1].ravel())
    im.filepath_raw = str(path); im.file_format = 'PNG'; im.save()
    bpy.data.images.remove(im)


def main():
    scene = bpy.context.scene
    ids = OPTS.get('ids', '').split(',') if OPTS.get('ids') else None
    report = dict(blend=bpy.data.filepath, blend_sha256=hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest(),
                  calibration_status=CAL['status'], limits=CAL['limits'], comparisons={})
    for cfg in CAL['comparisons']:
        if ids and cfg['id'] not in ids:
            continue
        photo = ROOT / cfg['photo']
        sha = hashlib.sha256(photo.read_bytes()).hexdigest()
        if sha != cfg['photo_sha256']:
            raise RuntimeError(f'Referansebildet er endret: {photo}')
        frame = int(OPTS.get('frame', cfg['frame']))
        if frame > scene.frame_end:
            frame = scene.frame_start
        pm, kept = photo_mask(photo, cfg['background_distance'])
        model, _, _ = render_mask(scene, cfg['view'], frame)
        res, align = compare(cfg, model, pm)
        res.update(view=cfg['view'], frame=frame, photo=cfg['photo'], photo_component_share=round(kept, 3))
        overlay(model, pm, align, OUT / f'overlay-{cfg["id"]}.png')
        report['comparisons'][cfg['id']] = res
    checks = [b['within_proposed_tolerance'] for c in report['comparisons'].values()
              for b in c['bands'].values() if 'within_proposed_tolerance' in b]
    report['all_within_proposed_tolerance'] = bool(checks) and all(checks)
    (OUT / 'silhouette-report.json').write_text(json.dumps(report, indent=1, ensure_ascii=False))
    summary = {cid: {b: [[v[k]['p95_out_cm'], v[k]['p95_in_cm']] for k in ('image_left', 'image_right') if k in v]
                     + (['OK' if v['within_proposed_tolerance'] else 'AVVIK'] if 'within_proposed_tolerance' in v else [])
                     for b, v in c['bands'].items()} for cid, c in report['comparisons'].items()}
    print('SILHOUETTE_OK', json.dumps(dict(summary=summary, pass_=report['all_within_proposed_tolerance'])))


main()
