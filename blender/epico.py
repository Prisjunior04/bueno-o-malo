"""Recursos del Puño Meteórico y del Puño Solar: puño de roca en piezas, llama, cráter, rocas, suelo rocoso, hongo de la explosión y animaciones propias.
Uso: python blender/epico.py salida.glb      Z arriba, frente = -Y.
uv1 = (región, oclusión) · uv2 y uv3 = centro de la pieza en ejes de la web (x, y, z) y número al azar."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from mathutils import noise
OUT = os.path.abspath(sys.argv[-1]); random.seed(11); reset(); MAT = material('epico')
U = random.uniform

def pieces(name, P, rays=24, dist=.4, strength=1.3):
    """P: (vértices, caras, región por cara, centro, azar). Facetas nítidas: cada cara con sus vértices."""
    mv, mf, rg, cen = [], [], [], []
    for vs, fs, rs, c, r in P:
        for f, q in zip(fs, rs): o = len(mv); mv += [V(vs[i]) for i in f]; mf.append(list(range(o, len(mv)))); rg.append(q); cen.append((c, r))
    mb = MB(); mb.v, mb.f = mv, mf; ao = ao_bake(mb, rays, dist, strength=strength, gmin=.12)
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in mv], [], mf); me.update()
    A, B, C, D = (me.uv_layers.new(name=x) for x in ('UVMap', 'UV1', 'UV2', 'UV3'))
    for p in me.polygons:
        c, r = cen[p.index]
        for li in p.loop_indices: A.data[li].uv = (0, 1); B.data[li].uv = ((rg[p.index]+.5)/16, 1-ao[me.loops[li].vertex_index]); C.data[li].uv = (c[0], 1-c[2]); D.data[li].uv = (-c[1], 1-r)
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); me.materials.append(MAT); return ob
def bm_piece(bm, region=None):
    bm.verts.index_update(); return [v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], [f.material_index if region is None else region for f in bm.faces]
def rock(size, n=16, sharp=1.):
    """roca facetada: envolvente convexa de puntos al azar"""
    bm = bmesh.new()
    for _ in range(n): d = V((U(-1,1), U(-1,1), U(-1,1))); d = d/max(abs(d.x), abs(d.y), abs(d.z), .3)*U(.72,1); bm.verts.new((d.x*size[0], d.y*size[1], d.z*size[2]*(1 if d.z < 0 else sharp)))
    r = bmesh.ops.convex_hull(bm, input=bm.verts[:]); bmesh.ops.delete(bm, geom=list({v for v in r['geom_interior']+r['geom_unused'] if isinstance(v, bmesh.types.BMVert)}), context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=.16, verts=bm.verts[:], edges=bm.edges[:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return bm

# ---------------------------------------------------------------- puño de meteorito: placas de basalto separadas sobre un núcleo de lava
def fist():
    G = [ell((0,.06,0),(.40,.42,.36),20,14,3.2), cap_tube([(.0,.34,-.02),(.0,.80,-.03)],[.27,.30],16,.9)]
    for i in range(4):
        x = -.315+.21*i; k = [.93,1.03,1.,.88][i]; r = .104*k; y = -.40-.045*(i in (1,2))
        G += [cap_tube([(x,.05,.29),(x*1.02,y+.06,.27*k)],[r*.95,r],12,.85,3), cap_tube([(x*1.02,y,.22*k),(x*1.02,y-.012,-.10*k)],[r*1.03,r],12,.85,3), cap_tube([(x*1.0,y+.02,-.17*k),(x*.96,-.14,-.22)],[r*.93,r*.9],12,.85,3)]
    G += [cap_tube([(.40,.16,-.02),(.42,-.16,-.17),(.22,-.42,-.275),(.02,-.47,-.27)],[.135,.13,.115,.10],14,.9,3)]
    return G
def stone(c, size, rot=(0,0,0), bev=.035, jit=.012, cuts=1):
    """bloque de basalto biselado y mellado; cuts > 1 lo parte en trozos"""
    v, f, u = place(rbox((0,0,0), size, bev, 2), c, rot); v = [p+V((U(-jit,jit), U(-jit,jit), U(-jit,jit))) for p in v]
    for b in (shatter((v, f, u), 0, cuts, 1)):
        m = sum((x.co for x in b.verts), V((0,0,0)))/len(b.verts)
        for x in b.verts: x.co = m+(x.co-m)*(.95 if cuts > 1 else 1)
        P.append((*bm_piece(b), m, random.random()))
P = []
for i in range(4):                                   # cuatro dedos cerrados: nudillo, falange de frente y punta recogida
    x = -.318+.212*i; k = [.92,1.04,1.,.86][i]; y = -.045*(i in (1,2)); w = .196*k
    stone((x,-.235+y,.215*k), (w,.36,.200*k), (.16,0,0), .045); stone((x,-.440+y,.045), (w,.19,.33*k), (-.05,0,0), .05); stone((x*.98,-.330+y,-.205*k), (w*.95,.30,.17), (-.18,0,0), .045)
    stone((x,-.395+y,.262*k), (w*.62,.13,.10), (.5,0,0), .04)       # nudillo saliente
stone((0,.165,.06), (.88,.56,.62), (.03,0,0), .10, .014, 10)            # dorso
stone((-.02,.10,-.20), (.66,.42,.18), (0,0,0), .06, .01, 3)             # palma
stone((.395,-.02,-.12), (.20,.34,.21), (0,0,.25), .06); stone((.270,-.300,-.300), (.34,.19,.17), (0,.10,.35), .055); stone((.040,-.400,-.310), (.22,.17,.15), (0,0,.1), .05)   # pulgar cruzado
for i in range(7): a = 2*pi*i/7; stone((.30*sin(a),.60+U(-.04,.04),.27*cos(a)), (.27,.42,.12), (0,a,0), .035)   # muñequera de losas
for i in range(7): a = 2*pi*(i+.5)/7; stone((.31*sin(a),.93+U(-.05,.05),.28*cos(a)), (.24,.26,.10), (0,a,0), .03)
pieces('meteoro', P, 28, .16, 1.7)
core = MB(); core.add(place(fuse(fist(), .05, 3, tris=700, factor=.5), scale=(.86,.86,.78))); core.obj('nucleo').data.materials.append(MAT)

# llama en forma de cometa: casco abierto hacia atrás (v = 0 en la punta, 1 en la cola)
R_ = []
for i in range(25):
    t = i/24; r = .62*sqrt(max(0, 1-(1-min(1, t/.22))**2))*(1-.72*sstep(.25, 1, t)); R_.append([V((r*sin(a)*(1+.10*sin(3*a+t*7)), -.62+3.2*t**1.35, r*cos(a)*(1+.10*cos(4*a-t*6)))) for a in [2*pi*j/28 for j in range(28)]])
m = MB(); m.add(grid(R_, True, True, False)); m.obj('llama').data.materials.append(MAT)

# ---------------------------------------------------------------- cráter: losas levantadas en tres anillos, con un hueco hacia el atacante
P = []
for R0, n, sz, tilt in ((1.75, 13, .52, .55), (2.75, 17, .72, .80), (4.05, 20, .60, 1.0)):
    for i in range(n):
        a = 2*pi*(i+U(-.3,.3))/n; r = R0*U(.90,1.12); d = V((sin(a), -cos(a), 0)); gap = abs(math.atan2(d.x, -d.y))
        if gap < .62: continue
        k = sz*U(.65,1.35)*(1.25 if gap > 2 else 1); bm = rock((.50*k, .26*k, 1.15*k), 18, 1.25); c = d*r+V((0,0,.05))
        M = Matrix.Translation(c) @ Matrix.Rotation(math.atan2(d.y, d.x)-pi/2, 4, 'Z') @ Matrix.Rotation(-tilt*U(.75,1.2), 4, 'X') @ Matrix.Rotation(U(-.3,.3), 4, 'Y'); bmesh.ops.transform(bm, matrix=M, verts=bm.verts[:]); P.append((*bm_piece(bm, 0), c, random.random()))
pieces('crater', P, 24, .7)
pieces('roca', [(*bm_piece(rock((.5,.42,.40), 20), 0), V((0,0,0)), .5)], 8)

# ---------------------------------------------------------------- suelo rocoso del Puño Solar (24 x 24 m, liso en el centro, facetado)
N = 58; vs = []; fs = []
for i in range(N+1):
    for k in range(N+1):
        x, y = -12+24*i/N+U(-.12,.12), -12+24*k/N+U(-.12,.12); q = V((x*.55, y*.9, 0)); h = abs(noise.fractal(q, .9, 2.1, 4))*.95; vs.append(V((x, y, -.02-.30*h+.22*sstep(1.4, 7, sqrt(x*x+y*y))*h*2)))
for i in range(N):
    for k in range(N): a = i*(N+1)+k; fs += [[a, a+N+1, a+N+2], [a, a+N+2, a+1]]
pieces('suelo', [(vs, fs, [0]*len(fs), V((0,0,0)), .5)], 20, .6, 1.8)

# ---------------------------------------------------------------- hongo: columnas abullonadas que crecen (altura 1, base en z = 0)
def dome(seed, squash):
    random.seed(seed); G = [ell((0,0,.42),(.40,.40,.56),24,16)]
    for i in range(26):
        z = U(.05,.92); a = i*2.4; r = .40*sqrt(max(.04, 1-((z-.40)/.60)**2)) if z > .40 else .40+.05*(1-z); s = U(.09,.17); G.append(ell((r*sin(a)*.92, r*cos(a)*.92, z), (s*1.1, s*1.1, s*squash), 10, 8))
    return fuse(G, .026, 3, tris=2600, factor=.5)
for n, s in (('hongo', 5), ('hongo2', 9)):
    m = MB(); m.add(dome(s, 1.)); m.obj(n, ao=ao_bake(m, 24, .3, strength=1.4)).data.materials.append(MAT)
random.seed(3)

# ---------------------------------------------------------------- animaciones (canales en esqueleto.py)
from esqueleto import *
# salida: agachado como un velocista, puño encendido atrás
SA = dict(P=(-.10,0,-.36), hp=(.50,0,-.35), sp=(.20,0,-.10), ch=(.18,0,-.25), hd=(-.72,0,.55), HL=(.46,.20,.42), EL=(-.5,.9,-.2), HR=(-.46,-.42,1.02), ER=(-.6,-.6,.9), FL=(.26,.05,0,.05,0), FR=(-.62,-.05,0,-.25,1.0))
clip('salida', 1.5, {.42: SA, 1.5: {**SA, 'P': (-.17,0,-.40), 'HR': (-.52,-.40,1.10)}}, fx=shiver(.012, 58, .4), ends='start')
# salto: vuela arqueado con el brazo cargado por encima de la cabeza y lo descarga hacia abajo
UP = dict(P=(0,0,.10), hp=(-.10,0,-.40), sp=(-.16,0,-.18), ch=(-.24,0,-.48), hd=(.10,0,.85), HR=(-.34,-.40,1.78), ER=(-1,-.6,.5), HL=(.58,.22,1.46), EL=(-.1,1,-.3), FL=(.34,.02,.52,0,.6), FR=(-.48,-.04,.38,0,1.2))
DN = {**UP, 'P': (.12,0,.05), 'hp': (.62,0,.20), 'sp': (.18,0,.16), 'ch': (.16,0,.46), 'hd': (-.70,0,-.60), 'HR': (.96,.02,1.10), 'ER': (-.2,-.7,-.6), 'HL': (-.10,.56,1.20), 'EL': (-1,.6,.2), 'FL': (-.42,.04,.46,0,1.1), 'FR': (-.70,-.04,.48,0,1.3)}
clip('salto', 1.4, {0: {**UP, 'P': (0,0,-.05), 'hp': (.35,0,-.2), 'HR': (-.30,-.45,1.10), 'FL': (.30,.02,.30,0,.2)}, .40: UP, .85: {**UP, 'HR': (-.40,-.38,1.80), 'ch': (-.28,0,-.55)}, 1.08: DN, 1.4: DN}, ends=False)
# aterrizaje a tres apoyos: puño en tierra, pausa, y se levanta mirando al frente
TP = dict(P=(.05,0,-.47), hp=(.62,0,-.25), sp=(.26,0,-.05), ch=(.20,0,.22), hd=(-.10,0,.05), HR=(.44,-.14,.20), ER=(-.3,-1,.2), HL=(-.42,.55,1.02), EL=(-.6,.6,.8), FL=(.34,.16,0,.35,0), FR=(-.46,-.10,0,-.15,1.15))
clip('aterriza', 2.0, {0: {**TP, 'P': (0,0,-.30)}, .10: {**TP, 'P': (.05,0,-.51)}, .22: TP, .85: {**TP, 'hd': (-.62,0,.05)}, 1.05: {**TP, 'hd': (-.66,0,.05)}, 1.65: dict(P=(0,0,-.10), hp=(.05,0,-.2), ch=(-.06,0,.1), hd=(-.06,0,.10), HR=(.20,-.30,.98), HL=(.05,.42,.98), FL=(.22,.08,0,.2,0), FR=(-.22,-.08,0,-.4,0)), 2.0: BASE}, ends=False)
# protagonista: retrocede cubriéndose ante lo que viene, y cuerpo levantado y abierto en el instante del impacto
clip('retrocede', 1.3, {.22: dict(FR=(-.34,-.12,.10,-.55,.1), P=(-.05,0,-.05)), .42: dict(FR=(-.52,-.14,0,-.55,0), P=(-.17,0,-.14), ch=(-.16,0,.18), sp=(-.08,0,.05), hd=(-.30,0,.12), HL=(.36,.15,1.56), HR=(.30,-.18,1.48)), .80: dict(P=(-.20,0,-.17), HL=(.33,.12,1.64), HR=(.29,-.15,1.56), hd=(-.36,.04,.10)), 1.3: dict(P=(-.20,0,-.18), ch=(-.18,0,.18), sp=(-.08,0,.05), hd=(-.40,.04,.10), HL=(.31,.12,1.66), HR=(.28,-.15,1.58), FR=(-.52,-.14,0,-.55,0))}, HERO, fx=shiver(.010, 47, .4), ends='start')
PT = dict(P=(-.20,0,.24), hp=(-.18,0,0), sp=(-.22,0,0), ch=(-.32,0,.05), hd=(-.75,.05,.05), HL=(.22,.60,1.50), HR=(.20,-.62,1.46), EL=(-.6,.8,.3), ER=(-.6,-.8,.3), FL=(.34,.16,.26,.2,.5), FR=(.06,-.18,.18,-.2,.8))
clip('reventado', 1.2, {0: {**PT, 'P': (-.08,0,.02), 'ch': (.35,0,0), 'sp': (.2,0,0), 'hd': (.2,0,0), 'HL': (.52,.24,1.12), 'HR': (.50,-.26,1.10), 'FL': (.16,.10,0,.1,.2), 'FR': (-.16,-.10,0,-.4,.4)}, .16: PT, 1.2: {**PT, 'P': (-.26,0,.34), 'hd': (-.85,.05,.05)}}, HERO, ends=False)
# Puño Solar: zancada de perfil, puño cargado muy atrás temblando, golpe con todo el cuerpo y plantado final
ZA = dict(P=(.10,0,-.22), hp=(.34,0,-.10), sp=(.14,0,-.05), ch=(.12,0,.10), hd=(-.30,0,.05), HL=(-.34,.34,1.02), EL=(-1,.4,.1), HR=(.50,-.18,1.14), ER=(-.4,-.8,-.7), FL=(.46,.03,0,.05,0), FR=(-.66,-.03,0,-.10,1.0))
clip('zancada', 1.0, {0: ZA, 1.0: {**ZA, 'P': (.16,0,-.24), 'HR': (.55,-.18,1.18)}}, ends=False)
CS = dict(P=(-.12,-.02,-.24), hp=(.16,0,-.55), sp=(.10,0,-.22), ch=(.12,0,-.62), hd=(-.16,0,1.22), HR=(-.46,-.34,1.24), ER=(-.7,-.6,.5), HL=(.46,.26,1.34), EL=(-.1,1,-.5), FL=(.36,.05,0,.08,0), FR=(-.42,-.06,0,-.80,.1))
clip('cargasol', 1.6, {0: CS, 1.6: {**CS, 'P': (-.18,-.02,-.29), 'HR': (-.52,-.34,1.28), 'ch': (.12,0,-.72), 'hd': (-.16,0,1.34)}}, fx=shiver(.010, 64), ends=False)
GS = dict(P=(.48,.02,-.26), hp=(.26,0,.38), sp=(.14,0,.24), ch=(.16,0,.55), hd=(-.30,0,-.95), HR=(1.22,.02,1.36), ER=(-.2,-.9,-.5), HL=(-.36,.48,1.12), EL=(-1,.5,.1), FL=(.66,.03,0,.08,0), FR=(-.46,-.05,0,.05,1.05))
clip('golpesol', 1.4, {0: {**CS, 'P': (-.18,-.02,-.29), 'HR': (-.52,-.34,1.28)}, .16: {**CS, 'P': (-.05,-.02,-.28), 'HR': (-.34,-.40,1.22), 'hp': (.18,0,-.25), 'FL': (.55,.03,.07,.08,-.2)}, .34: GS, 1.4: {**GS, 'P': (.52,.02,-.28), 'HR': (1.27,.02,1.36)}}, ends=False)
PL = dict(P=(0,0,-.05), hp=(.02,0,0), sp=(-.02,0,0), ch=(-.06,0,.05), hd=(-.05,0,0), HL=(.02,.36,.86), HR=(.08,-.36,.86), EL=(-.5,1,-.3), ER=(-.5,-1,-.3), FL=(.08,.12,0,.25,0), FR=(-.08,-.12,0,-.25,0))
clip('plantado', 1.2, {}, {**BASE, **PL}, True, fx=breathe(1.2, 1))

print('TRIS', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'}); print('CLIPS', CLIPS)
export(OUT, True); print('OK', os.path.getsize(OUT))
