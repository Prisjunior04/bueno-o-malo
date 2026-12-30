"""Mundo exterior: valle con montañas nevadas, árboles, rocas, nubes y césped.
Uso: python blender/mundo.py salida.glb colocacion.json cesped.jpg      Z arriba; la cámara mira hacia +Y."""
import sys, os, json; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from mathutils import noise
OUT, PLACE, GRASS = [os.path.abspath(p) for p in sys.argv[-3:]]
random.seed(11); reset(); MAT = material('mundo'); A0 = math.radians(58); FX, FY = -sin(A0), -cos(A0)     # pasillo de 1 km por donde llega el Puño Meteórico
def colored(geo_cols, name, ao=0., dist=1., floor=None):
    """geo_cols: [(geo, fn(v, n) -> rgb)]"""
    mb = MB(); cols = []
    for g, fn in geo_cols:
        mb.add(g); cols += [fn(V(v)) if callable(fn) else fn for v in g[0]]
    a = ao_bake(mb, 24, dist, floor=floor, strength=ao, gmin=.3) if ao else [1.]*len(mb.v); ob = mb.obj(name, uv1=False)
    c = ob.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', [x for q, k in zip(cols, a) for x in (q[0]*k, q[1]*k, q[2]*k, 1.)]); ob.data.color_attributes.active_color = c
    ob.data.materials.append(MAT); return ob
mix = lambda a, b, t: tuple(x+(y-x)*t for x, y in zip(a, b))

# ---- terreno: malla polar, más fina donde mira la cámara
VA = math.radians(28)                                    # hacia dónde miran los planos de pelea
def view(u, d): return u*cos(VA)-d*sin(VA), u*sin(VA)+d*cos(VA)
PEAKS = [(*view(u, d), h, w) for u, d, h, w in [(-190,700,235,330),(70,860,330,430),(250,640,185,270),(-420,860,300,380),(470,900,290,380),(-60,1150,390,480),(-620,640,210,300),(640,620,200,300)]]
for i in range(24):
    a = 2*pi*i/24+random.uniform(-.08,.08); d = random.uniform(520,820)
    if abs((a-pi/2-VA+pi)%(2*pi)-pi) < .80: continue
    PEAKS.append((d*cos(a), d*sin(a), random.uniform(170,290), random.uniform(260,340)))
for i in range(-2,3): PEAKS.append((FX*1650-FY*i*330, FY*1650+FX*i*330, random.uniform(330,460), 420))
def height(x, y):
    r = sqrt(x*x+y*y); al = x*FX+y*FY; pe = abs(x*FY-y*FX); lane = 0. if al < 0 else (1-sstep(70, 210, pe))*(1-sstep(1130,1330,al)); open_ = 1-lane
    h = (noise.noise(V((x*.012, y*.012, 3)))*9+noise.noise(V((x*.04, y*.04, 8)))*2.2)*sstep(16, 90, r)*(.25+.75*open_)
    if y*cos(VA)-x*sin(VA) > 0: h -= 5*sstep(16, 80, r)*(1-sstep(120, 260, r))          # hondonada: deja ver la base de las montañas
    m = 0.
    for px, py, ph, pw in PEAKS:
        d = sqrt((x-px)**2+(y-py)**2)/pw
        d = sqrt(d*d+.006)
        if d < 1: m = max(m, ph*1.08*(1-d)**1.22)
    if m > 0:
        q = V((x*.0062, y*.0062, 1.7)); rg = 1-abs(noise.noise(q))*2; rg2 = 1-abs(noise.noise(q*2.3+V((5,1,0))))*2; m *= .62+.42*rg+.20*rg2; m += 9*noise.noise(V((x*.015,y*.015,2)))*min(1,m/60)
    return h+max(0, m)*open_*sstep(150, 330, r)
NA, RR = 150, [0, 2.2]
while RR[-1] < 1900: RR.append(RR[-1]*(1.16 if RR[-1] < 120 or RR[-1] > 1250 else 1.042))
def ang(j):
    u = j/NA*2*pi; return pi/2+VA+u-.34*sin(u)         # concentra vértices donde miran los planos
