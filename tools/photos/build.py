"""
Builds the Mockup Studio product photos (public/assets/photos) from the supplied mockup sheets.

    python3 tools/photos/build.py crop    <sheets-dir> <work-dir>       # crops + job list
    node    tools/photos/upscale.js       <work-dir> [workers]          # 4x ESRGAN upscaling (see upscale.js)
    python3 tools/photos/build.py compose <sheets-dir> <work-dir> <out>  # high-res cut-outs, 1200 x 1300
    python3 tools/photos/build.py derive  <out>                          # white, shading maps, tinted colours

Every photo is placed on the same 1200 x 1300 frame (2x the 600 x 650 artwork frame), so the print
areas in catalog.js (percentages) work for photos and drawn artwork alike.
Needs numpy, scipy, Pillow. boxes.json (front/back boxes per garment + colour) sits next to this file.
"""
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
CW, CH = 1200, 1300
TOP, BOTTOM = 80, 1224          # garment spans this height on the canvas
MARGIN = 10                     # source pixels around each view
SCALE = 4


def load_boxes():
    return json.load(open(os.path.join(HERE, 'boxes.json')))


# ------------------------------------------------------------------ crop
def crop(sheets, work):
    os.makedirs(work, exist_ok=True)
    jobs = []
    for g, cols in load_boxes().items():
        for c, info in cols.items():
            src = Image.open(os.path.join(sheets, info['sheet']))
            rgba = src.convert('RGBA')
            arr = np.asarray(rgba).astype(np.float32)
            if info['bg'] == 'alpha':
                # transparent sheet: fill hidden pixels with the nearest garment colour so upscaling can't smear junk
                a = arr[..., 3] > 40
                _, (iy, ix) = ndimage.distance_transform_edt(~a, return_indices=True)
                arr[..., :3] = arr[iy, ix, :3]
            for side, (x0, y0, x1, y1) in zip(['front', 'back'], info['views']):
                bx = [max(0, x0 - MARGIN), max(0, y0 - MARGIN), min(src.width, x1 + MARGIN), min(src.height, y1 + MARGIN)]
                tile = arr[bx[1]:bx[3], bx[0]:bx[2]]
                name = f'{g}-{c}-{side}'
                open(os.path.join(work, name + '.raw'), 'wb').write(tile[..., :3].astype(np.uint8).tobytes())
                np.save(os.path.join(work, name + '-alpha.npy'), tile[..., 3].astype(np.uint8))
                jobs.append({'name': name, 'w': bx[2] - bx[0], 'h': bx[3] - bx[1], 'box': bx, 'view': [x0, y0, x1, y1],
                             'bg': info['bg'], 'garment': g, 'color': c, 'side': side})
    json.dump(jobs, open(os.path.join(work, 'jobs.json'), 'w'), indent=1)
    print(len(jobs), 'jobs')


