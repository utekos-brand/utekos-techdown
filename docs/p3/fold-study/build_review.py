"""Run the normal static delivery checks without replacing the long-model build."""
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from scripts.project import blender_job, preview, run  # noqa: E402

source = ROOT / 'source/studies/techdown-parkas-p3a.blend'
out = ROOT / '.deliveries/p3a-standard-review'
out.mkdir(parents=True, exist_ok=True)
blender_job('export', source, out)
run([sys.executable, ROOT / 'scripts/sanitize_glb.py', out / 'techdown.glb'])
run(['node', ROOT / 'scripts/validate_glb.cjs', out / 'techdown.glb'])
run([sys.executable, ROOT / 'scripts/verify_colors.py', out / 'techdown.glb'])
blender_job('verify', source, out)
preview(out)
checksums = {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
             for p in out.iterdir() if p.suffix in {'.blend', '.glb', '.html'}}
(out / 'checksums.json').write_text(json.dumps(checksums, indent=2) + '\n')
print('P3a static review ready; default build link unchanged:', out)
