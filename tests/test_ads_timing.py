import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import ads_timing  # noqa: E402


class AdTimingTest(unittest.TestCase):
    def setUp(self):
        self.config = ads_timing.load()

    def test_config_meets_the_brief(self):
        self.assertEqual(ads_timing.validate(self.config), [])
        self.assertEqual(self.config['fps'], 30)
        self.assertEqual(self.config['formats']['9x16'], {'width': 1440, 'height': 2560})
        self.assertEqual(self.config['formats']['4x5'], {'width': 1440, 'height': 1800})

    def test_monotone_never_overshoots(self):
        f = ads_timing.monotone([(0, 0), (1, 10), (2, 10), (3, 30)])
        values = [f(i / 100) for i in range(301)]
        self.assertTrue(all(b >= a - 1e-9 for a, b in zip(values, values[1:])))
        self.assertTrue(all(10 - 1e-9 <= f(1 + i / 100) <= 10 + 1e-9 for i in range(101)))

    def test_source_frames_never_run_backwards_within_a_segment(self):
        for name, seq in self.config['sequences'].items():
            for segment in seq['segments']:
                times = [t for t in ads_timing.output_times(seq, 30) if segment['start'] <= t < segment['end']]
                frames = [ads_timing.source_frame(seq, t) for t in times]
                self.assertTrue(all(b >= a - 1e-9 for a, b in zip(frames, frames[1:])), name)

    def test_first_frame_is_already_the_product(self):
        starts = {n: ads_timing.source_frame(s, 0) for n, s in self.config['sequences'].items()}
        self.assertEqual(starts, {'1-oppjustert': 404, '2-parkas': 14, '3-glidelaaser': 10, '4-tre-konfigurasjoner': 1})

    def test_camera_moves_every_frame(self):
        for name, seq in self.config['sequences'].items():
            poses = [ads_timing.camera(seq, '9x16', t)['location'] for t in ads_timing.output_times(seq, 30)]
            for a, b in zip(poses, poses[1:]):
                self.assertGreater(sum((x - y) ** 2 for x, y in zip(a, b)), 0, name)

    def test_three_configurations_hold_known_end_states(self):
        seq = self.config['sequences']['4-tre-konfigurasjoner']
        self.assertEqual([ads_timing.source_frame(seq, t) for t in (0, 1.59, 1.6, 3.29, 3.3, 4.99)],
                         [1, 1, 520, 520, 273, 273])


if __name__ == '__main__':
    unittest.main()
