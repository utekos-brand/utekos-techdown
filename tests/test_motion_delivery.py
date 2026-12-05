"""Bevegelsesfiler (fase B) pakkes bare fra verifiserte leveranser med kjent navn."""
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import build_visitor  # noqa: E402


class MotionDeliveryTest(unittest.TestCase):
    def delivery(self, motion, checks=('animation-validation.json', 'three-animation-validation.json')):
        folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        (folder / 'animation-export.json').write_text(json.dumps(
            {'motion': motion, 'frames': [1, 212], 'floor_z': .38, 'steps': [[1, 'Langform']]}))
        for name in checks:
            (folder / name).write_text('{}')
        return folder

    def test_labels_are_safe_ids_for_the_viewer(self):
        for motion, label in build_visitor.MOTION_LABELS.items():
            self.assertRegex(motion, re.compile(r'^[a-z0-9]+(-[a-z0-9]+)*$'))
            self.assertTrue(label.strip())

    def test_unknown_motion_is_refused(self):
        with self.assertRaises(SystemExit) as raised:
            build_visitor.motion_entry(self.delivery('ukjent-bevegelse'), Path('.'))
        self.assertIn('Unknown motion', str(raised.exception))

    def test_unverified_delivery_is_refused(self):
        for missing in ('animation-validation.json', 'three-animation-validation.json'):
            checks = [c for c in ('animation-validation.json', 'three-animation-validation.json') if c != missing]
            with self.assertRaises(SystemExit) as raised:
                build_visitor.motion_entry(self.delivery('oppjustert-gange', checks), Path('.'))
            self.assertIn(missing, str(raised.exception))


if __name__ == '__main__':
    unittest.main()
