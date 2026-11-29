"""The burnt toast slice's silhouette and face layout, shared by the texture bake and the Blender build.

Pure Python: units are Blender metres in the front plane (x across, z up, the slice stands on z=0).
"""
from math import hypot

# Right half of a sandwich-loaf slice, bottom centre to crown centre. The shoulders overhang the
# sides the way a tin loaf rises over its pan, and the right lobe sits a touch higher than the left.
_RIGHT = [(0, 0), (.50, .005), (.66, .055), (.705, .22), (.70, .62), (.69, 1.02), (.70, 1.20),
          (.765, 1.33), (.815, 1.50), (.79, 1.67), (.68, 1.80), (.48, 1.885), (.24, 1.905), (0, 1.885)]
_LEFT_LIFT = -.025  # the left shoulder droops slightly: a slouch, not a mirror image

THICKNESS = .34      # crumb face to crumb face
EDGE = .085          # radius of the rounded crust profile
CENTRE = (0, .95)    # pole of the radial face grid

EYES = {'L': (-.305, 1.115), 'R': (.30, 1.15)}
MOUTH = (.02, .80)
BUTTER = (.40, 1.53)


def _control():
    right = _RIGHT[1:-1]
    left = [(-x, z + _LEFT_LIFT * min(1, max(0, (z - 1.1) / .5))) for x, z in reversed(right)]
    return [_RIGHT[0]] + right + [_RIGHT[-1]] + left


def outline(n=168):
    """Closed counter-clockwise outline (seen from the front), n evenly spaced points."""
    pts = _control()
    m = len(pts)
    dense = []
    for i in range(m):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % m], pts[(i + 2) % m]
        for k in range(24):
            t = k / 24
            dense.append(tuple(.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t
                                     + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in (0, 1)))
    lengths = [0.]
    for a, b in zip(dense, dense[1:] + dense[:1]):
        lengths.append(lengths[-1] + hypot(b[0] - a[0], b[1] - a[1]))
    total = lengths[-1]
    out, j = [], 0
    for i in range(n):
        target = total * i / n
        while lengths[j + 1] < target:
            j += 1
        a, b = dense[j], dense[(j + 1) % len(dense)]
        t = (target - lengths[j]) / max(1e-9, lengths[j + 1] - lengths[j])
        out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    # The spline runs bottom centre -> right -> crown -> left: counter-clockwise seen from the front.
    return out


def bounds():
    pts = outline()
    xs, zs = [p[0] for p in pts], [p[1] for p in pts]
    pad = .02
    return min(xs) - pad, max(xs) + pad, min(zs) - pad, max(zs) + pad


def face_uv(x, z):
    x0, x1, z0, z1 = bounds()
    return (x - x0) / (x1 - x0), (z - z0) / (z1 - z0)
