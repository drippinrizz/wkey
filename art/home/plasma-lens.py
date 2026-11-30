"""Bake a looping refractive console lens. Run with NumPy and Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image

SIZE, FRAMES = 384, 32
axis = (np.arange(SIZE, dtype=np.float32) + .5 - SIZE / 2) / (SIZE / 2)
x, y = np.meshgrid(axis, -axis)
r, angle = np.hypot(x, y), np.arctan2(y, x)

def smooth(a, b, value):
    t = np.clip((value-a)/(b-a), 0, 1)
    return t*t*(3-2*t)

def tint(rgb, value):
    return np.asarray(rgb) * value[..., None]

def glass(phase):
    # The dark inner rim, refracted core and specular studio strips share a surface normal.
    radius = .769 + .016*np.sin(3*angle+phase) + .012*np.sin(5*angle-phase)
    nz = np.sqrt(np.maximum(0, 1-(r/radius)**2))
    nx, ny = x/radius, y/radius
    fresnel = (1-nz)**2.8
    bx, by = nx/(1.3+.7*nz), ny/(1.3+.7*nz)
    field = (.56 + .19*np.sin(6*bx+3*by+phase+.9*np.sin(3*by-phase))
             + .13*np.cos(4*by-2*bx-phase) + .09*np.sin(10*bx+6*by+2*phase))
    light = np.maximum(0, .56*nz-.38*nx+.56*ny)
    caustic = np.exp(-8*np.abs(np.sin(4*bx-6*by+phase+1.2*np.sin(4*bx+phase))))
    core = np.clip((1-np.hypot(bx+.10,by-.04)*1.4)*1.05, 0, 1)
    col = tint([3,22,5],np.ones_like(x)) + tint([40,151,6],field*nz)
    col += tint([139,123,4],core**1.3) + tint([32,74,13],light*.65+caustic*.30)
    col += tint([31,139,28],fresnel)
    rx, ry = 2*nx*nz, 2*ny*nz
    strip = np.exp(-((ry-.66-.12*rx)**2/.0022 + (rx+.32)**2/.22))
    col += tint([103,129,70],strip*.76)
    alpha = 1-smooth(radius-.004,radius+.004,r)
    premul = col*alpha[...,None]
    # Three cutaway sheets wrap the core. Their changing silhouette, optical ridges
    # and lip highlights are generated in polar coordinates, then alpha-composited.
    for layer in range(3):
        a=angle+layer*2.094+phase
        outer = .858+.080*np.sin(3*a+layer*.75)+.040*np.cos(2*a-phase)
        inner = outer-(.103+.078*(.5+.5*np.cos(2*a+layer))+.041*np.sin(3*a-phase))
        across=(r-inner)/np.maximum(.03,outer-inner)
        arc=smooth(-.25,.46,np.sin(a+.65*np.sin(2*a+layer)))
        mask=(smooth(-.02,.025,across)*(1-smooth(.98,1.02,across))*arc)
        curve=np.sin(np.pi*np.clip(across,0,1))
        rim=np.exp(-np.abs(across-.95)*37)+.5*np.exp(-np.abs(across-.12)*34)
        lamp=.22+.78*(.5+.5*np.cos(a*2+layer))**3
        reflected=tint([7,53,6],curve*.8+.3)+tint([114,199,33],lamp*rim)
        reflected+=tint([38,108,8],lamp*curve**3)
        cover=mask*(.54+.35*rim)
        premul=premul*(1-cover[...,None])+reflected*cover[...,None]
        alpha=cover+alpha*(1-cover)
    rgba=np.dstack([premul/np.maximum(.0001,alpha[...,None]),alpha*255])
    return Image.fromarray(np.clip(rgba,0,255).astype(np.uint8))

if __name__ == '__main__':
    atlas=Image.new('RGBA',(SIZE*8,SIZE*4))
    for i in range(FRAMES):
        atlas.paste(glass(i*np.pi*2/FRAMES),((i%8)*SIZE,(i//8)*SIZE))
    target=Path(__file__).resolve().parents[2]/'apps/web/public/home/tv/lens.webp'
    atlas.save(target,quality=82,method=5)
