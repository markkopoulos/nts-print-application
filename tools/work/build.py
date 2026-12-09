"""
Converts portfolio photos/videos (straight from a phone) into public/assets/work for the "Our work" section.

    pip install pillow pillow-heif        # + ffmpeg on the PATH
    python3 tools/work/build.py <folder-with-originals> public/assets/work [--photos-only]

Photos -> <slug>-900.webp (675x900) and <slug>-1600.webp (1200x1600), cropped to 3:4, metadata (GPS) removed.
Videos -> <slug>.mp4 (720x960 H.264, no sound, no metadata) plus a poster frame in the same two sizes.
Add new files to PHOTOS / VIDEOS below, run it, then add a card for each slug in index.html (see docs/OPERATIONS.md).
"""
import os, subprocess, sys
from PIL import Image, ImageOps, ImageFilter
import pillow_heif
pillow_heif.register_heif_opener()

RAW, OUT = sys.argv[1], sys.argv[2]

# slug: (file, crop as fractions x0,y0 + side s of a 3:4 window, or None for the full frame)
PHOTOS = {
    'football-jersey':     ('IMG_0664.HEIC', None),
    'fruit-shop-tee':      ('IMG_5619.JPG', None),
    'cocktail-bar-tee':    ('IMG_5696.JPG', None),
    'construction-tee':    ('IMG_5871.JPG', (.10, .02, .80)),
    'embroidered-polo-back':  ('IMG_6059.JPG', None),
    'embroidered-polo-front': ('IMG_6060.JPG', None),
    'clover-tee':          ('IMG_6063.JPG', (.075, .03, .85)),
    'fishing-longsleeve':  ('IMG_6736.JPG', None),
    'brand-tee-gold':      ('IMG_7514.JPG', (.125, .08, .75)),
    'coffee-shop-top':     ('IMG_7519.JPG', None),
    'workwear-flags':      ('IMG_7520.JPG', (.20, .12, .62)),
    'company-tee-navy':    ('IMG_7552.JPG', None),
    'company-vest-navy':   ('IMG_7554.JPG', None),
}
# slug: (file, poster time in seconds)
VIDEOS = {
    'brand-merch-video':      ('09693f3304fd4290bfb9bf0d7d1a1506.mov', 2.8),
    'club-sponsor-video':     ('IMG_6655.MOV', 1.4),
    'hivis-workwear-video':   ('IMG_6987.MOV', 0.6),
    'electrician-softshell-video': ('IMG_7120.MOV', 0.4),
    'embroidery-machine-video':    ('IMG_7326.MOV', 2.2),
    'softshell-backprint-video':   ('IMG_7551.MOV', 1.0),
}


def save_sizes(im, slug):
    for w, q in ((675, 74), (1200, 72)):
        h = w * 4 // 3
        r = im.resize((w, h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=0.8, percent=40, threshold=2))
        r.save(os.path.join(OUT, f'{slug}-{900 if w == 675 else 1600}.webp'), quality=q, method=6)


def photo(slug, name, crop):
    im = ImageOps.exif_transpose(Image.open(os.path.join(RAW, name))).convert('RGB')   # drops EXIF/GPS
    W, H = im.size
    if W > H:  # landscape: centre a 3:4 window
        cw = H * 3 // 4; im = im.crop(((W - cw) // 2, 0, (W - cw) // 2 + cw, H)); W, H = im.size
    if crop:
        x0, y0, s = crop
        im = im.crop((int(x0 * W), int(y0 * H), int((x0 + s) * W), int((y0 + s) * H)))
    save_sizes(im, slug)


def video(slug, name, t):
    src = os.path.join(RAW, name)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', 'scale=720:960:force_original_aspect_ratio=increase,crop=720:960',
                    '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
                    '-movflags', '+faststart', '-an', '-map_metadata', '-1', '-map_chapters', '-1',
                    os.path.join(OUT, slug + '.mp4')], check=True)
    tmp = os.path.join(os.path.dirname(OUT.rstrip('/')), f'.poster-{slug}.png')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(t), '-i', src, '-frames:v', '1', tmp], check=True)
    im = Image.open(tmp).convert('RGB')
    W, H = im.size; cw = min(W, H * 3 // 4); ch = cw * 4 // 3
    im = im.crop(((W - cw) // 2, (H - ch) // 2, (W - cw) // 2 + cw, (H - ch) // 2 + ch))
    save_sizes(im, slug)
    os.remove(tmp)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for s, (n, c) in PHOTOS.items(): photo(s, n, c); print('photo', s)
    if "--photos-only" not in sys.argv:
        for s, (n, t) in VIDEOS.items(): video(s, n, t); print("video", s)
