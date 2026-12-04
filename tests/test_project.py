"""Host-side failure checks; native geometry is verified in Blender integration jobs."""
import contextlib
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("project", ROOT / "scripts/project.py")
project = importlib.util.module_from_spec(spec)
spec.loader.exec_module(project)


class SourceTests(unittest.TestCase):
    def test_missing_source_fails(self):
        with self.assertRaisesRegex(RuntimeError, "existing .blend"):
            project.source_path("missing-file.blend")

    def test_non_blend_source_fails(self):
        with self.assertRaisesRegex(RuntimeError, "existing .blend"):
            project.source_path(ROOT / "product.json")

    def test_default_source_is_real(self):
        self.assertGreater(project.source_path().stat().st_size, 1000000)

    def test_doctor_validates_explicit_source_with_missing_default(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp).resolve()
            (root / "product.json").write_text(json.dumps({"name": "test", "source": "missing.blend"}))
            source = root / "alternate.blend"
            source.write_bytes(b"saved alternate model")
            for dependency in [".venv/bin/python", "node_modules/three", "node_modules/gltf-validator",
                               "node_modules/.bin/esbuild"]:
                (root / dependency).mkdir(parents=True)
            output = io.StringIO()
            with patch.object(project, "ROOT", root), \
                 patch.object(project, "blender_path", return_value="blender"), \
                 patch.object(project.subprocess, "check_output", side_effect=["Blender test", "v22"]), \
                 contextlib.redirect_stdout(output):
                project.doctor(source)
            self.assertEqual(json.loads(output.getvalue())["source"], str(source))

    def test_doctor_command_forwards_source(self):
        with patch.object(project.sys, "argv", ["project.py", "doctor", "--source", "alternate.blend"]), \
             patch.object(project, "doctor") as doctor:
            project.main()
        doctor.assert_called_once_with("alternate.blend")

    def test_animation_command_forwards_explicit_source(self):
        with patch.object(project.sys,"argv",["project.py","build-animation","--source","study.blend"]), \
             patch.object(project,"build_animation") as build:
            project.main()
        build.assert_called_once_with("study.blend")


class DeliveryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve()
        self.source = self.root / "alternate.blend"
        self.source.write_bytes(b"protected source model")
        self.source_digest = hashlib.sha256(self.source.read_bytes()).hexdigest()
        (self.root / "product.json").write_text(json.dumps({"source": "missing.blend"}))
        self.destination = self.root / "build"
        self.deliveries = self.root / ".deliveries"
        self.new_files = {
            "techdown.blend": b"new native",
            "techdown.glb": b"new model",
            "preview.html": b"new preview",
            "viewer.bundle.js": b"new viewer",
            "export.log": b"export passed",
            "verify.log": b"verify passed",
            "reimport-validation.json": b'{"validation":"PASS"}',
        }
        for patcher in [patch.object(project, "ROOT", self.root),
                        patch.object(project, "doctor"), patch.object(project, "run"),
                        patch.object(project, "blender_job", side_effect=self.blender_job),
                        patch.object(project, "preview", side_effect=self.preview)]:
            patcher.start()
            self.addCleanup(patcher.stop)

    def tearDown(self):
        self.assertEqual(hashlib.sha256(self.source.read_bytes()).hexdigest(), self.source_digest)

    def blender_job(self, action, source, out):
        self.assertEqual(source, self.source)
        self.assertEqual(out.parent, self.deliveries)
        self.assertNotEqual(out, self.destination.resolve())
        names = ["techdown.blend", "techdown.glb", "export.log"] if action == "export" else [
            "verify.log", "reimport-validation.json"]
        for name in names:
            (out / name).write_bytes(self.new_files[name])

    def preview(self, out):
        for name in ["preview.html", "viewer.bundle.js"]:
            (out / name).write_bytes(self.new_files[name])

    def previous_delivery(self, *, legacy=False):
        previous = self.destination if legacy else self.deliveries / "previous"
        previous.mkdir(parents=True)
        for name in self.new_files:
            (previous / name).write_bytes(f"previous {name}".encode())
        (previous / "review-images").mkdir()
        (previous / "review-images/back.png").write_bytes(b"retained review image")
        self.write_checksums(previous)
        if not legacy:
            self.destination.symlink_to(Path(".deliveries/previous"), target_is_directory=True)
        return previous, self.contents(previous)

    def write_checksums(self, directory):
        manifest = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in directory.iterdir()
                    if p.is_file() and p.suffix in {".blend", ".glb", ".html"}}
        (directory / "checksums.json").write_text(json.dumps(manifest))

    def contents(self, directory):
        return {str(p.relative_to(directory)): p.read_bytes() for p in directory.rglob("*")
                if p.is_file()}

    def assert_complete_new_delivery(self):
        self.assertTrue(self.destination.is_symlink())
        self.assertEqual(set(self.contents(self.destination)), set(self.new_files) | {"checksums.json"})
        for name, value in self.new_files.items():
            self.assertEqual((self.destination / name).read_bytes(), value)
        manifest = json.loads((self.destination / "checksums.json").read_text())
        self.assertEqual(set(manifest), {"techdown.blend", "techdown.glb", "preview.html"})
        for name, digest in manifest.items():
            self.assertEqual(hashlib.sha256((self.destination / name).read_bytes()).hexdigest(), digest)
        self.assertTrue(all(path.is_dir() and not path.name.startswith(".")
                            for path in self.deliveries.iterdir()))

    def test_success_switches_all_files_and_checksums_together(self):
        previous, old_files = self.previous_delivery()
        replace = project.os.replace
        switches = []

        def check_switch(source, destination):
            if Path(destination) == self.destination:
                self.assertEqual(self.contents(self.destination), old_files)
                self.assertTrue(Path(source).is_symlink())
                target = self.root / Path(source).readlink()
                self.assertEqual(set(self.contents(target)), set(self.new_files) | {"checksums.json"})
                switches.append((source, destination))
            return replace(source, destination)

        with patch.object(project.os, "replace", side_effect=check_switch):
            project.build(self.source)
        self.assertEqual(len(switches), 1)
        self.assert_complete_new_delivery()
        self.assertEqual(self.contents(previous), old_files)
        project.doctor.assert_called_once_with(self.source)

    def test_failed_switch_preserves_previous_delivery_and_cleans_candidate(self):
        for error in [OSError("publication failed"), KeyboardInterrupt()]:
            with self.subTest(error=type(error).__name__):
                if self.destination.is_symlink():
                    self.destination.unlink()
                    shutil.rmtree(self.deliveries)
                previous, old_files = self.previous_delivery()
                replace = project.os.replace

                def fail_switch(source, destination):
                    if Path(destination) == self.destination:
                        raise error
                    return replace(source, destination)

                with patch.object(project.os, "replace", side_effect=fail_switch):
                    with self.assertRaises(type(error)):
                        project.build(self.source)
                self.assertEqual(self.destination.resolve(), previous)
                self.assertEqual(self.contents(self.destination), old_files)
                self.assertEqual(list(self.deliveries.iterdir()), [previous])

    def test_cancellation_after_switch_keeps_complete_published_generation(self):
        previous, old_files = self.previous_delivery()
        replace = project.os.replace

        def interrupt_after_switch(source, destination):
            replace(source, destination)
            if Path(destination) == self.destination:
                raise KeyboardInterrupt()

        with patch.object(project.os, "replace", side_effect=interrupt_after_switch):
            with self.assertRaises(KeyboardInterrupt):
                project.build(self.source)
        self.assert_complete_new_delivery()
        self.assertEqual(self.contents(previous), old_files)

    def test_first_build_failure_leaves_no_public_or_partial_delivery(self):
        replace = project.os.replace

        def fail_switch(source, destination):
            if Path(destination) == self.destination:
                raise OSError("publication failed")
            return replace(source, destination)

        with patch.object(project.os, "replace", side_effect=fail_switch):
            with self.assertRaisesRegex(OSError, "publication failed"):
                project.build(self.source)
        self.assertFalse(self.destination.exists())
        self.assertFalse(self.destination.is_symlink())
        self.assertEqual(list(self.deliveries.iterdir()), [])

    def test_existing_directory_migrates_with_every_previous_file_retained(self):
        _, old_files = self.previous_delivery(legacy=True)
        project.build(self.source)
        self.assert_complete_new_delivery()
        previous = list(self.deliveries.glob("legacy-*"))
        self.assertEqual(len(previous), 1)
        self.assertEqual(self.contents(previous[0]), old_files)

    def test_failed_migration_restores_original_directory(self):
        for error in [OSError("migration failed"), KeyboardInterrupt()]:
            with self.subTest(error=type(error).__name__):
                if self.destination.exists():
                    shutil.rmtree(self.destination)
                _, old_files = self.previous_delivery(legacy=True)
                replace = project.os.replace
                failed = False

                def fail_install(source, destination):
                    nonlocal failed
                    if Path(destination) == self.destination and not failed:
                        failed = True
                        raise error
                    return replace(source, destination)

                with patch.object(project.os, "replace", side_effect=fail_install):
                    with self.assertRaises(type(error)):
                        project.build(self.source)
                self.assertFalse(self.destination.is_symlink())
                self.assertEqual(self.contents(self.destination), old_files)
                self.assertEqual(list(self.deliveries.iterdir()), [])

    def test_failed_switch_after_migration_keeps_complete_previous_delivery(self):
        _, old_files = self.previous_delivery(legacy=True)
        replace = project.os.replace
        switches = 0

        def fail_publish(source, destination):
            nonlocal switches
            if Path(destination) == self.destination:
                switches += 1
                if switches == 2:
                    raise OSError("publication failed")
            return replace(source, destination)

        with patch.object(project.os, "replace", side_effect=fail_publish):
            with self.assertRaisesRegex(OSError, "publication failed"):
                project.build(self.source)
        self.assertTrue(self.destination.is_symlink())
        self.assertEqual(self.contents(self.destination), old_files)
        self.assertEqual(list(self.deliveries.iterdir()), [self.destination.resolve()])

    def test_prepublication_failures_preserve_original_directory(self):
        _, old_files = self.previous_delivery(legacy=True)
        for gate in ["blender_job", "run", "preview"]:
            for error in [RuntimeError("validation failed"), KeyboardInterrupt()]:
                with self.subTest(gate=gate, error=type(error).__name__), \
                     patch.object(project, gate, side_effect=error):
                    with self.assertRaises(type(error)):
                        project.build(self.source)
                    self.assertFalse(self.destination.is_symlink())
                    self.assertEqual(self.contents(self.destination), old_files)
                    self.assertEqual(list(self.deliveries.iterdir()), [])

    def test_doctor_failure_does_not_start_or_migrate_delivery(self):
        _, old_files = self.previous_delivery(legacy=True)
        with patch.object(project, "doctor", side_effect=RuntimeError("doctor failed")):
            with self.assertRaisesRegex(RuntimeError, "doctor failed"):
                project.build(self.source)
        project.blender_job.assert_not_called()
        self.assertFalse(self.deliveries.exists())
        self.assertFalse(self.destination.is_symlink())
        self.assertEqual(self.contents(self.destination), old_files)




