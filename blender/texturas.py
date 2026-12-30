"""Texturas pintadas por programa: arena.webp (losas del ring: color + máscara), arena_n.webp (relieve xy + oclusión), follaje.webp (ramas de pino y hojas con transparencia), cesped.jpg (sin costuras).
Uso: python blender/texturas.py assets/textures"""
import sys, os, math, numpy as np
from numba import njit, prange
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import relieve as L
OUT = sys.argv[1]; N = 2048; R = 5.6                  # la textura cubre de -5,6 a 5,6 m
RI = np.array([0., .62, .80, 1.55, 2.30, 3.05, 3.85, 4.60]); CN = np.array([1, 28, 7, 12, 17, 22, 27])
@njit(parallel=True, cache=True)
def arena(n):
    O = np.zeros((n, n, 7), np.float32)
    for j in prange(n):
        for i in range(n):
            x, y = (i/(n-1)*2-1)*R, (j/(n-1)*2-1)*R; x2, y2 = x+.05*L.fbm(x*1.9, y*1.9, 3, 1), y+.05*L.fbm(x*1.9+7, y*1.9, 3, 2); r = math.hypot(x2, y2); a = math.atan2(y2, x2)/6.2831853+.5
            k = 0
            while k < 6 and r > RI[k+1]: k += 1
            c = CN[k]; off = L._h(k, 7, 5); u = (a+off)*c; cell = int(math.floor(u)) % c; w = 6.2831853*r/c; jit = .16*(L._h(cell, k, 9)-.5); fu = u-math.floor(u)
            du = min(fu, 1-fu)*w if c > 1 else 9.; dr = min(r-RI[k] if k else 9., RI[k+1]-r); d = min(du, dr); q = 1/(1/max(du, 1e-4)**4+1/max(dr, 1e-4)**4)**.25 if d > 0 else 0.
            rnd = L._h(cell, k, 31); n1, n2, n3 = L.fbm(x*.9, y*.9, 4, 60), L.fbm(x*5, y*5, 5, 61), L.fbm(x*22, y*22, 4, 62); gap = .030+.028*(L.fbm(x*3, y*3, 3, 63)+.4)
            edge = L.ss(gap*.55, gap+.045, q-.012*n2*4); miss = 1. if (k >= 5 and rnd < .16) or (k == 6 and rnd > .80) else 0.; out = 1-L.ss(4.45, 4.62, r+.16*n1); st = edge*(1-miss)*out
            cr = abs(L.fbm(x*1.7+rnd*9, y*1.7, 4, 70)); crack = (1-L.ss(.004, .020, cr))*(1. if rnd > .55 else 0.)*edge; carve = 0.
            if k == 0: t = math.atan2(y2, x2); s = .42*(1+.42*math.cos(5*t+1.57)); carve = 1-L.ss(.012, .030, abs(r-s)) if r > .1 else 0.; carve = max(carve, 1-L.ss(.010, .026, abs(r-.55)))
            if k == 3: carve = (1-L.ss(.012, .028, abs(r-1.92-.10*math.sin(a*6.2831853*24))))*.9
            h = st*(.060+.016*(rnd-.5)+.010*n1+.007*n2+.0035*n3)-.016*crack-.012*carve*st+(1-st)*(.008*n2+.008*n3)
            O[j, i, 0] = h; O[j, i, 1] = st; O[j, i, 2] = rnd; O[j, i, 3] = n1; O[j, i, 4] = n2; O[j, i, 5] = n3; O[j, i, 6] = max(crack, carve*.8)
    return O
