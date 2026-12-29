# Pakker den bakte Julestuen for filmstudioet (blender.utekos.no/studio).
#
# Leser rådata fra export_julestue_studio.py (Blender-prosjektet ~/blender/utekos-julestue-miljo,
# mappen studio/raa/) og skriver nettfiler til assets/studio/julestue/:
#   rom.gltf + rom.bin  statisk geometri per materiale med bakt lys i COLOR_0 (pakkes videre med gltfpack)
#   kvister.bin         gran-, krans- og skjenkkvister som instanser (7 kvistvarianter)
#   *.webp / *.hdr      lyskart, fliser, utsikt og refleksjonskart
#   julestue.json       konstanter, lyspunkter og materialdata
#
#   uv run --with numpy python scripts/pack_julestue_studio.py ~/blender/utekos-julestue-miljo/studio/raa
#
# Kodingen: bakt utstråling r (lineær) lagres som (r / K) ** (1 / 2.2) og dekodes i nettleseren.
import argparse
import json
import math
import struct
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ap = argparse.ArgumentParser()
ap.add_argument("raa", type=Path)
ap.add_argument("--out", type=Path, default=ROOT / "assets/studio/julestue")
ap.add_argument("--simplify", type=float, default=0.25, help="gltfpack -si: andel trekanter som beholdes")
a = ap.parse_args()
RAA, OUT = a.raa.expanduser(), a.out
OUT.mkdir(parents=True, exist_ok=True)

# Samme konstanter som export_julestue_studio.py og jm_room.py
PX, PY, RZ = 1.525, -1.35, 0.012
WY, WX0, WX1, WZ0, WZ1 = 1.25, -1.75, -0.60, 0.62, 2.42
WALL = (-3.9, 0.0, 7.1, 3.5)
FLOOR = (-3.9, -5.4, 7.1, WY)
RUG = (PX - 1.95, PY - 0.74, PX + 1.50, PY + 1.55)
K_VERTEX, K_LIGHT, K_OUT, GAMMA = 24.0, 6.0, 0.5, 2.2


def three(x, y, z):
    """Blender-koordinat (produkt i P) → three.js med produktet i origo."""
    return [x - PX, z - RZ, -(y - PY)]


def encode(r, k):
    return np.clip(np.asarray(r, np.float64) / k, 0, 1) ** (1 / GAMMA)


def srgb(lin):
    lin = np.clip(lin, 0, 1)
    return np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)


def hexlin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def webp(name, rgb, quality=88, lossless=False):
    im = Image.fromarray((np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8))
    im.save(OUT / name, "WEBP", quality=quality, lossless=lossless, method=6)
    return im.size


def hdr(name, rgb):
    """Radiance RGBE uten RLE, rad 0 øverst (samme orientering som Blender-bildet etter [::-1])."""
    h, w, _ = rgb.shape
    m = rgb.max(-1)
    e = np.where(m > 1e-32, np.floor(np.log2(np.maximum(m, 1e-32))) + 1, 0)
    sc = np.where(m > 1e-32, 256.0 / np.exp2(e), 0)
    px = np.zeros((h, w, 4), np.uint8)
    px[..., :3] = np.clip(rgb * sc[..., None], 0, 255).astype(np.uint8)
    px[..., 3] = np.where(m > 1e-32, e + 128, 0).astype(np.uint8)
    with open(OUT / name, "wb") as f:
        f.write(b"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n" + f"-Y {h} +X {w}\n".encode())
        f.write(px.tobytes())