class IdentityLockTests(unittest.TestCase):
    """Merkelåsen: hovedmodellens lås står, og hver variant låser de samme tre delene."""

    def setUp(self):
        self.lock = json.loads((ROOT / "references/identity-lock.json").read_text())

    def test_main_lock_is_unchanged(self):
        self.assertEqual(self.lock["objects"], {
            "07 | original SVG logo decal": "0e7dafb8af1ace0f779d839586c71c471dfd0402e40b62e5fe64c98fcc2fc85c",
            "07 | oval sleeve badge | ORIGINAL logo and wordmark": "407fe164f83dc0a7117cd13cc691ad22da64139c4fdefe2e133ece6896ba4ab5",
            "Badge sewn edge": "22f3ae5f8ed7a10c1bc9d467d0d9778ef6771aff8da93220931bfcb985ba9078",
        })

    def test_variants_lock_the_same_parts(self):
        for name, variant in self.lock.get("variants", {}).items():
            with self.subTest(variant=name):
                self.assertTrue(variant["scene_property"])
                self.assertTrue(variant["basis"])
                self.assertEqual(set(variant["objects"]), set(self.lock["objects"]))
                for digest in variant["objects"].values():
                    self.assertRegex(digest, r"^[0-9a-f]{64}$")

    def test_variants_have_unique_scene_properties(self):
        props = [v["scene_property"] for v in self.lock.get("variants", {}).values()]
        self.assertEqual(len(props), len(set(props)))

    def test_r7_variant_does_not_replace_earlier_lock(self):
        variants = self.lock.get("variants", {})
        self.assertIn("liten_konstruksjon", variants)
        self.assertIn("liten_konstruksjon_r7", variants)
        self.assertNotEqual(variants["liten_konstruksjon"]["objects"], variants["liten_konstruksjon_r7"]["objects"])


if __name__ == "__main__": unittest.main()