vs = [V((r*cos(ang(j)), r*sin(ang(j)), height(r*cos(ang(j)), r*sin(ang(j))))) for r in RR[1:] for j in range(NA)]; vs.append(V((0,0,0))); c = len(vs)-1; fs = [[c, j, (j+1)%NA] for j in range(NA)]
for i in range(len(RR)-2):
    for j in range(NA): k = (j+1)%NA; fs.append([i*NA+j, (i+1)*NA+j, (i+1)*NA+k, i*NA+k])
N = [V((0,0,0)) for _ in vs]
for f in fs:
    n = (vs[f[1]]-vs[f[0]]).cross(vs[f[2]]-vs[f[0]]).normalized(); n = n if n.z > 0 else -n
    for i in f: N[i] += n
G1, G2, G3 = hexc('6fbf3a'), hexc('4f9f35'), hexc('a3cf4a'); FOREST, ROCK, ROCK2, SNOW = hexc('3c7a3a'), hexc('77738a'), hexc('55536b'), hexc('f4f8ff')
def tcol(v, n):
    n = n.normalized(); r = sqrt(v.x**2+v.y**2); q = noise.noise(V((v.x*.05, v.y*.05, 0)))*.5+.5; c = mix(mix(G2, G1, q), G3, sstep(.62,.9,noise.noise(V((v.x*.018,v.y*.018,4)))*.5+.5)*.7)
    k = sstep(18, 60, v.z+8*q); c = mix(c, FOREST, k*.85); rk = sstep(40, 74, v.z+34*(1-n.z)+18*q); c = mix(c, mix(ROCK2, ROCK, noise.noise(v*.03)*.5+.5), rk)
    sn = sstep(128, 165, v.z+60*(n.z-.70)+30*(q-.5)); return mix(c, SNOW, sn)
ob = colored([((vs, fs, box_uv(vs, fs)), (0,0,0))], 'terreno')
if ob.data.polygons[0].normal.z < 0: ob.data.flip_normals()
at = ob.data.color_attributes['Col']
for i, v in enumerate(vs): at.data[i].color = (*tcol(v, N[i]), 1)

# ---- vegetación
BARK, BARK2 = hexc('7a4d2e'), hexc('5b3821')
def blob(c, r, sq=.85, seed=0):
    v, f, u = ell(c, (r, r, r*sq), 12, 8); c = V(c); return [p+(p-c)*.22*noise.noise((p-c)*(2.2/r)+V((seed*7.1,0,0))) for p in v], f, u
def leaf(lo, hi, z0, z1): return lambda v: mix(lo, hi, sstep(z0, z1, v.z+.35*noise.noise(v*2.)))
def bark(v): return mix(BARK2, BARK, noise.noise(V((v.x*9, v.y*9, v.z*1.5)))*.5+.5)
L1, L2 = hexc('2f7d2e'), hexc('8fd04a')
colored([(tube([(0,0,-.3),(.05,0,.9),(-.03,.03,1.9),(.02,0,2.8)],[.30,.19,.15,.10],9),bark),(tube([(0,0,1.5),(.5,.1,2.2)],[.10,.05],6),bark),(tube([(0,0,1.7),(-.5,-.1,2.3)],[.10,.05],6),bark)]+[(blob(p,r,.82,i),leaf(L1,L2,1.9,4.3)) for i,(p,r) in enumerate([((0,0,3.35),1.15),((.85,.1,2.75),.78),((-.85,-.1,2.8),.80),((.1,.75,2.75),.72),((.05,-.75,2.8),.75),((.35,-.2,4.05),.72)])], 'arbol', .95, 1.6)
P1, P2 = hexc('1d5a3a'), hexc('5aa84e')
def pine(z, r, h, i):
    rows = []
    for k, (q, w) in enumerate(((0,1.),(.10,.86),(.55,.42),(1.,.02))): rows.append([V((r*w*(1+(.14 if (j%2) else -.10)*(1-q))*cos(2*pi*j/14+i), r*w*(1+(.14 if (j%2) else -.10)*(1-q))*sin(2*pi*j/14+i), z+h*q-(.16*h if j%2 and k == 0 else 0))) for j in range(14)])
    return grid(rows)
