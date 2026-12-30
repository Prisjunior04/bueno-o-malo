"""Luchador de bloques: malla, esqueleto, piezas de la desintegración, puños y animaciones.
Uso: python blender/luchador.py salida.glb      Z arriba, frente = -Y, izquierda del personaje = +X."""
import sys, os, json; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
OUT = os.path.abspath(sys.argv[-1]) if sys.argv[-1].endswith('.glb') else '/tmp/luchador.glb'
SKIN, TOP, TRIM, SHORTS, BOOT, SOLE, GLOVE, HAIR, INNER, ACC, ACC2, GOLD = range(12)
random.seed(7); reset()

# ---------------------------------------------------------------- modelado
def loft(secs, e=.5, rc=.05, n=20, k=4):
    """sección superelíptica a lo largo de Z con extremos redondeados. secs: (z, medio ancho, medio fondo, dx, dy)"""
    secs = [tuple(s) + (0,) * (5 - len(s)) for s in secs]; R = []
    def rg(z, a, b, ox, oy): return ring((ox, oy, z), max(a, .001), max(b, .001), n, e)
    z, a, b, ox, oy = secs[0]
    for i in range(k): t = pi/2*i/k; R.append(rg(z + rc*(1-cos(t)), a - rc*(1-sin(t)), b - rc*(1-sin(t)), ox, oy))
    m = [(z + rc, a, b, ox, oy)] + secs[1:-1]; z, a, b, ox, oy = secs[-1]; m.append((z - rc, a, b, ox, oy))
    for s in m: R.append(rg(*s))
    for i in range(k-1, -1, -1): t = pi/2*i/k; R.append(rg(z - rc*(1-cos(t)), a - rc*(1-sin(t)), b - rc*(1-sin(t)), ox, oy))
    return grid(R)
def cone(p, d, r, L, n=8, e=1.):
    p, d = V(p), V(d).normalized(); return tube([p, p+d*L*.35, p+d*L*.7, p+d*L], [r, r*.86, r*.5, .003], n, e)

PARTS = []                               # (hueso, geometría, región)
def part(b, g, r): PARTS.append((b, g, r))
SH, EL, WR, HP, KN, AN = V((.375,0,1.36)), V((.375,0,1.06)), V((.375,0,.79)), V((.135,0,.80)), V((.135,0,.45)), V((.135,0,.10))
part('hips', loft([(.70,.235,.150),(.80,.255,.160),(.93,.235,.148)], .5, .05), SHORTS)
part('hips', loft([(.885,.246,.158),(.945,.246,.158)], .5, .02), TRIM)
part('spine', loft([(.90,.215,.132),(1.00,.222,.138),(1.12,.245,.145)], .55, .04), TOP)
part('chest', loft([(1.05,.225,.140),(1.18,.275,.165,0,-.006),(1.33,.310,.170),(1.44,.250,.140)], .5, .06), TOP)
part('chest', loft([(1.40,.095,.090),(1.52,.095,.090)], .8, .02, 14, 2), SKIN)
part('head', loft([(1.475,.165,.160),(1.56,.215,.205),(1.72,.225,.215),(1.86,.218,.210),(1.925,.180,.175)], .62, .055, 28), SKIN)
for s, S in ((1, '.L'), (-1, '.R')):
    m = lambda p: V((p.x*s, p.y, p.z))
    a, e, w, h, k, f = map(m, (SH, EL, WR, HP, KN, AN))
    part('upperarm'+S, ell(a, (.112,.112,.112), 16, 10, 2.6), SKIN)
    part('upperarm'+S, loft([(e.z-.055,.076,.078,e.x),(e.z+.10,.090,.094,e.x),(a.z+.06,.096,.100,a.x)], .62, .05, 16), SKIN)
    part('forearm'+S, loft([(w.z-.02,.066,.068,w.x),(w.z+.13,.084,.086,w.x),(e.z+.055,.078,.080,e.x)], .62, .045, 16), SKIN)
    part('hand'+S, loft([(w.z-.045,.083,.085,w.x),(w.z+.055,.088,.090,w.x)], .7, .02, 16, 3), TRIM)
    part('hand'+S, loft([(w.z-.255,.098,.112,w.x,.004),(w.z-.17,.116,.130,w.x,-.004),(w.z-.08,.108,.120,w.x,0),(w.z-.01,.080,.086,w.x)], .72, .055, 20), GLOVE)
    part('hand'+S, cap_tube([(w.x-.03*s,-.085,w.z-.055),(w.x-.055*s,-.128,w.z-.110),(w.x-.050*s,-.128,w.z-.165)], [.040,.046,.040], 10, 1, 3), GLOVE)
    part('thigh'+S, ell(h, (.118,.128,.118), 16, 10, 2.6), SHORTS)
    part('thigh'+S, loft([(k.z-.055,.092,.098,k.x),(k.z+.10,.108,.116,k.x),(h.z+.02,.118,.130,h.x)], .6, .05, 16), SKIN)
    part('thigh'+S, loft([(k.z+.110,.128,.142,h.x),(h.z-.02,.126,.146,h.x),(h.z+.08,.112,.130,h.x)], .6, .02, 18, 3), SHORTS)
    part('thigh'+S, loft([(k.z+.104,.131,.145,h.x),(k.z+.140,.131,.145,h.x)], .6, .012, 18, 2), TRIM)
    part('shin'+S, loft([(f.z+.02,.080,.086,f.x),(f.z+.20,.096,.104,f.x),(k.z+.055,.090,.096,k.x)], .6, .045, 16), SKIN)
    part('shin'+S, loft([(f.z-.02,.092,.098,f.x),(f.z+.10,.098,.104,f.x),(f.z+.205,.106,.114,f.x)], .6, .02, 16, 3), BOOT)
    part('shin'+S, loft([(f.z+.175,.111,.119,f.x),(f.z+.222,.111,.119,f.x)], .6, .014, 16, 2), TRIM)
    part('foot'+S, loft([(.022,.100,.172,f.x,-.052),(.09,.100,.165,f.x,-.045),(.165,.082,.095,f.x,.012)], .55, .045, 20), BOOT)
    part('foot'+S, loft([(0,.106,.180,f.x,-.052),(.036,.106,.180,f.x,-.052)], .55, .014, 20, 2), SOLE)

