"""Relieve del valle: cordilleras con ruido de crestas y erosión hidráulica simulada (gotas de lluvia). Metros, Z arriba, la pelea ocurre en (0,0,0).
Lo usa paisaje.py. Devuelve mapas de altura cuadrados centrados en el origen."""
import numpy as np, math
from numba import njit, prange

@njit(cache=True)
def _h(i, j, s):
    n = (i*374761393 + j*668265263 + s*1274126177) & 0xffffffff
    n = ((n ^ (n >> 13))*1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff)/65535.
@njit(cache=True)
def grad(x, y, s):
    i, j = math.floor(x), math.floor(y); fx, fy = x-i, y-j; u, v = fx*fx*fx*(fx*(fx*6-15)+10), fy*fy*fy*(fy*(fy*6-15)+10); r = 0.
    for a in (0, 1):
        for b in (0, 1):
            t = _h(int(i)+a, int(j)+b, s)*6.2831853; r += (math.cos(t)*(fx-a)+math.sin(t)*(fy-b))*(u if a else 1-u)*(v if b else 1-v)
    return r*1.45
@njit(cache=True)
def fbm(x, y, o, s):
    r, a = 0., .5
    for k in range(o): r += a*grad(x, y, s+k); a *= .5; x, y = x*1.6-y*1.2, x*1.2+y*1.6
    return r
@njit(cache=True)
def ridged(x, y, o, s):
    r, a, w = 0., .5, 1.
    for k in range(o):
        n = (1-abs(grad(x, y, s+k)))**2.; r += n*a*w; w = min(1., max(0., n*1.6)); a *= .5; x, y = x*1.6-y*1.2, x*1.2+y*1.6
    return r
@njit(cache=True)
def ss(a, b, x):
    t = min(1., max(0., (x-a)/(b-a))); return t*t*(3-2*t)

# macizos: rumbo en grados desde +Y (positivo = derecha de la imagen), distancia, altura, radio, afilado
PEAKS = np.array([(-24,1500,470,760,1.5),(-9,2050,380,700,1.25),(9,1560,400,640,1.45),(26,1900,430,760,1.3),(-42,2000,520,820,1.45),(-60,1650,360,700,1.25),(-80,1750,500,780,1.5),(-100,1900,420,800,1.3),
    (50,1700,420,800,1.3),(80,1900,470,850,1.3),(115,1800,430,850,1.3),(150,1900,460,900,1.3),(180,1850,420,850,1.3),(-150,1800,450,900,1.3),(-125,1850,400,800,1.3)], dtype=np.float64)

@njit(parallel=True, cache=True)
def base(n, half, P):
    H = np.empty((n, n), np.float32)
    for j in prange(n):
        for i in range(n):
            x, y = (i/(n-1)*2-1)*half, (j/(n-1)*2-1)*half; r = math.hypot(x, y)
            wx, wy = x+150*fbm(x*.0016, y*.0016, 4, 40), y+150*fbm(x*.0016+9, y*.0016, 4, 50)
            m = 0.
            for k in range(len(P)):
                b, d, h, w, e = P[k]; a = math.radians(b); q = math.hypot(wx-d*math.sin(a), wy-d*math.cos(a))/w
                if q < 1.6: v = h*max(0., 1-(q*q+.0009)**.5/1.6)**e; m = max(m, v)+.18*min(m, v)
            rg = ridged(wx*.0019, wy*.0019, 7, 3)
            m *= ss(720, 1400, r); z = -58+m*(.55+.80*rg)
            z += 95*ss(860, 1700, r)*(.35+fbm(x*.003, y*.003, 5, 9)+.5*rg)                       # colinas boscosas
            z += 9*fbm(x*.008, y*.008, 5, 21)*ss(100, 400, r)
            a = math.degrees(math.atan2(x, y)); lk = math.hypot((a+20)/52., (r-660)/330.)+.35*fbm(x*.004, y*.004, 4, 77)   # lago frente a la cámara
            z -= 75*(1-ss(.60, 1.10, lk))
            for k in range(3):                                                                       # islotes con pinos
                ia, ir = ((-31., 560.), (-13., 690.), (4., 610.))[k]; q = math.hypot(x-ir*math.sin(math.radians(ia)), y-ir*math.cos(math.radians(ia)))/(46-9*k); z = max(z, -92+48*max(0., 1-q*q)+5*fbm(x*.03, y*.03, 3, 5)) if q < 1 else z
            z = z*(1-0.)+0.
            pl = 1-ss(16, 95, r+10*fbm(x*.03, y*.03, 3, 60)); z = z*(1-pl)-1.5*pl                    # loma donde se pelea
            H[j, i] = z
    return H