# ------------------------------------------------------------------ compose
def bg_fit(img):
    """smooth (quadratic) background fitted on the crop's border"""
    h, w, _ = img.shape
    yy, xx = np.mgrid[0:h, 0:w]
    b = max(6, min(h, w) // 40)
    border = np.zeros((h, w), bool); border[:b] = border[-b:] = True; border[:, :b] = border[:, -b:] = True
    X = np.stack([np.ones(h * w), xx.ravel() / w, yy.ravel() / h, (xx.ravel() / w) ** 2, (yy.ravel() / h) ** 2, xx.ravel() * yy.ravel() / (w * h)], 1)
    # robust: the border often holds bits of a neighbouring garment or a header bar, so refit without outliers
    use = border.ravel().copy()
    flat = img.reshape(-1, 3)
    # start from the brightest half of the border (backdrops here are light)
    L = flat.mean(1)
    use &= L >= np.median(L[use])
    for _ in range(4):
        coefs = [np.linalg.lstsq(X[use], flat[use, ch], rcond=None)[0] for ch in range(3)]
        pred = np.stack([X @ c for c in coefs], 1)
        res = np.sqrt(((flat - pred) ** 2).sum(1))
        thr = max(6.0, 2.5 * np.median(res[use]))
        use = border.ravel() & (res < thr)
    return pred.reshape(h, w, 3)


def largest(m):
    lab, n = ndimage.label(m)
    if n <= 1: return m
    return lab == (int(np.argmax(ndimage.sum(m, lab, range(1, n + 1)))) + 1)


def sheet_alpha(img, job):
    """alpha for garments photographed on a light backdrop: GrabCut seeded from the background model"""
    import cv2
    s = SCALE
    h, w, _ = img.shape
    bg = bg_fit(img)
    d = np.sqrt(((img - bg) ** 2).sum(-1))
    # work at half the upscaled size (GrabCut is slow on big images)
    k = 2
    sm = cv2.resize(img.astype(np.uint8), (w // k, h // k), interpolation=cv2.INTER_AREA)
    ds = cv2.resize(d, (w // k, h // k), interpolation=cv2.INTER_AREA)
    vx0, vy0 = (job['view'][0] - job['box'][0]) * s // k, (job['view'][1] - job['box'][1]) * s // k
    vx1, vy1 = (job['view'][2] - job['box'][0]) * s // k, (job['view'][3] - job['box'][1]) * s // k
    gc = np.full(ds.shape, cv2.GC_BGD, np.uint8)
    gc[vy0:vy1 + 2, vx0:vx1] = cv2.GC_PR_BGD                 # inside the view box: unknown
    inside = gc == cv2.GC_PR_BGD
    gc[inside & (ds > 22)] = cv2.GC_PR_FGD
    sure = ndimage.binary_erosion((ds > 35) & inside, iterations=6)
    gc[sure] = cv2.GC_FGD
    # backdrop-coloured regions connected to the box edge (corners beside shoulders, armpit gaps open to the side)
    bgl, nb = ndimage.label((ds < 20) | (gc == cv2.GC_BGD))
    edge_ids = set(np.unique(np.concatenate([bgl[0], bgl[-1], bgl[:, 0], bgl[:, -1]]))) - {0}
    gc[np.isin(bgl, list(edge_ids)) & (ds < 20)] = cv2.GC_BGD
    bgm, fgm = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(sm, gc, None, bgm, fgm, 6, cv2.GC_INIT_WITH_MASK)
    ms = (gc == cv2.GC_FGD) | (gc == cv2.GC_PR_FGD)
    sl = cv2.resize(img, (w // k, h // k), interpolation=cv2.INTER_AREA)
    bl = cv2.resize(bg, (w // k, h // k), interpolation=cv2.INTER_AREA)
    L, Lb = sl.mean(-1), bl.mean(-1)
    chroma = np.abs(sl / (sl.sum(-1, keepdims=True) + 1) - bl / (bl.sum(-1, keepdims=True) + 1)).sum(-1)
    if job['color'] == 'royal':             # strongly blue cloth: anything that isn't blue is backdrop
        rgb = sl / (sl.sum(-1, keepdims=True) + 1)
        ms &= (rgb[..., 2] - rgb[..., 0]) > 0.10
    # pale floor reflection right under the hem
    ys = np.nonzero(ms.any(1))[0]
    if len(ys):
        y0 = ys.min() + int((ys.max() - ys.min()) * 0.9)
        refl = (L > Lb * 0.8) & (chroma < 0.03)
        if job['color'] in ('hiYellow', 'hiOrange'): refl[:] = False
        ms[y0:] &= ~refl[y0:]
        # grey contact shadow under dark / coloured cloth: much lighter than the cloth and colourless
        if job['color'] not in ('grey', 'white', 'hiYellow', 'hiOrange'):
            gL = np.median(L[ms]) if ms.any() else 0
            y1 = ys.min() + int((ys.max() - ys.min()) * 0.82)
            ms[y1:] &= ~((L[y1:] > gL + 30) & (chroma[y1:] < 0.04))
    ms = largest(ms)
    # fill small holes (buttons, eyelets); big enclosed gaps (armpits) stay open
    filled = ndimage.binary_fill_holes(ms)
    holes, nh = ndimage.label(filled & ~ms)
    if nh:
        hs = ndimage.sum(np.ones_like(ms), holes, range(1, nh + 1))
        ms |= np.isin(holes, [i + 1 for i, v in enumerate(hs) if v < 400])
    ms = ndimage.binary_opening(ms, iterations=1)
    ms = largest(ms)
    # back to full size with a smooth, anti-aliased edge
    a = cv2.resize(ms.astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR)
    a = cv2.GaussianBlur(a, (0, 0), 1.8)
    a = np.clip((a - 0.5) * 1.7 + 0.5, 0, 1)
    m = a > 0.5
    return a, m


def alpha_alpha(job, work, shape):
    a = np.load(os.path.join(work, job['name'] + '-alpha.npy'))
    a = np.asarray(Image.fromarray(a).resize((shape[1], shape[0]), Image.LANCZOS)).astype(np.float32) / 255
    a = np.clip((a - 0.5) * 1.5 + 0.5, 0, 1)            # crisper edge after upscaling
    m = largest(a > 0.5)
    m = ndimage.binary_fill_holes(m)
    a = np.where(ndimage.binary_dilation(m, iterations=3), a, 0)
    a[ndimage.binary_erosion(m, iterations=3)] = 1
    return ndimage.gaussian_filter(a, 0.5), m


def decontaminate(img, a, m):
    """edge pixels take their colour from just inside the garment (no backdrop halo)"""
    inner = ndimage.binary_erosion(m, iterations=6)
    if not inner.any(): return img
    _, (iy, ix) = ndimage.distance_transform_edt(~inner, return_indices=True)
    rim = (a > 0) & ~inner
    out = img.copy()
    out[rim] = img[iy[rim], ix[rim]] * 0.65 + img[rim] * 0.35
    return out


def compose(sheets, work, out):
    os.makedirs(out, exist_ok=True)
    jobs = json.load(open(os.path.join(work, 'jobs.json')))
    only = set(sys.argv[5].split(',')) if len(sys.argv) > 5 else None
    for job in jobs:
        if only and job['garment'] not in only: continue
        if not os.path.exists(os.path.join(work, job['name'] + '.x4.raw')): print('skip (not upscaled yet)', job['name']); continue
        w, h = job['w'] * SCALE, job['h'] * SCALE
        img = np.frombuffer(open(os.path.join(work, job['name'] + '.x4.raw'), 'rb').read(), np.uint8).reshape(h, w, 3).astype(np.float32)
        a, m = alpha_alpha(job, work, img.shape) if job['bg'] == 'alpha' else sheet_alpha(img, job)
        img = decontaminate(img, a, m)
        ys, xs = np.nonzero(a > 0.02)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        rgba = np.dstack([img, a * 255])[y0:y1, x0:x1]
        im = Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), 'RGBA')
        th = BOTTOM - TOP
        k = th / im.height
        if im.width * k > CW - 40: k = (CW - 40) / im.width
        tw, th = round(im.width * k), round(im.height * k)
        im = im.resize((tw, th), Image.LANCZOS)
        rgb = im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1.4, percent=45, threshold=2))
        im = Image.merge('RGBA', (*rgb.split(), im.split()[3]))
        canvas = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
        canvas.alpha_composite(im, ((CW - tw) // 2, BOTTOM - th))
        canvas.save(os.path.join(out, job['name'] + '.webp'), quality=84, method=6)
        print('ok', job['name'], f'{job["w"]}x{job["h"]} -> {tw}x{th}')


# ------------------------------------------------------------------ derive
# base colours (must match catalog.js)
HEX = {'black': '#16171b', 'white': '#f4f4f1', 'navy': '#1c2541', 'khaki': '#6b6e45', 'royal': '#1f45c9', 'grey': '#8b8e93'}
BASE = ['black', 'white', 'navy', 'khaki', 'royal', 'grey']


def lum(path):
    im = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32)
    return im[..., :3].mean(-1), im[..., 3]


def save_rgba(path, rgb, a):
    Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a]).astype(np.uint8), 'RGBA').save(path, quality=84, method=6)


def tint(shade, hexs):
    col = np.array([int(hexs[k:k + 2], 16) for k in (1, 3, 5)], np.float32)
    s = shade[..., None] / 128
    return np.where(s <= 1, col * s, col + (255 - col) * np.minimum(1, (s - 1) * 0.7))


def white_from(shade):
    s = shade / 128
    w = 244 * (1 - (1 - np.minimum(s, 1.25)) * 0.55)
    return np.dstack([w, w, w * 0.995])


def derive(out):
    ref_vals = None
    # garments photographed in grey: shading map from the grey photo, white rebuilt from it
    for g in ['tshirt', 'longsleeve', 'polo', 'poloLong', 'hoodie', 'sweatshirt', 'workVest']:
        for side in ['front', 'back']:
            L, a = lum(f'{out}/{g}-grey-{side}.webp')
            vis = a > 128
            shade = np.clip(128 * L / np.median(L[vis]), 0, 255)
            if g == 'hoodie' and side == 'front': ref_vals = np.sort(shade[vis])
            save_rgba(f'{out}/{g}-shade-{side}.webp', np.dstack([shade] * 3), a)
            if g != 'workVest':
                save_rgba(f'{out}/{g}-white-{side}.webp', white_from(shade), a)
    # garments we only have in black (zips, softshell): shading = black photo matched to the grey hoodie's tones
    for g, have in [('zipHoodie', ['black']), ('zipJacket', ['black']), ('softshell', ['black', 'navy'])]:
        for side in ['front', 'back']:
            L, a = lum(f'{out}/{g}-black-{side}.webp')
            import cv2
            vis = a > 128
            # denoise the dark photo first (JPEG noise turns into blotches once brightened), keep the folds
            Ld = cv2.bilateralFilter(L.astype(np.float32), 9, 6, 5)
            lo, med, hi = np.percentile(Ld[vis], [2, 50, 99])
            # smooth tone curve: median -> 128, darkest folds -> ~62, highlights -> ~185 (like the grey photos)
            shade = np.where(Ld < med, 128 - 66 * np.clip((med - Ld) / max(1e-3, med - lo), 0, 1.2),
                                       128 + 57 * np.clip((Ld - med) / max(1e-3, hi - med), 0, 1.2))
            shade = cv2.bilateralFilter(shade.astype(np.float32), 7, 10, 4)
            shade[~vis] = 128
            save_rgba(f'{out}/{g}-shade-{side}.webp', np.dstack([shade] * 3), a)
            for c in BASE:
                if c in have: continue
                rgb = white_from(shade) if c == 'white' else tint(shade, HEX[c])
                save_rgba(f'{out}/{g}-{c}-{side}.webp', rgb, a)
    print('derived')


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'crop': crop(sys.argv[2], sys.argv[3])
    elif cmd == 'compose': compose(sys.argv[2], sys.argv[3], sys.argv[4])
    elif cmd == 'derive': derive(sys.argv[2])
