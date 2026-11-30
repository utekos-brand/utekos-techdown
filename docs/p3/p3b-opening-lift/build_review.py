"""Retain separate static open/final deliveries; do not replace main build."""
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from scripts.project import blender_job, preview, run  # noqa: E402

for state, folder in [('open', 'p3b-open-review'), ('parka', 'p3b-trial-review')]:
    source = OUT / f'{state}-export-source.blend'
    out = ROOT / '.deliveries' / folder
    out.mkdir(parents=True, exist_ok=True)
    blender_job('export', source, out)
    run([sys.executable, ROOT / 'scripts/sanitize_glb.py', out / 'techdown.glb'])
    run(['node', ROOT / 'scripts/validate_glb.cjs', out / 'techdown.glb'])
    run([sys.executable, ROOT / 'scripts/verify_colors.py', out / 'techdown.glb'])
    blender_job('verify', source, out)
    preview(out)
    (out / 'checksums.json').write_text(json.dumps({p.name: hashlib.sha256(p.read_bytes()).hexdigest()
        for p in out.iterdir() if p.suffix in {'.blend', '.glb', '.html'}}, indent=2) + '\n')
