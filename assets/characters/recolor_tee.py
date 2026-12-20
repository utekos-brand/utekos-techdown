# Recolour the CC0 female_casualsuit01 tee: remove the MakeHuman print and
# orange piping, keep the knit shading of the plain fabric only.
import sys, numpy as np
from PIL import Image, ImageFilter
src, out, hexcol = sys.argv[1], sys.argv[2], sys.argv[3]
im = Image.open(src).convert('RGB'); W, H = im.size
a = np.asarray(im).astype(np.float32) / 255
mx, mn = a.max(2), a.min(2); sat = (mx - mn) / np.maximum(mx, 1e-4)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
yy, xx = np.mgrid[0:H, 0:W] / np.array([H, W])[:, None, None]
shirtish = (b > r + .12) & (sat > .4) | (r > b + .12) & (sat > .3)
region = (yy < .445) | ((xx > .72) & (yy > .57) & (yy < .88) & (np.asarray(Image.fromarray((shirtish*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))) > 0))
bg = (sat < .12) & (mx > .7)
def img(m): return Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8))
def blur(m, r): return np.asarray(img(m).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255
orange = (r > g) & (r > b + .12) & (sat > .3)
logo = (xx > .7) & (xx < .875) & (yy > .155) & (yy < .31)
bad = blur((orange | logo).astype(np.float32), 4) > .02
plain = region & ~bg & ~bad
L = .3 * r + .59 * g + .11 * b
mean = blur(L * plain, 12) / np.maximum(blur(plain.astype(np.float32), 12), 1e-3)
detail = np.where(plain, np.clip(L / np.maximum(mean, 1e-3), .9, 1.1), 1.0)
# Fill print and piping with the knit texture from a shifted plain area.
fill = np.ones_like(detail)
for dy, dx in ((0, 364), (-250, 364), (250, 364), (-250, 0), (0, 90), (60, 0)):
    ok = np.roll(plain, (dy, dx), (0, 1)) & (fill == 1)
    fill = np.where(ok, np.roll(detail, (dy, dx), (0, 1)), fill)
detail = np.where(plain, detail, fill)
base = np.array([int(hexcol[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255
tee = base[None, None, :] * (detail ** .8)[..., None]
mask = region & ~bg
res = a.copy(); res[mask] = tee[mask]
img(res).save(out)
print('recoloured', int(mask.sum()), 'px; print+piping', int((bad & mask).sum()))
