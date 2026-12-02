# Usage: python3 tools/photos/extract.py <dir-with-sheets/> public/assets/photos  (needs numpy, scipy, Pillow)
"""Cut every front/back garment photo out of the product sheets onto a 600x650 transparent canvas."""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

S, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
COLS = [(8, 506), (520, 1016), (1030, 1528)]
SHEETS = {
    'poloLong': [(172, 472), (612, 912)],
    'polo': [(148, 460), (592, 900)],
    'longsleeve': [(200, 472), (650, 915)],
    'hoodie': [(200, 485), (645, 925)],
    'sweatshirt': [(228, 475), (665, 918)],
    'tshirt': [(208, 468), (650, 910)],
}
COLORS = ['black', 'white', 'navy', 'khaki', 'royal', 'grey']
SKIP = {'white'}  # white is rebuilt from the grey photo (white on a light backdrop can't be cut out reliably)
# target frame in the 600x650 artwork (matches the vector artwork / catalog print areas)
TOP, BOTTOM = 40, 612

def cell_mask(cell, color=''):
    """garment mask = pixels that differ from a smooth (quadratic) background fitted on the cell border"""
    h, w, _ = cell.shape
    yy, xx = np.mgrid[0:h, 0:w]
    border = np.zeros((h, w), bool); border[:5] = border[-5:] = True; border[:, :5] = border[:, -5:] = True
    X = np.stack([np.ones(h * w), xx.ravel() / w, yy.ravel() / h, (xx.ravel() / w) ** 2, (yy.ravel() / h) ** 2, xx.ravel() * yy.ravel() / (w * h)], 1)
    bg = np.zeros_like(cell)
    for ch in range(3):
        coef, *_ = np.linalg.lstsq(X[border.ravel()], cell[..., ch].ravel()[border.ravel()], rcond=None)
        bg[..., ch] = (X @ coef).reshape(h, w)
    d = np.sqrt(((cell - bg) ** 2).sum(-1))
    L, Lb = cell.mean(-1), bg.mean(-1)
    chroma = np.abs(cell / (cell.sum(-1, keepdims=True) + 1) - bg / (bg.sum(-1, keepdims=True) + 1)).sum(-1)
    shadow = (L < Lb) & (L > Lb * (0.9 if color == 'grey' else 0.78)) & (chroma < 0.02)   # soft grey floor/contact shadows
    lightbg = (L >= Lb) & (L < Lb * 1.18) & (chroma < 0.02)  # brighter backdrop (vignette) the fit missed
    pale = (L > Lb * 0.84) & (chroma < 0.03)                  # pale floor reflections under hems
    m = (d > 10) & ~shadow & ~lightbg & ~pale
    m = ndimage.binary_opening(m, iterations=1)
    m = ndimage.binary_closing(m, iterations=2)
    return m, d

def views(m):
    """split the cell into front | back | side at the emptiest columns"""
    W = m.shape[1]
    col = ndimage.uniform_filter1d(m.sum(0).astype(float), 5)
    a = int(W * 0.36) + int(np.argmin(col[int(W * 0.36):int(W * 0.47)]))
    b = int(W * 0.68) + int(np.argmin(col[int(W * 0.68):int(W * 0.86)]))
    return [(0, a), (a, b)]