# ------------------------------------------------------------------ glTF-skriver (ukomprimert; gltfpack pakker)
class Gltf:
    def __init__(self):
        self.bin = bytearray()
        self.j = {"asset": {"version": "2.0", "generator": "pack_julestue_studio.py"},
                  "scenes": [{"nodes": []}], "scene": 0, "nodes": [], "meshes": [], "materials": [],
                  "accessors": [], "bufferViews": [], "buffers": []}

    def acc(self, arr, kind, target):
        arr = np.ascontiguousarray(arr)
        while len(self.bin) % 4:
            self.bin.append(0)
        off = len(self.bin)
        self.bin += arr.tobytes()
        self.j["bufferViews"].append({"buffer": 0, "byteOffset": off, "byteLength": arr.nbytes, "target": target})
        comp = {np.dtype(np.float32): 5126, np.dtype(np.uint32): 5125}[arr.dtype]
        a = {"bufferView": len(self.j["bufferViews"]) - 1, "componentType": comp, "count": len(arr), "type": kind}
        if kind == "VEC3" and target == 34962 and comp == 5126:
            a["min"], a["max"] = arr.min(0).tolist(), arr.max(0).tolist()
        self.j["accessors"].append(a)
        return len(self.j["accessors"]) - 1

    def mesh(self, name, V, F, N=None, C=None, UV=None, UV1=None):
        attrs = {"POSITION": self.acc(V.astype(np.float32), "VEC3", 34962)}
        if N is not None:
            attrs["NORMAL"] = self.acc(N.astype(np.float32), "VEC3", 34962)
        if C is not None:
            attrs["COLOR_0"] = self.acc(C.astype(np.float32), "VEC3", 34962)
        if UV is not None:
            attrs["TEXCOORD_0"] = self.acc(UV.astype(np.float32), "VEC2", 34962)
        if UV1 is not None:
            attrs["TEXCOORD_1"] = self.acc(UV1.astype(np.float32), "VEC2", 34962)
        self.j["materials"].append({"name": name})
        idx = self.acc(F.astype(np.uint32).ravel(), "SCALAR", 34963)
        self.j["meshes"].append({"name": name, "primitives": [
            {"attributes": attrs, "indices": idx, "material": len(self.j["materials"]) - 1}]})
        self.j["nodes"].append({"name": name, "mesh": len(self.j["meshes"]) - 1})
        self.j["scenes"][0]["nodes"].append(len(self.j["nodes"]) - 1)

    def save(self, path):
        self.j["buffers"].append({"byteLength": len(self.bin), "uri": path.with_suffix(".bin").name})
        path.with_suffix(".bin").write_bytes(self.bin)
        path.write_text(json.dumps(self.j))


g = Gltf()
report = {}

# ------------------------------------------------------------------ statisk: alt med bakt lys per hjørne
d = np.load(RAA / "statisk.npz")
meta = json.loads((RAA / "statisk.json").read_text())
V, N, F, MI, irr, col = (d[k] for k in ("V", "N", "F", "MI", "irr", "col"))
# Lampettglasset lyser selv (Emission 4.2 med svartlegeme 2650 K, ca. lineær RGB)
OPAL = 4.2 * np.array([1.0, 0.43, 0.135])
# Utekos-stjernen i vinduet lyser selv (Emission 5 i #ffc98a, lineær RGB)
GLOW = 5.0 * np.array([1.0, 0.58, 0.25])
# Fjernet etter eiers ønske 16.12: stjernen i vinduet (med snor) og ordmerket på veggen
UTELAT = {"JM_Glod_Stjerne", "JM_Merke_Snor", "JM_Merke_Messing"}
mats = {}
for i, key in enumerate(meta["slots"]):
    f = F[MI == i]
    if not len(f) or key in UTELAT:
        continue
    used, inv = np.unique(f, return_inverse=True)
    info = meta["info"][key]
    metal = info["metal"] >= 0.5
    if key == "JM_Glass":
        kind, c = "glass", None
    elif metal:
        kind, c = "metal", encode(col[used], 1.0)          # bare albedo; glansen kommer fra refleksjonskartet
    else:
        rad = col[used] * irr[used] + (OPAL if key == "JM_Opalglass" else GLOW if key == "JM_Glod_Stjerne" else 0)
        kind, c = "baked", encode(rad, K_VERTEX)
    g.mesh(key, V[used], inv.reshape(-1, 3), N=N[used], C=c)
    mats[key] = dict(kind=kind, rough=round(info["rough"], 3), metal=round(info["metal"], 3),
                     coat=round(info["coat"], 3))
    report[key] = int(len(f))

# ------------------------------------------------------------------ flater med lyskart: vegg, gulv, teppe


