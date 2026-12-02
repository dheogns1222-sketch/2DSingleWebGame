# 시네마틱 원본(VARCO 16:9) → 게임용 픽셀 컷 (assets/sprites/cine_*.png)
# 사용: python tools/cine.py   (pip install pixeloe pillow)
import sys
from pathlib import Path
from PIL import Image
from pixeloe.legacy.pixelize import pixelize

ROOT = Path(__file__).resolve().parent.parent
SRC, DST = ROOT / 'assets/varco_raw/cine', ROOT / 'assets/sprites'
W, H = 480, 270  # 게임 해상도 비율(16:9)

for f in sorted(SRC.glob('cine_*.png')):
    img = Image.open(f).convert('RGB').resize((W * 4, H * 4), Image.LANCZOS)
    import numpy as np
    out = pixelize(np.array(img), mode='contrast', target_size=W, patch_size=4, thickness=1, color_matching=True, no_upscale=True)
    pic = Image.fromarray(out).resize((W, H), Image.NEAREST).quantize(colors=64, method=Image.MEDIANCUT)
    pic.save(DST / f.name, optimize=True)
    print(f.name, (DST / f.name).stat().st_size // 1024, 'KB')
