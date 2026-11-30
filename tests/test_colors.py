"""Small embedded GLBs exercise rejection of product color regressions."""
import importlib.util
import io
import json
from pathlib import Path
import struct
import tempfile
import unittest

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("verify_colors", ROOT / "scripts/verify_colors.py")
colors = importlib.util.module_from_spec(spec)
spec.loader.exec_module(colors)


def fixture(path, *, bad_pixel=False, alpha="BLEND", factor=None, outer=(39,41,61),
            changed_silhouette=False, changed_wordmark=False, replaced_low_resolution=False):
    artwork = Image.open(ROOT / "references/utekos-logo-orange.png").convert("RGBA")
    if changed_silhouette:
        artwork.putpixel((0,0), (185,71,0,255))
    if changed_wordmark:
        # Delete one opaque wordmark pixel while retaining the correct orange.
        mask = artwork.getchannel("A")
        point = next((x,y) for y in range(artwork.height * 4 // 5, artwork.height)
                     for x in range(artwork.width) if mask.getpixel((x,y)) == 255)
        artwork.putpixel(point, (185,71,0,0))
    if replaced_low_resolution:
        artwork = Image.new("RGBA", (2,2), (185,71,0,255))
    images = [Image.new("RGB", (2,2), outer), artwork]
    if bad_pixel: images[1].putpixel((0,0), (184,71,0,255))
    binary = bytearray()
    views = []
    for image in images:
        stream = io.BytesIO()
        image.save(stream, format="PNG")
        binary.extend(b"\x00" * (-len(binary) % 4))
        views.append({"buffer": 0, "byteOffset": len(binary), "byteLength": len(stream.getvalue())})
        binary.extend(stream.getvalue())
    names = ["Havdyp | reference-derived body cloth PBR",
             "Havdyp | reference-derived sleeve cloth PBR",
             "Havdyp | rear pocket cloth | reference panel", "Havdyp | blue nylon PBR"]
    materials = [{"name": name, "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}}}
                 for name in names]
    if factor: materials[0]["pbrMetallicRoughness"]["baseColorFactor"] = factor
    materials.append({"name": "Logo | original orange SVG artwork", "alphaMode": alpha,
                      "pbrMetallicRoughness": {"baseColorTexture": {"index": 1}}})
    doc = {"asset": {"version": "2.0"}, "materials": materials,
           "textures": [{"source": 0}, {"source": 1}],
           "images": [{"bufferView": 0, "mimeType": "image/png"},
                      {"bufferView": 1, "mimeType": "image/png"}],
           "bufferViews": views, "buffers": [{"byteLength": len(binary)}]}
    encoded = json.dumps(doc).encode()
    encoded += b" " * (-len(encoded) % 4)
    binary.extend(b"\x00" * (-len(binary) % 4))
    total = 12 + 8 + len(encoded) + 8 + len(binary)
    path.write_bytes(struct.pack("<III", 0x46546C67, 2, total)
                     + struct.pack("<II", len(encoded), 0x4E4F534A) + encoded
                     + struct.pack("<II", len(binary), 0x004E4942) + binary)


class ColorGateTests(unittest.TestCase):
    def check_fixture(self, error=None, **kwargs):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "test.glb"
            fixture(path, **kwargs)
            if error:
                with self.assertRaisesRegex(ValueError, error): colors.verify(path)
                self.assertFalse((path.parent / "color-validation.json").exists())
            else:
                colors.verify(path)
                self.assertEqual(json.loads((path.parent / "color-validation.json").read_text())["status"], "PASS")

    def test_correct_embedded_colors_pass(self): self.check_fixture()
    def test_one_wrong_opaque_logo_pixel_fails(self): self.check_fixture("Logo color", bad_pixel=True)
    def test_changed_alpha_mode_fails(self): self.check_fixture("Logo alpha", alpha="MASK")
    def test_nonwhite_multiplier_fails(self): self.check_fixture("color multiplier", factor=[.5,1,1,1])
    def test_wrong_cloth_median_fails(self): self.check_fixture("Outer color", outer=(30,41,61))
    def test_correct_color_with_changed_silhouette_fails(self):
        self.check_fixture("artwork or alpha silhouette", changed_silhouette=True)
    def test_erased_wordmark_pixel_fails(self):
        self.check_fixture("artwork or alpha silhouette", changed_wordmark=True)
    def test_low_resolution_logo_replacement_fails(self):
        self.check_fixture("artwork resolution", replaced_low_resolution=True)


if __name__ == "__main__": unittest.main()
