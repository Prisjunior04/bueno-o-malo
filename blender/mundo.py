"""Zona cercana: loma donde se pelea, arena circular de piedra con postes, cuerdas y banderines, árboles de ramas, rocas, hierba y flores.
Uso: python blender/mundo.py salida.glb assets/models/mundo.json assets/textures alturas.npz      (alturas.npz lo deja paisaje.py). Z arriba; la cámara mira hacia +Y."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import noise
import numpy as np
OUT, PLACE, TEX, ALT = [os.path.abspath(p) for p in sys.argv[-4:]]
random.seed(11); reset(); MAT = material('mundo'); U = random.uniform; H = np.load(ALT)['H']; HALF = 2700.; VA = math.radians(28)
mix = lambda a, b, t: tuple(x+(y-x)*t for x, y in zip(a, b))
def bearing(b, d): b = math.radians(b); return d*sin(b), d*cos(b)
def height(x, y):
    r = sqrt(x*x+y*y); n = H.shape[0]; i, j = (x/HALF+1)/2*(n-1), (y/HALF+1)/2*(n-1); a, b = int(i), int(j); u, v = i-a, j-b; z = H[b,a]*(1-u)*(1-v)+H[b,a+1]*u*(1-v)+H[b+1,a]*(1-u)*v+H[b+1,a+1]*u*v
    k = sstep(5.2, 20, r); hill = (.42*noise.noise(V((x*.16, y*.16, 3)))+.16*noise.noise(V((x*.42, y*.42, 8))))*sstep(4.9, 8.5, r); return hill+float(z+1.5)*k*1. - .35*sstep(8, 20, r)
def paint(ob, fn, ao=None):
    c = ob.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(ob.data.vertices): q = fn(v.co, v.normal); k = ao[i] if ao else 1; c.data[i].color = (q[0]*k, q[1]*k, q[2]*k, 1)
    ob.data.color_attributes.active_color = c; ob.data.materials.append(MAT); return ob
def piece(geos, name, fn, ao=.9, dist=.6, floor=None, uv=False, smooth_uv=None):
    mb = MB(); [mb.add(g) for g in geos]; a = ao_bake(mb, 28, dist, strength=ao, gmin=.25, floor=floor) if ao else None; return paint(mb.obj(name, uv1=False), fn, a)

# ---------------------------------------------------------------- terreno de la loma
NA, RR = 120, [.8, 1.8, 3., 4.2, 5.]
while RR[-1] < 92: RR.append(RR[-1]*1.095+.12)
vs = [V((r*cos(2*pi*j/NA), r*sin(2*pi*j/NA), height(r*cos(2*pi*j/NA), r*sin(2*pi*j/NA)))) for r in RR for j in range(NA)]; vs.append(V((0,0,0))); c = len(vs)-1; fs = [[c, j, (j+1)%NA] for j in range(NA)]+[[i*NA+j, (i+1)*NA+j, (i+1)*NA+(j+1)%NA, i*NA+(j+1)%NA] for i in range(len(RR)-1) for j in range(NA)]
G1, G2, G3 = hexc('6a9a32'), hexc('46772a'), hexc('b3ab4c')
me = bpy.data.meshes.new('terreno'); me.from_pydata([v[:] for v in vs], [], fs); me.update(); [setattr(p, 'use_smooth', True) for p in me.polygons]; gr = bpy.data.objects.new('terreno', me); bpy.context.collection.objects.link(gr)
paint(gr, lambda v, n: mix(mix(G2, G1, sstep(-.35,.35,noise.noise(V((v.x*.13,v.y*.13,0))))), G3, .75*sstep(.05,.55,noise.noise(V((v.x*.07,v.y*.07,4))))))

# ---------------------------------------------------------------- postes de piedra tallada con cuerdas y banderines: el «ring» del valle
def stone(v, n): q = noise.noise(v*2.2)*.5+.5; c = mix(hexc('7d7a80'), hexc('b5ada2'), q); c = mix(c, hexc('5f7a34'), sstep(.35,.8,n.z)*sstep(.42,.65,noise.noise(v*3.1+V((4,0,0)))*.5+.5)*.9); return mix(c, hexc('5a5560'), sstep(.62,.8,noise.noise(v*6)*.5+.5)*.5)
def post(h, seed, top=True):
    g = [rbox((0,0,h*.5-.15), (.42,.42,h+.3), .05, 2), rbox((0,0,.10), (.62,.62,.34), .06, 2), rbox((0,0,h*.80), (.50,.50,.12), .035, 2)] + ([rbox((0,0,h+.02), (.56,.56,.16), .045, 2)] if top else [])
    v, f, u = fuse(g, .026, 1, tris=1500, factor=.4); s = V((seed*3.7,0,0)); return [p*(1+.035*noise.noise(p*2.6+s))+V((1,1,0))*.02*noise.noise(p*7+s)-(V((0,0,1))*max(0,p.z-h*.88)*1.1*(1-top)*(.6+noise.noise(p*3+s))) for p in v], f, u
POST = [(-86, 5.75, 1.75), (-56, 5.5, 1.95), (-26, 5.5, 1.75), (4, 5.6, 2.0), (36, 5.8, 1.7), (68, 6.1, 1.85)]; stones = []; ropes = []; cloth = []; tops = []
for i, (b, d, h) in enumerate(POST):
    x, y = bearing(b, d); z = height(x, y); stones.append(place(post(h, i, i != 2), (x,y,z-.05), (U(-.03,.03),U(-.03,.03),-math.radians(b)+U(-.1,.1)))); tops.append(V((x,y,z+h)))
    for q in (.50, .80): ropes.append(bump_ring := torus((0,0,0), .275, .032, 16, 6, Euler((pi/2,0,0)).to_quaternion())); ropes[-1] = place(ropes[-1], (x,y,z+h*q-.02))
def strand(a, b, sag):
    pts = [a.lerp(b, i/22)-V((0,0,sag*4*(i/22)*(1-i/22))) for i in range(23)]; out = []
    for k in range(3): out.append(tube([p+V((cos(i*1.25+k*2.094)*.017, sin(i*1.25+k*2.094)*.010, sin(i*1.25+k*2.094)*.017)) for i, p in enumerate(pts)], .021, 5))
    return out
for a, b, (ha, hb) in zip(tops, tops[1:], zip([p[2] for p in POST], [p[2] for p in POST][1:])):
    d = (b-a); d.z = 0; d.normalize()
    for q in (.50, .80): ropes += strand(a-V((0,0,ha*(1-q)+.02))+d*.26, b-V((0,0,hb*(1-q)+.02))-d*.26, .13)
piece(stones, 'postes', stone, .95, .5, 0.); piece(ropes, 'cuerdas', lambda v, n: mix(hexc('8a6238'), hexc('dcb981'), sstep(-.5,.5,noise.noise(v*V((9,9,9)).x))), .8, .12)
# banderines de tela en las cuerdas: x = posición, alfa del color = cuánto los mueve el viento
bv, bf, bc = [], [], []; CO = [hexc('c8262c'), hexc('f0b53a'), hexc('efe6d2'), hexc('1f5fc4')]
for s, (a, b, ha, hb) in enumerate(zip(tops, tops[1:], [p[2] for p in POST], [p[2] for p in POST][1:])):
    n = 8; p0 = a-V((0,0,ha*.2+.02)); p1 = b-V((0,0,hb*.2+.02)); d = (p1-p0).normalized()
    for i in range(n):
        t = (i+.75)/(n+.5); p = p0.lerp(p1, t)-V((0,0,.13*4*t*(1-t)+.02)); o = len(bv); w = .105; col = CO[(i+s) % 4]
        for r, (hw, z) in enumerate(((1,0),(.68,-.10),(.36,-.20),(.03,-.30))): bv += [p+d*w*hw*q+V((0,0,z)) for q in (-1,1)]; bc += [(*col, r/3)]*2
        bf += [[o+2*r, o+2*r+1, o+2*r+3, o+2*r+2] for r in range(3)]
# dos estandartes altos en los postes centrales
for k, (i, col, col2) in enumerate(((1, CO[0], CO[1]), (3, CO[3], CO[1]))):
    p = tops[i]; stones2 = tube([p-V((0,0,.1)), p+V((0,0,1.75))], [.030,.022], 8); piece([stones2, ell(p+V((0,0,1.79)), (.05,.05,.06), 10, 7)], 'asta%d' % k, lambda v, n: hexc('6b4a2c') if v.z < tops[1].z+1.74 and v.z < tops[3].z+1.74 else hexc('e0a93a'), .5, .3)
    for r in range(9):
        for q in range(6): x = q/5; zz = p.z+1.68-.105*r-(.10*(1-abs(x-.5)*2) if r == 8 else 0)*-1; bv.append(p*1.+V((cos(VA)*(.03+.52*x), sin(VA)*(.03+.52*x), zz-p.z))); bc.append((*(col2 if x < .05 or x > .95 or r in (0,8) or (abs(x-.5) < .22 and 3 <= r <= 5) else col), x*.9))
    o = len(bv)-54; bf += [[o+r*6+q, o+r*6+q+1, o+(r+1)*6+q+1, o+(r+1)*6+q] for r in range(8) for q in range(5)]
me = bpy.data.meshes.new('telas'); me.from_pydata([v[:] for v in bv], [], bf); me.update(); [setattr(p, 'use_smooth', True) for p in me.polygons]; ob = bpy.data.objects.new('telas', me); bpy.context.collection.objects.link(ob); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); [setattr(ca.data[i], 'color', c) for i, c in enumerate(bc)]; me.color_attributes.active_color = ca; me.materials.append(MAT)

# ---------------------------------------------------------------- árboles: tronco modelado + ramas con textura recortada (follaje.webp: izquierda pino, derecha hojas)
def cards(name, trunk, C, barkc):
    """C: [(centro, eje largo, eje ancho, mitad de atlas, normal, color, viento)] cada carta es una tira doblada de 2 segmentos"""
    v, f, uv, col, nor = [], [], [], [], []
    for g in trunk:
        o = len(v); mb = MB(); mb.add(g); a = ao_bake(mb, 12, .6, strength=.5); v += mb.v; f += [[i+o for i in q] for q in mb.f]; uv += [[(.485+.02*(u % 1), w) for u, w in q] for q in g[2]][:len(mb.f)]; tm = bpy.data.meshes.new('q'); tm.from_pydata([p[:] for p in mb.v], [], mb.f); tm.update(); nor += [n.vector.copy() for n in tm.vertex_normals]; col += [(*[x*k for x in barkc(p)], 0.) for p, k in zip(mb.v, a)]
    for p, L, W, side, n, c, wd in C:
        o = len(v); u0, u1 = (.004,.474) if side == 0 else (.526,.996); dn = L.cross(W).normalized(); dn = dn if dn.z < 0 else -dn
        for k, t in enumerate((0,.5,1)):
            q = p+L*t+dn*(L.length*.16*(t*t if k else 0)); v += [q-W, q+W]; nor += [n, n]; sh = .55+.45*t; col += [(*[x*sh for x in c], wd*t)]*2
        f += [[o,o+1,o+3,o+2],[o+2,o+3,o+5,o+4]]; uv += [[(u0,1),(u1,1),(u1,.5),(u0,.5)],[(u0,.5),(u1,.5),(u1,0),(u0,0)]]
    me = bpy.data.meshes.new(name); me.from_pydata([p[:] for p in v], [], f); me.update(); L_ = me.uv_layers.new(name='UVMap'); i = 0
    for q in uv:
        for a, b in q: L_.data[i].uv = (a, 1-b); i += 1
    for p in me.polygons: p.use_smooth = True
    me.normals_split_custom_set([nor[l.vertex_index][:] for l in me.loops]); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); [setattr(ca.data[i], 'color', c) for i, c in enumerate(col)]; me.color_attributes.active_color = ca; me.materials.append(MAT); bpy.context.collection.objects.link(bpy.data.objects.new(name, me))
def bark(a, b): return lambda v: mix(a, b, sstep(-.3,.4,noise.noise(V((v.x*8, v.y*8, v.z*1.1)))))
def pine(name, ht, R0, seed):
    rd = random.Random(seed); tr = [(.10*noise.noise(V((seed, 0, z*.4))), .10*noise.noise(V((seed+5, 0, z*.4))), z) for z in [ht*i/9-.4*(i == 0) for i in range(10)]]; T = [tube(tr, [.030*ht*(1-i/9)**.8*(1.5 if i == 0 else 1)+.012 for i in range(10)], 9)]; C = []; n = 15
    for k in range(n):
        q = k/(n-1); z = ht*(.13+.85*q**.93); r = R0*(1-q)**.80*(1+.10*noise.noise(V((k*1.7,seed,0))))+.22; m = 9 if q < .5 else 7 if q < .85 else 5
        for a in range(m):
            t = 2*pi*(a+.5*(k%2))/m+rd.uniform(-.22,.22); l = r*rd.uniform(.80,1.12); d = V((cos(t), sin(t), -.10-.42*(1-q)+.55*q)).normalized(); s = V((-sin(t), cos(t), rd.uniform(-.25,.25))); p = V((tr[min(9,int(q*9))][0], tr[min(9,int(q*9))][1], z)); nn = (V((cos(t),sin(t),0))*.8+V((0,0,.75))).normalized()
            g = mix(hexc('2c5c33'), hexc('7fa24a'), .25+.55*q*rd.random()+.2*rd.random()); C.append((p+d*l*.05, d*l*1.03, s*l*.34, 0, nn, g, .25+.4*q)); C.append((p+d*l*.10+V((0,0,.05)), d*l*.85, (s.cross(d)*.55+s*.45)*l*.30, 0, nn, [x*.86 for x in g], .25+.4*q))
    C.append((V((0,0,ht*.93)), V((0,0,ht*.13)), V((.16,0,0)), 0, V((0,0,1)), hexc('7fa24a'), .6)); C.append((V((0,0,ht*.93)), V((0,0,ht*.13)), V((0,.16,0)), 0, V((0,0,1)), hexc('7fa24a'), .6)); cards(name, T, C, bark(hexc('4a3224'), hexc('8a6244')))
def broad(name, seed, lo, hi, ht=5.2):
    rd = random.Random(seed); T = [tube(bez([(0,0,-.4),(.12,0,ht*.2),(-.10,.08,ht*.38),(.06,0,ht*.60)],7), [.34,.25,.21,.19,.17,.15,.12,.08], 10)]; B = []; C = []
    for i in range(6): a = i*2.4+seed; e = V((cos(a)*rd.uniform(1.0,1.5), sin(a)*rd.uniform(1.0,1.5), ht*rd.uniform(.60,.78))); T.append(tube(bez([(0,0,ht*.33+.13*i),(e.x*.35,e.y*.35,ht*.42+.13*i),e],5), [.10,.08,.065,.05,.04,.02], 6)); B.append((e+V((0,0,.25)), rd.uniform(1.05,1.35)))
    B += [(V((0,0,ht*.90)), 1.45), (V((.35,.3,ht*1.06)), 1.0)]; mid = V((0,0,ht*.72))
    for bi, (c, r) in enumerate(B):
        for i in range(27):
            z = 1-(i+.5)/27*1.75; a = i*2.39996+bi; d = V((sqrt(max(0,1-z*z))*cos(a), sqrt(max(0,1-z*z))*sin(a), z)); p = c+V((d.x*r, d.y*r, d.z*r*.80))*rd.uniform(.70,1.); t = (d.cross(V((0,0,1)))+V((rd.uniform(-.4,.4),)*3)).normalized(); u = (d*.35+t.cross(d)*rd.choice((-1,1))+V((0,0,-.25))).normalized(); s = rd.uniform(.52,.72); w = u.cross(d*.6+t*.8).normalized()
            n = (d*.65+(p-mid).normalized()*.6+V((0,0,.25))).normalized(); lit = sstep(ht*.45, ht*1.15, p.z)*.6+.4*rd.random(); C.append((p-u*s, u*s*2, w*s*.95, 1, n, mix(lo, hi, lit), .5))
    cards(name, T, C, bark(hexc('57402f'), hexc('9a7a5c')))
pine('pinoA', 8.2, 2.05, 1); pine('pinoB', 6.4, 1.85, 2); broad('arbolA', 3, hexc('3f7028'), hexc('a9bf4c')); broad('arbolB', 4, hexc('9c4a1c'), hexc('f0a63c'), 4.8)

# ---------------------------------------------------------------- rocas talladas por planos, con musgo arriba
def rock(sz, seed, tris):
    rd = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.)
    P = [(V((rd.uniform(-1,1), rd.uniform(-1,1), rd.uniform(-.5,1))).normalized(), rd.uniform(.62,.90)) for _ in range(15)]
    for v in bm.verts:
        for n, d in P:
            k = v.co.dot(n)-d
            if k > 0: v.co -= n*k*.93
        v.co *= 1+.05*noise.noise(v.co*3+V((seed,0,0)))+.018*noise.noise(v.co*11); v.co = V((v.co.x*sz[0], v.co.y*sz[1], v.co.z*sz[2]))
    g = from_bm(bm); mb = MB(); mb.add(g); ob = mb.obj('t', uv1=False); ob.modifiers.new('d', 'DECIMATE').ratio = tris*2.2/20480; bpy.context.view_layer.update(); g = solid(ob); bpy.data.objects.remove(ob); return g
def rcol(v, n): q = noise.noise(v*1.7)*.5+.5; c = mix(hexc('726c74'), hexc('aea79f'), q); c = mix(c, hexc('565060'), sstep(.6,.75,noise.noise(v*4.)*.5+.5)*.6); return mix(c, mix(hexc('56772e'), hexc('8a9a3c'), q), sstep(.55,.85,n.z+.35*noise.noise(v*2.5)))
piece([rock((.72,.55,.50),3,520)], 'rocaA', rcol, .8, .5, -.15); piece([rock((.95,.70,.85),9,620), place(rock((.50,.42,.36),21,260), (1.0,.25,-.18))], 'rocaB', rcol, .9, .6, -.25); piece([rock((.30,.24,.18),5,150), place(rock((.18,.15,.12),6,90), (.38,.1,-.03)), place(rock((.12,.10,.08),8,60), (.22,-.28,-.03))], 'piedritas', rcol, .7, .2, -.05)

# ---------------------------------------------------------------- hierba, helechos y flores
def raw(v, f, col, name):
    me = bpy.data.meshes.new(name); me.from_pydata([p[:] for p in v], [], f); me.update(); c = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, q in enumerate(col): c.data[i].color = (*q, 1)
    me.color_attributes.active_color = c; me.materials.append(MAT); bpy.context.collection.objects.link(bpy.data.objects.new(name, me)); me.normals_split_custom_set([V((v[l.vertex_index].x*1.6, v[l.vertex_index].y*1.6, 1)).normalized()[:] for l in me.loops])
def tuft(n, h, sp, w, lo, hi, lean=(.2,.6), seg=((0,1.),(.5,.88))):
    v, f, c = [], [], []
    for i in range(n):
        a = i*2.4+U(-.5,.5); r = sp*sqrt((i+.3)/n); p = V((r*cos(a), r*sin(a), 0)); b = a+U(-.7,.7); d = V((cos(b), sin(b), 0)); t = V((-d.y, d.x, 0)); Hh = h*U(.55,1.12); l = U(*lean)*Hh; o = len(v); tip = mix(hi, lo, U(0,.35))
        for k, (s, wd) in enumerate(seg): q = p+d*l*s**1.9+V((0,0,Hh*(s-.12*s*s))); v += [q-t*w*wd, q+t*w*wd]; c += [mix(lo, tip, s)]*2
        v.append(p+d*l+V((0,0,Hh*.88))); c.append(tip); f += [[o+2*k,o+2*k+1,o+2*k+3,o+2*k+2] for k in range(len(seg)-1)]+[[o+2*len(seg)-2,o+2*len(seg)-1,o+2*len(seg)]]
    return v, f, c
raw(*tuft(9, .24, .15, .0135, hexc('3a6a26'), hexc('b4c95a')), 'hierba'); raw(*tuft(7, .42, .10, .011, hexc('4d7228'), hexc('e0cf7c'), (.25,.75)), 'hierbaAlta')
def flower(petal, heart, npet=8, R=.045):
    v, f, c = tuft(4, .17, .06, .010, hexc('3a6a26'), hexc('86ad48'))
    for hx, hy, hz in ((.03,.02,.25),(-.06,.04,.20),(.02,-.07,.17)):
        o = len(v); s = V((hx,hy,hz)); v += [V((hx*.4,hy*.4,0)), V((hx*.4+.006,hy*.4,0)), s]; c += [hexc('4a7a2c')]*3; f.append([o,o+1,o+2]); o = len(v); v.append(s+V((0,0,.010))); c.append(heart)
        for i in range(npet*2): a = pi*i/npet; q = R if i % 2 == 0 else R*.45; v.append(s+V((q*cos(a), q*sin(a), .004 if i % 2 else -.004))); c.append(petal if i % 2 == 0 else mix(petal, heart, .35))
        f += [[o,o+1+i,o+1+(i+1)%(npet*2)] for i in range(npet*2)]
    return v, f, c
raw(*flower((1,1,1), hexc('ffc531')), 'flor')
def fern():
    v, f, c = [], [], []
    for i in range(9):
        a = 2*pi*i/9+U(-.2,.2); d = V((cos(a),sin(a),0)); t = V((-d.y,d.x,0)); L = U(.42,.62)
        for k in range(9):
            s = k/9; p = d*L*s+V((0,0,.34*sin(min(1,s*1.25)*2.2)*L*1.4)); w = .16*sin(pi*(.12+.88*(1-s)))*L*1.5; o = len(v); q = p+d*.05
            for sg in (1,-1): v += [p, p+d*.045, p+t*w*sg+d*.05-V((0,0,.03))]; c += [mix(hexc('2f5a24'), hexc('7da840'), s*.6)]*2+[mix(hexc('4a7a2c'), hexc('a9c455'), s)]
            f += [[o,o+1,o+2],[o+3,o+4,o+5]]
    return v, f, c
raw(*fern(), 'helecho')

# ---------------------------------------------------------------- colocación (ejes de la web: x, y, z, giro, escala)
pl = {k: [] for k in ('pinoA','pinoB','arbolA','arbolB','rocaA','rocaB','piedritas','helecho')}; used = []
def put(k, b, d, s, gap=0.):
    x, y = bearing(b, d)
    if any(math.hypot(x-a, y-c) < gap+g for a, c, g in used): return
    used.append((x,y,gap)); pl[k].append([round(q,2) for q in (x, height(x,y)-.06*s, -y, U(0,6.28), s)])
# marco del encuadre: árboles a los lados de cada plano, con el centro abierto hacia el lago y las montañas
for k, b, d, s in [('pinoA',-47,15.5,1.05),('pinoB',-52,12.5,.95),('arbolB',-2,17,.95),('pinoA',26,15,1.1),('arbolA',33,12.5,1.),('pinoB',21,20,1.1),('pinoA',-70,17,1.15),('arbolB',-78,13.5,.95),('pinoB',-64,20,1.1),('arbolA',-104,15,1.05),('pinoA',-112,20,1.2),('pinoB',55,14,1.1),('pinoA',66,18,1.1),('arbolB',78,14,1.),
    ('rocaB',-40,8.6,.75),('rocaA',-12,8.8,.8),('rocaB',17,8.4,.9),('rocaA',-68,8.8,1.),('rocaB',48,9.0,.9),('rocaA',-93,9.5,1.1),('rocaA',28,7.4,.6),('piedritas',-16,6.4,1.),('piedritas',-46,6.7,1.1),('piedritas',11,6.8,.9),('piedritas',40,6.6,1.),('piedritas',-74,6.6,1.)]: put(k, b, d, s, .5)
for i in range(16): put(random.choice(('pinoA','pinoB','arbolA','arbolB')), U(95,235), U(15,27), U(.9,1.25), 1.6)
for i in range(46): put(random.choices(('helecho','piedritas','rocaA'),(7,2,1))[0], U(0,360), U(6.4,15), U(.7,1.25), .5)
# hierba: posiciones con altura del terreno (x, y, z) para que asiente en el relieve
gx = []
while len(gx) < 5200:
    d = 4.55+15*random.random()**1.25; b = U(-140,75) if random.random() < .86 else U(0,360); x, y = bearing(b, d)
    if noise.noise(V((x*.5,y*.5,9))) < -.32: continue
    gx.append([round(x,2), round(height(x,y)-.015,2), round(-y,2)])
pl['pasto'] = [q for p in gx for q in p]; json.dump(pl, open(PLACE,'w'), separators=(',',':'))
print('TRIS', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'}, {k: len(v) for k, v in pl.items()})
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_animations=False, export_texcoords=True, export_normals=True, export_materials='EXPORT', export_image_format='NONE', export_vertex_color='ACTIVE'); print('OK', os.path.getsize(OUT))