def build(parts, name, others=()):
    mb = MB()
    for b, g, r in parts: mb.add(g, r, {b: 1})
    ob = mb.obj(name, ao=ao_bake(mb, 36, .32, others, strength=.85, gmin=.58)); ob.data.materials.append(MAT); return ob, mb
MAT = material('luchador')
body, BODY = build(PARTS, 'body')

# pelo y accesorios (todos rígidos al hueso de la cabeza, menos el cinturón)
top = lambda g=.0: loft([(1.80,.236+g,.226+g,0,.010),(1.90,.226+g,.218+g,0,.008),(1.972+g,.165,.160,0,.01)], .62, .05, 24)
back = lambda lo=1.60: loft([(lo,.205,.085,0,.150),(1.72,.236,.105,0,.128),(1.90,.225,.110,0,.11)], .6, .05, 18)
sides = [loft([(1.70,.024,.070,s*.222,.02),(1.86,.026,.10,s*.216,.0)], .7, .018, 10, 2) for s in (1,-1)]
H = {'corto': [top(), back(1.64), *sides, *[loft([(1.795,.050,.030,x,-.205),(1.90,.056,.050,x,-.175)], .7, .022, 10, 2) for x in (-.15,-.05,.05,.15)]]}
sp = [top(), back()]
for i in range(26):
    a = i*2.39996; z = 1-(i+.5)/26*.95; r = sqrt(1-z*z); d = V((r*sin(a), r*cos(a)*.95+.10, z*1.1+.18))
    if d.y < -.55 and d.z < .45: continue
    sp.append(cone(V((0,.01,1.78))+V((d.x*.155,d.y*.15,d.z*.10)), d, .085, .20+.07*(i%3), 7))
H['puntas'] = sp
H['afro'] = [fuse([ell((0,.03,1.86),(.29,.27,.22),18,12)]+[ell((.25*sin(i*2.4)*sqrt(1-(i/22)**2),.03-.23*cos(i*2.4)*sqrt(1-(i/22)**2)*(1 if cos(i*2.4)<0 else .72),1.87+.19*i/22),(.085,)*3,8,6) for i in range(22)], .024, 2, tris=900)]
H['larga'] = [top(.004), *sides, loft([(1.22,.17,.045,0,.205),(1.45,.225,.065,0,.200),(1.75,.240,.105,0,.135),(1.90,.225,.110,0,.11)], .6, .04, 18), *[loft([(1.40,.040,.050,s*.225,-.02),(1.62,.040,.075,s*.236,.0),(1.87,.03,.10,s*.21,.0)], .7, .025, 10, 2) for s in (1,-1)], loft([(1.80,.20,.03,.0,-.212),(1.90,.19,.05,0,-.18)], .7, .022, 16, 2)]
H['cresta'] = [cone((0,.22-.060*i,1.80+.012*min(i,4)),(0,.55-.13*i,1),.066,.26+.05*(i in (2,3,4)),6,.8) for i in range(7)]
H['coleta'] = [top(), back(1.70), *sides, ell((0,.17,1.95),(.075,)*3,12,8), cap_tube(bez([(0,.20,1.97),(0,.38,1.98),(0,.36,1.62)],7), [.055,.075,.085,.085,.078,.065,.05,.03], 10), cap_tube([(-.16,-.20,1.86),(0,-.225,1.875),(.17,-.19,1.82)], [.03,.045,.028], 8)]
E = {'banda': [(ACC, loft([(1.795,.238,.229,0,.004),(1.855,.236,.227,0,.004)], .62, .012, 28, 2)), (ACC, rbox((0,.245,1.825),(.075,.05,.06),.02,2)), (ACC, tube([(.02,.25,1.82),(.07,.34,1.74),(.10,.36,1.60)],[(.010,.035)]*3,8,.7)), (ACC, tube([(-.02,.25,1.82),(-.05,.35,1.70),(-.03,.39,1.55)],[(.010,.035)]*3,8,.7))],
     'casco': [(ACC, loft([(1.83,.246,.238,0,.006),(1.91,.232,.224,0,.006),(1.965,.17,.165,0,.008)], .62, .05, 24)), (ACC, loft([(1.79,.252,.244,0,.006),(1.87,.250,.242,0,.006)], .62, .03, 24, 3)), (ACC, loft([(1.58,.225,.09,0,.165),(1.84,.245,.11,0,.14)], .62, .04, 18, 3)), *[(ACC, loft([(1.52,.048,.100,s*.232,-.05),(1.68,.056,.122,s*.236,-.04),(1.86,.046,.125,s*.230,-.02)], .7, .03, 14, 3)) for s in (1,-1)], (ACC2, loft([(1.805,.10,.022,0,-.243),(1.86,.10,.022,0,-.241)], .6, .012, 16, 2)), (ACC2, loft([(1.90,.034,.232,0,.01),(1.985,.034,.17,0,.01)], .6, .02, 14, 2))],
     'gorra': [(ACC, loft([(1.80,.240,.232,0,.006),(1.90,.236,.228,0,.008),(1.985,.17,.165,0,.01)], .66, .06, 24)), (ACC2, loft([(1.795,.175,.15,0,-.285),(1.825,.185,.16,0,-.270)], .75, .012, 20, 2)), (ACC2, ell((0,.01,1.99),(.028,.028,.018),10,6))],
     'cinturon': [(ACC2, loft([(.865,.262,.172),(.965,.258,.168)], .5, .018, 24, 2)), (GOLD, extrude([(.115*cos(a)*(1+.10*cos(4*a)), .915+.085*sin(a)*(1+.10*cos(4*a))) for a in [2*pi*i/28 for i in range(28)]], .03, .008, 1)), *[(GOLD, extrude([(s*.185+.042*cos(a), .915+.046*sin(a)) for a in [2*pi*i/14 for i in range(14)]], .02, .006, 1)) for s in (1,-1)], (ACC, extrude([(p[0], .915+p[1]) for p in star_poly(5,.055,.024)], .03, .004, 1))]}
