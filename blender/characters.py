"""Personajes: cuerpo con esqueleto (3 atuendos), peinados, accesorios y animaciones -> characters.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/models/characters.glb')
reset(); random.seed(4)
SKIN, TOP, TRIM, BOT, SHOE, SOLE, EYE, HAIR, INNER, ACC, ACC2, METAL, BROW = range(13)

# ------------------------------------------------ esqueleto
S = 1  # +X = izquierda del personaje
AH, AE, AW, AT = V((.205,.0,1.045)), V((.355,.01,.875)), V((.49,-.005,.715)), V((.55,-.01,.645))
LH, LK, LF = V((.105,0,.60)), V((.112,-.012,.335)), V((.115,.01,.085))
def mir(v): return V((-v[0], v[1], v[2]))
B = {'root': (None, (0,0,0), (0,.2,0)), 'hips': ('root', (0,0,.62), (0,0,.74)), 'spine': ('hips', (0,0,.74), (0,0,.90)),
     'chest': ('spine', (0,0,.90), (0,0,1.09)), 'neck': ('chest', (0,.0,1.09), (0,0,1.17)), 'head': ('neck', (0,0,1.17), (0,0,1.5))}
for s, f in (('L', lambda v: V(v)), ('R', mir)):
    B['uparm.'+s] = ('chest', f(AH), f(AE)); B['foarm.'+s] = ('uparm.'+s, f(AE), f(AW)); B['hand.'+s] = ('foarm.'+s, f(AW), f(AT))
    d = (AT-AW).normalized(); B['fingers.'+s] = ('hand.'+s, f(AW+d*.075), f(AW+d*.15))
    B['thigh.'+s] = ('hips', f(LH), f(LK)); B['shin.'+s] = ('thigh.'+s, f(LK), f(LF)); B['foot.'+s] = ('shin.'+s, f(LF), f(V((.115,-.12,.04))))
    B['brow.'+s] = ('head', f(V((.135,-.33,1.70))), f(V((.135,-.33,1.76))))
arm = armature('rig', B)

# ------------------------------------------------ cabeza
HC = V((0,0,1.50))
def head_s(d):
    """punto de superficie de la cabeza en la dirección d"""
    d = V(d).normalized(); a = .375*(1 + .05*sstep(.1,-.5,d.z) - .05*sstep(.2,1,d.z)); b = .335; c = .345 if d.z > 0 else .325
    p = 2.55; k = (abs(d.x/a)**p + abs(d.y/b)**p + abs(d.z/c)**p)**(-1/p); return HC + d*k
EC, ER = V((.138,-.292,1.525)), (.098,.062,.118)
def dirs(nu, nv):
    return [[V((sin(pi*(i+.02)/(nv+.04))*sin(2*pi*j/nu), -sin(pi*(i+.02)/(nv+.04))*cos(2*pi*j/nu), -cos(pi*(i+.02)/(nv+.04)))) for j in range(nu)] for i in range(nv+1)]
def add_head(m):
    w = {'head': 1}
    m.add(grid([[head_s(d) for d in r] for r in dirs(40, 26)]), SKIN, w)
    for s in (1, -1):
        c = V((EC.x*s, EC.y, EC.z)); g = ell(c, ER, 22, 14, 2.15)
        uvs = [[((g[0][i].x-c.x)/ER[0]*.5+.5, (g[0][i].z-c.z)/ER[2]*.5+.5) for i in f] for f in g[1]]
        m.add((g[0], g[1], uvs), EYE, w)
        rot = R(0, 0, s*.35)
        m.add(ell((s*.372, .015, 1.475), (.04,.075,.088), 14, 10, 2.2, rot), SKIN, w)
        m.add(ell((s*.396, -.004, 1.475), (.024,.045,.056), 10, 8, 2, rot), INNER, w)
        br = bez([(s*.062,-.338,1.672), (s*.145,-.356,1.708), (s*.222,-.296,1.670)], 8)
        m.add(cap_tube(br, [.010+.009*sin(pi*(i+1.2)/10) for i in range(9)], 8, k=2), BROW, {'brow.'+('L' if s > 0 else 'R'): 1})
    m.add(ell((0,-.352,1.437), (.042,.036,.032), 14, 10), INNER, w)

# ------------------------------------------------ pesos
def w_torso(v):
    z = v.z; a = sstep(.68,.80,z); b = sstep(.84,.98,z); c = sstep(1.08,1.15,z)
    w = {'hips': 1-a, 'spine': a*(1-b), 'chest': b*(1-c), 'neck': c}
    k = sstep(.13,.24,abs(v.x))*sstep(.93,1.04,z)*.45; n = 'uparm.'+('L' if v.x > 0 else 'R')
    return {**{q: x*(1-k) for q, x in w.items()}, n: k}
def proj(v, a, b): return (v-a).dot((b-a).normalized())
def w_arm(s):
    def f(v):
        q = V((abs(v.x), v.y, v.z)); L1 = (AE-AH).length; L2 = (AW-AE).length
        t = proj(q, AH, AE); e = sstep(L1-.05, L1+.05, t); h = sstep(L2-.03, L2+.02, proj(q, AE, AW)); i = sstep(-.06, .03, t)
        return {'chest': (1-i), 'uparm.'+s: i*(1-e), 'foarm.'+s: i*e*(1-h), 'hand.'+s: i*e*h}
    return f
def w_leg(s):
    def f(v):
        z = v.z; h = sstep(.53,.65,z); k = sstep(LK.z-.055, LK.z+.055, z); a = sstep(.07,.12,z)
        return {'hips': h, 'thigh.'+s: (1-h)*k, 'shin.'+s: (1-h)*(1-k)*a, 'foot.'+s: (1-h)*(1-k)*(1-a)}
    return f

def seg(a, b, n): return [V(a).lerp(V(b), i/n) for i in range(n+1)]
def arm_pts(n1=6, n2=7): return seg(AH - (AE-AH)*.25, AE, n1)[:-1] + seg(AE, AW, n2)
def add_limb(m, s, pts, rad, region, wf, **kw):
    f = (lambda v: V(v)) if s == 'L' else mir
    m.add(tube([f(p) for p in pts], rad, 14, **kw), region, wf(s))

def add_hand(m, s):
    f = (lambda v: V(v)) if s == 'L' else mir
    d = (AT-AW).normalized(); fw = V((0,-1,0)); side = d.cross(fw).normalized()    # palma mira al cuerpo
    p = lambda a, b, c: f(AW + d*a + fw*b + side*c); w = {'hand.'+s: 1}; wf = {'fingers.'+s: 1}
    rot = V((0,0,-1)).rotation_difference(f(d))
    m.add(ell(p(.045,0,0), (.036,.058,.062), 14, 10, 2.3, rot), SKIN, w)
    for i, b in enumerate((-.041,-.0137,.0137,.041)):
        L = (.062,.075,.078,.066)[i]
        m.add(cap_tube([p(.07,b*.9,0), p(.07+L*.5,b*1.05,.004), p(.07+L,b*1.1,.012)], [.0185,.019,.0165], 8, k=2), SKIN, wf)
    m.add(cap_tube([p(.02,.045,0), p(.045,.078,.004), p(.082,.092,.01)], [.02,.021,.017], 8, k=2), SKIN, w)

def shoe_ring(k, z, hw, y0, y1, n=22):
    out = []
    for j in range(n):
        a = 2*pi*j/n; x = spow(sin(a), .85); y = spow(cos(a), .85); w = hw*(1+.10*max(0,y))
        out.append(V((k + w*x, (y0+y1)/2 - (y1-y0)/2*-1*-y if False else (y0+y1)/2 - (y1-y0)/2*y, z)))
    return out
def add_shoe(m, s):
    x = LF.x*(1 if s == 'L' else -1); w = {'foot.'+s: 1}
    m.add(grid([shoe_ring(x,z,hw,.115-i,-.195+i) [::1] for z,hw,i in ((0,.070,.012),(.008,.080,.0),(.034,.082,-.002),(.044,.076,.006))]), SOLE, w)
    P = [(.040,.074,.10,-.182),(.060,.075,.104,-.180),(.085,.071,.102,-.160),(.105,.066,.100,-.115),(.122,.062,.098,-.070),(.140,.062,.096,-.055),(.150,.055,.088,-.047)]
    m.add(grid([shoe_ring(x,z,hw,b,f) for z,hw,b,f in P]), SHOE, w)
    m.add(ell((x,-.158,.05), (.066,.045,.034), 14, 8, 2.3), SOLE, w)
    for i, (y, z) in enumerate(((-.123,.098),(-.095,.113),(-.068,.129))):
        m.add(cap_tube([(x-.034,y+.006,z-.004),(x,y-.004,z+.006),(x+.034,y+.006,z-.004)], .0085, 6, k=2), SOLE, w)

def torso(rows, n=28, e=.92): return [ring((0, cy, z), rx, ry, n, e) for z, rx, ry, cy in rows]

def body(kind):
    m = MB(); add_head(m)
    m.add(tube(seg((0,0,1.06),(0,0,1.22),3), .078, 14), SKIN, {'neck': 1})
    for s in 'LR': add_hand(m, s); add_shoe(m, s)
    ap = arm_pts(); n = len(ap)
    if kind == 'tee':       # camiseta + pantalón corto + calcetines
        m.add(grid(torso([(.70,.160,.128,0),(.685,.198,.160,0),(.70,.205,.166,0),(.80,.197,.160,-.004),(.90,.194,.154,-.002),(1.0,.196,.142,0),(1.05,.180,.128,0),(1.09,.140,.112,0),(1.115,.095,.095,0),(1.12,.075,.08,0)]), vs=1), TOP, w_torso)
        m.add(torus((0,0,1.118), .083, .017, 24, 8, R(-pi/2)), TRIM, {'chest': .6, 'neck': .4})
        m.add(grid(torso([(.50,.10,.10,0),(.53,.165,.135,0),(.60,.192,.152,0),(.72,.188,.150,0)])), BOT, w_torso)
        for s in 'LR':
            add_limb(m, s, ap, [.05]*n, SKIN, w_arm)
            sl = seg(AH-(AE-AH)*.35, AH+(AE-AH)*.80, 6)
            add_limb(m, s, sl+[sl[-1], sl[-1]-(AE-AH)*.12], [.07,.086,.088,.087,.088,.090,.092,.090,.07], TOP, w_arm)
            add_limb(m, s, [sl[-1]-(AE-AH)*.05, sl[-1]+(AE-AH)*.05], .0945, TRIM, w_arm)
            lp = seg(LH, LK, 6)[:-1]+seg(LK, LF+V((0,0,.02)), 6)
            add_limb(m, s, lp, [.062]*6+[.060,.060,.059,.058,.057,.056,.055], SKIN, w_leg)
            sp = seg(LH+V((-.005,0,.03)), LK+V((0,.0,.035)), 6)
            add_limb(m, s, sp+[sp[-1], sp[-1]+V((0,0,.03))], [.093,.100,.101,.101,.102,.103,.105,.103,.07], BOT, w_leg)
            k0 = LF.lerp(LK, .62); add_limb(m, s, seg(k0, LF, 4), [.066,.067,.066,.065,.066], TRIM, w_leg)
            f = 1 if s == 'L' else -1; m.add(torus((k0.x*f,k0.y,k0.z), .062, .011, 18, 6, R(-pi/2)), TRIM, w_leg(s))
    if kind == 'hoodie':    # sudadera con capucha + pantalón largo
        m.add(grid(torso([(.64,.165,.135,0),(.628,.196,.160,0),(.645,.206,.168,0),(.685,.204,.166,0),(.70,.219,.180,0),(.78,.224,.184,-.004),(.90,.215,.172,-.004),(1.0,.212,.158,0),(1.05,.194,.142,0),(1.09,.150,.122,0),(1.12,.10,.10,0),(1.125,.075,.08,0)])), TOP, w_torso)
        m.add(grid(torso([(.632,.200,.163,0),(.64,.2095,.171,0),(.685,.2085,.170,0),(.695,.200,.165,0)]), cap0=False, cap1=False), TRIM, w_torso)
        # bolsillo canguro
        pk = rbox((0,-.176,.775), (.235,.035,.115), .016, 2, R(.0)); m.add(pk, TOP, w_torso)
        for s in (1,-1): m.add(cap_tube([(s*.112,-.199,.735),(s*.088,-.199,.825)], .008, 6, k=2), TRIM, w_torso)
        # capucha recogida
        hd = [(.150*sin(a), -.01+.125*cos(a)*1.0, 1.125+.055*max(0,cos(a))) for a in [2*pi*i/22 for i in range(22)]]
        ho = fuse([tube(hd+hd[:2], [(.048+.030*max(0,cos(2*pi*i/22)), .040+.02*max(0,cos(2*pi*i/22))) for i in range(24)], 12), ell((0,.150,1.09),(.125,.060,.085),16,10,2.2)], .016, 6, .45)
        m.add(ho, TOP, {'chest': .75, 'neck': .25})
        for s in (1,-1):
            m.add(cap_tube([(s*.045,-.135,1.10),(s*.052,-.168,1.03),(s*.055,-.178,.955)], .0075, 6, k=2), SOLE, w_torso); m.add(cap_tube([(s*.055,-.178,.955),(s*.056,-.180,.93)], .0105, 6, k=2), METAL, w_torso)
        m.add(grid(torso([(.48,.10,.10,0),(.51,.165,.135,0),(.58,.192,.152,0),(.68,.188,.150,0)])), BOT, w_torso)
        for s in 'LR':
            q = ap[:-1]+[AW-(AW-AE)*.06]
            add_limb(m, s, q, [.075,.088,.090,.087,.083,.080]+[.080,.079,.078,.078,.080,.080,.072,.06][:n-6], TOP, w_arm)
            add_limb(m, s, seg(AW-(AW-AE)*.24, AW+(AW-AE)*.02, 3), [.060,.063,.063,.058], TRIM, w_arm)
            lp = seg(LH+V((-.005,0,.02)), LK, 6)[:-1]+seg(LK, LF+V((0,0,.05)), 6)
            add_limb(m, s, lp, [.090,.096,.095,.092,.089,.087,.086,.086,.085,.085,.086,.088,.088], BOT, w_leg)
            add_limb(m, s, seg(LF+V((0,0,.085)), LF+V((0,0,.035)), 2), [.092,.095,.092], BOT, w_leg)
    if kind == 'dress':     # vestido acampanado + leggings
        m.add(grid(torso([(.76,.150,.126,0),(.80,.158,.130,0),(.86,.164,.134,-.002),(.94,.176,.142,-.006),(1.0,.184,.136,-.002),(1.05,.172,.124,0),(1.09,.130,.108,0),(1.115,.092,.092,0),(1.12,.075,.08,0)])), TOP, w_torso)
        def w_sk(v):
            k = sstep(.74,.46,v.z)*.55; l = sstep(-.12,.12,v.x); return {'hips': 1-k, 'thigh.L': k*l, 'thigh.R': k*(1-l)}
        rows = []; nn = 44
        for i in range(12):
            t = i/11; z = lerp(.80,.455,t); r = .150+.150*t**.8; am = .020*t; ro = []
            for j in range(nn):
                a = 2*pi*j/nn; q = 1+am/r*cos(a*11); ro.append(V((r*q*sin(a), -r*.88*q*cos(a), z)))
            rows.append(ro)
        rows += [[V((p.x*.97,p.y*.97,p.z+.004)) for p in rows[-1]], [V((p.x*.7,p.y*.7,.60)) for p in rows[-1]]]
        m.add(grid(rows), BOT, w_sk)
        hem = [V((p.x*1.012,p.y*1.012,p.z+.006)) for p in rows[11]]; m.add(tube(hem+hem[:1], .011, 6, cap0=False, cap1=False), TRIM, w_sk)
        m.add(grid(torso([(.775,.150,.126,0),(.782,.166,.140,0),(.822,.170,.142,0),(.83,.155,.128,0)]), cap0=False, cap1=False), TRIM, w_torso)
        # cuello redondo tipo muñeca
        for s in (1,-1): m.add(ell((s*.066,-.088,1.088),(.066,.026,.040),14,8,2.2,R(.55,s*.35,s*.35)), SOLE, {'chest': 1})
        for i in range(3): m.add(ell((0,-.150+.004*i,1.02-.062*i),(.013,.010,.013),10,6), METAL, w_torso)
        for s in 'LR':
            add_limb(m, s, ap, [.047]*n, SKIN, w_arm)
            sl = seg(AH-(AE-AH)*.35, AH+(AE-AH)*.72, 7); add_limb(m, s, sl, [.065,.085,.103,.112,.112,.103,.080,.058], TOP, w_arm)
            add_limb(m, s, [sl[-1]-(AE-AH)*.06, sl[-1]+(AE-AH)*.04], .064, TRIM, w_arm)
            lp = seg(LH, LK, 6)[:-1]+seg(LK, LF+V((0,0,.02)), 6); add_limb(m, s, lp, .062, INNER if False else TRIM, w_leg)
        m.add(ell((0,0,.60),(.150,.125,.09),18,10,2.2), TRIM, w_torso)
    ob = m.obj('body_'+kind, [mat], ao=ao_bake(m, 36, .22, strength=.95), sharp=None); skin(ob, arm); return m
mat = material('char', (1,1,1), .6)
bodies = {k: body(k) for k in ('tee','hoodie','dress')}

# ------------------------------------------------ peinados (arcilla fusionada) y accesorios
def on(az, el, off=0.):
    """punto sobre la cabeza: az 0=frente, +=izquierda; el elevación"""
    d = V((sin(az)*cos(el), -cos(az)*cos(el), sin(el))); p = head_s(d); return p + d*off
def capmesh(hair, th=.035, nu=36, nv=14):
    """casco de pelo: hair(az)-> elevación mínima"""
    o, i_ = [], []
    for j in range(nu):
        a = 2*pi*j/nu - pi; e0 = hair(a)
        o.append([on(a, lerp(e0, pi/2-.01, k/nv), th*(.35+.65*sstep(0,.18,k/nv))) for k in range(nv+1)]); i_.append([on(a, lerp(e0, pi/2-.01, k/nv), -.03) for k in range(nv+1)])
    rows = [[i_[j][k] for j in range(nu)] for k in range(nv,-1,-1)] + [[o[j][k] for j in range(nu)] for k in range(nv+1)]
    return grid(rows)
def lock(p, r, e=1): return cap_tube(bez(p, 9), [r*max(.16, sin(pi*(.28+.72*i/9))**.8) for i in range(10)], 10, e, k=3)
def tress(a0, e0, a1, e1, L, r, off=.03, lift=.08):
    A, C = on(a0,e0,off), on(a1,e1,off+L); M = on((a0+a1)/2,(e0+e1)/2,off+lift); return lock([A,M,C], r)
H = {}
hl = lambda f, s, b: (lambda a: lerp(f, lerp(s, b, sstep(1.5, 2.6, abs(a))), sstep(.75, 1.45, abs(a))))
def rnd(a, b): return random.uniform(a, b)
g = [capmesh(hl(.78,.05,-.55))]                                           # despeinado con mechones
for i in range(9): a = -1.05+2.1*i/8; g.append(tress(a*.7, 1.25, a+.18, .60+.10*(i%2), .02, .070))
for i in range(12): a = 2*pi*i/12; g.append(tress(a, 1.05, a+.3, .82+rnd(-.1,.1), .10, .072, .03, .07))
for i in range(9): a = 1.5+(2*pi-3)*i/8; g.append(tress(a, .3, a+.1, -.42, .035, .072))
g.append(lock([on(.2,1.3,.02), on(.1,1.5,.16), on(-.5,1.2,.20)], .055)); H['mechones'] = g
g = [capmesh(hl(.70,-.55,-.75), .05)]                                      # melena bob con flequillo
for i in range(8): a = -.95+1.9*i/7; g.append(tress(a*.55, 1.3, a, .50, .0, .075, .035, .07))
for i in range(15): a = 1.15+(2*pi-2.3)*i/14; g.append(lock([on(a,.7,.03), on(a,-.1,.085), on(a,-.72,.095), on(a,-.95,.045)], .088))
H['bob'] = g
g = [capmesh(hl(.66,.0,-.6), .06)]                                         # afro de rizos
for i in range(95):
    z = 1-1.45*(i+.5)/95; a = i*2.399; el = math.asin(z); az = (a+pi)%(2*pi)-pi
    if el < hl(.72,.05,-.6)(az): continue
    g.append(ell(on(az, el, .075+rnd(-.01,.02)), (rnd(.068,.085),)*3, 10, 7))
H['afro'] = g
g = [capmesh(hl(.72,.02,-.35), .035)]                                      # coleta alta con flequillo ladeado
for i in range(7): g.append(tress(-.55+.1*i, 1.25, -.95+.28*i, .62+.03*i, .0, .072, .03, .08))
for i in range(14): a = 1.0+(2*pi-2)*i/13; g.append(lock([on(a,hl(.72,.02,-.35)(a)+.05,.02), on(a,.6,.045), on(pi,1.05,.05)], .055))
P0 = on(pi,1.02,.05)
for i in range(7): t = 2*pi*i/7; o = V((cos(t)*.055, 0, sin(t)*.045)); g.append(lock([P0+o*.4, P0+V((0,.16,.16))+o, P0+V((0,.36,.0))+o*1.8, P0+V((cos(t)*.03,.30,-.34))+o*.6], .068))
H['coleta'] = g
g = [capmesh(hl(.80,.18,-.30), .020)]                                      # tupé
for r_ in range(3):
    for i in range(6): a = -.60+1.2*i/5; g.append(lock([on(a,.86+.2*r_,.01), on(a*.9,.98+.2*r_,.16-.02*r_), on(a*.6,1.36+.10*r_,.19-.03*r_), on(a*.4+pi*(r_==2),1.45,.10)], .072))
H['tupe'] = g
g = [capmesh(hl(.74,-.2,-.7), .045)]                                       # melena larga ondulada
for s in (1,-1):
    for i in range(4): g.append(tress(.06*s, 1.38, s*(.42+.24*i), .60-.18*i, .02, .078, .03, .07))
for i in range(15):
    a = 1.28+(2*pi-2.56)*i/14; q = on(a,-.55,.09); d = V((sin(a),-cos(a),0)); g.append(cap_tube(bez([on(a,.75,.03), on(a,.05,.10), q, q+d*.05+V((0,.0,-.16)), q-d*.03+V((0,.02,-.27)), q+d*.06+V((0,.02,-.33))], 14), [.055+.030*sin(pi*(.2+.75*j/14))+.008*sin(j*1.5+i) for j in range(15)], 10))
H['larga'] = g
g = [capmesh(hl(.74,.0,-.45), .035)]                                       # dos moños
for s in (1,-1):
    c = on(s*1.25,1.0,.135)
    for k in range(3): g.append(torus(c+V((s*.02*k,0,.045*k-.03)), .075-.024*k, .052, 18, 8, R(-pi/2, s*.5)))
    g.append(ell(c+V((s*.03,0,.05)), (.07,.07,.06), 12, 8))
    for i in range(5): g.append(tress(.03*s, 1.3, s*(.30+.26*i), .68-.10*i, .0, .070, .025, .07))
H['monos'] = g
g = [capmesh(hl(.86,.25,-.15), .014)]                                      # cresta
for i in range(9):
    e = .90+(pi-1.25)*i/8; az = 0 if e < pi/2 else pi; el = e if e < pi/2 else pi-e; A = on(az, el, -.01); C = on(az, el, .27-.012*abs(i-3)); T = V((0,.07,-.0))
    g.append(cap_tube(bez([A, A.lerp(C,.6), C+T], 7), [(.062*(1-.75*j/7)+.008, .085*(1-.62*j/7)) for j in range(8)] and [.078*(1-.72*j/7) for j in range(8)], 10, k=3))
H['cresta'] = g
g = [capmesh(lambda a: hl(.60,.0,-.45)(a), .012)]                           # rapado (con gorras)
for i in range(9): a = 1.55+(2*pi-3.1)*i/8; g.append(tress(a, .25, a, -.40, .012, .058, .015, .05))
H['corto'] = g
W = {'head': 1}
for n, g in H.items():
    geo = fuse(g, .0155, 3, tris={'corto':1800,'afro':4200,'larga':4200}.get(n, 3400))
    uv = [[(math.atan2(geo[0][i].x, -geo[0][i].y)/(2*pi)*1.0, geo[0][i].z) for i in f] for f in geo[1]]
    m = MB(); m.add((geo[0], geo[1], uv), HAIR); m.obj('hair_'+n, [mat], ao=ao_bake(m, 30, .16, others=[], strength=1.0, gmin=.15))

def acc(name, parts):
    m = MB()
    for g, r in parts: m.add(g, r)
    m.obj('acc_'+name, [mat], ao=ao_bake(m, 24, .15))
ex, ey, ez = EC.x, -.375, EC.z
acc('gafas', [(torus((s*ex,ey,ez), .108, .0135, 28, 8), ACC) for s in (1,-1)] + [(cap_tube([(-.034,ey,ez+.02),(0,ey-.012,ez+.034),(.034,ey,ez+.02)], .011, 8, k=2), ACC)] +
    [(cap_tube(bez([(s*.243,ey,ez+.02),(s*.40,ey+.03,ez+.03),(s*.405,-.02,ez+.04),(s*.395,.05,ez-.01)], 8), .011, 8, k=2), ACC) for s in (1,-1)])
st = star_poly(5, .150, .083, rnd=.45)
acc('estrellas', [(place(extrude(st, .02, .010, 2, holes=[[(p[0]*.70, p[1]*.70) for p in st]]), (s*ex*1.06,ey-.005,ez)), ACC) for s in (1,-1)] + [(cap_tube([(-.045,ey,ez+.02),(.045,ey,ez+.02)], .012, 8, k=2), ACC)] +
    [(cap_tube(bez([(s*.27,ey+.01,ez+.03),(s*.41,ey+.05,ez+.03),(s*.405,-.02,ez+.04),(s*.395,.05,ez-.01)], 8), .011, 8, k=2), ACC) for s in (1,-1)])
hp = [(.425*sin(a), .02, 1.50+.44*cos(a)) for a in [-pi/2+pi*i/20 for i in range(21)]]
acc('auriculares', [(tube(hp, [(.045,.020)]*21, 12, .8), ACC)] + [(place(lathe([(.02,-.05),(.085,-.05),(.105,-.03),(.105,.02),(.09,.045),(.02,.05)], 24), (s*.43,.02,1.48), (0, s*pi/2, 0)), ACC2) for s in (1,-1)] + [(ell((s*.482,.02,1.48),(.018,.055,.055),16,8), METAL) for s in (1,-1)] + [(torus((s*.395,.02,1.48), .078, .034, 24, 10, R(0,0,pi/2)), SOLE) for s in (1,-1)])
def dome(e0, off, nu=36, nv=10, sc=1.): 
    rows = [[on(2*pi*j/nu, lerp(e0, pi/2-.01, k/nv), off) for j in range(nu)] for k in range(nv+1)]; inn = [on(2*pi*j/nu, e0, off-.03) for j in range(nu)]; return grid([inn]+rows)
brim = []
for i in range(17):
    a = -1.12+2.24*i/16; q = cos(a/1.12*pi/2)**.55; P1 = on(a,.36,.045); P2 = P1+V((sin(a)*.10*q, -.25*q, -.055*q+.02*abs(sin(a)))); brim.append([P1+V((0,.04,.0)), P1.lerp(P2,.5)+V((0,0,.028)), P2+V((0,0,.008)), P2-V((0,0,.012)), P1.lerp(P2,.5)+V((0,0,.004)), P1+V((0,.04,-.022))])
acc('gorra', [(dome(.33,.050), ACC), (grid(brim), ACC2), (ell(on(0,pi/2-.01,.058),(.026,.026,.016),12,8), ACC2), (place(extrude(star_poly(5,.075,.040,rnd=.4), .02, .01), on(0,.72,.058)[:], (-.72,0,0)), SOLE)] )
rib = []
for j in range(72): a = 2*pi*j/72; rib.append([on(a, e, .052+o+.007*(j%2)) for e, o in ((.22,-.02),(.21,.012),(.30,.022),(.44,.018),(.47,-.01))])
pom = [ell(on(0,pi/2-.01,.15)+V((cos(i*2.4)*sqrt(1-(1-2*(i+.5)/40)**2), sin(i*2.4)*sqrt(1-(1-2*(i+.5)/40)**2), 1-2*(i+.5)/40))*.062, (.036,)*3, 7, 5) for i in range(40)]
acc('gorro', [(dome(.30,.050), ACC), (grid([[rib[j][k] for j in range(72)] for k in range(5)], cap0=False, cap1=False), ACC2), (fuse(pom, .014, 1, .5), SOLE)])
bw = lambda s: ell((s*.105,0,0),(.10,.045,.075),18,10,2.4, R(0, -s*.25))
c = on(.75,.98,.11); acc('lazo', [(place(bw(1), c, (0,.55,.3)), ACC), (place(bw(-1), c, (0,.55,.3)), ACC), (place(ell((0,-.012,0),(.036,.045,.040),12,8,2.4), c, (0,.55,.3)), ACC2)])
th = R(0,.22,0); cn = V((.06,0,1.80))
acc('fiesta', [(place(lathe([(.20,0),(.205,.012),(.13,.19),(.06,.35),(.012,.44)], 30), cn, (0,.22,0)), ACC)] + [(place(torus((0,0,z_), r_, .012, 26, 6, R(-pi/2)), cn, (0,.22,0)), ACC2) for z_, r_ in ((.015,.205),(.13,.156),(.24,.108))] + [(place(fuse([ell((cos(i*2.4)*.03,sin(i*2.4)*.03,.45+.02*cos(i*1.7)),(.026,)*3,7,5) for i in range(14)], .012, 1, .5), cn, (0,.22,0)), SOLE)])
prop = [(place(extrude([(0,-.022),(.06,-.045),(.17,-.04),(.20,0),(.17,.04),(.06,.045),(0,.022)], .008, .006), (0,0,1.975), (-pi/2,0,k*pi)), (ACC2, METAL)[k]) for k in (0,1)]
acc('helice', [(dome(.36,.048), ACC), (cap_tube([(0,0,1.87),(0,0,1.985)], .013, 8, k=2), METAL), (ell((0,0,1.99),(.024,.024,.02),10,8), SOLE)] + prop)
sc = [(.128*sin(a), .0-.118*cos(a), 1.11) for a in [2*pi*i/24 for i in range(25)]]
m = MB(); m.add(fuse([tube(sc, .046, 10), cap_tube(bez([(.07,-.12,1.10),(.10,-.20,1.03),(.085,-.205,.90)],8), .045, 10), cap_tube(bez([(.06,-.13,1.10),(.03,-.20,1.03),(.02,-.215,.94)],8), .042, 10)], .014, 3, .4), ACC); m.obj('chest_bufanda', [mat], ao=ao_bake(m, 24, .12))
m = MB(); m.add(rbox((0,.235,.90),(.27,.15,.30),.06,4), ACC); m.add(rbox((0,.325,.85),(.20,.05,.14),.024,3), ACC2); m.add(cap_tube([(-.07,.315,.99),(.07,.315,.99)], .009, 6, k=2), METAL)
for s in (1,-1): m.add(tube(bez([(s*.12,.17,1.03),(s*.135,.10,1.16),(s*.145,-.15,1.10),(s*.150,-.21,.95),(s*.165,-.10,.80),(s*.13,.16,.80)],14), [(.012,.024)]*15, 8), ACC2)
m.obj('chest_mochila', [mat], ao=ao_bake(m, 24, .12))
# corona de premio
cr = MB(); nC = 40; P = []
for z_, r_, d_ in ((0,.20,0),(0,.225,0),(.055,.232,0),(.06,.218,0),(.10,.222,0)): P.append(ring((0,0,z_), r_, r_, nC))
top = [V(((.224+.032*abs(cos(5*pi*j/nC))**2)*sin(2*pi*j/nC), -(.224+.032*abs(cos(5*pi*j/nC))**2)*cos(2*pi*j/nC), .10+.15*abs(cos(5*pi*j/nC))**1.6)) for j in range(nC)]
P.append(top); P.append([V((p.x*.93,p.y*.93,p.z-.004)) for p in top]); P.append(ring((0,0,.02), .200, .200, nC)); cr.add(grid(P, cap0=False, cap1=False), METAL)
for j in range(10):
    a = 2*pi*j/10
    if j % 2 == 0: cr.add(ell((.258*sin(a), -.258*cos(a), .268), (.030,)*3, 12, 8), METAL)
    cr.add(ell((.226*sin(a), -.226*cos(a), .030), (.021,.021,.021), 10, 6), ACC if j % 2 else ACC2)
cr.obj('crown', [mat], ao=ao_bake(cr, 24, .12))

# ------------------------------------------------ animaciones
rig = Rig(arm, {'legL': ('thigh.L','shin.L','foot.L',(0,-1,0)), 'legR': ('thigh.R','shin.R','foot.R',(0,-1,0)), 'armL': ('uparm.L','foarm.L','hand.L',(.3,1,0)), 'armR': ('uparm.R','foarm.R','hand.R',(-.3,1,0))})
t2 = 2*pi
def curl(rot, l=.35, r=None):
    r = l if r is None else r; rot['fingers.L'] = R(0, l, 0); rot['fingers.R'] = R(0, -r, 0)
def feet(l=(0,0,0), r=(0,0,0), lp=0, rp=0, w=0., ly=0, ry=0):
    """posición de tobillos relativa al reposo; lp/rp cabeceo del pie"""
    return {'legL': (V((LF.x+w+l[0], LF.y+l[1], LF.z+l[2])), V((.12,-1,0)), R(lp,0,.12+ly), None), 'legR': (V((-LF.x-w+r[0], LF.y+r[1], LF.z+r[2])), V((-.12,-1,0)), R(rp,0,-.12+ry), None)}
def hands(l, r, pl=(.45,1,-.35), pr=None, ql=None, qr=None):
    """manos (muñeca) en espacio del pecho en reposo; l en coords lado izq., r también en espejo"""
    pr = pr or pl; return {'armL': (V(l), V(pl), ql, 'chest'), 'armR': (V((-r[0],r[1],r[2])), V((-pr[0],pr[1],pr[2])), qr, 'chest')}
def bump(x, a, b, c, d): return sstep(a,b,x)*(1-sstep(c,d,x))
REST = (.335,-.03,.66)

def idle(t):
    s, c = sin(t2*t), cos(t2*t); b = sin(2*t2*t); rot = {}
    rot.update(hips=R(0,.030*s,.03*s), spine=R(.01+.012*b,-.03*s,0), chest=R(.012*b,-.025*s,-.03*s), neck=R(0,.02*s,0), head=R(-.02*b,.045*s,.05*sin(t2*t+.6))); curl(rot, .30)
    return dict(loc=V((.018*s,0,-.018+.006*b)), rot=rot, ik={**feet(w=.012), **hands((REST[0]+.012*b,REST[1]+.015*c,REST[2]+.012*b),(REST[0]+.012*b,REST[1]-.015*c,REST[2]+.012*b))})
def gait(t, S=.40, lift=.10, st=.56, arms=1., bob=.022, lean=.05):
    def ft(p):
        p %= 1
        if p < st: q = p/st; return (0, lerp(-S/2, S/2, q), .035*sstep(.72,1,q)), lerp(-.28,0,sstep(0,.18,q)) + .65*sstep(.70,1,q)
        q = (p-st)/(1-st); return (0, lerp(S/2,-S/2, sstep(0,1,q)), .035*(1-sstep(0,.35,q))+lift*sin(pi*q)), lerp(.65,-.28,sstep(.1,.85,q))
    L, lp = ft(t); Rr, rp = ft(t+.5); s = cos(t2*t); u = -cos(2*t2*(t-.03)); rot = {}
    rot.update(hips=R(lean*.5,.035*sin(t2*t),-.13*s), spine=R(lean*.5,-.02*sin(t2*t),.09*s), chest=R(lean*.4,-.02*sin(t2*t),.15*s), neck=R(-lean*.5,0,-.06*s), head=R(-lean*.8+.02*u,.03*sin(t2*t),-.05*s)); curl(rot, .55)
    sw = .19*arms
    ik = {**feet(L, Rr, lp, rp, -.012), **hands((.315,-.05+sw*s,.70+.045*max(0,-s)*arms*1.6),(.315,-.05-sw*s,.70+.045*max(0,s)*arms*1.6), (.35,1,-.2))}
    return dict(loc=V((.012*sin(t2*t),0,-.035+bob*u)), rot=rot, ik=ik)
def walk(t): return gait(t)
def happy(t):
    p = gait(t, .46, .16, .50, 1, .045, .02); s = cos(t2*t); b = abs(sin(t2*t))
    p['ik'].update(hands((.40+.03*s,-.10,1.36+.05*s),(.40-.03*s,-.10,1.36-.05*s),(1,.35,-.5))); p['rot']['head'] = R(-.12,.10*s,0); curl(p['rot'], .1); return p
def nervous(t):
    s = sin(t2*t); q = sin(t2*6*t); k = sin(t2*3*t); rot = {}
    rot.update(hips=R(.03,0,.04*s), spine=R(.07,0,0), chest=R(.10,.012*q,.04*s), neck=R(-.03,0,0), head=R(-.10,.05*s+.012*q,.10*sin(t2*t+.5))); curl(rot, .95)
    h = .012*k; ik = {**feet((-.03,0,0),(.03,0,0),ly=-.25,ry=.25), **hands((.058+h,-.262,.985+.010*q+h),(.058-h,-.262,.975+.010*q-h),(1,.12,-.65), ql=R(-1.9,0,.95), qr=R(-1.9,0,-.95))}
    ik['legL'] = (ik['legL'][0], V((-.22-.05*q,-1,0)), ik['legL'][2], None); ik['legR'] = (ik['legR'][0], V((.22-.05*q,-1,0)), ik['legR'][2], None)
    return dict(loc=V((.008*s,.01,-.045+.004*q)), rot=rot, ik=ik)
def scared(t):
    q = sin(t2*5*t); s = sin(t2*t); rot = {}
    rot.update(hips=R(-.05), spine=R(-.05), chest=R(-.10,.02*q), neck=R(-.10), head=R(-.28,.03*q,.05*s)); curl(rot, .0)
    return dict(loc=V((0,.02,-.10+.006*q)), rot=rot, ik={**feet((.05,0,0),(-.05,0,0)), **hands((.43,-.16,1.12+.012*q),(.43,-.16,1.12-.012*q),(.8,.6,-.8), ql=R(-1.7,0,.3), qr=R(-1.7,0,-.3))})
def victory(t):     # salto con puños arriba, dos variantes por ciclo
    k = (t*2) % 1; side = 1 if t < .5 else -1; air = max(0, sin(pi*(k-.28)/.44)) if .28 < k < .72 else 0; cr = bump(k,0,.14,.18,.30)+bump(k,.70,.78,.80,1); up = sstep(.12,.40,k)*(1-sstep(.72,.98,k)); rot = {}
    z = -.02-.13*cr+.34*air; tk = .13*air
    rot.update(hips=R(.10*cr-.05*air,0,.12*side*up), spine=R(.12*cr-.10*up), chest=R(.10*cr-.12*up,.05*side*up,.08*side*up), neck=R(-.05*cr), head=R(-.05-.14*up,.10*side*up,0)); curl(rot, 1.35)
    lz = .34*air; L = (.05*air, .10*air*(side>0), max(0,lz+tk*(side>0))); Q = (-.05*air, .10*air*(side<0), max(0,lz+tk*(side<0)))
    hi, lo = (.33,-.10,1.50), (.36,-.17,.93); a = V(lo).lerp(V(hi), up); b = V((.37,-.17,.90)).lerp(V((.36,-.12,1.40)), up)
    l, r = (a,b) if side > 0 else (b,a)
    return dict(loc=V((0,0,z)), rot=rot, ik={**feet(L,Q,.55*air,.55*air,.02), **hands(l, r, (1,.45,-.55))})
def dance(t):       # baile disco: caderas + brazos alternos
    b = sin(t2*4*t); s = sin(t2*2*t); h = sstep(-.5,.5,sin(t2*t)); rot = {}
    rot.update(hips=R(.02,.14*s,.14*s), spine=R(.03,-.10*s,-.05*s), chest=R(.02*b,-.10*s,-.14*s), neck=R(0,.04*s,0), head=R(-.05+.04*b,.12*s,.10*s)); curl(rot, .75)
    pt = V((.40,-.13,1.40)); dn = V((.13,-.27,.80)); hp_ = V((.30,-.13,.80))
    k = .5+.5*s; l = hp_.lerp(pt, h*k)+V((0,-.03*k*(1-h),.05*k*(1-h))); r = hp_.lerp(pt, (1-h)*(1-k))+V((0,-.03*(1-k)*h,.05*(1-k)*h))
    return dict(loc=V((.050*s,0,-.05+.020*b)), rot=rot, ik={**feet((.03,0,.045*max(0,-s)),(-.03,0,.045*max(0,s)),.35*max(0,-s),.35*max(0,s),.02), **hands(l,r,(1,.5,-.5))})
def wave(t):
    e = bump(t,0,.22,.80,1); s = sin(t2*3.0*t)*e; rot = {}
    rot.update(hips=R(0,.03*e,0), spine=R(0,-.03*e), chest=R(-.02*e,-.05*e,0), head=R(-.05*e,.12*e,0)); curl(rot, .30, lerp(.30,-.05,e))
    r = V(REST).lerp(V((.44+.06*s,-.14,1.30)), e); return dict(loc=V((0,0,-.018)), rot=rot, ik={**feet(w=.012), **hands(REST, r, (.45,1,-.35), tuple(V((.45,1,-.35)).lerp(V((1,.35,-.7)), e)))})
def dizzy(t):
    s, c = sin(t2*t), cos(t2*t); rot = {}
    rot.update(hips=R(.05*c,.06*s), spine=R(.06*c,.07*s), chest=R(.06*c,.07*s), neck=R(.05*c,.05*s), head=R(.14*c,.18*s,.08*s)); curl(rot, .15)
    return dict(loc=V((.03*s,-.02*c,-.075)), rot=rot, ik={**feet((.05,0,0),(-.05,0,0)), **hands((.44,-.10+.05*c,.80+.06*s),(.44,-.10+.05*c,.80-.06*s),(.5,1,-.3))})
def tumble(t):      # en el aire: patalea y agita los brazos
    s, c = sin(t2*t), cos(t2*t); s2 = sin(t2*2*t); rot = {}
    rot.update(hips=R(-.10), spine=R(-.05,.06*s), chest=R(-.10,.08*s), neck=R(-.05), head=R(-.10,.12*s2,0)); curl(rot, -.05)
    return dict(loc=V((0,0,0)), rot=rot, ik={'legL': (V((.20,-.12+.15*s,.24+.06*c)), V((.4,-1,0)), R(.3*s,0,.2), None), 'legR': (V((-.20,-.12-.15*s,.24-.06*c)), V((-.4,-1,0)), R(-.3*s,0,-.2), None), **hands((.44+.03*c,-.08+.10*s,1.26+.12*c),(.44-.03*c,-.08+.10*c,1.26-.12*s),(1,.7,-.3))})
SP = {}
for n, f, d, l in (('idle',idle,3.2,True),('walk',walk,.86,True),('happy',happy,.74,True),('nervous',nervous,2.4,True),('scared',scared,1.2,True),('victory',victory,1.7,True),('dance',dance,2.0,True),('wave',wave,1.7,False),('dizzy',dizzy,1.5,True),('tumble',tumble,.62,True)):
    rig.bake(n, f, d, l)
print('TRIS', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})
export(OUT, True); print('OK', os.path.getsize(OUT))
