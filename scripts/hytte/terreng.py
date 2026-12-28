"""Terrenget rundt hytta, som rene høydefunksjoner (numpy). Brukes både av panoramaet
(landskap.py) og av terrassen (ute.py), slik at berget nær dekket og landskapet lenger ute er
samme flate.

Koordinater som i Blender-scenen: X = settets x (mot høyre), Y = -settets z (mot vannet), Z = opp.
Figuren står i origo, terrassedekket ligger i Z = 0 og vannflaten i LAKE.
"""
import numpy as np

LAKE = -3.2
EYE = (0., -4.85, 1.06)

# Settets hovedmål (samme tall som web/studio/hytteterrasse.js).
WALL = -1.52          # hytteveggens ytterflate
EDGE = 3.4            # terrassens ytterkant mot høyre
FRONT = 3.3           # terrassens ytterkant mot vannet (Y)
BACK = -7.4           # terrassen fortsetter bak kameraet
CORNER = 2.62         # hyttas hjørne mot vannet

# Plasser i landskapet.
PAD = dict(x=6.6, y=27.4, z=-.42, r=5.2)                 # grusplassen der bobilen står
JETTY = dict(x0=-4.7, y0=19.6, x1=-5.5, y1=34.5, z=-2.5, w=1.5)   # brygga, fra land og ut
BOAT = dict(x=-3.95, y=30.2, yaw=np.radians(-8.))         # båten ligger langs bryggas høyre side


def _hash(ix, iy, seed):
    h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffffff) / float(0xffffff)


def vnoise(x, y, seed=0):
    ix, iy = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    fx, fy = x - ix, y - iy
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a, b = _hash(ix, iy, seed), _hash(ix + 1, iy, seed)
    c, d = _hash(ix, iy + 1, seed), _hash(ix + 1, iy + 1, seed)
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy


def fbm(x, y, octaves=6, seed=0, ridged=False, gain=.5, lac=2.03):
    s, a, norm = 0., 1., 0.
    for o in range(octaves):
        n = vnoise(x, y, seed + o * 17)
        if ridged:
            n = 1 - np.abs(2 * n - 1)
            n = n * n
        s = s + a * n
        norm += a
        a *= gain
        x, y = x * lac + 3.1, y * lac - 1.7
    return s / norm


def sstep(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- fjorden og fjellene (langt unna)
CENTRE = np.array([(-14000, 900), (-6000, 1400), (-2000, 1650), (0, 1700), (2600, 2100), (5400, 3600), (8200, 6600), (11500, 12000)], 'f8')
HALF = 1750.


def lake_distance(x, y):
    """Avstand til fjordens midtlinje."""
    d = np.full(np.shape(x), 1e9)
    for (ax, ay), (bx, by) in zip(CENTRE, CENTRE[1:]):
        ux, uy = bx - ax, by - ay
        t = np.clip(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy), 0, 1)
        d = np.minimum(d, np.hypot(x - ax - t * ux, y - ay - t * uy))
    return d


def far(x, y):
    """Fjorden som dal: fjellene reiser seg bratt på den andre siden av vannet."""
    wx = x + 420 * (fbm(x / 2600, y / 2600, 3, 5) - .5)
    wy = y + 420 * (fbm(x / 2600, y / 2600, 3, 9) - .5)
    d = lake_distance(wx, wy) - HALF * (1 + .22 * (fbm(x / 3100, y / 3100, 3, 21) - .5))
    land = np.clip(d, 0, None)
    far_side = 1 / (1 + np.exp(-(y - 1400 - .4 * np.abs(x)) / 700))
    rise = 1 - np.exp(-land / (1500 + 800 * (1 - far_side)))
    ridge = fbm(x / 5200 + .37, y / 5200 + .11, 7, 3, ridged=True, gain=.52)
    broad = fbm(x / 9000, y / 9000, 3, 31)
    amp = (380 + 700 * far_side) * (.55 + .9 * broad)
    gully = fbm(x / 1350 + 1.7, y / 1350 - .6, 5, 13, ridged=True, gain=.55)
    h = rise * amp * (.35 + .95 * ridge) * (.74 + .5 * gully) + land * .035
    h = h + 26 * (fbm(x / 260, y / 260, 4, 41) - .5) * np.clip(land / 300, 0, 1)
    shore = np.clip(land / 40, 0, 1)
    under = np.clip(-d / 60, 0, 1)
    return LAKE + h * shore + 1.2 * shore - 14 * under