for g in E['cinturon'][1:]:
    r, (v, f, u) = g; [setattr(p, 'y', p.y - (.186 if abs(p.x) < .13 and r == GOLD else .200 if r == ACC else .166)) for p in v]
OBJ = [body]; HEAD = MB(); HEAD.add([g for b, g, r in PARTS if b == 'head'][0])
for n, gs in H.items(): OBJ.append(build([('head', g, HAIR) for g in gs], 'hair_'+n, (HEAD,))[0])
for n, gs in E.items(): OBJ.append(build([('hips' if n == 'cinturon' else 'head', g, r) for r, g in gs], 'acc_'+n, (HEAD,))[0])

# ---------------------------------------------------------------- fractura: cada parte se corta con planos en trozos cerrados
def shatter(geo, reg, n):
    bm = bmesh.new(); vs = [bm.verts.new(v) for v in geo[0]]
    for f in geo[1]:
        if len(set(f)) == len(f):
            try: bm.faces.new([vs[i] for i in f])
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces: f.material_index = reg
    size = lambda b: max((max(v.co[i] for v in b.verts)-min(v.co[i] for v in b.verts)) for i in range(3)) if b.verts else 0
    bits = [bm]
    while len(bits) < n:
        bits.sort(key=size); b = bits.pop(); c = sum((v.co for v in b.verts), V((0,0,0)))/len(b.verts)
        ext = [max(v.co[i] for v in b.verts)-min(v.co[i] for v in b.verts) for i in range(3)]; ax = V([x*x*random.uniform(.6,1.4) for x in ext]).normalized()
        no = (ax + V([random.uniform(-.45,.45) for _ in range(3)])).normalized(); out = []
        for sgn in (1, -1):
            q = b.copy(); r = bmesh.ops.bisect_plane(q, geom=q.verts[:]+q.edges[:]+q.faces[:], dist=1e-5, plane_co=c, plane_no=no*sgn, clear_inner=True)
            ed = [x for x in r['geom_cut'] if isinstance(x, bmesh.types.BMEdge)]
            for f in bmesh.ops.edgeloop_fill(q, edges=ed)['faces']: f.material_index = INNER
            if q.faces: bmesh.ops.recalc_face_normals(q, faces=q.faces[:]); out.append(q)
        b.free(); bits += out
    return bits
def fract(parts, name, count):
    me_v, me_f, uv, reg, w, cen, sharp = [], [], [], [], [], [], []
    for bone, geo, r in parts:
        for b in shatter(geo, r, count(bone, r)):
            c = sum((v.co for v in b.verts), V((0,0,0)))/len(b.verts); rnd = random.random()
            for f in b.faces:                         # vértices propios por tipo de cara: corte nítido entre piel e interior
                o = len(me_v); me_v += [v.co.copy() for v in f.verts]; me_f.append(list(range(o, len(me_v)))); reg.append(f.material_index)
                inner = f.material_index == INNER; sharp += [f.normal.copy() if inner else v.normal.copy() for v in f.verts]; w += [bone]*len(f.verts); cen += [(c, rnd)]*len(f.verts)
            b.free()
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in me_v], [], me_f); me.update()
    for p in me.polygons: p.use_smooth = True
    me.normals_split_custom_set([sharp[l.vertex_index][:] for l in me.loops])
    A, B, C = (me.uv_layers.new(name=x) for x in ('UVMap', 'UV1', 'UV2')); D = me.uv_layers.new(name='UV3')
    for p in me.polygons:
        for li in p.loop_indices:
            i = me.loops[li].vertex_index; c, rnd = cen[i]; A.data[li].uv = (0, 1); B.data[li].uv = ((reg[p.index]+.5)/16, 0)
            C.data[li].uv = (c.x, 1-c.z); D.data[li].uv = (-c.y, 1-rnd)      # centro del trozo en ejes de la web (x, z, -y)
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); ob.data.materials.append(MAT)
    for b in sorted(set(w)): ob.vertex_groups.new(name=b).add([i for i, x in enumerate(w) if x == b], 1, 'REPLACE')
    OBJ.append(ob); return ob
CNT = {'chest': 14, 'head': 12, 'spine': 6, 'hips': 6}
fract(PARTS, 'frac_body', lambda b, r: 1 if r in (TRIM, SOLE) else CNT.get(b, 3 if r in (GLOVE, SKIN) else 2))
fract([('head', g, HAIR) for g in H['puntas']], 'frac_hair', lambda b, r: 1)
fract([('head' if n != 'cinturon' else 'hips', g, r) for n in ('banda', 'cinturon') for r, g in E[n]], 'frac_acc', lambda b, r: 1)