def quad_mesh(name, rects, axis, bounds, tile=None):
    """Rektangler i Blender-planet (x,z ved y=konst for vegg, x,y ved z=konst for gulv) med uv for lyskartet."""
    Vs, U1, U0, Fs = [], [], [], []
    a0, b0, a1, b1 = bounds
    for (x0, y0, x1, y1) in rects:
        k = len(Vs)
        for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1)):
            Vs.append(three(x, axis[1], y) if axis[0] == "y" else three(x, y, axis[1]))
            U1.append([(x - a0) / (a1 - a0), (y - b0) / (b1 - b0)])
            U0.append([x / tile[0], y / tile[1]] if tile else U1[-1])
        Fs += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
    V_, F_ = np.array(Vs), np.array(Fs)
    n = np.cross(V_[F_[0, 1]] - V_[F_[0, 0]], V_[F_[0, 2]] - V_[F_[0, 0]])
    n /= np.linalg.norm(n)
    g.mesh(name, V_, F_, N=np.tile(n, (len(V_), 1)), UV=np.array(U0), UV1=np.array(U1))
    mats[name] = dict(kind="lightmap")


tiles = json.loads((RAA / "fliser.json").read_text())
quad_mesh("EX_Vegg", [(WALL[0], 0, WX0, 3.5), (WX1, 0, WALL[2], 3.5), (WX0, 0, WX1, WZ0), (WX0, WZ1, WX1, 3.5)],
          ("y", WY - 0.0006), WALL, tile=(0.6, 0.6))
quad_mesh("EX_Gulv", [FLOOR], ("z", 0.0007), FLOOR, tile=tuple(tiles["parkett"]))
quad_mesh("EX_Teppe", [RUG], ("z", RZ + 0.0006), RUG)

# Dekor (sofa, puter, bilder) og Utekos-pakkene: egen uv med fargekart og lyskart, så mønster og trykk holder seg skarpe.
# Pakkene har sitt eget atlas (dekor_gaver.npz), så ordmerker, papir og bånd får full oppløsning.
DEKOR = {"dekor": ("EX_Dekor", "dekor"), "dekor_gaver": ("EX_DekorGaver", "gaver")}
dekor = {}
gp = Gltf()            # dekor og pakker i egen fil som ikke forenkles: bagens rynker og papirets bretter skal synes
trykk = []
for raw, (mesh, slug) in DEKOR.items():
    if not (RAA / f"{raw}.npz").exists():
        continue
    d_ = dekor[slug] = np.load(RAA / f"{raw}.npz")
    if "TC" not in d_:
        gp.mesh(mesh, d_["V"], d_["F"], N=d_["N"], UV=d_["UV"])   # samme uv-retning som lyskartene
        mats[mesh] = dict(kind="lightmap", kart=slug)
        report[mesh] = int(len(d_["F"]))
        continue
    # Utekos-pakkene: deler med trykk får egen tekstur (TEXCOORD_0) og lyset fra atlaset (TEXCOORD_1)
    TC = d_["TC"].astype(int); fc = TC[d_["F"][:, 0]]
    infos = json.loads(str(d_["trykk"]))
    for j in range(-1, int(TC.max()) + 1):
        f = d_["F"][fc == j]
        # CloudWeave-merket står inne i bagens kropp og ser ut som en blå kile; bare Utekos-merket henger igjen.
        if j >= 0 and "CloudWeave" in infos[j]["navn"]:
            continue
        if not len(f):
            continue
        used, inv = np.unique(f, return_inverse=True)
        F_ = inv.reshape(-1, 3)
        if j < 0:
            gp.mesh(mesh, d_["V"][used], F_, N=d_["N"][used], UV=d_["UV"][used])
            mats[mesh] = dict(kind="lightmap", kart=slug, ruhet=f"{slug}-ruhet.webp")
            report[mesh] = int(len(F_))
        else:
            name = f"EX_Trykk{j}"
            gp.mesh(name, d_["V"][used], F_, N=d_["N"][used], UV=d_["U0"][used], UV1=d_["UV"][used])
            trykk.append(j)
            report[name] = int(len(F_))
    for j in trykk:
        inf = infos[j]
        mats[f"EX_Trykk{j}"] = dict(kind="trykk", kart=slug, fil=f"trykk-{j}.webp", gjentas=inf["rep"], rough=inf["rough"], kilde=inf["navn"])
