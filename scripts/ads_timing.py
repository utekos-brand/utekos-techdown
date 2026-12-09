"""Time maps and camera paths for the ad sequences. Pure Python: used by Blender and by tests.

Output time is seconds in the finished 30 fps film. Source frames are Blender frames at the
source file's own 24 fps. Every curve is a monotone cubic (Fritsch-Carlson), so a move never
overshoots or turns back between keys.
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / 'ads' / 'sequences.json'


def load(path=CONFIG):
    return json.loads(Path(path).read_text())


def monotone(points):
    """Fritsch-Carlson monotone cubic through [(x, y), ...]. Returns f(x), clamped at the ends."""
    xs = [float(p[0]) for p in points]
    ys = [float(p[1]) for p in points]
    if len(xs) < 1 or any(b <= a for a, b in zip(xs, xs[1:])):
        raise ValueError(f'Keys must have strictly rising times: {points}')
    if len(xs) == 1:
        return lambda x: ys[0]
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(len(xs) - 1)]
    m = [d[0]] + [0.0 if d[i - 1] * d[i] <= 0 else (d[i - 1] + d[i]) / 2 for i in range(1, len(d))] + [d[-1]]
    for i, slope in enumerate(d):
        if slope == 0:
            m[i] = m[i + 1] = 0.0
            continue
        a, b = m[i] / slope, m[i + 1] / slope
        s = a * a + b * b
        if s > 9:
            t = 3 / math.sqrt(s)
            m[i], m[i + 1] = t * a * slope, t * b * slope

    def f(x):
        if x <= xs[0]:
            return ys[0]
        if x >= xs[-1]:
            return ys[-1]
        i = max(k for k in range(len(xs) - 1) if xs[k] <= x)
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        h00, h10 = 2 * t**3 - 3 * t**2 + 1, t**3 - 2 * t**2 + t
        h01, h11 = -2 * t**3 + 3 * t**2, t**3 - t**2
        return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1]
    return f


def frame_count(seq, fps):
    return round(seq['duration'] * fps)


def output_times(seq, fps):
    """Time of each output frame, at the start of its exposure (frame 0 is t=0)."""
    return [i / fps for i in range(frame_count(seq, fps))]


def segment_at(seq, t):
    segments = seq['segments']
    for segment in segments:
        if segment['start'] <= t + 1e-9 < segment['end'] or segment is segments[-1]:
            return segment
    raise ValueError(t)


def source_frame(seq, t):
    """Fractional source frame shown at output time t."""
    segment = segment_at(seq, t)
    return monotone(segment['source'])(t)


def source_rate(seq, t, fps):
    """Source frames that pass per output frame at t (0 while the garment holds still)."""
    dt = 1 / fps
    segment = segment_at(seq, t)
    f = monotone(segment['source'])
    a, b = max(segment['start'], t - dt / 2), min(segment['end'], t + dt / 2)
    return 0.0 if b <= a else (f(b) - f(a)) / (b - a) * dt


def camera(seq, fmt, t):
    """Camera pose at t: location, target and focal length, in Blender coordinates (Z up, front -Y)."""
    keys = seq['camera']
    names = ('azimuth', 'elevation', 'distance', 'target_z', 'focal')
    value = {n: monotone([(k['t'], k[n]) for k in keys])(t) for n in names}
    adjust = seq.get('formats', {}).get(fmt, {})
    distance = value['distance'] * adjust.get('distance_scale', 1.0)
    target = (0.0, 0.0, value['target_z'] + adjust.get('target_z_offset', 0.0))
    az, el = math.radians(value['azimuth']), math.radians(value['elevation'])
    location = (target[0] + distance * math.sin(az) * math.cos(el),
                target[1] - distance * math.cos(az) * math.cos(el),
                target[2] + distance * math.sin(el))
    return {'location': location, 'target': target, 'focal': value['focal']}


def validate(config):
    """Check every sequence against the brief before anything renders."""
    problems = []
    fps = config['fps']
    for name, seq in config['sequences'].items():
        if not 3 <= seq['duration'] <= 5:
            problems.append(f'{name}: duration {seq["duration"]} s is outside 3-5 s')
        segments = seq['segments']
        if segments[0]['start'] != 0 or segments[-1]['end'] != seq['duration']:
            problems.append(f'{name}: segments must cover 0..duration')
        for a, b in zip(segments, segments[1:]):
            if a['end'] != b['start']:
                problems.append(f'{name}: gap between segments at {a["end"]}')
        for segment in segments:
            frames = [p[1] for p in segment['source']]
            if any(b < a for a, b in zip(frames, frames[1:])):
                problems.append(f'{name}: source frames run backwards')
            low, high = config['source_frame_range']
            if min(frames) < low or max(frames) > high:
                problems.append(f'{name}: source frame outside {low}-{high}')
        for n in ('azimuth', 'elevation', 'distance', 'target_z', 'focal'):
            values = [k[n] for k in seq['camera']]
            rising = all(b >= a for a, b in zip(values, values[1:]))
            falling = all(b <= a for a, b in zip(values, values[1:]))
            if not (rising or falling):
                problems.append(f'{name}: camera {n} changes direction')
        if frame_count(seq, fps) != seq['duration'] * fps:
            problems.append(f'{name}: duration is not a whole number of frames')
    return problems