# ---------------------------------------------------------------- puño (Puño Meteórico y ráfaga): cerrado, apuntando a -Y
def fist(detail):
    G = [ell((0,.06,0),(.40,.42,.36),20,14,3.2), cap_tube([(.0,.34,-.02),(.0,.62,-.03)],[.27,.25],16,.9)]
    for i in range(4):
        x = -.315+.21*i; k = [.93,1.03,1.,.88][i]; r = .118*k; y = -.40-.045*(i in (1,2))
        G += [cap_tube([(x,.05,.29),(x*1.02,y+.06,.27*k)],[r*.95,r],12,.85,3), cap_tube([(x*1.02,y,.22*k),(x*1.02,y-.012,-.10*k)],[r*1.03,r],12,.85,3), cap_tube([(x*1.0,y+.02,-.17*k),(x*.96,-.14,-.22)],[r*.93,r*.9],12,.85,3)]
    G += [cap_tube([(.40,.16,-.02),(.42,-.16,-.17),(.22,-.42,-.275),(.02,-.47,-.27)],[.135,.13,.115,.10],14,.9,3)]
    return fuse(G, .030 if detail else .05, 3 if detail else 2, tris=5200 if detail else 420, factor=.35)
fm = MB(); fm.add(fist(True), GLOVE); f1 = fm.obj('fist', ao=ao_bake(fm, 48, .22, strength=1.5)); f1.data.materials.append(MAT)
fl = MB(); fl.add(fist(False), GLOVE); f2 = fl.obj('fist_low', ao=ao_bake(fl, 32, .22, strength=1.4)); f2.data.materials.append(MAT)

# ---------------------------------------------------------------- esqueleto
B = {'hips': (None,(0,0,.82),(0,0,.95)), 'spine': ('hips',(0,0,.95),(0,0,1.10)), 'chest': ('spine',(0,0,1.10),(0,0,1.42)), 'head': ('chest',(0,0,1.46),(0,0,1.90))}
for s, S in ((1,'.L'),(-1,'.R')):
    m = lambda p: (p.x*s, p.y, p.z)
    B['upperarm'+S] = ('chest', m(SH), m(EL)); B['forearm'+S] = ('upperarm'+S, m(EL), m(WR)); B['hand'+S] = ('forearm'+S, m(WR), (WR.x*s,0,WR.z-.2))
    B['thigh'+S] = ('hips', m(HP), m(KN)); B['shin'+S] = ('thigh'+S, m(KN), m(AN)); B['foot'+S] = ('shin'+S, m(AN), (AN.x*s,-.2,.04))
arm = armature('rig', B)
for o in OBJ: skin(o, arm)
rig = Rig(arm, {'armL': ('upperarm.L','forearm.L','hand.L',(0,1,0)), 'armR': ('upperarm.R','forearm.R','hand.R',(0,1,0)), 'legL': ('thigh.L','shin.L','foot.L',(0,-1,0)), 'legR': ('thigh.R','shin.R','foot.R',(0,-1,0))})

# ---------------------------------------------------------------- animación
# Canales en ejes del personaje: posiciones (adelante, izquierda, arriba); giros (cabeceo +adelante, ladeo +izquierda, guiñada +izquierda)
BASE = dict(P=(0,0,-.075), hp=(.05,0,-.42), sp=(.06,0,.10), ch=(.07,0,.10), hd=(-.02,0,.22), HL=(.37,.15,1.34), HR=(.26,-.15,1.36), EL=(-.2,.45,-1), ER=(-.2,-.45,-1), FL=(.20,.02,0,.05,0), FR=(-.20,-.03,0,-.55,0))
HERO = {**BASE, 'P': (0,0,-.06), 'HL': (.34,.27,1.20), 'HR': (.26,-.29,1.22), 'FL': (.18,.09,0,.12,0), 'FR': (-.18,-.10,0,-.55,0), 'EL': (-.2,.9,-1), 'ER': (-.2,-.9,-1)}
def pose(c):
    w = lambda p: V((p[1], -p[0], p[2])); rot = {'hips': R(*c['hp']), 'spine': R(*c['sp']), 'chest': R(*c['ch']), 'head': R(*c['hd'])}; k = {}
    for S, s in (('L',1),('R',-1)):
        k['arm'+S] = (w(c['H'+S]), w(c['E'+S]), None, None); f = c['F'+S]; p = f[4]
        k['leg'+S] = (V((s*AN.x+f[1], -f[0]-.10*sin(max(0,p))*.6, AN.z+f[2]+.17*sin(max(0,p))+.05*sin(max(0,-p)))), V((sin(f[3])*.9+s*.18, -cos(f[3]), 0)), (R(0,0,f[3]) @ R(p,0,0)), None)
    return dict(loc=w(c['P']), rot=rot, ik=k)
def pchip(ks, t, per=None):
    """interpolación monótona: continua y sin rebotes entre poses"""
    T = [k[0] for k in ks]; Y = [k[1] for k in ks]
    if per: T = [T[-1]-per]+T+[T[0]+per]; Y = [Y[-1]]+Y+[Y[0]]
    if t <= T[0]: return Y[0]
    if t >= T[-1]: return Y[-1]
    i = next(i for i in range(len(T)-1) if t < T[i+1]); h = [T[j+1]-T[j] for j in range(len(T)-1)]; out = []
    for c in range(len(Y[0])):
        d = [(Y[j+1][c]-Y[j][c])/h[j] for j in range(len(h))]
        def m(j):
            if j == 0 or j == len(T)-1: return 0.
            a, b = d[j-1], d[j]; return 0. if a*b <= 0 else 3*(h[j-1]+h[j])/((2*h[j]+h[j-1])/a+(h[j]+2*h[j-1])/b)
        s = (t-T[i])/h[i]; s2, s3 = s*s, s*s*s
        out.append(Y[i][c]*(2*s3-3*s2+1)+h[i]*m(i)*(s3-2*s2+s)+Y[i+1][c]*(3*s2-2*s3)+h[i]*m(i+1)*(s3-s2))
    return tuple(out)