# ---------------------------------------------------------------- svaberget ved hytta (nært)
def shoreline(x):
    """Y der berget møter vannet: en vik rett fram og til venstre, et nes med grusplass til høyre."""
    return 20.5 + 15.5 * sstep(x, -1.5, 5.5) - 5. * sstep(x, 16., 42.) + 5. * sstep(-x, 9., 30.) + 2.2 * (fbm(x / 9. + 3.3, x * 0 + .7, 3, 7) - .5)


def near(x, y):
    """Svaberget: flatt og slipt ved dekket, faller i trinn mot vika, brattere ned i vannet."""
    x, y = np.asarray(x, 'f8'), np.asarray(y, 'f8')
    s = shoreline(x)
    top = -.46
    u = (y - 3.6) / (s - 3.6)
    uu = np.clip(u, 0, 1)
    # Rundet profil med en avsats: slakt øverst, så en hylle, så ned mot vannkanten.
    prof = .62 * uu ** 1.35 + .38 * sstep(uu, .55, 1.)
    # Neset til høyre ligger omtrent i høyde med terrassen helt ut til grusplassen, og faller så bratt i vannet.
    flat = sstep(x, 2.4, 6.2) * (1 - sstep(y, 30.5, 36.5))
    z = top - (top - LAKE + .12) * prof * (1 - .93 * flat)
    # Under vann: marbakke.
    z = np.where(u > 1, LAKE - .12 - (u - 1) * (s - 3.6) * .42, z)
    # Bak og på sidene av hytta stiger terrenget svakt (lyngmark og skog bak oss).
    back = sstep(-y, 2., 40.)
    z = z + 2.6 * back + .9 * sstep(np.abs(x) - 14., 0., 40.) * (1 - np.clip(u, 0, 1))
    # Bergets form: store, slipte rygger på skrå mot vannet, sprekker og små trinn.
    land = np.clip(1 - u, 0, 1)
    edge = sstep(np.hypot(np.clip(x - WALL, None, 0) + np.clip(x - EDGE, 0, None), np.clip(y - FRONT, 0, None)), .0, 3.5)   # ro nær dekket
    big = fbm((x * .82 + y * .57) / 7.5, (y * .82 - x * .57) / 16., 4, 51) - .5
    mid = fbm(x / 2.3 + 5., y / 2.3 - 2., 4, 53, ridged=True) - .35
    fine = fbm(x / .55, y / .55, 3, 57) - .5
    z = z + (1.05 * big + .34 * mid + .07 * fine) * np.clip(land * 3., 0, 1) * (.25 + .75 * edge)
    # Siktlinjen fra kameraet over dekkets kant skal være fri mot vika og brygga.
    lim = 1.06 - (y - EYE[1]) * .1315 - .28
    corridor = sstep(x, -8., -5.) * (1 - sstep(x, 1.5, 3.2)) * sstep(y, FRONT + .2, FRONT + 2.)
    z = np.where(corridor > 0, np.minimum(z, lim * corridor + z * (1 - corridor) + (1 - corridor) * 0), z)
    # Grusplassen: en planert hylle på neset.
    d = np.hypot(x - PAD['x'], (y - PAD['y']) * .8)
    k = 1 - sstep(d, PAD['r'] * .72, PAD['r'] * 1.25)
    z = z * (1 - k) + PAD['z'] * k
    # Under dekket og hytta ligger berget et stykke under gulvet.
    inside = (x > WALL - 5.6) & (x < EDGE + .15) & (y < FRONT + .15) & (y > BACK - .5)
    z = np.where(inside, np.minimum(z, -.42), z)
    return z


def height(x, y):
    """Hele terrenget: svaberget nær hytta glir over i fjordlandskapet."""
    x, y = np.asarray(x, 'f8'), np.asarray(y, 'f8')
    r = np.hypot(x, y)
    w = sstep(r, 70., 190.)
    return near(x, y) * (1 - w) + far(x, y) * w
