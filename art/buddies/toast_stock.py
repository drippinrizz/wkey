"""Bake the burnt toast's crumb face, charred crust and relief maps from the toast character study.

Run with the system Python (numpy, OpenCV, Pillow): python art/buddies/toast_stock.py
The study's face, lids, mouth and butter are painted out; the slice is then scorched toward the crust.
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

from toast_shape import bounds, outline

ART = Path(__file__).resolve().parent
MATERIALS = ART / 'materials'
SIZE = 1024


def study():
    photo = np.asarray(Image.open(ART / 'concepts' / 'toast.png').convert('RGB')).astype(np.float32)
    # Only plain crumb: the band under the eyes and mouth, inside the study's crust. Feathered patches
    # from it quilt a full face plate with no painted-out features.
    source = photo[760:1030, 270:930]
    rng = np.random.default_rng(2611)
    patch = 176
    yy, xx = np.mgrid[0:patch, 0:patch]
    window = np.clip(1 - np.hypot(xx - patch / 2, yy - patch / 2) / (patch / 2), 0, 1) ** 3 + 1e-4
    total = np.zeros((SIZE + 2 * patch, SIZE + 2 * patch, 3), np.float32)
    weight = np.zeros((SIZE + 2 * patch, SIZE + 2 * patch, 1), np.float32)
    step = patch // 3
    for y in range(0, SIZE + patch // 2, step):
        for x in range(0, SIZE + patch // 2, step):
            sy = rng.integers(0, source.shape[0] - patch)
            sx = rng.integers(0, source.shape[1] - patch)
            piece = source[sy:sy + patch, sx:sx + patch]
            if rng.random() < .5: piece = piece[:, ::-1]
            w = window * rng.uniform(.6, 1.4)
            oy, ox = y + rng.integers(-step // 3, step // 3 + 1), x + rng.integers(-step // 3, step // 3 + 1)
            oy, ox = max(0, oy), max(0, ox)
            total[oy:oy + patch, ox:ox + patch] += piece * w[:, :, None] ** 3
            weight[oy:oy + patch, ox:ox + patch] += w[:, :, None] ** 3
    half = patch // 2
    return (total / np.maximum(weight, 1e-9))[half:half + SIZE, half:half + SIZE]


def slice_mask():
    x0, x1, z0, z1 = bounds()
    pts = np.array([((x - x0) / (x1 - x0) * SIZE, (1 - (z - z0) / (z1 - z0)) * SIZE) for x, z in outline(400)],
                   np.int32)
    mask = np.zeros((SIZE, SIZE), np.uint8)
    cv2.fillPoly(mask, [pts], 255)
    # Distance inside the slice in metres, so the char band has the same width on every edge.
    metres = (x1 - x0) / SIZE
    return cv2.distanceTransform(mask, cv2.DIST_L2, 5) * metres


def blotches(seed, sigma, size=SIZE):
    rng = np.random.default_rng(seed)
    field = cv2.GaussianBlur(rng.normal(0, 1, (size, size)).astype(np.float32), (0, 0), sigma)
    return (field - field.mean()) / (field.std() + 1e-6)


def relief(gray, strength):
    field = .6 * cv2.GaussianBlur(gray, (0, 0), 1.2) + .4 * cv2.GaussianBlur(gray, (0, 0), 3.5)
    dy, dx = np.gradient(field)
    normals = np.stack([-strength * dx, strength * dy, np.ones_like(dx)], axis=-1)
    normals /= np.linalg.norm(normals, axis=-1, keepdims=True)
    return np.uint8(127.5 + 127.5 * normals)


def bake():
    crumb = study()
    gray = cv2.cvtColor(crumb, cv2.COLOR_RGB2GRAY)
    detail = gray - cv2.GaussianBlur(gray, (0, 0), 18)
    # How browned the study already is at each point, kept as structure for the scorch.
    toastiness = 1 - cv2.GaussianBlur(gray, (0, 0), 14) / 255
    inside = slice_mask()
    edge = np.exp(-inside / .085)  # 1 on the crust line, fading over a few centimetres of crumb
    # Scorched all over, carbon toward the crust, with a few darker patches where the element sat close.
    burn = np.clip(.25 + .20 * toastiness + .13 * blotches(17, 46) + .05 * blotches(5, 9) + .80 * edge
                   + .30 * np.clip(blotches(91, 28) - .9, 0, 2), 0, 1)
    burn = burn[:, :, None]
    roast = np.array([138, 78, 36], np.float32)     # dark roasted crumb
    scorch = np.array([62, 36, 21], np.float32)     # scorched
    char = np.array([20, 15, 13], np.float32)       # carbon
    base = np.where(burn < .62, roast + (scorch - roast) * (burn / .62),
                    scorch + (char - scorch) * ((burn - .62) / .38))
    # Pore rims stay a little lighter than the pits so the crumb still reads under the char.
    pores = detail[:, :, None] * np.array([.85, .60, .38]) * (1.1 - .75 * burn)
    ash = (blotches(41, 1.2) > 2.45)[:, :, None] * (burn > .7) * np.array([38, 36, 34])
    face = np.clip(base + pores + ash, 0, 255).astype(np.uint8)
    Image.fromarray(face).save(MATERIALS / 'toast-face.jpg', quality=93)
    Image.fromarray(relief(detail, .05)).save(MATERIALS / 'toast-face-normal.png')

    # Crust: a seamless strip of blistered carbon. Mirror the crumb detail so it tiles in both directions.
    tile = cv2.resize(detail[:512, :512], (256, 256))
    tile = np.concatenate([tile, tile[:, ::-1]], axis=1)
    tile = np.concatenate([tile, tile[::-1]], axis=0)
    blister = blotches(73, 5, 512)
    tone = np.clip(.5 + .22 * blister, 0, 1)[:, :, None]
    crust = (np.array([16, 12, 10]) + tone * np.array([44, 27, 16]) + tile[:, :, None] * np.array([.30, .22, .16]))
    Image.fromarray(np.clip(crust, 0, 255).astype(np.uint8)).save(MATERIALS / 'toast-crust.jpg', quality=93)
    Image.fromarray(relief(tile + 14 * blister, .07)).save(MATERIALS / 'toast-crust-normal.png')


if __name__ == '__main__':
    bake()