CLIPS = {}
def clip(name, dur, keys, base=BASE, loop=False, fps=30, fx=None, ends=True):
    """keys: {t: {canal: valor}}; al principio y al final se vuelve a la pose base"""
    ch = {}
    for t in sorted(keys):
        for c, v in keys[t].items(): ch.setdefault(c, []).append((t, v))
    for c in base:
        k = ch.setdefault(c, [])
        if not loop and ends:
            if not k or k[0][0] > 0: k.insert(0, (0, base[c]))
            if ends is True and k[-1][0] < dur: k.append((dur, base[c]))
        elif not k: k.append((0, base[c]))
    def fn(u):
        t = u*dur; c = {n: (pchip(k, t, dur if loop else None) if len(k) > 1 else k[0][1]) for n, k in ch.items()}
        if fx: fx(c, t)
        return pose(c)
    CLIPS[name] = dur; rig.bake(name, fn, dur, loop, fps); return fn
add = lambda a, *b: tuple(x+y for x, y in zip(a, b))

def breathe(T, n, amp=1.):
    def f(c, t):
        a = 2*pi*t/T; s, q = sin(a*n), cos(a*n); c['P'] = add(c['P'], .010*sin(a)*amp, .022*sin(a)*amp, .016*s*amp); c['ch'] = add(c['ch'], .025*q, .02*sin(a), .04*sin(a))
        c['HL'] = add(c['HL'], .012*sin(a), .006*q, .018*s*amp); c['HR'] = add(c['HR'], -.012*sin(a), .006*q, .018*sin(a*n+.6)*amp); c['hd'] = add(c['hd'], -.02*q, .02*sin(a), -.04*sin(a))
    return f
clip('idle', 2.0, {}, HERO, True, fx=breathe(2., 3))
clip('guard', 1.2, {}, BASE, True, fx=breathe(1.2, 2))
clip('taunt', 2.2, {.35: dict(HR=(.52,-.12,1.30), ch=(-.02,0,.25), hd=(-.12,.10,.05), HL=(.05,.42,1.02)), .60: dict(HR=(.34,-.12,1.42)), .85: dict(HR=(.52,-.12,1.30)), 1.10: dict(HR=(.34,-.12,1.42)), 1.35: dict(HR=(.52,-.12,1.30), hd=(-.12,-.10,.05)), 1.65: dict(HR=(.30,-.24,1.30), HL=(.10,.40,1.05))}, HERO)

# golpes: T = instante del contacto
clip('jab', .80, {.12: dict(HL=(.27,.19,1.36), ch=(.08,0,.20), P=(-.03,0,-.09), FL=(.20,.02,.03,.05,-.1)), .27: dict(HL=(.90,.00,1.69), ch=(.16,0,-.38), hp=(.08,0,-.60), P=(.17,0,-.08), hd=(-.06,0,.62), EL=(-.2,.5,-1), FL=(.36,.02,0,.05,0), HR=(.28,-.13,1.42), FR=(-.20,-.03,0,-.6,.35)), .33: dict(HL=(.90,-.01,1.69), P=(.18,0,-.08)), .56: dict(HL=(.40,.15,1.38), P=(.06,0,-.08), FL=(.28,.02,.03,.05,0))})
clip('cross', .95, {.17: dict(HR=(.12,-.24,1.36), ch=(.05,0,-.22), P=(-.05,-.02,-.10), hd=(-.02,0,.42)), .35: dict(HR=(.94,.00,1.69), ER=(-.2,-.7,-1), hp=(.10,0,.22), sp=(.10,0,.18), ch=(.14,0,.38), hd=(-.12,0,-.52), P=(.20,.02,-.11), HL=(.22,.20,1.40), FR=(-.17,-.05,0,.10,.75), FL=(.30,.02,0,.12,0)), .42: dict(HR=(.95,.02,1.68), P=(.21,.02,-.11)), .70: dict(HR=(.34,-.16,1.40), hp=(.05,0,-.25), FR=(-.20,-.03,0,-.35,.2))})
clip('hookFace', 1.05, {.22: dict(HL=(.12,.42,1.40), ch=(.10,-.06,.55), hp=(.06,0,-.10), hd=(-.02,0,-.20), P=(-.02,.05,-.14), EL=(-.6,1,-.4)), .33: dict(HL=(.52,.56,1.62), EL=(-.6,1,-.1), ch=(.10,0,.15), P=(.10,.03,-.12)), .41: dict(HL=(.92,.24,1.70), EL=(-.5,1,.05), ch=(.10,.04,-.35), hp=(.08,0,-.75), hd=(-.08,0,.75), P=(.18,-.01,-.10), FL=(.32,.03,0,-.55,.6), HR=(.25,-.16,1.44)), .52: dict(HL=(.78,-.12,1.66), EL=(-.3,1,0), ch=(.10,.04,-.62), hp=(.08,0,-.85), hd=(-.08,0,.95)), .80: dict(HL=(.38,.10,1.40), EL=(-.2,.6,-.9), hp=(.05,0,-.5))})
clip('hookBody', 1.05, {.24: dict(HR=(.02,-.44,1.02), ER=(-.8,-1,-.4), ch=(.22,.0,-.45), hp=(.12,0,-.50), P=(-.02,-.04,-.24), hd=(-.22,0,.55)), .34: dict(HR=(.46,-.52,1.00), ER=(-.7,-1,-.2), P=(.10,-.02,-.27)), .42: dict(HR=(.96,-.18,1.06), ER=(-.5,-1,-.1), ch=(.24,-.05,.35), hp=(.16,0,.15), sp=(.12,0,.10), hd=(-.30,0,-.45), P=(.16,.01,-.28), HL=(.24,.17,1.24), FR=(-.17,-.05,0,0,.7), FL=(.28,.04,0,.1,0)), .55: dict(HR=(.88,.02,1.08), ch=(.22,-.05,.62), hp=(.16,0,.30), P=(.17,.02,-.27)), .82: dict(HR=(.28,-.18,1.28), hp=(.06,0,-.3), P=(.03,0,-.12))})
clip('uppercut', 1.15, {.27: dict(HR=(.12,-.20,.92), ER=(-1,-.35,-.5), ch=(.26,-.10,-.30), hp=(.14,0,-.45), P=(-.02,-.05,-.30), hd=(-.32,0,.45)), .37: dict(HR=(.50,-.08,1.12), ER=(-.8,-.2,-1), P=(.10,0,-.24)), .45: dict(HR=(.82,.00,1.50), ER=(-.2,-.2,-1), ch=(-.02,0,.35), hp=(.02,0,.12), sp=(-.02,0,.12), hd=(-.10,0,-.40), P=(.20,.02,-.03), HL=(.22,.20,1.36), FR=(-.16,-.05,0,0,.85), FL=(.30,.02,0,.1,.25)), .56: dict(HR=(.74,.03,1.98), ER=(.5,-.5,-1), ch=(-.14,0,.45), P=(.20,.02,.015), hd=(-.30,0,-.35), FL=(.30,.02,0,.1,.45)), .85: dict(HR=(.36,-.12,1.46), ER=(-.2,-.5,-1), P=(.05,0,-.10))})

