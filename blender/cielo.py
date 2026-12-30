"""Compone las panorámicas de paisaje.py: neblina por distancia y altura, y nubes volumétricas trazadas rayo a rayo.
Uso: python blender/cielo.py carpeta_con_exr assets/textures [escala_nubes]   ->  valle.webp (color + silueta) · valle2.webp · nubes.webp (color + opacidad)"""
import sys, os, math, numpy as np, OpenEXR
from numba import njit, prange
from PIL import Image
D, OUT = sys.argv[1:3]; CS = float(sys.argv[3]) if len(sys.argv) > 3 else 1.; SUN = np.array((-.62, -.60, .52)); SUN /= np.linalg.norm(SUN); E0, E1 = -14., 22.
def srgb(x): x = np.clip(x, 0, 1); return np.where(x < .0031308, x*12.92, 1.055*x**(1/2.4)-.055)
def enc(c): return srgb(c/3.)            # el juego trabaja en HDR: se guarda 1/3 de la luz y el shader lo multiplica
def load(n):
    K = {k: np.asarray(v.pixels, np.float32) for p in OpenEXR.File(os.path.join(D, n+'.exr')).parts for k, v in p.channels.items()}; c = next(v for k, v in K.items() if 'ombined' in k or k == 'RGBA'); z = next(v for k, v in K.items() if 'Depth' in k); return c, z[..., 0] if z.ndim == 3 else z
def sky(el):                             # mismo degradado que js/world.js
    h = np.clip(np.sin(el), 0, 1)[..., None]; s = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1)); c = np.array((1.02, .80, .60))*(1-s(0, .20, h))+np.array((.36, .60, .95))*s(0, .20, h); k = s(.16, .75, h); return c*(1-k)+np.array((.10, .27, .70))*k
def scene(n, center, half, out, q):
    c, z = load(n); h, w = z.shape; el = np.radians(E1-(np.arange(h)+.5)/h*(E1-E0))[:, None]*np.ones((1, w)); az = np.radians(center-half+(np.arange(w)+.5)/w*2*half)[None]*np.ones((h, 1)); a = np.clip(c[..., 3], 0, 1); z = np.where(a > .01, np.minimum(z, 20000), 20000)
    dirs = np.stack([np.cos(el)*np.sin(az), np.cos(el)*np.cos(az), np.sin(el)], -1); y = dirs[..., 2]*z; hz = np.exp(-np.maximum(y*.5+40, 0)/520)          # la neblina se asienta en el valle
    f = 1-np.exp(-(np.maximum(z-250, 0)/5200)*(.55+1.1*hz)); f = np.clip(f, 0, .93)[..., None]; g = np.maximum(dirs@SUN, 0)[..., None]
    fc = np.array((.62, .70, .92))*(1-np.exp(-z[..., None]/9000))+np.array((.80, .72, .74))*np.exp(-z[..., None]/9000)+np.array((.5, .30, .12))*g**3; rgb = c[..., :3]/np.maximum(a, 1e-3)[..., None]*1.08; rgb = rgb*(1-f)+fc*f*.92; rgb = np.where(a[..., None] > .02, rgb, sky(el))
    im = np.concatenate([enc(rgb), a[..., None]], -1); Image.fromarray((np.clip(im, 0, 1)*255+.5).astype(np.uint8), 'RGBA').save(os.path.join(OUT, out), quality=q, alpha_quality=90, method=6, exact=True); print(out, im.shape, os.path.getsize(os.path.join(OUT, out)))

@njit(cache=True)
def h3(i, j, k):
    n = (i*374761393+j*668265263+k*1440662683) & 0xffffffff; n = ((n ^ (n >> 13))*1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff)/65535.
@njit(cache=True)
def n3(x, y, z):
    i, j, k = math.floor(x), math.floor(y), math.floor(z); u, v, w = x-i, y-j, z-k; u, v, w = u*u*(3-2*u), v*v*(3-2*v), w*w*(3-2*w); i, j, k = int(i), int(j), int(k); r = 0.
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r += h3(i+a, j+b, k+c)*(u if a else 1-u)*(v if b else 1-v)*(w if c else 1-w)
    return r
@njit(cache=True)
def fb(x, y, z, o):
    r, a = 0., .5
    for _ in range(o): r += a*n3(x, y, z); a *= .5; x *= 2.03; y *= 2.03; z *= 2.03
    return r
@njit(cache=True)
def dens(x, y, z, o):
    h = (z-900.)/900.
    if h < 0 or h > 1: return 0.
    cov = fb(x*.00033+3.1, y*.00033+7.7, 0.5, 3); prof = min(1., h*7)*(1-h)**.55; d = cov*1.5-.70+.55*(fb(x*.0016, y*.0016, z*.0022, o)-.5)*1.6; d = d*prof-.10*(1-prof); return min(1., max(0., d*5.))
@njit(parallel=True)
def clouds(w, h, e1, S):
    O = np.zeros((h, w, 4), np.float32)
    for j in prange(h):
        el = math.radians((h-j-.5)/h*e1+.3)
        for i in range(w):
            az = (i+.5)/w*6.2831853; dx, dy, dz = math.cos(el)*math.sin(az), math.cos(el)*math.cos(az), math.sin(el); t0, t1 = 900/dz, 1800/dz
            if t0 > 15000: continue
            t1 = min(t1, t0+7000); n = 44; st = (t1-t0)/n; T = 1.; r = g = b = 0.; mu = dx*S[0]+dy*S[1]+dz*S[2]; ph = .75+.5*max(0., mu)**4; t = t0+st*h3(i, j, 1); dep = 0.
            for _ in range(n):
                x, y, z = dx*t, dy*t, dz*t; d = dens(x, y, z, 5)
                if d > .004:
                    od = 0.
                    for k in range(5): q = 60.+k*95; od += dens(x+S[0]*q, y+S[1]*q, z+S[2]*q, 3)*95
                    lit = (math.exp(-od*.010)+.28*math.exp(-od*.0022))*ph; pw = 1-.55*math.exp(-d*3.); amb = .42+.50*(z-900)/900; a = 1-math.exp(-d*st*.0095)
                    r += T*a*(lit*pw*2.30+amb*.62); g += T*a*(lit*pw*1.86+amb*.72); b += T*a*(lit*pw*1.46+amb*.98); dep += T*a*t; T *= 1-a
                    if T < .01: break
                t += st
            A = 1-T
            if A > .002:
                f = 1-math.exp(-max(0., dep/A-1500)/9500); O[j, i, 0] = (r/A)*(1-f)+.98*f; O[j, i, 1] = (g/A)*(1-f)+.86*f; O[j, i, 2] = (b/A)*(1-f)+.80*f; O[j, i, 3] = A*(1-.8*max(0., f-.5))
    return O
W, HH, EL = int(3072*CS), int(640*CS), 48.; scene('frente', -35, 80, 'valle.webp', 86); scene('detras', 145, 100, 'valle2.webp', 78); c = clouds(W, HH, EL, SUN)
c = np.concatenate([enc(c[..., :3]), c[..., 3:]], -1); Image.fromarray((np.clip(c, 0, 1)*255+.5).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'nubes.webp'), quality=80, alpha_quality=80, method=6); print('nubes', os.path.getsize(os.path.join(OUT, 'nubes.webp')))