A = arena(N); h, st, rnd, n1, n2, n3, dark = [A[..., i] for i in range(7)]
def lin(s): return np.array([int(s[i:i+2], 16)/255 for i in (0, 2, 4)])
def mx(a, b, t): return a+(b-a)*np.clip(t, 0, 1)[..., None]
s = mx(lin('8f8780'), lin('bdb0a0'), rnd*.75+n1*.6+.1); s = mx(s, lin('a0826c'), (rnd > .72)*.55); s = mx(s, lin('6d6a74'), (rnd < .18)*.5); s = s*(1+.38*n2+.42*n3)[..., None]; lichen = np.clip((n2+.4*n1-.13)*7, 0, 1)*np.clip(n3*4+.6, 0, 1); s = mx(s, lin('a9a65c'), lichen*.45); s = mx(s, lin('4d4640'), dark*.75)
from scipy.ndimage import gaussian_filter as blur; ao = np.clip(1-(blur(h, 9)-h)*24, .25, 1.12); moss = mx(mx(lin('4a5a26'), lin('7d8b3a'), n3*1.6+.5), lin('6b5236'), n2*2.4+.35)*(1+.35*n3)[..., None]
alb = mx(moss, s, st)*(ao**.8)[..., None]; r = np.hypot(*np.meshgrid(np.linspace(-R, R, N), np.linspace(-R, R, N))); al = 1-np.clip((r-4.35-.30*n1*2-.25*n2*2)/.75, 0, 1); al = al*al*(3-2*al)
Image.fromarray((np.clip(np.dstack([alb, al]), 0, 1)*255).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'arena.webp'), quality=84, method=6)
gy, gx = np.gradient(h, 2*R/(N-1)); nn = np.sqrt(gx*gx+gy*gy+1); Image.fromarray((np.clip(np.dstack([-gx/nn*.5+.5, -gy/nn*.5+.5, np.clip(ao, 0, 1)*.75+.25*st*0]), 0, 1)*255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(os.path.join(OUT, 'arena_n.webp'), quality=88, method=6)

# ---- follaje a 4x y reducido
rs = np.random.default_rng(4); S = 2048; im = Image.new('RGBA', (S*2, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
def needle(x, y, a, l, b, w): d.line([(x, y), (x+l*math.cos(a), y+l*math.sin(a))], fill=(b, b, b, 255), width=w)
def twig(x0, y0, x1, y1, l0, dens):
    n = int(math.hypot(x1-x0, y1-y0)/dens); a0 = math.atan2(y1-y0, x1-x0); d.line([(x0, y0), (x1, y1)], fill=(92, 70, 58, 255), width=16)
    for i in range(n):
        t = i/n; x, y = x0+(x1-x0)*t, y0+(y1-y0)*t; l = l0*(1-.55*t)*rs.uniform(.75, 1.1)
        for sg in (-1, 1): needle(x, y, a0+sg*rs.uniform(.45, .95), l, int(rs.uniform(120, 250)), int(rs.integers(9, 15)))
    for k in range(9): needle(x1, y1, a0+rs.uniform(-.5, .5), l0*.5, 235, 11)
cx = S/2; twig(cx, 30, cx, S-230, 150, 9)
for i in range(11):
    t = .04+.082*i; y = 30+(S-260)*t; ln = (S*.44)*(math.sin(math.pi*min(1, .22+t*.86)))**.8
    for sg in (-1, 1): a = math.radians(38+10*t); twig(cx, y, cx+sg*ln*math.cos(a), min(S-90, y+ln*math.sin(a)), 105, 9)
def leaf(x, y, a, l, b):
    P = []; w = l*.30
    for t in np.linspace(0, 1, 9): P.append((t*l, w*math.sin(math.pi*t**.8)))
    for t in np.linspace(1, 0, 9): P.append((t*l, -w*math.sin(math.pi*t**.8)))
    c, s = math.cos(a), math.sin(a); Q = [(S+x+p*c-q*s, y+p*s+q*c) for p, q in P]; d.polygon(Q, fill=(b, b, b, 255)); H = [(S+x+p*c-q*s, y+p*s+q*c) for p, q in P[:9]]; e = int(b*.86); d.polygon(H, fill=(e, e, e, 255)); d.line([(S+x, y), (S+x+l*.9*c, y+l*.9*s)], fill=(int(b*.7),)*3+(255,), width=7)
for i in range(330):
    q = i/330; a = i*2.39996; r = S*.40*math.sqrt(1-q*.92)*rs.uniform(.75, 1.05); x, y = S/2+r*math.cos(a), S/2+r*math.sin(a)*1.05; l = rs.uniform(170, 260); o = a+rs.uniform(-.9, .9); x -= l*.4*math.cos(o); y -= l*.4*math.sin(o); leaf(min(S-10, max(10, x)), y, o, l, int(120+110*q+rs.uniform(-22, 22)))
im = np.asarray(im.resize((1024, 512), Image.LANCZOS), np.float32); al = im[..., 3:]/255; rgb = im[..., :3]
for _ in range(1): m = np.maximum(al, 1e-3); fill = np.asarray(Image.fromarray((rgb*al).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32)/np.maximum(np.asarray(Image.fromarray((al[..., 0]*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32)[..., None]/255, .02); rgb = rgb*al+np.clip(fill, 90, 200)*(1-al)
rgb[:, 494:530] = 235; al[:, 494:530] = 1          # franja lisa para la corteza
Image.fromarray(np.clip(np.concatenate([rgb, al*255], -1), 0, 255).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'follaje.webp'), quality=88, method=6, exact=True); print({f: os.path.getsize(os.path.join(OUT, f)) for f in ('arena.webp', 'arena_n.webp', 'follaje.webp')})

# ---- césped sin costuras
S = 1024; im = Image.new('RGB', (S,S), (128,150,96)); d = ImageDraw.Draw(im); rs = np.random.default_rng(5)
for i in range(15000):
    x, y = rs.uniform(0,S,2); L = rs.uniform(14,40); a = rs.normal(-math.pi/2,.7); k = i/15000; b = int(70+120*k+rs.uniform(-22,22)); c = (int(b*.86), int(b*1.04), int(b*.60))
    for ox in (-S,0,S):
        for oy in (-S,0,S):
            if -50 < x+ox < S+50 and -50 < y+oy < S+50: d.line([(x+ox,y+oy),(x+ox+L*math.cos(a),y+oy+L*math.sin(a))], fill=c, width=int(rs.integers(2,5)))
im.resize((512,512), Image.LANCZOS).save(os.path.join(OUT, 'cesped.jpg'), quality=82)