# desplazamientos
def gait(name, T, S, st, lift, lean, bob, arms, crouch):
    def ft(p):
        p %= 1
        if p < st: q = p/st; return lerp(S/2, -S/2, q), 0, lerp(-.25, 0, sstep(0,.25,q))+.75*sstep(.62,1,q)
        q = (p-st)/(1-st); return lerp(-S/2, S/2, sstep(0,1,q)), lift*sin(pi*q)**.8, lerp(.75+lift*2.4,-.25,sstep(.25,1,q))
    def fx(c, t):
        p = t/T; a, b = ft(p), ft(p+.5); s = cos(2*pi*p); c['FL'] = (a[0],-.05,a[1],0,a[2]); c['FR'] = (b[0],.05,b[1],0,b[2])
        c['P'] = (0, 0, crouch+bob*cos(4*pi*(p-st/2+.25))); c['hp'] = (lean*.5,0,-.16*s); c['sp'] = (lean*.3,0,.10*s); c['ch'] = (lean*.4,0,.24*s); c['hd'] = (-lean*.9,0,-.18*s)
        x = arms; up = 1.12+.10*x; c['HL'] = (.20-.34*x*s, .25, up-.14*x*s*(1 if s>0 else .9)); c['HR'] = (.20+.34*x*s, -.25, up+.14*x*s*(1 if s<0 else .9)); c['EL'] = (-1,.35,-.6); c['ER'] = (-1,-.35,-.6)
    clip(name, T, {}, BASE, True, 30, fx); return S/(st*T)
SPEED = {'walk': gait('walk', .72, .56, .58, .08, .06, .018, .45, -.05), 'run': gait('run', .50, .80, .36, .20, .24, .035, 1., -.09), 'sprint': gait('sprint', .333, 1.0, .28, .30, .52, .03, 1.25, -.13)}

# Puño Solar: exactamente 5 pasos cortos, con los pies clavados al suelo en cada apoyo
ST = .36; SW = .27; F = {'L': [-1.95], 'R': [-1.95]}; PLAN = [('L',-1.52),('R',-1.10),('L',-.66),('R',-.20),('L',.20)]
def five(c, t):
    pos = {'L': -1.95, 'R': -1.95}; up = {'L': 0., 'R': 0.}; pt = {'L': 0., 'R': 0.}
    for i, (s, to) in enumerate(PLAN):
        q = (t-.10-i*ST)/SW
        if q <= 0: continue
        fr = pos[s]; k = sstep(0,1,q); pos[s] = lerp(fr, to, k)
        if q < 1: up[s] = .085*sin(pi*q); pt[s] = lerp(.45, -.18, k)*sin(pi*min(1,q*1.1))
    e = sstep(1.35, 1.95, t); s = sin(2*pi*(t-.1)/(2*ST)); mid = (pos['L']+pos['R'])/2
    c['FL'] = (pos['L'], lerp(-.03,.02,e), up['L'], .05*e, pt['L']); c['FR'] = (pos['R'], lerp(.03,-.03,e), up['R'], -.55*e, pt['R'])
    c['P'] = (mid, .018*s*(1-e), -.055-.02*abs(s)); g = lambda a, b: tuple(lerp(x,y,e) for x, y in zip(a,b))
    c['hp'] = g((.04,0,-.12*s), BASE['hp']); c['sp'] = g((.03,0,.06*s), BASE['sp']); c['ch'] = g((.02,0,.16*s), BASE['ch']); c['hd'] = g((.03,0,-.10*s), BASE['hd'])
    c['HL'] = g((mid+.10-.12*s,.40,.90), BASE['HL']); c['HR'] = g((mid+.10+.12*s,-.40,.90), BASE['HR'])