colored([(tube([(0,0,-.3),(0,0,1.1),(0,0,3.8)],[.24,.17,.06],8),bark)]+[(pine(.85+i*.82,1.35-.21*i,1.45-.08*i,i*.7),leaf(P1,P2,.6+.5*i,2.6+.95*i)) for i in range(5)], 'pino', .9, 1.4)
colored([(blob((x,y,z),r,.8,i),leaf(L1,hexc('7cc242'),0,.75)) for i,(x,y,z,r) in enumerate([(0,0,.28,.48),(.42,.1,.2,.34),(-.40,.05,.2,.36),(.08,-.30,.18,.30)])], 'arbusto', .9, .6, 0.)
def rock(s, seed): v, f, u = ell((0,0,.22), s, 9, 6, 2.6); return [p*(1+.30*noise.noise(p*1.9+V((seed,0,0)))) for p in v], f, u
colored([(rock((.62,.48,.42),3),lambda v: mix(hexc('6e6a7c'),hexc('a7a3b0'),sstep(0,.6,v.z)))], 'roca', .6, .5, 0.)
colored([(rock((.95,.62,.72),9),lambda v: mix(hexc('66627a'),hexc('a19db0'),sstep(0,.9,v.z))),(rock((.42,.36,.30),21) if 0 else place(rock((.42,.36,.30),21),(.95,.25,-.05)),hexc('8b879a'))], 'roca2', .7, .5, 0.)
def blades(n, h, sp, w):
    v, f, u = [], [], []
    for i in range(n):
        a = i*2.4+random.uniform(-.4,.4); r = sp*sqrt((i+.3)/n); p = V((r*cos(a), r*sin(a), 0)); d = V((cos(a+.6), sin(a+.6), 0)); t = V((-d.y, d.x, 0)); H = h*random.uniform(.65,1.1); b = random.uniform(.15,.45)*H; o = len(v)
        v += [p-t*w, p+t*w, p+d*b*.35+V((0,0,H*.55))+t*w*.7, p+d*b*.35+V((0,0,H*.55))-t*w*.7, p+d*b+V((0,0,H))]; f += [[o,o+1,o+2,o+3],[o+3,o+2,o+4]]; u += [[(0,0)]*4,[(0,0)]*3]
    return v, f, u
def raw(geo, fn, name):
    me = bpy.data.meshes.new(name); me.from_pydata([p[:] for p in geo[0]], [], geo[1]); me.update(); c = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, p in enumerate(geo[0]): c.data[i].color = (*fn(p), 1)
    me.color_attributes.active_color = c; me.materials.append(MAT); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); me.normals_split_custom_set([(0,0,1)]*len(me.loops))
raw(blades(9, .20, .15, .013), lambda p: mix(hexc('4a9430'), hexc('b7e25a'), min(1,p.z/.2)), 'hierba')
fl = blades(3, .24, .05, .009); hd = [];
for q in ((.03,.02,.24),(-.05,.03,.20)):
    o = len(fl[0]); c = V(q); fl[0].append(c+V((0,0,.012))); fl[0].extend([c+V(((.042 if i%2==0 else .018)*cos(pi*i/5), (.042 if i%2==0 else .018)*sin(pi*i/5), 0)) for i in range(10)])
    for i in range(10): fl[1].append([o, o+1+i, o+1+(i+1)%10])
    hd += [o]
raw(fl, lambda p: (1.,1.,1.) if p.z > .195 and any((p-fl[0][o]).length < .05 for o in hd) else hexc('4a9430'), 'flor')
colored([(fuse([ell(p,(r,r*.8,r*.62),14,10) for p, r in [((0,0,0),3.),((2.8,.2,-.35),2.2),((-2.7,-.2,-.4),2.3),((1.3,.2,1.2),2.0),((-1.1,0,1.3),1.9),((4.6,0,-.8),1.3),((-4.5,0,-.8),1.4)]], .30, 3, tris=900),lambda v: mix(hexc('b9cdf0'),(1,1,1),sstep(-1.4,1.0,v.z)))], 'nube')

