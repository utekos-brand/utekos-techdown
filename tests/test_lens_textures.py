"""Teksturbudsjettet for Snapchat Lens: størrelse, merkefarge, normalkart og gyldig GLB-struktur."""
import importlib.util
import io
import json
from pathlib import Path
import struct
import unittest

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("lens_textures", ROOT / "scripts/lens_textures.py")
lens = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lens)
ORANGE = (185, 71, 0)


def png(image):
    stream = io.BytesIO()
    image.save(stream, format="PNG")
    return stream.getvalue()


def fixture():
    logo = Image.new("RGBA", (200, 100), (*ORANGE, 0))
    for x in range(40, 160):
        for y in range(20, 80):
            logo.putpixel((x, y), (*ORANGE, 255))
    normal = Image.new("RGB", (64, 64), (128, 128, 255))
    for x in range(0, 64, 2):
        normal.putpixel((x, 5), (255, 128, 128))
    payloads = [png(Image.new("RGB", (100, 300), (39, 41, 61))), png(normal), png(logo), png(Image.new("RGB", (8, 8)))]
    payloads.append(struct.pack("<9f", 0, 0, 0, 1, 0, 0, 0, 1, 0))
    doc = {
        "asset": {"version": "2.0"}, "buffers": [{"byteLength": 0}], "bufferViews": [{"buffer": 0, "byteLength": 0}
                                                                                    for _ in payloads],
        "images": [{"name": n, "mimeType": "image/png", "bufferView": i}
                   for i, n in enumerate(["body-color", "body-normal", "utekos-logo-orange", "small"])],
        "textures": [{"source": i} for i in range(4)],
        "materials": [{"normalTexture": {"index": 1}, "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}}}],
        "accessors": [{"bufferView": 4, "componentType": 5126, "count": 3, "type": "VEC3"}],
    }
    return lens.write_glb(doc, payloads)


class LensTextureBudget(unittest.TestCase):
    def setUp(self):
        self.out, self.report = lens.shrink(fixture(), 32)
        self.doc, self.binary = lens.read_glb(self.out)

    def image(self, index):
        view = self.doc["bufferViews"][self.doc["images"][index]["bufferView"]]
        return Image.open(io.BytesIO(self.binary[view["byteOffset"]:view["byteOffset"] + view["byteLength"]]))

    def test_largest_side_is_capped_and_aspect_kept(self):
        self.assertEqual(self.image(0).size, (11, 32))
        self.assertEqual(self.image(1).size, (32, 32))
        self.assertEqual(self.image(2).size, (32, 16))
        self.assertEqual(self.image(3).size, (8, 8))
        self.assertEqual([r["kind"] for r in self.report], ["lanczos", "normalkart", "merke-alfa", "uendret"])

    def test_logo_keeps_exact_brand_color(self):
        logo = self.image(2).convert("RGBA")
        visible = {(r, g, b) for r, g, b, a in lens.flat(logo) if a}
        self.assertEqual(visible, {ORANGE})
        self.assertIn(255, set(lens.flat(logo.getchannel("A"))))

    def test_normals_are_unit_length(self):
        for r, g, b in lens.flat(self.image(1).convert("RGB")):
            length = sum((c / 127.5 - 1) ** 2 for c in (r, g, b)) ** 0.5
            self.assertAlmostEqual(length, 1, delta=0.02)

    def test_geometry_bytes_and_layout_survive(self):
        view = self.doc["bufferViews"][4]
        self.assertEqual(view["byteOffset"] % 4, 0)
        self.assertEqual(struct.unpack_from("<9f", self.binary, view["byteOffset"])[3], 1)
        self.assertEqual(self.doc["buffers"][0]["byteLength"], len(self.binary))
        self.assertEqual(struct.unpack_from("<I", self.out, 8)[0], len(self.out))

    def test_logo_with_two_colors_is_rejected(self):
        doc, binary = lens.read_glb(fixture())
        bad = Image.new("RGBA", (64, 64), (*ORANGE, 255))
        bad.putpixel((0, 0), (0, 0, 0, 255))
        payloads = [bytes(binary[v["byteOffset"]:v["byteOffset"] + v["byteLength"]]) for v in doc["bufferViews"]]
        payloads[2] = png(bad)
        with self.assertRaises(ValueError):
            lens.shrink(lens.write_glb(json.loads(json.dumps(doc)), payloads), 32)


if __name__ == "__main__":
    unittest.main()
