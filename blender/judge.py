"""Juez robot «Don Veredicto»: peluca de rulos, toga coral, cara-pantalla y medidor en el pecho -> judge.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/models/judge.glb')
reset(); random.seed(2)
NAMES = ['enamel','robe','brass','dark','wig','white','bulb','face','gauge','mint']
ENAMEL, ROBE, BRASS, DARK, WIG, WHITE, BULB, FACE, GAUGE, MINT = range(10)
M = [material('j_'+n) for n in NAMES]
SH, EL, WR = V((1.36,0,4.18)), V((2.25,-.12,3.22)), V((3.10,-.32,2.40)); HD = (WR-EL).normalized()
mir = lambda v: V((-v[0], v[1], v[2]))
HC = V((0,-.05,6.15))
B = {'base': (None,(0,0,1.2),(0,0,1.9)), 'torso': ('base',(0,0,2.2),(0,0,3.6)), 'neck': ('torso',(0,0,4.65),(0,0,5.0)), 'head': ('neck',(0,0,5.05),(0,0,6.2)), 'needle': ('torso',(0,-1.33,3.72),(0,-1.33,4.05)),
     'antL': ('head',(.55,.1,7.15),(.7,.1,7.6)), 'antR': ('head',(-.55,.1,7.15),(-.7,.1,7.6))}
for s, f in (('L', lambda v: V(v)), ('R', mir)):
    B['uparm.'+s] = ('torso', f(SH), f(EL)); B['foarm.'+s] = ('uparm.'+s, f(EL), f(WR)); B['hand.'+s] = ('foarm.'+s, f(WR), f(WR+HD*.4)); B['fingers.'+s] = ('hand.'+s, f(WR+HD*.42), f(WR+HD*.8))
arm = armature('jrig', B); m = MB(); T, H = {'torso': 1}, {'head': 1}
# --- toga con pliegues
rows = []; n = 72
for i in range(26):
    t = i/25; z = lerp(1.0, 4.62, t); r = lerp(1.42, 1.18, sstep(0,.55,t)) if t < .62 else lerp(1.18+.0, .46, sstep(.62,1.05,t)**1.0); r = {True: r}[True]
    if .45 < t < .85: r += .13*sin(pi*(t-.45)/.4)
    am = .055*(1-sstep(.45,.85,t))
    rows.append([V(((r+am*cos(a*14)+am*.4*cos(a*9+1))*sin(a), -(r*.90+am*cos(a*14)+am*.4*cos(a*9+1))*cos(a), z)) for a in [2*pi*j/n for j in range(n)]])
m.add(grid(rows, us=6, vs=4), ROBE, lambda v: {'torso': sstep(1.6,2.6,v.z), 'base': 1-sstep(1.6,2.6,v.z)})
def surf(x, z):
    i = min(25, max(0, round((z-1.0)/(3.62)*25))); best = min(rows[i], key=lambda p: abs(p.x-x)+(5 if p.y > 0 else 0)); return best.y
for s in (1,-1):      # solapas doradas
    P = [(s*x, surf(s*x,z)-.05, z) for x, z in ((.20,1.3),(.24,1.9),(.34,2.5),(.50,3.1),(.66,3.6),(.74,4.0),(.62,4.36))]
    m.add(cap_tube(bez(P,18), [.075]*19, 12), BRASS, T)
    P2 = [(p[0]+s*.17, surf(p[0]+s*.17,p[2])-.03, p[2]) for p in P]; m.add(cap_tube(bez(P2,18), [.028]*19, 8), BRASS, T)
m.add(ell((0,-.0,3.95),(1.28,.98,.62),36,16,2.5), ROBE, T)
m.add(torus((0,.02,4.50),.62,.12,40,12,R(-pi/2+.12)), BRASS, T)
m.add(torus((0,.05,4.62),.55,.13,40,12,R(-pi/2+.12)), WHITE, T)
# --- medidor bueno/malo
g0 = V((0,-1.05,3.72))
m.add(place(lathe([(.02,-.05),(.60,-.05),(.66,0),(.66,.10),(.60,.16),(.52,.17),(.50,.12),(.02,.12)], 48), g0+V((0,-.02,0)), (pi/2,0,0)), BRASS, T)
gd = place(lathe([(.001,0),(.505,.0)], 48, cap0=False, cap1=False), g0+V((0,-.165,0)), (pi/2,0,0)); gd = (gd[0], gd[1], [[((gd[0][i].x)/1.01+.5, (gd[0][i].z-3.72)/1.01+.5) for i in f] for f in gd[1]]); m.add(gd, GAUGE, T)
m.add(cap_tube([(0,-1.30,3.62),(0,-1.30,3.80),(0,-1.30,4.10)], [.045,.036,.012], 10), DARK, {'needle': 1}); m.add(ell((0,-1.30,3.72),(.085,.06,.085),16,10), BRASS, {'needle': 1})
# --- chorrera (jabot)
for k in range(3):
    z = 4.42-.17*k; w = .26+.05*k; rr = []
    for i in range(7):
        t = i/6; rr.append([V((lerp(.06,w,t)*sin(a), -.93-.05*k-.10*t+.045*t*cos(a*9)-.05*cos(a), z-lerp(-.02,.20,t)*(1.0)+.06*cos(a)*t*0)) for a in [2*pi*j/54 for j in range(54)]])
    m.add(grid(rr, cap1=True), WHITE, T)
m.add(ell((0,-1.03,4.50),(.13,.09,.11),18,10,2.4), BRASS, T)
# --- cuello de fuelle
for k in range(4): m.add(torus((0,0,4.70+.11*k), .40, .075, 32, 10, R(-pi/2)), DARK, {'neck': 1})
# --- cabeza
m.add(ell(HC,(1.32,1.02,.98),48,30,3.4), ENAMEL, H)
fr = []; nn = 56
def face_ring(sx, sz, y, p=4.2):
    o = []
    for j in range(nn):
        a = 2*pi*j/nn; c, s = cos(a), sin(a); k = (abs(c)**p+abs(s)**p)**(-1/p); x, z = sx*k*s, sz*k*c; o.append(HC+V((x, y+.16*(x/1.1)**2, z-.03)))
    return o
m.add(grid([face_ring(1.13,.80,-.93),face_ring(1.15,.82,-1.06),face_ring(1.09,.76,-1.12),face_ring(1.00,.67,-1.10),face_ring(.98,.65,-1.02)], cap0=False, cap1=False), BRASS, H)
sr = [[HC+(p-HC)*1+V((0,0,0)) for p in face_ring(1.0*q,.67*q,-1.03-.07*(1-q*q))] for q in (1,.85,.68,.5,.3,.1)]
fg = grid(sr, cap0=False); fg = (fg[0], fg[1], [[((fg[0][i].x)/2.0+.5, (fg[0][i].z-HC.z+.03)/1.34+.5) for i in f] for f in fg[1]]); m.add(fg, FACE, H)
for s in (1,-1):      # orejas-dial y remaches
    m.add(place(lathe([(.02,0),(.42,0),(.46,.05),(.46,.16),(.38,.24),(.30,.25),(.02,.25)], 36), (s*1.24,-.05,6.05), (0,s*pi/2,0)), MINT, H)
    m.add(place(lathe([(.02,.2),(.24,.2),(.26,.26),(.20,.38),(.02,.42)], 28), (s*1.24,-.05,6.05), (0,s*pi/2,0)), BULB, H)
    m.add(torus((s*1.42,-.05,6.05), .40, .045, 32, 8, R(0,0,pi/2)), BRASS, H)
    for z_ in (5.42,): m.add(ell((s*.98,-.86,z_),(.055,.05,.055),10,8), BRASS, H)
# mentón con rejilla-bocina
for k in range(3): m.add(cap_tube([(-.32+.05*k,-.93+.02*k,5.31-.075*k),(.32-.05*k,-.93+.02*k,5.31-.075*k)], .025, 8), DARK, H)
# bigote de latón
for s in (1,-1): pass
# --- peluca: casquete + rulos
wg = [ell(HC+V((0,.10,.62)),(1.36,1.02,.56),40,18,2.6)]
for i in range(9): x = -1.12+2.24*i/8; wg.append(cap_tube(bez([(x*.55,.80,6.75),(x*.8,.1,7.42-.12*abs(x)),(x*1.02,-.94+.10*x*x,6.98-.10*x*x)],10), [.155]*11, 10))
wig = fuse(wg, .055, 3, tris=5200); m.add(wig, WIG, H)
def curl_roll(c, r, L, s):
    """rulo: cilindro con espiral en las caras"""
    out = []; pts = [V(c)+V((0,y,0)) for y in (L/2,-L/2)]
    prof = [(.02,-L/2-.03),(r*.25,-L/2-.02),(r*.40,-L/2+.03),(r*.55,-L/2-.03),(r*.80,-L/2-.03),(r,-L/2+.05),(r*1.04,0),(r,L/2-.05),(r*.8,L/2+.03),(.02,L/2+.02)]
    return place(lathe(prof, 28), c, (pi/2,0,0))
for s in (1,-1):
    for (x,y,z,r) in ((1.42,-.42,6.72,.27),(1.60,-.40,6.36,.25),(1.42,.30,6.70,.29),(1.62,.34,6.30,.28),(1.66,.32,5.80,.27),(1.60,.30,5.32,.25),(1.70,-.36,5.62,.0)):
        if r: m.add(curl_roll((s*x,y,z), r, .62, s), WIG, H)
    for k in range(3): pass
    a = 'antL' if s > 0 else 'antR'; m.add(cap_tube(bez([(s*.55,.1,7.0),(s*.58,.08,7.45),(s*.80,.02,7.72)],8), .035, 8), BRASS, {a: 1}); m.add(ell((s*.82,.02,7.84),(.15,.15,.15),18,12), BULB, {a: 1}); m.add(torus((s*.55,.1,7.13),.09,.035,18,8,R(-pi/2)), DARK, H)
# birrete dorado con estrella entre los rulos
m.add(place(extrude(star_poly(5,.30,.155,rnd=.4),.07,.04,3),(0,-.98,6.98),(-.18,0,0)), BRASS, H)
# --- brazos
for s, f in (('L', lambda v: V(v)), ('R', mir)):
    def wa(v, s=s):
        q = V((abs(v.x),v.y,v.z)); L1, L2 = (EL-SH).length, (WR-EL).length; t = (q-SH).dot((EL-SH).normalized()); u = (q-EL).dot(HD)
        e = sstep(L1-.28,L1+.28,t); h = sstep(L2-.10,L2+.06,u); i = sstep(-.35,.10,t); return {'torso': 1-i, 'uparm.'+s: i*(1-e), 'foarm.'+s: i*e*(1-h), 'hand.'+s: i*e*h}
    m.add(ell(f(SH+V((-.05,0,.08))),(.52,.50,.46),26,16,2.4), ROBE, {'torso': .5, 'uparm.'+s: .5})
    m.add(torus(f(SH+V((.02,0,.02))),.50,.05,32,8,R(0,(-1 if s=='L' else 1)*.75+0,0)@R(0,0,pi/2)), BRASS, {'torso': .5, 'uparm.'+s: .5})
    path = [SH.lerp(EL,i/8) for i in range(8)]+[EL.lerp(WR,i/8) for i in range(6)]
    rr = [.36,.37,.37,.36,.355,.36,.37,.38,.40,.43,.46,.50,.54,.57]; pp = [f(p) for p in path]
    m.add(tube(pp+[pp[-1],pp[-1].lerp(pp[-3],.6)], rr+[.52,.34], 26), ROBE, wa); m.add(torus(pp[-1], .565, .05, 32, 8, V((0,1,0)).rotation_difference(f(HD))), BRASS, wa)
    fp = [EL.lerp(WR,.35+.60*i/20) for i in range(21)]; m.add(tube([f(p) for p in fp], [.20 if i % 2 else .245 for i in range(21)], 18), DARK, wa)
    m.add(tube([f(EL.lerp(WR,.90)),f(EL.lerp(WR,.92)),f(WR),f(WR+HD*.05)], [.25,.30,.30,.24], 24), BRASS, wa)
    side = HD.cross(V((0,-1,0))).normalized(); fw = side.cross(HD).normalized(); fw = fw if fw.y < 0 else -fw; P = lambda a,b,c: f(WR+HD*a+fw*b+side*c)
    rot = V((0,0,-1)).rotation_difference(f(HD)); m.add(ell(P(.24,0,0),(.19,.31,.30),24,14,2.6,rot), ENAMEL, {'hand.'+s: 1})
    for i, b in enumerate((-.20,0,.20)):
        m.add(cap_tube([P(.40,b,0),P(.56,b*1.12,.01),P(.72,b*1.18,.04)], [.105,.108,.095], 14), ENAMEL, {'fingers.'+s: 1}); m.add(torus(P(.44,b*1.04,0), .10, .022, 18, 6, V((0,1,0)).rotation_difference(f(HD))), BRASS, {'fingers.'+s: 1})
    m.add(cap_tube([P(.10,.24,0),P(.24,.42,.02),P(.42,.46,.05)], [.10,.108,.09], 14), ENAMEL, {'hand.'+s: 1})
ob = m.obj('judge', M, ao=ao_bake(m, 32, .7), sharp=50, color_ao=True); skin(ob, arm)

# --- animaciones
rig = Rig(arm, {'armL': ('uparm.L','foarm.L','hand.L',(.5,.6,-.2)), 'armR': ('uparm.R','foarm.R','hand.R',(-.5,.6,-.2))}); t2 = 2*pi
def hands(l, r, pl=(1,.55,-.5), pr=None, ql=None, qr=None):
    pr = pr or pl; mr = lambda q: None if q is None else Quaternion((q.w,q.x,-q.y,-q.z)); return {'armL': (V(l),V(pl),ql,None), 'armR': (V((-r[0],r[1],r[2])),V((-pr[0],pr[1],pr[2])),mr(qr),None)}
REST = V((1.55,-1.38,3.02)); down = R(0,-.55,0)@R(.0,0,-.5); FLAT = R(-1.0,-.35,-.25)
def cu(rot, l, r=None): rot['fingers.L'] = R(-l*.2,l,0); rot['fingers.R'] = R(-(l if r is None else r)*.2,-(l if r is None else r),0); return rot
def idle(t):
    s, c = sin(t2*t), cos(t2*t); b = sin(2*t2*t)
    return dict(rot=cu(dict(base=R(0,.012*s), torso=R(.02+.012*b,.02*s,.03*s), neck=R(0,-.02*s), head=R(.05+.02*b,.05*s,.10*sin(t2*t+.7)), antL=R(.05*b,.08*b), antR=R(.05*b,-.08*b)), .35), ik=hands(REST+V((0,0,.02*b)), REST+V((0,0,.02*b)), ql=FLAT, qr=FLAT))
def think(t):
    s = sin(t2*t); q = sin(t2*3*t); d = max(0, sin(t2*4*t))
    return dict(rot=cu(dict(base=R(0,.02*s), torso=R(.06,.05*s,-.06), neck=R(.03,.03*s), head=R(.10+.03*s,-.14+.04*s,.16*s), antL=R(0,.25*q), antR=R(0,-.25*q)), .9, .2), ik=hands(V((.62,-1.32,4.72+.05*q)), REST+V((-.1,0,.02+.07*d)), (1,.1,-.9), (1,.55,-.5), R(-2.3,-.2,.5), FLAT))
def slam(side):
    def fn(t):
        up, hit = sstep(0,.40,t), sstep(.50,.60,t); sh = sin((t-.6)*60)*math.exp(-(t-.6)*16)*(t > .6); rec = sstep(.82,1,t)*0
        a = REST.lerp(V((1.95,-.95,5.75)), up); a = a.lerp(V((1.18,-1.62,3.14)), hit); o = REST.lerp(V((1.9,-.9,3.4)), up*(1-.6*hit)); lean = -.10*up*(1-hit)+.16*hit
        q = FLAT.slerp(R(-2.4,-.2,0), up).slerp(R(-1.05,-.1,-.15), hit)
        l, r, ql, qr = (a,o,q,FLAT) if side > 0 else (o,a,FLAT,q)
        return dict(rot=cu(dict(torso=R(lean+.02*sh,-side*.05*up,side*(.14*up*(1-hit)-.12*hit)), neck=R(-.05*up), head=R(-.10*up*(1-hit)+.16*hit+.03*sh,side*.08*hit,-side*.10*hit), antL=R(.3*sh,.5*sh), antR=R(.3*sh,-.5*sh)), .1), ik=hands(l,r,(1,.4,-.4),None,ql,qr))
    return fn
def cheer(t):
    s = sin(t2*t); b = abs(s); 
    return dict(rot=cu(dict(base=R(0,.05*s), torso=R(-.06,.06*s,.05*s), neck=R(-.03,.03*s), head=R(-.10+.05*b,.14*s), antL=R(0,.4*s), antR=R(0,.4*s)), -.05), ik=hands(V((2.35+.12*s,-.75,5.35+.28*b)), V((2.35-.12*s,-.75,5.35+.28*b)), (1,.4,-.7), None, R(-2.9,0,.2+.2*s), R(-2.9,0,.2-.2*s)))
def laugh(t):
    q = sin(t2*4*t); s = sin(t2*t)
    return dict(rot=cu(dict(base=R(.0), torso=R(.06+.035*q,.02*s), neck=R(-.05+.03*q), head=R(-.10+.06*q,.10*s), antL=R(.2*q,.2*q), antR=R(.2*q,-.2*q)), .4), ik=hands(V((1.02,-1.45,3.32+.05*q)), REST+V((-.05,.02,.05+.05*max(0,q))), (1,.3,-.4), (1,.55,-.5), R(-1.4,-.1,.7), FLAT))
rig.bake('idle', idle, 4.0); rig.bake('think', think, 2.8); rig.bake('slam_bad', slam(1), 1.5, False); rig.bake('slam_good', slam(-1), 1.5, False); rig.bake('cheer', cheer, 1.2); rig.bake('laugh', laugh, 1.6)
print('TRIS', sum(len(f)-2 for f in m.f)); export(OUT, True); print('OK', os.path.getsize(OUT))