report = []
for name, rows in SHEETS.items():
    src = Image.open(f'{S}/sheets/{name}.png').convert('RGB')
    im = np.asarray(src).astype(float)
    k = 0
    for (y0, y1) in rows:
        for (x0, x1) in COLS:
            color = COLORS[k]; k += 1
            if color in SKIP: continue
            cell = im[y0:y1, x0:x1]
            m, d = cell_mask(cell, color)
            for side, (c0, c1) in zip(['front', 'back'], views(m)):
                vm = np.zeros_like(m); vm[:, c0:c1] = m[:, c0:c1]
                lab, n = ndimage.label(vm)
                if n == 0: continue
                sizes = ndimage.sum(vm, lab, range(1, n + 1))
                keep = lab == (int(np.argmax(sizes)) + 1)          # the garment itself, nothing from the neighbours
                keep = ndimage.binary_opening(keep, iterations=2)   # trims thin slivers of backdrop
                lab2, n2 = ndimage.label(keep)
                if n2 > 1: keep = lab2 == (int(np.argmax(ndimage.sum(keep, lab2, range(1, n2 + 1)))) + 1)
                # fill only small holes (buttons, drawstrings); large enclosed gaps (armpits) are backdrop
                filled = ndimage.binary_fill_holes(keep)
                holes, nh = ndimage.label(filled & ~keep)
                if nh:
                    hs = ndimage.sum(np.ones_like(keep), holes, range(1, nh + 1))
                    keep = keep | np.isin(holes, [i + 1 for i, v in enumerate(hs) if v < 60])
                # thin backdrop wedges between sleeve and body: drop low-difference pixels next to the gaps
                keep &= ~((d < 16) & ~ndimage.binary_erosion(keep, iterations=4))
                if color == 'royal':   # strongly coloured cloth: anything grey is backdrop
                    rgb = cell / (cell.sum(-1, keepdims=True) + 1)
                    keep &= (rgb[..., 2] - rgb[..., 0]) > 0.12
                    keep = ndimage.binary_closing(keep, iterations=2)
                    keep = ndimage.binary_fill_holes(keep) & ~((rgb[..., 2] - rgb[..., 0]) < 0.06)
                # reflections under the hem (narrow blobs below the garment) and slivers at the sides
                rows = keep.sum(1); ref = np.median(rows[rows > 0])
                ys0 = np.nonzero(rows)[0]
                for y in range(ys0.max(), ys0.min() + int((ys0.max() - ys0.min()) * 0.85), -1):
                    if rows[y] < ref * 0.55: keep[y] = False
                    else: break
                cols_ = keep.sum(0); xs0 = np.nonzero(cols_)[0]; cref = cols_.max()
                for rng in (range(xs0.min(), xs0.max()), range(xs0.max(), xs0.min(), -1)):
                    for x in rng:
                        if cols_[x] < cref * 0.12 or (cols_[x] < cref * 0.5 and x in (xs0.min(), xs0.max())): keep[:, x] = False
                        else: break
                keep = ndimage.binary_opening(keep, iterations=1)
                lab3, n3 = ndimage.label(keep)
                if n3 > 1: keep = lab3 == (int(np.argmax(ndimage.sum(keep, lab3, range(1, n3 + 1)))) + 1)
                ys, xs = np.nonzero(keep)
                yb0, yb1, xb0, xb1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
                # trim the 1px rim that still carries the light backdrop, and pull edge colours from inside
                core = ndimage.binary_erosion(keep, iterations=1)
                crop_np = np.asarray(src).astype(float)[y0:y1, x0:x1].copy()
                inner = ndimage.binary_erosion(keep, iterations=3)
                _, (iy, ix) = ndimage.distance_transform_edt(~inner, return_indices=True)
                rim = keep & ~inner
                crop_np[rim] = crop_np[iy[rim], ix[rim]] * 0.5 + crop_np[rim] * 0.5
                fixed = Image.fromarray(np.clip(crop_np, 0, 255).astype('uint8'))
                crop = fixed.crop((xb0, yb0, xb1, yb1))
                alpha = Image.fromarray((core[yb0:yb1, xb0:xb1] * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.6))
                # scale to the frame height, upscale with Lanczos and a light unsharp mask
                h = BOTTOM - TOP
                scale = h / crop.height
                w = round(crop.width * scale)
                if w > 580: scale = 580 / crop.width; w = 580; h = round(crop.height * scale)
                crop = crop.resize((w, h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.6, percent=70, threshold=2))
                alpha = alpha.resize((w, h), Image.LANCZOS)
                rgba = crop.convert('RGBA'); rgba.putalpha(alpha)
                canvas = Image.new('RGBA', (600, 650), (0, 0, 0, 0))
                canvas.alpha_composite(rgba, ((600 - w) // 2, BOTTOM - h))
                canvas.save(f'{OUT}/{name}-{color}-{side}.webp', quality=88, method=6)
                report.append(f'{name}-{color}-{side}: src {crop.width/scale:.0f}x{crop.height/scale:.0f} -> {w}x{h}')
print('\n'.join(report[:6]), '...', len(report), 'files')
