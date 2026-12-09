"""Run inside Blender on a saved ad scene: render frames of one format.

blender -b ads/scenes/<seq>.blend -P scripts/ads_render.py -- <seq> <format> <outdir> <scale> <samples> [first last]

Each output frame (30 fps) shows the source animation (24 fps) at a fractional frame from the time map,
and the camera at its pose on the path. Finished frames are skipped, so a stopped render resumes.
"""
import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import ads_timing  # noqa: E402

args = sys.argv[sys.argv.index('--') + 1:]
SEQUENCE, FMT, OUTDIR, SCALE, SAMPLES = args[:5]
CONFIG = ads_timing.load()
SEQ = CONFIG['sequences'][SEQUENCE]
FPS = CONFIG['fps']
times = ads_timing.output_times(SEQ, FPS)
first, last = (int(args[5]), int(args[6])) if len(args) >= 7 else (0, len(times) - 1)
STEP = int(args[7]) if len(args) >= 8 else 1  # >1 renders every Nth frame, for look checks
ENGINE = args[8] if len(args) >= 9 else 'cycles'  # 'eevee' for a fast draft
out = Path(OUTDIR)
out.mkdir(parents=True, exist_ok=True)

scene = bpy.context.scene
if scene.get('ad_sequence') != SEQUENCE:
    raise RuntimeError(f'Scene is {scene.get("ad_sequence")}, not {SEQUENCE}')

prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('METAL', 'OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
    try:
        prefs.compute_device_type = kind
    except TypeError:
        continue
    prefs.get_devices()
    gpus = [d for d in prefs.devices if d.type == kind]
    if gpus:
        for d in prefs.devices:
            d.use = d.type == kind
        scene.cycles.device = 'GPU'
        break
else:
    scene.cycles.device = 'CPU'

if ENGINE == 'eevee':
    # Fast draft: Blender's real-time engine. Same scene, lights and camera; approximated shadows and
    # reflections. The enum is BLENDER_EEVEE in Blender 5, BLENDER_EEVEE_NEXT in 4.2-4.x.
    engines = {e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items}
    scene.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in engines else 'BLENDER_EEVEE_NEXT'
    scene.eevee.taa_render_samples = int(SAMPLES)
    if hasattr(scene.eevee, 'use_raytracing'):
        scene.eevee.use_raytracing = True
else:
    scene.render.use_persistent_data = True

size = CONFIG['formats'][FMT]
scene.render.resolution_x = round(size['width'] * float(SCALE) / 2) * 2
scene.render.resolution_y = round(size['height'] * float(SCALE) / 2) * 2
scene.render.resolution_percentage = 100
scene.cycles.samples = int(SAMPLES)
scene.cycles.seed = 0
scene.cycles.use_animated_seed = False
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.color_depth = '16'
camera = bpy.data.objects[f'Annonse | kamera {FMT}']
scene.camera = camera

log = []
for i in range(first, last + 1, STEP):
    path = out / f'frame_{i:04d}.png'
    t = times[i]
    src = ads_timing.source_frame(SEQ, t)
    log.append({'frame': i, 't': round(t, 5), 'source_frame': round(src, 4)})
    if path.exists():
        continue
    whole = int(src)
    scene.frame_set(whole, subframe=src - whole)
    pose = ads_timing.camera(SEQ, FMT, t)
    camera.location = pose['location']
    camera.rotation_euler = (Vector(pose['target']) - Vector(pose['location'])).to_track_quat('-Z', 'Y').to_euler()
    camera.data.lens = pose['focal']
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    print('AD_FRAME', SEQUENCE, FMT, i, round(src, 3), flush=True)

(out / f'frames-{first:04d}-{last:04d}.json').write_text(json.dumps({
    'sequence': SEQUENCE, 'format': FMT, 'scale': float(SCALE), 'samples': int(SAMPLES), 'fps': FPS,
    'resolution': [scene.render.resolution_x, scene.render.resolution_y], 'device': scene.cycles.device, 'engine': scene.render.engine,
    'blender': bpy.app.version_string, 'frames': log}, indent=1) + '\n')
print('AD_RENDER_OK', SEQUENCE, FMT, first, last)
