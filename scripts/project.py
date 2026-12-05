"""Portable host CLI. Blender work always executes in Blender's own Python."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import uuid

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from delivery_transport import DeliveryHandler, prepare_transport  # noqa: E402


def run(args, **kwargs):
    subprocess.run([str(a) for a in args], cwd=ROOT, check=True, **kwargs)


def blender_path():
    candidates = [os.environ.get("BLENDER_BIN"), shutil.which("blender"),
                  "/Applications/Blender.app/Contents/MacOS/Blender"]
    for candidate in candidates:
        if candidate and Path(candidate).is_file():
            return candidate
    raise RuntimeError("Blender not found. Set BLENDER_BIN to the Blender executable.")


def source_path(value=None):
    config = json.loads((ROOT / "product.json").read_text())
    source = Path(value).expanduser().resolve() if value else ROOT / config["source"]
    if not source.is_file() or source.suffix != ".blend":
        raise RuntimeError(f"Expected an existing .blend source: {source}")
    return source


def blender_job(action, source=None, out=None):
    source = source_path(source)
    out = Path(out).resolve() if out else ROOT / "build"
    out.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    log = out / f"{action}.log"
    with log.open("w") as stream:
        try:
            run([blender_path(), "--background", "--factory-startup", source,
                 "--disable-autoexec", "--python-exit-code", "1", "--python",
                 ROOT / "scripts/blender_job.py", "--", action, str(out)],
                stdout=stream, stderr=subprocess.STDOUT)
        except subprocess.CalledProcessError:
            print(log.read_text()[-6000:], file=sys.stderr)
            raise
        finally:
            if hashlib.sha256(source.read_bytes()).hexdigest() != digest:
                raise RuntimeError("Source changed during job; inspect concurrent edits before retrying")
    print(f"{action}: OK ({log.relative_to(ROOT) if log.is_relative_to(ROOT) else log})")


def preview(out, *, external_model=False):
    out.mkdir(parents=True, exist_ok=True)
    run(["node", ROOT / "scripts/bundle_viewer.mjs", out / "viewer.bundle.js"])
    import base64
    template = (ROOT / "web/template.html").read_text()
    values = {
        "__FONT__": base64.b64encode((ROOT / "assets/fonts/GoogleSansFlex120pt-Latin.woff2").read_bytes()).decode(),
        "__BACKDROP__": base64.b64encode((ROOT / "assets/backgrounds/camping-fjord-bobil.webp").read_bytes()).decode(),
        "__MODEL__": '' if external_model else base64.b64encode((out / "techdown.glb").read_bytes()).decode(),
        "__MODEL_URL__": 'techdown.glb' if external_model else '',
        "__SCRIPT__": (out / "viewer.bundle.js").read_text(),
        "__EXPOSURE__": str(json.loads((ROOT / "product.json").read_text())["presentation"]["web_exposure"]),
        "__MOTIONS__": "[]",
    }
    for key, value in values.items():
        template = template.replace(key, value)
    (out / "preview.html").write_text(template)
    prepare_transport(out)
    print(f"Offline preview: {out / 'preview.html'}")


def doctor(source=None):
    config = json.loads((ROOT / "product.json").read_text())
    source = source_path(source)
    version = subprocess.check_output([blender_path(), "--version"], text=True).splitlines()[0]
    status = {"blender": version, "python": sys.version.split()[0],
              "node": subprocess.check_output(["node", "--version"], text=True).strip(),
              "source": str(source), "product": config["name"],
              "local_dependencies": all((ROOT / p).exists() for p in
                 [".venv/bin/python", "node_modules/three", "node_modules/gltf-validator", "node_modules/.bin/esbuild"])}
    print(json.dumps(status, indent=2))
    if not status["local_dependencies"]:
        raise RuntimeError("Install project dependencies with uv sync and npm ci")


def migrate_delivery_directory(destination, deliveries):
    """Retain every legacy artifact and restore the directory if link installation fails."""
    previous = deliveries / f"legacy-{uuid.uuid4().hex}"
    link = deliveries / f".migrate-{uuid.uuid4().hex}"
    try:
        # This target is relative to the link's final location at project/build.
        link.symlink_to(os.path.relpath(previous, destination.parent), target_is_directory=True)
        os.replace(destination, previous)
        os.replace(link, destination)
    except BaseException:
        if previous.exists() and not destination.exists() and not destination.is_symlink():
            os.replace(previous, destination)
        raise
    finally:
        link.unlink(missing_ok=True)


def publish_delivery(candidate, destination, deliveries):
    """Switch one symlink only after a complete generation, including checksums, exists."""
    generation = deliveries / f"delivery-{uuid.uuid4().hex}"
    link = deliveries / f".publish-{uuid.uuid4().hex}"
    try:
        os.replace(candidate, generation)
        link.symlink_to(os.path.relpath(generation, destination.parent), target_is_directory=True)
        if destination.exists() and not destination.is_symlink():
            if not destination.is_dir():
                raise RuntimeError(f"Expected a delivery directory or symlink: {destination}")
            migrate_delivery_directory(destination, deliveries)
        os.replace(link, destination)
    except BaseException:
        # A cancellation may arrive just after replace succeeds; never delete a live generation.
        published = destination.is_symlink() and destination.resolve() == generation
        if generation.exists() and not published:
            shutil.rmtree(generation)
        raise
    finally:
        link.unlink(missing_ok=True)


def build(source=None):
    source = source_path(source)
    doctor(source)
    destination = ROOT / "build"
    deliveries = ROOT / ".deliveries"
    deliveries.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".candidate-", dir=deliveries) as temp:
        candidate = Path(temp)
        blender_job("export", source, candidate)
        run([sys.executable, ROOT / "scripts/sanitize_glb.py", candidate / "techdown.glb"])
        run(["node", ROOT / "scripts/validate_glb.cjs", candidate / "techdown.glb"])
        run([sys.executable, ROOT / "scripts/verify_colors.py", candidate / "techdown.glb"])
        blender_job("verify", source, candidate)
        preview(candidate)
        manifest = {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
                    for p in candidate.iterdir()
                    if p.is_file() and p.suffix in {".blend", ".glb", ".html", ".gz"}}
        (candidate / "checksums.json").write_text(json.dumps(manifest, indent=2) + "\n")
        publish_delivery(candidate, destination, deliveries)
    print("Verified delivery: build/techdown.blend, build/techdown.glb, build/preview.html")


def build_animation(source=None):
    config = json.loads((ROOT/'product.json').read_text())
    source = source_path(source or ROOT / config['animation_review']['source'])
    doctor(source)
    deliveries = ROOT / '.deliveries'
    deliveries.mkdir(exist_ok=True)
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    with tempfile.TemporaryDirectory(prefix='.animation-candidate-', dir=deliveries) as temp:
        candidate = Path(temp)

        def native(script, name):
            log = candidate / name
            with log.open('w') as stream:
                try:
                    run([blender_path(), '--background', '--factory-startup', source,
                         '--disable-autoexec', '--python-exit-code', '1', '--python',
                         ROOT / 'scripts' / script, '--', candidate],
                        stdout=stream, stderr=subprocess.STDOUT)
                except subprocess.CalledProcessError:
                    print(log.read_text()[-6000:], file=sys.stderr)
                    raise
                finally:
                    if hashlib.sha256(source.read_bytes()).hexdigest() != digest:
                        raise RuntimeError('Animation source changed during job')

        native('export_animation.py', 'animation-export.log')
        # En bevegelsesfil (fase B) leveres til motions/<navn>; produktets tidslinje til animation/.
        motion = json.loads((candidate/'animation-export.json').read_text()).get('motion')
        if motion and not motion.replace('-', '').isalnum():
            raise RuntimeError(f'Unexpected motion name: {motion!r}')
        run([sys.executable, ROOT/'scripts/compress_morphs.py', candidate/'techdown.glb'])
        run([sys.executable, ROOT/'scripts/sanitize_glb.py', candidate/'techdown.glb', '--animated'])
        run(['node', ROOT/'scripts/validate_glb.cjs', candidate/'techdown.glb'])
        run([sys.executable, ROOT/'scripts/verify_colors.py', candidate/'techdown.glb'])
        native('verify_animation.py', 'animation-verify.log')
        run(['node', ROOT/'scripts/verify_animation.mjs', candidate])
        if (candidate/'back-length-validation.json').is_file():
            native('verify_back_length.py', 'back-length-verify.log')
        run(['node', ROOT/'scripts/verify_morph_storage.mjs', candidate])
        preview(candidate, external_model=True)
        (candidate/'checksums.json').write_text(json.dumps({
            p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in candidate.iterdir()
            if p.suffix in {'.blend','.glb','.html','.gz'}}, indent=2)+'\n')
        destination = ROOT/'motions'/motion if motion else ROOT/'animation'
        destination.parent.mkdir(exist_ok=True)
        publish_delivery(candidate, destination, deliveries)
    print(f'Verified animated local review: {destination.relative_to(ROOT)}/preview.html; static build preserved')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["doctor", "inspect", "build", "build-animation", "render", "serve"])
    parser.add_argument("--source", help="Saved .blend to inspect/build; default product.json source")
    parser.add_argument('--animated', action='store_true', help='Serve the separate animation review on port 8769')
    args = parser.parse_args()
    if args.command == "doctor": doctor(args.source)
    elif args.command == "build": build(args.source)
    elif args.command == 'build-animation': build_animation(args.source)
    elif args.command in {"inspect", "render"}: blender_job(args.command, args.source)
    else:
        import functools
        import http.server
        directory, port = ('animation',8769) if args.animated else ('build',8766)
        handler = functools.partial(DeliveryHandler, directory=str(ROOT / directory))
        server = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
        print(f"TechDown preview: http://127.0.0.1:{port}/preview.html", flush=True)
        try: server.serve_forever()
        except KeyboardInterrupt: pass
        finally: server.server_close()


if __name__ == "__main__":
    main()
