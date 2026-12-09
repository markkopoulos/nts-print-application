"""
Removes the floor shadow that segmentation kept under the hem of a few photos (light-coloured cloth on a
light backdrop: the shadow is about as dark as the cloth, so build.py can't tell them apart).

    python3 tools/photos/trim_shadow.py public/assets/photos

For each photo below, everything under a cut line is made transparent:
  - under the hem: a smooth curve through the hand-measured points (x, y) on the 1200 x 1300 frame
  - columns where a cuff hangs (cloth at y = 1150 outside the hem) are cut at `cuff`
  - everything else beside the hem is cut at `gap`
Then the shading map and the white version are rebuilt from the grey photo (same as build.py derive).
Run it after build.py compose/derive whenever those photos are rebuilt.
"""
import sys
import numpy as np
from PIL import Image
from scipy.interpolate import CubicSpline
sys.path.insert(0, __import__('os').path.dirname(__file__))
from build import lum, save_rgba, white_from

CUTS = {
    'longsleeve-grey-front':  dict(hem=[(347, 1168), (450, 1186), (600, 1195), (720, 1190), (800, 1178), (860, 1168)], cuff=(1192, 1191), gap=1172),
    'longsleeve-grey-back':   dict(hem=[(352, 1170), (450, 1185), (600, 1195), (750, 1188), (850, 1170)], cuff=(1188, 1183), gap=1170),
    'longsleeve-khaki-front': dict(hem=[(340, 1162), (400, 1178), (600, 1190), (800, 1178), (856, 1162)], cuff=(1196, 1196), gap=1165),
    'longsleeve-khaki-back':  dict(hem=[(350, 1160), (420, 1178), (600, 1188), (780, 1178), (850, 1160)], cuff=(1196, 1196), gap=1165),
    'sweatshirt-grey-front':  dict(hem=[(336, 1158), (400, 1180), (600, 1188), (800, 1180), (868, 1150)], cuff=(1240, 1240), gap=1150),
    'sweatshirt-grey-back':   dict(hem=[(345, 1150), (420, 1163), (600, 1171), (780, 1163), (855, 1150)], cuff=(1240, 1240), gap=1155),
}


def cut_line(spec, alpha):
    w = alpha.shape[1]
    xs = np.arange(w)
    hx, hy = zip(*spec['hem'])
    line = np.full(w, float(spec['gap']))
    # the hem's side seams: the run of cloth at y = 1150 that contains the hem's middle
    row = alpha[1150] > 128
    l = r = int(np.mean(hx))
    while l > 0 and row[l - 1]: l -= 1
    while r < w - 1 and row[r + 1]: r += 1
    body = (xs >= min(l, hx[0])) & (xs <= max(r, hx[-1]))
    line[body] = CubicSpline(hx, hy)(np.clip(xs[body], hx[0], hx[-1]))
    cuffs = row & ~body
    mid = (hx[0] + hx[-1]) / 2
    line[cuffs & (xs < mid)] = spec['cuff'][0]
    line[cuffs & (xs > mid)] = spec['cuff'][1]
    return line


def trim(path, spec):
    im = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32)
    a = im[..., 3]
    line = cut_line(spec, a)
    ys = np.arange(a.shape[0])[:, None]
    keep = np.clip(line[None, :] + 1.0 - ys, 0, 1)        # 1 px soft edge
    im[..., 3] = a * keep
    Image.fromarray(im.astype(np.uint8), 'RGBA').save(path, quality=84, method=6)


def rederive(out, g, side):
    L, a = lum(f'{out}/{g}-grey-{side}.webp')
    vis = a > 128
    shade = np.clip(128 * L / np.median(L[vis]), 0, 255)
    save_rgba(f'{out}/{g}-shade-{side}.webp', np.dstack([shade] * 3), a)
    save_rgba(f'{out}/{g}-white-{side}.webp', white_from(shade), a)


if __name__ == '__main__':
    out = sys.argv[1]
    for name, spec in CUTS.items():
        trim(f'{out}/{name}.webp', spec)
        g, colour, side = name.split('-')
        if colour == 'grey': rederive(out, g, side)
        print('trimmed', name)