clip('steps5', 2.10, {}, BASE, False, 30, five, ends=False)
def shiver(a, hz, t0=0):
    def f(c, t):
        k = a*sstep(t0, t0+.5, t); c['HR'] = add(c['HR'], k*sin(t*hz), k*cos(t*hz*1.3), k*sin(t*hz*.8+1)); c['ch'] = add(c['ch'], k*.5*sin(t*hz*1.1), 0, k*.5*cos(t*hz)); c['P'] = add(c['P'], 0, 0, k*.4*sin(t*hz*.9))
    return f
CH = dict(P=(-.12,-.04,-.27), hp=(.10,0,-.75), sp=(.08,0,-.15), ch=(.10,0,-.38), hd=(-.10,0,1.05), HR=(-.22,-.36,1.02), ER=(-1,-.5,.1), HL=(.58,.10,1.32), EL=(-.1,.8,-.7), FL=(.34,.04,0,.08,0), FR=(-.34,-.06,0,-.85,0))
clip('charge', 1.40, {.55: CH, 1.40: {**CH, 'P': (-.15,-.04,-.30), 'HR': (-.27,-.37,1.05)}}, fx=shiver(.012, 62, .4), ends='start')
LU = dict(P=(.42,.02,-.24), hp=(.18,0,.30), sp=(.10,0,.18), ch=(.14,0,.42), hd=(-.22,0,-.72), HR=(1.16,.01,1.52), ER=(-.2,-.8,-.8), HL=(.12,.38,1.16), EL=(-1,.6,-.3), FL=(.62,.03,0,.08,0), FR=(-.34,-.05,0,.05,.95))
clip('solarPunch', 1.50, {0: {**CH, 'P': (-.15,-.04,-.30), 'HR': (-.27,-.37,1.05)}, .10: dict(HR=(.10,-.34,1.20), P=(.06,0,-.28), hp=(.14,0,-.2), FL=(.52,.03,.05,.08,-.2)), .18: LU, .75: {**LU, 'P': (.44,.02,-.25)}, 1.10: dict(HR=(.40,-.15,1.38), FL=(.36,.02,.04,.05,0), P=(.12,0,-.12), hp=(.06,0,-.2), FR=(-.26,-.03,0,-.4,.3))})
AIR = dict(P=(0,0,.10), hp=(.55,0,-.30), sp=(.10,0,-.05), ch=(.0,0,-.30), hd=(-.60,0,.55), HR=(-.10,-.46,1.62), ER=(-1,-.4,.3), HL=(.62,.20,1.42), FL=(.18,-.02,.42,0,.5), FR=(-.62,.0,.34,0,1.1))
HIT = {**AIR, 'P': (.10,0,.08), 'hp': (.72,0,.25), 'ch': (.05,0,.42), 'hd': (-.72,0,-.55), 'HR': (.98,.03,1.42), 'ER': (-.2,-.7,-1), 'HL': (.05,.45,1.10), 'EL': (-1,.6,0), 'FL': (-.50,-.02,.40,0,1.0), 'FR': (-.72,.0,.42,0,1.2)}
clip('smash', 1.0, {0: AIR, .22: {**AIR, 'HR': (-.18,-.48,1.60)}, .38: HIT, 1.0: HIT}, ends=False)
clip('land', .80, {0: dict(P=(0,0,-.36), hp=(.35,0,-.1), ch=(.25,0,.1), hd=(-.35,0,0), HR=(.38,-.20,.62), HL=(-.05,.50,1.05), FL=(.30,.04,0,.1,0), FR=(-.38,-.04,0,-.2,.8)), .20: dict(P=(0,0,-.38)), .80: BASE}, ends=False)

