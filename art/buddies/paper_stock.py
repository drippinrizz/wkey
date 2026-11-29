"""Create face-free kraft and paper-relief tiles from the unprinted front of the material study."""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

MATERIALS = Path(__file__).resolve().parent / 'materials'


def bake():
    photo = np.asarray(Image.open(MATERIALS / 'study.jpg').convert('RGB'), dtype=np.float32)
    # The rectangle lies completely inside the blank front wall, below the jaw and between the arms.
    patch = photo[440:704, 1070:1390]
    mirrored = np.concatenate([patch, patch[:, ::-1]], axis=1)
    mirrored = np.concatenate([mirrored, mirrored[::-1]], axis=0)
    gray = cv2.cvtColor(mirrored, cv2.COLOR_RGB2GRAY)
    # Retain the pulp and broad creases while removing the photograph's overall directional light.
    macro = cv2.GaussianBlur(gray, (0, 0), 33)
    detail = gray - macro
    color = np.array([161, 120, 78]) + detail[:, :, None] * np.array([.90, .75, .57])
    Image.fromarray(np.uint8(np.clip(color, 0, 255))).save(MATERIALS / 'kraft-grain.jpg', quality=95)
    fine = detail - .78*cv2.GaussianBlur(detail, (0, 0), 8)
    for filename, tone, relief in [('kraft-cut.jpg',(197,157,108),.75),('kraft-flap.jpg',(164,126,85),.84),
                                   ('kraft-lining.jpg',(76,48,31),.31)]:
        color=np.array(tone)+relief*fine[:, :, None]*np.array([1.,.87,.63])
        Image.fromarray(np.uint8(np.clip(color,0,255))).save(MATERIALS/filename,quality=94)
    field = .55 * cv2.GaussianBlur(detail, (0, 0), 1) + .45 * cv2.GaussianBlur(detail, (0, 0), 3)
    dy, dx = np.gradient(field)
    normals = np.stack([-.033 * dx, .033 * dy, np.ones_like(dx)], axis=-1)
    normals /= np.linalg.norm(normals, axis=-1, keepdims=True)
    Image.fromarray(np.uint8(127.5 + 127.5 * normals)).save(MATERIALS / 'kraft-grain-normal.png')


if __name__ == '__main__':
    bake()