gp.save(OUT / "pakker.gltf")
subprocess.run(["npx", "--prefix", str(ROOT), "gltfpack", "-i", str(OUT / "pakker.gltf"), "-o", str(OUT / "pakker.glb"),
                "-cc", "-kn", "-km", "-kv", "-vtf", "-vp", "16"], check=True)
(OUT / "pakker.gltf").unlink()
(OUT / "pakker.bin").unlink()

# Utsikten: kvadrat i dybden bak vinduet, sett fra studiokameraet
ute = json.loads((RAA / "ute.json").read_text())
cx, cy, cz = ute["center"]
h = ute["half"]
Vq = np.array([[cx - h, cy - h, cz], [cx + h, cy - h, cz], [cx + h, cy + h, cz], [cx - h, cy + h, cz]])
g.mesh("EX_Ute", Vq, np.array([[0, 1, 2], [0, 2, 3]]), N=np.tile([0, 0, 1.0], (4, 1)),
       UV=np.array([[0, 0], [1, 0], [1, 1], [0, 1.0]]))
mats["EX_Ute"] = dict(kind="view")
g.save(OUT / "rom.gltf")
# Komprimer med meshopt og forenkle der det ikke synes (feilgrense 0,2 % av objektets størrelse)
subprocess.run(["npx", "--prefix", str(ROOT), "gltfpack", "-i", str(OUT / "rom.gltf"), "-o", str(OUT / "rom.glb"),
                "-cc", "-kn", "-km", "-kv", "-vtf", "-vc", "16", "-vp", "16", "-si", str(a.simplify), "-sv", "-se", "0.002"], check=True)
(OUT / "rom.gltf").unlink()
(OUT / "rom.bin").unlink()

# ------------------------------------------------------------------ kvister: samme sju varianter som build_julestue_studio.py
CH = 0.026


def twig(seed, kind, n=12, L=0.0262, W=0.0037, stem=False):
    """Som i Blender, men uten den 1,3 mm tynne stilken (synes ikke i 1080p, sparer 20 % trekanter)."""
    gr = np.random.default_rng(seed)
    Vv, Nn, Q, c = [], [], [], []
    for i in range(n):
        t = (i + gr.uniform(0.1, 0.9)) / n
        side = gr.random() < 0.56
        if kind == "rund":
            phi = gr.uniform(-math.pi, math.pi)
        else:
            phi = (1 if i % 2 else -1) * gr.normal(1.33, 0.40) if side else gr.normal(0, 0.68)
        th = math.radians(gr.normal(54 if side else 44, 8)) * (0.62 + 0.2 * (1 - t) if kind == "tupp" else 1)
        rad = np.array([0, math.cos(phi), math.sin(phi)])
        ax = np.array([1.0, 0, 0])
        u = np.array([0, 1.0, 0])
        dd = math.cos(th) * ax + math.sin(th) * rad + (0.10 * u if kind != "rund" else 0)
        dd /= np.linalg.norm(dd)
        nv = rad if kind == "rund" else 0.6 * u + 0.4 * rad
        nv = nv - nv.dot(dd) * dd
        nv /= np.linalg.norm(nv)
        w = np.cross(dd, nv)
        ll = L * gr.uniform(0.8, 1.15)
        hw = W / 2 * gr.uniform(0.88, 1.12)
        b = np.array([t * CH, 0, 0]) + rad * 0.0011
        m = b + dd * ll * 0.42 + nv * 0.05 * ll
        e = b + dd * ll + nv * 0.02 * ll
        k = len(Vv)
        Vv += [b, m - w * hw, m + w * hw, e]
        Nn += [nv, nv * 0.82 - w * 0.57, nv * 0.82 + w * 0.57, nv]
        Q += [[k, k + 2, k + 1], [k + 1, k + 2, k + 3]]
        r = gr.random()
        c += [[r, 0], [r, 0.5], [r, 0.5], [r, 1]]
    if not stem:
        return np.array(Vv), np.array(Nn), np.array(Q), np.array(c, float)
    k = len(Vv)
    for x in (0, CH * 1.04):
        for q in range(3):
            an = 2 * math.pi * q / 3
            Vv.append(np.array([x, math.cos(an) * 0.0013, math.sin(an) * 0.0013]))
            Nn.append(np.array([0, math.cos(an), math.sin(an)]))
            c.append([0, -1])
    for q in range(3):
        r_ = (q + 1) % 3
        Q += [[k + q, k + r_, k + 3 + r_], [k + q, k + 3 + r_, k + 3 + q]]
    return np.array(Vv), np.array(Nn), np.array(Q), np.array(c, float)


