"""Graderingen til Middels, Stor og Større: rygglengden treffer målet, deformasjonen er sammenhengende, og mannekengen fjernes."""
from array import array
import importlib.util
import json
import math
from pathlib import Path
import struct
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
spec = importlib.util.spec_from_file_location("grade_sizes", ROOT / "scripts/grade_sizes.py")
grade = importlib.util.module_from_spec(spec)
spec.loader.exec_module(grade)


def fixture():
    # Kroppsstoff fra hetta (2,0) til nederkanten midt bak (0,24); siden henger lavere (0,225), som i parkas.
    # Mannekeng som egen primitiv.
    body = [(0.0, 2.0, 0.0), (0.2, 1.5, 0.1), (-0.2, 1.045, -0.1), (0.25, 0.225, 0.0), (0.0, 0.24, -0.1)]
    pos = array("f", [c for v in body for c in v])
    nrm = array("f", [0.0, 0.0, 1.0] * 5)
    man = array("f", [0.0, 0.4, 0.0, 0.0, 1.9, 0.0, 0.1, 1.0, 0.0])
    blob = pos.tobytes() + nrm.tobytes() + man.tobytes()

    def acc(view, count, values):
        return {"bufferView": view, "componentType": 5126, "count": count, "type": "VEC3",
                "min": [min(values[i::3]) for i in range(3)], "max": [max(values[i::3]) for i in range(3)]}

    doc = {
        "asset": {"version": "2.0"},
        "buffers": [{"byteLength": len(blob)}],
        "bufferViews": [{"buffer": 0, "byteOffset": 0, "byteLength": 60},
                        {"buffer": 0, "byteOffset": 60, "byteLength": 60},
                        {"buffer": 0, "byteOffset": 120, "byteLength": 36}],
        "accessors": [acc(0, 5, pos), acc(1, 5, nrm), acc(2, 3, man)],
        "materials": [{"name": "Havdyp | reference-derived body cloth PBR.001"}, {"name": "Mannekeng | nøytral grå.001"}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1}, "material": 0},
                                   {"attributes": {"POSITION": 2}, "material": 1}]}],
        "nodes": [{"mesh": 0}], "scenes": [{"nodes": [0]}],
    }
    return grade.join_glb(doc, struct.pack("<II", len(blob), 0x004E4942) + blob)


def body_positions(glb):
    doc, rest = grade.split_glb(glb)
    acc = doc["accessors"][doc["meshes"][0]["primitives"][0]["attributes"]["POSITION"]]
    start = doc["bufferViews"][acc["bufferView"]].get("byteOffset", 0)
    a = array("f"); a.frombytes(rest[8 + start:8 + start + acc["count"] * 12])
    return doc, [tuple(a[i * 3:i * 3 + 3]) for i in range(acc["count"])]


class GradeSizes(unittest.TestCase):
    def test_owner_targets_are_consistent_across_modes(self):
        expected = {"liten": (520, 14), "middels": (620, 14), "stor": (720, 15), "storre": (820, 15)}
        self.assertEqual(set(grade.SIZES), set(expected))
        for size, (fill, height) in expected.items():
            for mode in grade.MODE_KEY:
                with self.subTest(size=size, mode=mode):
                    _, info = grade.grade(fixture(), size, mode)
                    self.assertEqual(info["ownerTargets"], {
                        "fillWeightG": fill,
                        "frontMuffHeightAlongSeamCm": height,
                        "fixedSizeComponents": ["armmerke", "glidelaashemper"],
                    })

    def test_liten_muff_seam_height_is_separate_from_depth(self):
        data = json.loads((ROOT / "references/maal/techdown-liten.json").read_text(encoding="utf-8"))
        active = {m["id"]: m for m in data["maal"] if m["gjeldende"]}
        self.assertEqual(active["L26"]["verdi"], 5)
        self.assertEqual(active["L28"]["verdi"], grade.SPEC["storrelser"]["liten"]["muffehoyde_langs_som_cm"])

    def test_back_length_hits_target_for_every_size_and_mode(self):
        for size in ("middels", "stor", "storre"):
            for mode, key in grade.MODE_KEY.items():
                glb, info = grade.grade(fixture(), size, mode)
                _, pts = body_positions(glb)
                # Rygglengden måles midt bak; sidepunktet henger lavere og skal ikke styre målet.
                hem = min(p[1] for p in pts if abs(p[0]) < grade.CENTRE_BACK_X and p[2] < grade.CENTRE_BACK_Z)
                self.assertAlmostEqual((grade.ANCHOR - hem) * 100, grade.SIZES[size][key], places=3)
                self.assertLess(min(p[1] for p in pts), hem)

    def test_deformation_is_continuous_at_the_knots(self):
        yfunc, _, sx, _ = grade.grading("storre", "parka", 0.7)
        for knot in (grade.ANCHOR, grade.CUFF):
            self.assertAlmostEqual(yfunc(knot - 1e-9), yfunc(knot + 1e-9), places=6)
            self.assertAlmostEqual(sx(knot - 1e-9), sx(knot + 1e-9), places=6)

    def test_mannequin_removed_and_normals_unit_length(self):
        glb, _ = grade.grade(fixture(), "stor", "full")
        doc, rest = grade.split_glb(glb)
        names = [doc["materials"][p["material"]]["name"] for p in doc["meshes"][0]["primitives"]]
        self.assertFalse(any(n.startswith("Mannekeng") for n in names))
        acc = doc["accessors"][doc["meshes"][0]["primitives"][0]["attributes"]["NORMAL"]]
        start = doc["bufferViews"][acc["bufferView"]]["byteOffset"]
        n = array("f"); n.frombytes(rest[8 + start:8 + start + 48])
        for i in range(4):
            self.assertAlmostEqual(math.sqrt(sum(c * c for c in n[i * 3:i * 3 + 3])), 1.0, places=5)

    def test_liten_is_not_a_target_and_widths_follow_chest(self):
        glb, info = grade.grade(fixture(), "storre", "full")
        _, pts = body_positions(glb)
        self.assertAlmostEqual(pts[1][0], 0.2 * 32 / 27, places=5)  # over mansjetten: brystvidde A1
        self.assertAlmostEqual(pts[3][0], 0.25 * 35 / 30.5, places=5)  # ved kanten: bunnvidde B9
        self.assertEqual(json.loads(json.dumps(info))["targetBackLengthCm"], 170.0)


if __name__ == "__main__":
    unittest.main()
