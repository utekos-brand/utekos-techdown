"""Ad sequences for Meta and Snapchat: build scenes, render, encode and verify.

  .venv/bin/python scripts/ads.py check
  .venv/bin/python scripts/ads.py scenes [sequence ...]
  .venv/bin/python scripts/ads.py preview [sequence ...]           # 0.25 scale, 24 samples, both formats
  .venv/bin/python scripts/ads.py final [sequence ...]             # full size
  .venv/bin/python scripts/ads.py encode <render dir> [sequence ...]
  .venv/bin/python scripts/ads.py verify <video dir>

Renders go to ads/out/ (ignored by Git). Source .blend files are never written.
"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import ads_timing  # noqa: E402

CONFIG = ads_timing.load()
SCENES = ROOT / 'ads' / 'scenes'
OUT = ROOT / 'ads' / 'out'


def blender():
    for candidate in (os.environ.get('BLENDER_BIN'), shutil.which('blender'),
                      '/Applications/Blender.app/Contents/MacOS/Blender'):
        if candidate and Path(candidate).is_file():
            return candidate
    raise SystemExit('Blender not found. Set BLENDER_BIN.')


def ffmpeg(tool='ffmpeg'):
    found = shutil.which(tool) or (f'/opt/homebrew/bin/{tool}' if Path(f'/opt/homebrew/bin/{tool}').exists() else None)
    if not found:
        raise SystemExit(f'{tool} not found (brew install ffmpeg)')
    return found


def names(selected):
    all_names = list(CONFIG['sequences'])
    for n in selected:
        if n not in all_names:
            raise SystemExit(f'Unknown sequence {n}; choose from {all_names}')
    return selected or all_names


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def check():
    problems = ads_timing.validate(CONFIG)
    for p in problems:
        print('PROBLEM', p)
    if problems:
        raise SystemExit(1)
    print('Config OK:', ', '.join(f'{n} {s["duration"]} s' for n, s in CONFIG['sequences'].items()))


def scenes(selected):
    check()
    source = ROOT / CONFIG['source']
    before = sha(source)
    for name in names(selected):
        out = SCENES / f'techdown-annonse-{name}.blend'
        subprocess.run([blender(), '-b', str(source), '--python-exit-code', '1', '-P',
                        str(ROOT / 'scripts' / 'ads_scene.py'), '--', name, str(out)], check=True)
    if sha(source) != before:
        raise SystemExit('Source .blend changed')
    print('Source unchanged:', before)


def render(selected, scale, samples, label, formats, step=1, engine='cycles'):
    check()
    for name in names(selected):
        scene = SCENES / f'techdown-annonse-{name}.blend'
        if not scene.exists():
            raise SystemExit(f'Missing {scene}; run scenes first')
        for fmt in formats:
            target = OUT / label / name / fmt
            subprocess.run([blender(), '-b', str(scene), '--python-exit-code', '1', '-P',
                            str(ROOT / 'scripts' / 'ads_render.py'), '--', name, fmt, str(target),
                            str(scale), str(samples), '0', str(ads_timing.frame_count(CONFIG['sequences'][name], CONFIG['fps']) - 1),
                            str(step), engine], check=True)


def encode(render_dir, selected, crf):
    render_dir = Path(render_dir)
    out = render_dir / 'mp4'
    out.mkdir(parents=True, exist_ok=True)
    fps = CONFIG['fps']
    for name in names(selected):
        for fmt in CONFIG['formats']:
            frames = render_dir / name / fmt
            if not (frames / 'frame_0000.png').exists():
                continue
            count = len(list(frames.glob('frame_*.png')))
            expected = ads_timing.frame_count(CONFIG['sequences'][name], fps)
            if count != expected:
                raise SystemExit(f'{frames}: {count} frames, expected {expected}')
            video = out / f'techdown-{name}-{fmt}.mp4'
            subprocess.run([ffmpeg(), '-y', '-hide_banner', '-loglevel', 'error',
                            '-framerate', str(fps), '-i', str(frames / 'frame_%04d.png'),
                            '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1',
                            '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '5.1', '-preset', 'slow',
                            '-crf', str(crf), '-x264-params', 'keyint=30:min-keyint=30:scenecut=0',
                            '-r', str(fps), '-fps_mode', 'cfr',
                            '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
                            '-movflags', '+faststart', '-an', str(video)], check=True)
            print('Encoded', video)
    verify(out)


def verify(video_dir):
    report, failed = {}, False
    for video in sorted(Path(video_dir).glob('*.mp4')):
        info = json.loads(subprocess.run([ffmpeg('ffprobe'), '-v', 'error', '-select_streams', 'v:0', '-count_frames',
                                          '-show_entries', 'stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,'
                                          'avg_frame_rate,field_order,nb_read_frames,color_space,color_primaries,color_transfer',
                                          '-show_entries', 'format=duration,size', '-of', 'json', str(video)],
                                         check=True, capture_output=True, text=True).stdout)
        s, f = info['streams'][0], info['format']
        name, fmt = video.stem.removeprefix('techdown-').rsplit('-', 1)
        seq = CONFIG['sequences'][name]
        want = CONFIG['formats'][fmt]
        scale_ok = (s['width'], s['height']) == (want['width'], want['height'])
        checks = {
            'h264': s['codec_name'] == 'h264',
            'progressive': s.get('field_order', 'progressive') == 'progressive',
            'fixed_30fps': s['r_frame_rate'] == '30/1' and s['avg_frame_rate'] == '30/1',
            'frames': int(s['nb_read_frames']) == ads_timing.frame_count(seq, CONFIG['fps']),
            'yuv420p': s['pix_fmt'] == 'yuv420p',
            'size': scale_ok,
        }
        report[video.name] = {'stream': s, 'format': f, 'checks': checks}
        # Preview renders are smaller on purpose: only the size check is allowed to fail there.
        hard = {k: v for k, v in checks.items() if k != 'size'}
        failed |= not all(hard.values())
        print(video.name, s['width'], 'x', s['height'], s['profile'], f['duration'], 's',
              ' '.join(f'{k}={"OK" if v else "FAIL"}' for k, v in checks.items()))
    (Path(video_dir) / 'verify.json').write_text(json.dumps(report, indent=2) + '\n')
    if failed:
        raise SystemExit('Video check failed')


def sheet(render_dir):
    """One contact sheet per sequence and format: every 6th frame, labelled with its number."""
    render_dir = Path(render_dir)
    # Frame numbers need drawtext (ffmpeg built with freetype); without it the sheet is unlabelled,
    # read row by row: tile k is output frame 6 * k.
    filters = subprocess.run([ffmpeg(), '-hide_banner', '-filters'], capture_output=True, text=True).stdout
    label = ",drawtext=text='%{n}':x=6:y=6:fontsize=14:fontcolor=white" if ' drawtext ' in filters else ''
    for frames in sorted(render_dir.glob('*/*/')):
        if not (frames / 'frame_0000.png').exists():
            continue
        target = render_dir / f'sheet-{frames.parent.name}-{frames.name}.jpg'
        # A look check (--step) leaves gaps, so read whatever frames exist and tile them all.
        count = len(list(frames.glob('frame_*.png')))
        contiguous = (frames / f'frame_{count - 1:04d}.png').exists()
        pick = "select='not(mod(n\\,6))'," if contiguous else ''
        subprocess.run([ffmpeg(), '-y', '-hide_banner', '-loglevel', 'error', '-framerate', '30',
                        '-pattern_type', 'glob', '-i', str(frames / 'frame_*.png'),
                        '-vf', f"{pick}scale=240:-2{label},tile=7x4",
                        '-frames:v', '1', '-update', '1', str(target)], check=True)
        print('Sheet', target)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('command', choices=['check', 'scenes', 'preview', 'draft', 'final', 'encode', 'verify', 'sheet'])
    p.add_argument('args', nargs='*')
    p.add_argument('--scale', type=float)
    p.add_argument('--samples', type=int)
    p.add_argument('--format', choices=[*CONFIG['formats'], 'all'], default='all')
    p.add_argument('--crf', type=int, default=14)
    p.add_argument('--engine', choices=['cycles', 'eevee'], default='cycles')
    p.add_argument('--step', type=int, default=1, help='render every Nth frame (look checks only; encode needs all)')
    a = p.parse_args()
    formats = list(CONFIG['formats']) if a.format == 'all' else [a.format]
    if a.command == 'check':
        check()
    elif a.command == 'scenes':
        scenes(a.args)
    elif a.command == 'preview':
        render(a.args, a.scale or 0.25, a.samples or 24, 'preview' if a.step == 1 else f'look-{a.step}', formats, a.step)
    elif a.command == 'draft':
        render(a.args, a.scale or 0.5, a.samples or 32, 'draft', formats, a.step, 'eevee')
    elif a.command == 'final':
        render(a.args, a.scale or 1.0, a.samples or 256, 'final', formats)
    elif a.command == 'encode':
        encode(a.args[0], a.args[1:], a.crf)
    elif a.command == 'verify':
        verify(a.args[0])
    elif a.command == 'sheet':
        sheet(a.args[0])


if __name__ == '__main__':
    main()