def needle_albedo(c):
    """mat_needles: rampe på rnd, toppen trekkes mot lysere grønt (tip * 0.2). Lineær RGB."""
    stops = [(0.0, hexlin("#07231a")), (0.55, hexlin("#0e3826")), (1.0, hexlin("#1a4c33"))]
    out = []
    for rnd, tip in c:
        tip = max(tip, 0)
        for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
            if rnd <= p1:
                top = c0 + (c1 - c0) * (rnd - p0) / (p1 - p0)
                break
        f = tip * 0.2
        out.append(top * (1 - f) + hexlin("#3a6e42") * f)
    return np.array(out)


KINDS = ["flat", "flat", "flat", "tupp", "tupp", "rund", "rund"]
VAR = [twig(40 + i, k) for i, k in enumerate(KINDS)]
inst = {k: [] for k in ("pos", "a", "u", "s", "scale", "var", "irr")}
for name in ("JM_Tre_Kvist", "JM_Krans_Kvist", "JM_Skjenk_Kvist"):
    e = np.load(RAA / f"{name}.npz")
    for k in inst:
        inst[k].append(e[k])
    if name == "JM_Tre_Kvist":
        # Fyldigere gran: 60 % av kvistene får en tvilling, dreid rundt kvistaksen og flyttet litt langs den,
        # så greinene ikke skinner gjennom mellom duskene.
        gr = np.random.default_rng(11)
        sel = np.flatnonzero(gr.random(len(e["pos"])) < 0.6)
        a_, u_, s_ = e["a"][sel], e["u"][sel], e["s"][sel]
        ang = gr.uniform(0.45, 0.9, len(sel)) * np.where(gr.random(len(sel)) < 0.5, -1, 1)
        ca, sa = np.cos(ang)[:, None], np.sin(ang)[:, None]
        sc = e["scale"][sel] * gr.uniform(0.8, 0.98, len(sel))
        shift = gr.uniform(-0.6, 0.6, len(sel))[:, None] * CH * e["scale"][sel][:, None]
        inst["pos"].append(e["pos"][sel] + a_ * shift + u_ * 0.004 * gr.uniform(-1, 1, (len(sel), 1)))
        inst["a"].append(a_)
        inst["u"].append(u_ * ca + s_ * sa)
        inst["s"].append(s_ * ca - u_ * sa)
        inst["scale"].append(sc)
        inst["var"].append(e["var"][sel])
        inst["irr"].append(e["irr"][sel] * 0.92)   # tvillingene sitter litt inne i duskene
inst = {k: np.concatenate(v) for k, v in inst.items()}
order = np.argsort(inst["var"], kind="stable")
inst = {k: v[order] for k, v in inst.items()}
lo, hi = inst["pos"].min(0), inst["pos"].max(0)
counts = np.bincount(inst["var"], minlength=7)
buf = bytearray(b"KVST")
buf += struct.pack("<II", len(VAR), len(order))
buf += struct.pack("<6f", *lo, *hi)
buf += struct.pack(f"<{len(VAR)}I", *counts)
for Vv, Nn, Q, c in VAR:
    buf += struct.pack("<II", len(Vv), len(Q))
    buf += Vv.astype(np.float32).tobytes() + Nn.astype(np.float32).tobytes()
    buf += needle_albedo(c).astype(np.float32).tobytes() + Q.astype(np.uint16).tobytes()
    while len(buf) % 4:
        buf.append(0)


def snorm(v):
    return np.clip(np.round(v * 127), -127, 127).astype(np.int8)