# Ráfaga: 10 golpes distintos por ciclo de 0,8 s (12,5 por segundo)
TG = [(.00,1.70),(.06,1.62),(-.10,1.20),(.12,1.74),(.02,1.08),(-.12,1.68),(.10,1.30),(-.04,1.76),(-.08,1.12),(.08,1.55)]; BT = .80
def barrage(c, t):
    p = t/BT*10; i = int(p) % 10
    for S, s, par in (('L',1,0),('R',-1,1)):
        q = ((p-par) % 2)/2; j = int(((p-par) % 10)//2)*2+par; ext = sstep(.02,.26,q)*(1-sstep(.38,.95,q)); tg = TG[j]
        g = (.24,s*.24,1.34); h = (.90,tg[0],tg[1]); c['H'+S] = tuple(lerp(a,b,ext) for a, b in zip(g,h)); c['E'+S] = (-.6,s*1.0,-.75)
        if S == 'L': l = ext
        else: r = ext
    d = r-l; c['hp'] = (.12,0,-.10+.16*d); c['sp'] = (.10,0,.10*d); c['ch'] = (.12,0,.05+.34*d); c['hd'] = (-.22,0,.05-.55*d); c['P'] = (.10+.02*abs(d),.02*d,-.17+.012*sin(4*pi*p/2)); c['FL'] = (.32,.05,0,.05,0); c['FR'] = (-.26,-.05,0,-.45,.30)
clip('barrage', BT, {}, BASE, True, 60, barrage)

# reacciones del protagonista
clip('hitJab', .60, {.07: dict(hd=(-.50,0,.10), ch=(-.10,0,.05), P=(-.07,0,-.06)), .26: dict(hd=(.10,0,.25), P=(-.03,0,-.07))}, HERO)
clip('hitCross', .75, {.08: dict(hd=(-.62,.10,.55), ch=(-.22,.05,.32), sp=(-.08,0,.12), P=(-.15,.03,-.07), HL=(.22,.40,1.12), HR=(.12,-.42,1.16), FR=(-.26,-.10,0,-.55,0)), .32: dict(hd=(.12,0,.10), ch=(.10,0,.05), P=(-.08,0,-.10))}, HERO)
clip('hitHook', .90, {.09: dict(hd=(-.10,-.50,-.75), ch=(-.02,-.24,-.40), sp=(0,-.12,-.10), P=(-.05,-.12,-.09), HL=(.30,.24,1.05), HR=(.10,-.50,1.10)), .36: dict(hd=(.12,-.15,-.10), ch=(.12,-.10,-.10), P=(-.04,-.09,-.12)), .58: dict(hd=(-.02,.08,.30))}, HERO)
clip('hitBody', .95, {.09: dict(ch=(.42,0,.10), sp=(.30,0,0), hd=(.25,0,.10), P=(-.20,.02,-.14), hp=(-.05,0,-.3), HL=(.36,.20,.98), HR=(.32,-.22,1.00)), .40: dict(ch=(.36,0,.10), sp=(.25,0,0), hd=(-.12,0,.10), P=(-.13,0,-.17), HL=(.28,.22,1.00), HR=(.26,-.22,1.0))}, HERO)
clip('hitUpper', 1.10, {.09: dict(hd=(-.85,0,.10), ch=(-.38,0,0), sp=(-.22,0,0), P=(-.14,0,.02), HL=(.10,.52,1.12), HR=(.04,-.54,1.14), FL=(.18,.09,0,.12,.45), FR=(-.18,-.10,0,-.5,.6)), .24: dict(P=(-.20,0,.05), FL=(.10,.09,.05,.12,.5), FR=(-.26,-.10,.04,-.5,.6)), .50: dict(hd=(.20,0,.10), ch=(.24,0,0), sp=(.12,0,0), P=(-.10,0,-.20), FL=(.14,.09,0,.12,0), FR=(-.24,-.10,0,-.5,0), HL=(.38,.32,1.0), HR=(.32,-.34,1.0))}, HERO)
def shaken(c, t):
    a = 2*pi*t/BT; q = lambda k, f=0: sin(a*k+f); c['hd'] = (-.34+.22*q(5), .22*q(4,1), .20+.34*q(6,2)); c['ch'] = (-.16+.12*q(5,.6), .10*q(3), .16*q(5,1)); c['sp'] = (-.08+.06*q(4), .05*q(3,2), 0)
    c['P'] = (-.16+.03*q(5), .035*q(3), -.09+.02*q(4)); c['HL'] = (.16+.06*q(5), .50+.05*q(4), 1.10+.08*q(6)); c['HR'] = (.10+.06*q(4,2), -.52+.05*q(5), 1.12+.08*q(5,1)); c['FL'] = (.14,.09,0,.12,0); c['FR'] = (-.30,-.10,0,-.55,.2)
clip('shaken', BT, {}, HERO, True, 60, shaken)
clip('brace', .9, {.30: dict(P=(0,0,-.16), ch=(.16,0,.1), hd=(-.10,0,.2), HL=(.38,.13,1.40), HR=(.36,-.13,1.42)), .9: dict(P=(0,0,-.17), ch=(.16,0,.1), hd=(-.10,0,.2), HL=(.38,.13,1.40), HR=(.36,-.13,1.42))}, HERO, ends='start')
clip('power', 1.5, {.35: dict(P=(0,0,-.20), hp=(.1,0,0), ch=(.36,0,0), sp=(.15,0,0), hd=(.15,0,0), HL=(.30,.10,1.02), HR=(.30,-.10,1.02), FL=(.02,.12,0,.35,0), FR=(-.02,-.12,0,-.35,0)), .62: dict(P=(0,0,-.05), hp=(-.02,0,0), ch=(-.24,0,0), sp=(-.10,0,0), hd=(-.28,0,0), HL=(.05,.58,1.10), HR=(.05,-.58,1.10), EL=(-.6,.5,-1), ER=(-.6,-.5,-1)), 1.05: dict(P=(0,0,-.05), ch=(-.24,0,0), hd=(-.30,0,0), HL=(.05,.58,1.12), HR=(.05,-.58,1.12), FL=(.02,.12,0,.35,0), FR=(-.02,-.12,0,-.35,0))}, HERO, fx=lambda c, t: c.update(hd=add(c['hd'], .03*sin(t*70)*(.6 < t < 1.05), 0, 0)))
clip('cheer', 1.1, {.18: dict(P=(0,0,-.16), hp=(.1,0,0), HR=(.20,-.25,1.05), HL=(.15,.32,1.05), hd=(0,0,0)), .42: dict(P=(0,0,.02), hp=(0,0,.12), ch=(-.12,0,.15), hd=(-.28,0,-.05), HR=(.16,-.30,1.98), ER=(.1,-1,-.2), HL=(.10,.38,1.02), FL=(.05,.03,.0,.1,.3), FR=(-.05,-.03,0,-.2,.3)), .80: dict(P=(0,0,-.03), HR=(.16,-.30,1.95), ER=(.1,-1,-.2), hd=(-.25,0,-.05), ch=(-.10,0,.15), hp=(0,0,.12), FL=(.05,.03,0,.1,0), FR=(-.05,-.03,0,-.2,0))})

print('PASO', json.dumps(SPEED)); print('CLIPS', json.dumps(CLIPS)); print('TRIS', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})
export(OUT, True); print('OK', os.path.getsize(OUT))