@njit(cache=True)
def erode(H, drops, seed, cell, life=70):
    n = H.shape[0]; np.random.seed(seed)
    for _ in range(drops):
        x, y = np.random.random()*(n-4)+1, np.random.random()*(n-4)+1; dx = dy = 0.; v = 1.; w = 1.; sed = 0.
        for _s in range(life):
            i, j = int(x), int(y); fx, fy = x-i, y-j; a, b, c, d = H[j, i], H[j, i+1], H[j+1, i], H[j+1, i+1]
            gx, gy = (b-a)*(1-fy)+(d-c)*fy, (c-a)*(1-fx)+(d-b)*fx; h = a*(1-fx)*(1-fy)+b*fx*(1-fy)+c*(1-fx)*fy+d*fx*fy
            dx, dy = dx*.08-gx*.92, dy*.08-gy*.92; l = math.hypot(dx, dy)
            if l < 1e-6: break
            dx /= l; dy /= l; nx, ny = x+dx, y+dy
            if nx < 1 or ny < 1 or nx > n-3 or ny > n-3: break
            p, q = int(nx), int(ny); gx, gy = nx-p, ny-q; h2 = H[q, p]*(1-gx)*(1-gy)+H[q, p+1]*gx*(1-gy)+H[q+1, p]*(1-gx)*gy+H[q+1, p+1]*gx*gy; dh = h2-h
            cap = max(-dh, .01*cell)*v*w*3.2
            if sed > cap or dh > 0:
                k = min(dh, sed) if dh > 0 else (sed-cap)*.10; sed -= k
                H[j, i] += k*(1-fx)*(1-fy); H[j, i+1] += k*fx*(1-fy); H[j+1, i] += k*(1-fx)*fy; H[j+1, i+1] += k*fx*fy
            else:
                k = min((cap-sed)*.22, -dh); sed += k
                for oy in range(-1, 3):
                    for ox in range(-1, 3):
                        u, t = i+ox, j+oy
                        if 0 <= u < n and 0 <= t < n: H[t, u] -= k*max(0., 1.9-math.hypot(ox-fx, oy-fy))/7.3
            v = min(4., math.sqrt(max(0., v*v-dh*.9))); w *= .985; x, y = nx, ny
    return H

@njit(parallel=True, cache=True)
def upsample(H, m, half, amp):
    n = H.shape[0]; O = np.empty((m, m), np.float32); s = (n-1)/(m-1)
    for j in prange(m):
        for i in range(m):
            x, y = i*s, j*s; p, q = min(int(x), n-2), min(int(y), n-2); u, v = x-p, y-q
            h = H[q, p]*(1-u)*(1-v)+H[q, p+1]*u*(1-v)+H[q+1, p]*(1-u)*v+H[q+1, p+1]*u*v
            sl = math.hypot(H[q, p+1]-H[q, p], H[q+1, p]-H[q, p])/(2*half/(n-1)); X, Y = (i/(m-1)*2-1)*half, (j/(m-1)*2-1)*half
            O[j, i] = h+amp*ss(.35, 1.1, sl)*(ridged(X*.021, Y*.021, 5, 90)-.45)*13
    return O

LAKE = -76.0
def near(m=2048, half=2700.):
    B = base(1024, half, PEAKS); H = erode(B.copy(), 260000, 1, 2*half/1023); g = np.linspace(-half, half, 1024); r = np.hypot(*np.meshgrid(g, g))
    k = np.clip((r-750)/500, 0, 1); k = .15+.85*k*k*(3-2*k); H = (B*(1-k)+H*k).astype(np.float32); return upsample(H, m, half, 1.), half
def far(n=900, half=12000.):
    @njit(parallel=True)
    def f(H, n, half):
        for j in prange(n):
            for i in range(n):
                x, y = (i/(n-1)*2-1)*half, (j/(n-1)*2-1)*half; r = math.hypot(x, y)
                H[j, i] = -160+ss(3200, 6200, r)*(420+1500*ridged(x*.00042, y*.00042, 7, 12)*(.55+.9*(fbm(x*.0002, y*.0002, 3, 31)+.35)))
        return H
    return erode(f(np.empty((n, n), np.float32), n, half), 250000, 4, 2*half/(n-1)), half
