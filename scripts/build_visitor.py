"""Build the two static size-guide assets from the calibrated Liten GLB."""
import argparse
import base64
import gzip
import hashlib
import json
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# Bevegelser (fase B) som viseren kan laste ved behov, i den rekkefølgen knappene vises.
MOTION_LABELS = {'oppjustert-gange': 'Oppjustert og gå'}
# Miljøet bak modellen (campingplass ved fjorden med bobil), komprimert til WebP og bygget inn i siden.
BACKDROP = ROOT / 'assets/backgrounds/camping-fjord-bobil.webp'


def pack(source, folder, prefix):
    """Pakk én animert GLB som besøksfil: kvantiserte bevegelser, validert, gzip med innholdshash i navnet."""
    glb = folder / f'{prefix}.glb'
    for script, args in [('pack-visitor-model.mjs', [source, glb]), ('validate_glb.cjs', [glb])]:
        subprocess.run(['node', ROOT / 'scripts' / script, *args], check=True)
    compressed = gzip.compress(glb.read_bytes(), compresslevel=9, mtime=0)
    return f'{prefix}-{hashlib.sha256(compressed).hexdigest()[:12]}.bin', compressed


def motion_entry(delivery, folder):
    """En levert bevegelse (motions/<navn>) blir én .bin og én oppføring i window.MOTIONS."""
    meta = json.loads((delivery / 'animation-export.json').read_text())
    motion = meta['motion']
    if motion not in MOTION_LABELS:
        raise SystemExit(f'Unknown motion {motion!r}; add its button label to MOTION_LABELS')
    for check in ('animation-validation.json', 'three-animation-validation.json'):
        if not (delivery / check).is_file():
            raise SystemExit(f'{delivery} is not a verified delivery (missing {check})')
    name, compressed = pack(delivery / 'techdown.glb', folder, motion)
    return name, compressed, {'id': motion, 'label': MOTION_LABELS[motion], 'url': name,
                              'frames': meta['frames'][1], 'floorY': round(meta['floor_z'], 5),
                              'steps': meta['steps']}


def build(source, output, *, mode_review=False, standalone=False, motions=()):
    with tempfile.TemporaryDirectory() as temp:
        folder = Path(temp)
        bundle = folder / 'viewer.js'
        name, compressed = pack(source, folder, 'liten')
        subprocess.run(['node', ROOT / 'scripts' / 'bundle_viewer.mjs', bundle], check=True)
        packed = [motion_entry(Path(m), folder) for m in motions]
        if mode_review and packed:
            raise SystemExit('The mode review embeds one model; build motions into the site instead')
        font = ROOT / 'assets/fonts/GoogleSansFlex120pt-Latin.woff2'
        html = (ROOT / 'web/template.html').read_text()
        back_link = '/handlehjelp/storrelsesguide#techdown-3d'
        back_label = 'Størrelsesguiden'
        model_url = name
        if mode_review:
            back_link, back_label = 'designskisse.html', 'Designskissen'
            model_url = 'data:application/octet-stream;base64,' + base64.b64encode(compressed).decode()
            html = html.replace('<script>window.MODEL_BASE64', '<script>window.START_MODE_GUIDE=true;window.MODEL_BASE64')
        if standalone:
            html = html.replace('</header>', '<a class="return-link" href="/studio/">Filmstudio →</a></header>', 1)
        if not standalone:
            html = html.replace('<header>', f'<header><a class="return-link" href="{back_link}">← {back_label}</a>')
        for token, value in {
            '__FONT__': base64.b64encode(font.read_bytes()).decode(),
            '__BACKDROP__': base64.b64encode(BACKDROP.read_bytes()).decode(),
            '__MODEL__': '', '__MODEL_URL__': model_url,
            '__MOTIONS__': json.dumps([entry for _, _, entry in packed], ensure_ascii=False).replace('</', '<\\/'),
            '__EXPOSURE__': str(json.loads((ROOT / 'product.json').read_text())['presentation']['web_exposure']),
            '__SCRIPT__': bundle.read_text(),
        }.items():
            html = html.replace(token, value)
        output.mkdir(parents=True, exist_ok=True)
        if mode_review:
            (output / 'modusskifte.html').write_text(html)
        else:
            (output / name).write_bytes(compressed)
            for motion_name, motion_bytes, _ in packed:
                (output / motion_name).write_bytes(motion_bytes)
                print(f'{motion_name}: {len(motion_bytes):,} bytes')
            (output / ('index.html' if standalone else 'viser.html')).write_text(html)
        if standalone:
            subprocess.run(['node', ROOT / 'scripts/build_studio.mjs', output], check=True)
        print(f'{name}: {len(compressed):,} bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--source', type=Path, default=ROOT / 'animation/techdown.glb')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--mode-review', action='store_true', help='Build a standalone local review with interactive grips')
    mode.add_argument('--standalone', action='store_true', help='Build the standalone website homepage')
    parser.add_argument('--motion', type=Path, action='append', default=[],
                        help='Verified motion delivery (motions/<name>) to load on demand; repeatable')
    args = parser.parse_args()
    build(args.source, args.output, mode_review=args.mode_review, standalone=args.standalone, motions=args.motion)