q = np.round((inst["pos"] - lo) / (hi - lo) * 65535).astype(np.uint16)
buf += q.tobytes()
for k in ("a", "u", "s"):
    buf += snorm(inst[k]).tobytes()
buf += np.clip(np.round(inst["scale"] / 1.2 * 255), 0, 255).astype(np.uint8).tobytes()
while len(buf) % 2:
    buf.append(0)
buf += inst["irr"].astype(np.float16).tobytes()
(OUT / "kvister.bin").write_bytes(bytes(buf))
report["kvister"] = dict(instanser=int(len(order)), trekanter=int(sum(counts[i] * len(VAR[i][2]) for i in range(7))))

# ------------------------------------------------------------------ teksturer
L = {}
for name in ("vegg", "gulv", "teppe"):
    m = np.load(RAA / f"lys_{name}.npy")
    L[name] = webp(f"lys-{name}.webp", encode(m, K_LIGHT), quality=92)
for name in ("parkett", "teppe", "vegg"):
    webp(f"{name}-farge.webp", srgb(np.load(RAA / f"flis_{name}_farge.npy")), quality=86)
# Ullflor for teppet: flislagt gråtone rundt 0,5 som julestue.js ganger inn i to skalaer (lo og bølger i floren).
_rng = np.random.default_rng(7)
def _tile_blur(a, r):
    k = np.exp(-0.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2); k /= k.sum()
    for ax in (0, 1):
        a = sum(np.roll(a, i, ax) * w for i, w in zip(range(-3 * r, 3 * r + 1), k))
    return a
_n = 256
_lo = _tile_blur(_rng.standard_normal((_n, _n)), 1)          # enkelt-løkker
_mid = _tile_blur(_rng.standard_normal((_n, _n)), 4)         # dotter av flor
_rib = np.sin(np.arange(_n) / _n * 2 * np.pi * 64)[None, :] * 0.25   # svak vevretning
_d = _lo / _lo.std() * 0.55 + _mid / _mid.std() * 0.45 + _rib
_d = 0.5 + _d / (4 * _d.std())
webp("teppe-detalj.webp", np.repeat(np.clip(_d, 0, 1)[..., None], 3, -1), quality=90)
# Normalkartet for parketten utelates: tapsfri WebP ble for stor og tapsfull forvrenger normalene.
webp("parkett-ruhet.webp", np.load(RAA / "flis_parkett_ruhet.npy"), quality=86)
webp("ute.webp", encode(np.load(RAA / "ute.npy"), K_OUT), quality=88)
for slug, d_ in dekor.items():
    webp(f"{slug}-farge.webp", srgb(np.clip(d_["farge"].astype(np.float32), 0, 1)), quality=88 if slug == "gaver" else 86)
    webp(f"{slug}-lys.webp", encode(d_["lys"].astype(np.float32), K_LIGHT), quality=92)
    if "ruhet" in d_:
        webp(f"{slug}-ruhet.webp", np.repeat(np.clip(d_["ruhet"].astype(np.float32), 0, 1)[..., None], 3, -1), quality=86)
    for j in (trykk if slug == "gaver" else []):
        webp(f"trykk-{j}.webp", srgb(np.clip(d_[f"trykk{j}"].astype(np.float32), 0, 1)), quality=90)
env = np.load(RAA / "miljo_rom.npy")
env = env.reshape(env.shape[0] // 2, 2, env.shape[1] // 2, 2, 3).mean((1, 3))     # 512×256 holder for refleksjoner
# Lysflatene (nøkkellyset er 1,9 m bredt) kappes: uten parallakse ville de lagt seg over hele gulvet
env = np.minimum(env, 4.0)
hdr("miljo-rom.hdr", env.astype(np.float32))

points = json.loads((RAA / "punkter.json").read_text())
(OUT / "julestue.json").write_text(json.dumps(dict(
    koding=dict(gamma=GAMMA, hjorne=K_VERTEX, lyskart=K_LIGHT, utsikt=K_OUT),
    materialer=mats, punkter=points, pakker="pakker.glb" if dekor else None, teppeDetalj="teppe-detalj.webp"), indent=1))
print(json.dumps(report, indent=1))
print("ferdig:", sorted(p.name for p in OUT.iterdir()))
