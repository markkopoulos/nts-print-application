# Usage: python3 tools/photos/shade.py public/assets/photos  (run after extract.py)
"""White (and the shading map for custom colours) from the grey photo: same folds, new colour."""
import sys
import numpy as np
from PIL import Image
OUT = sys.argv[1]
for g in ['tshirt', 'longsleeve', 'polo', 'poloLong', 'hoodie', 'sweatshirt']:
    for side in ['front', 'back']:
        im = np.asarray(Image.open(f'{OUT}/{g}-grey-{side}.webp').convert('RGBA')).astype(float)
        a = im[..., 3:]
        L = im[..., :3].mean(-1, keepdims=True)
        vis = a[..., 0] > 128
        med = np.median(L[vis])
        s = L / med                              # 1 = average fabric, <1 folds/shadows, >1 highlights
        # shading map for runtime tinting: 128 = flat, stored in a grey PNG with the garment alpha
        shade = np.clip(128 * s, 0, 255)
        Image.fromarray(np.concatenate([np.repeat(shade, 3, -1), a], -1).astype('uint8'), 'RGBA').save(f'{OUT}/{g}-shade-{side}.webp', quality=90, method=6)
        # white: bright cloth with softened folds
        white = np.clip(244 * (1 - (1 - np.minimum(s, 1.25)) * 0.55), 0, 255)
        white = np.concatenate([white * 1.0, white * 1.0, white * 0.995], -1)
        Image.fromarray(np.concatenate([white, a], -1).astype('uint8'), 'RGBA').save(f'{OUT}/{g}-white-{side}.webp', quality=88, method=6)
print('ok')
