"""Lens-varianten uten mannekeng: bare mannekengprimitivene fjernes, og BIN-blokken er uendret."""
import importlib.util
from pathlib import Path
import struct
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("lens_strip", ROOT / "scripts/lens_strip.py")
lens = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lens)

BIN = struct.pack("<II", 8, lens.BIN_CHUNK) + bytes(range(8))


def fixture(materials):
    doc = {
        "asset": {"version": "2.0"},
        "materials": [{"name": n} for n in materials],
        "meshes": [
            {"name": "jakke", "primitives": [{"attributes": {}, "material": 0}, {"attributes": {}, "material": 1}]},
            {"name": "base.001", "primitives": [{"attributes": {}, "material": 1}]},
        ],
        "nodes": [{"name": "jakke", "mesh": 0}, {"name": "mannekeng", "mesh": 1}],
    }
    return lens.join_glb(doc, BIN)


class LensStrip(unittest.TestCase):
    def test_removes_only_mannequin_primitives_and_detaches_empty_mesh(self):
        out, report = lens.strip(fixture(["Havdyp | body", "Mannekeng | nøytral grå.001"]))
        doc, rest = lens.split_glb(out)
        self.assertEqual(rest, BIN)
        self.assertEqual(doc["meshes"][0]["primitives"], [{"attributes": {}, "material": 0}])
        self.assertNotIn("mesh", doc["nodes"][1])
        self.assertEqual(doc["nodes"][0]["mesh"], 0)
        self.assertEqual(len(report["primitives"]), 2)
        self.assertEqual(report["detachedNodes"], [{"node": 1, "name": "mannekeng"}])
        self.assertEqual(len(out) % 4, 0)

    def test_fails_when_no_mannequin_material_exists(self):
        with self.assertRaises(ValueError):
            lens.strip(fixture(["Havdyp | body", "Hood lining"]))


if __name__ == "__main__":
    unittest.main()
