"""Recursos del Puño Meteórico y del Puño Solar: puño de energía, llama, piedrecitas, suelo rocoso, hongo de la explosión y animaciones propias.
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

# ---------------------------------------------------------------- puño de energía: liso, con cuatro dedos bien separados (js/epic.js pinta las vetas por dedo)
G = [ell((0,.10,0),(.41,.40,.34),20,14,3.4), cap_tube([(.0,.34,-.02),(.0,1.05,-.03)],[.27,.30],16,.9)]
for i in range(4):
    x = -.318+.212*i; k = [.93,1.03,1.,.88][i]; r = .100*k; y = -.42-.045*(i in (1,2))
    G += [cap_tube([(x,.05,.27),(x,y+.05,.27*k)],[r,r*1.05],14,.85,4), cap_tube([(x,y,.24*k),(x,y-.012,-.13*k)],[r*1.05,r*1.02],14,.85,4), cap_tube([(x,y+.03,-.20*k),(x*.96,-.14,-.24)],[r*.95,r*.9],14,.85,4)]
G += [cap_tube([(.42,.16,-.05),(.44,-.14,-.22),(.24,-.38,-.34),(.02,-.44,-.34)],[.13,.13,.115,.10],14,.9,4)]
m = MB(); m.add(fuse(G, .020, 2, tris=6500, factor=.4)); m.obj('puno', ao=ao_bake(m, 32, .16, strength=1.6)).data.materials.append(MAT)

# llama en forma de cometa: casco abierto hacia atrás (v = 0 en la punta, 1 en la cola)
R_ = []
for i in range(25):
    t = i/24; r = .62*sqrt(max(0, 1-(1-min(1, t/.22))**2))*(1-.72*sstep(.25, 1, t)); R_.append([V((r*sin(a)*(1+.10*sin(3*a+t*7)), -.62+3.2*t**1.35, r*cos(a)*(1+.10*cos(4*a-t*6)))) for a in [2*pi*j/28 for j in range(28)]])
m = MB(); m.add(grid(R_, True, True, False)); m.obj('llama').data.materials.append(MAT)

# ---------------------------------------------------------------- piedrecitas del Puño Solar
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