# ---- colocación (ejes de la web: x, y, z, giro, escala)
pl = {k: [] for k in ('arbol','pino','arbusto','roca','roca2','nube')}; used = []
def put(k, x, y, s, gap):
    if any((x-a)**2+(y-b)**2 < (gap+g)**2 for a, b, g in used): return False
    used.append((x,y,gap)); pl[k].append([round(q,2) for q in (x, height(x,y)-.05, -y, random.uniform(0,6.28), s)]); return True
lane = lambda x, y: (x*FX+y*FY, abs(x*FY-y*FX))
# marco del encuadre: árboles cercanos a los lados, sin tapar al personaje
for k, x, y, s in [('arbol',-5.6,8.5,1.0),('pino',5.6,8.5,1.1),('arbol',7.4,12,1.4),('pino',-8.6,14,1.5),('pino',3.9,15,1.2),('arbol',-3.6,19,1.2),('roca2',-3.4,4.6,.9),('roca',2.9,3.8,.8),('arbusto',3.7,5.0,1.0),('arbusto',-4.4,5.9,1.1),('arbusto',2.1,7.2,.8),('roca',-1.9,8.3,.6)]: put(k, *view(x, y), s, .8)
n = 0
while n < 210:
    a, r = random.uniform(0,2*pi), 14*(13**random.random()); x, y = r*cos(a), r*sin(a); al, pe = lane(x,y)
    if al > -6 and pe < 11: continue
    u, dv = x*cos(VA)+y*sin(VA), y*cos(VA)-x*sin(VA)
    if dv > 0 and abs(u) < dv*.13+2 and r < 120: continue
    if height(x,y) > 60: continue
    k = random.choices(('arbol','pino','arbusto','roca','roca2'),(4,6,2,1,1))[0]
    if put(k, x, y, random.uniform(.9,1.6)*(1.25 if k in ('arbol','pino') else 1), 1.5): n += 1
for i in range(130):                                      # orillas del pasillo: dan sensación de velocidad
    al = 60+i*8.2+random.uniform(-3,3); sd = random.choice((-1,1))*random.uniform(13,46); put(random.choices(('arbol','pino','roca2'),(4,6,1))[0], FX*al-FY*sd, FY*al+FX*sd, random.uniform(1.2,2.0), 1.)
for i in range(18):
    a = pi/2+VA+random.uniform(-.8,.8) if i < 10 else random.uniform(0,2*pi); d = random.uniform(330,620); pl['nube'].append([round(q,1) for q in (d*cos(a), random.uniform(130,230), -d*sin(a), random.uniform(-.4,.4)-a+pi/2, random.uniform(7,15))])
json.dump(pl, open(PLACE,'w'), separators=(',',':'))

# ---- textura de césped sin costuras
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
S = 1024; im = Image.new('RGB', (S,S), (128,150,96)); d = ImageDraw.Draw(im); rs = np.random.default_rng(5)
for i in range(15000):
    x, y = rs.uniform(0,S,2); L = rs.uniform(14,40); a = rs.normal(-pi/2,.7); k = i/15000; b = int(70+120*k+rs.uniform(-22,22)); c = (int(b*.86), int(b*1.04), int(b*.60))
    for ox in (-S,0,S):
        for oy in (-S,0,S):
            if -50 < x+ox < S+50 and -50 < y+oy < S+50: d.line([(x+ox,y+oy),(x+ox+L*cos(a),y+oy+L*sin(a))], fill=c, width=int(rs.integers(2,5)))
im.resize((512,512), Image.LANCZOS).save(GRASS, quality=82)
print('TRIS', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'}, {k: len(v) for k, v in pl.items()})
export(OUT, False); print('OK', os.path.getsize(OUT))
