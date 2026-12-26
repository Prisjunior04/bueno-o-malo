"""Plató: portales, mesa, plataforma, gradas, pantallas, cartel, focos, trampolín, guante y público -> stage.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../assets/models/stage.glb')
FONT_P = sys.argv[1]
reset(); random.seed(8); FONT = bpy.data.fonts.load(FONT_P)
N = ['teal','tealdark','cream','coral','brass','dark','wood','velvet','purple','orange','pink','mint','lamp','ledgold','ledpurple','ledteal','white']
for i, n in enumerate(N): globals()[n.upper()] = i
M = [material('s_'+n) for n in N]
X = MB()                        # todo lo estático
nodes = {}                      # piezas móviles
def T(loc=(0,0,0), rz=0., s=1.): return Matrix.Translation(V(loc)) @ Matrix.Rotation(rz,4,'Z') @ Matrix.Scale(s,4)
def bulbs(xf, pts, r=.06, mb=X):
    for i, p in enumerate(pts):
        g = ell(p,(r,r,r),8,6); mb.add((g[0], g[1], [[(i/12%1, .5)]*len(f) for f in g[1]]), LAMP, xf=xf)
def arcpts(cx, cz, R_, a0, a1, n, y): return [(cx+R_*sin(lerp(a0,a1,i/n)), y, cz+R_*cos(lerp(a0,a1,i/n))) for i in range(n+1)]
def archpath(hw, h0, y, n=20, z0=0, m=6): return [(-hw,y,lerp(z0,h0,i/m)) for i in range(m)]+[(-hw*cos(pi*i/n),y,h0+hw*sin(pi*i/n)) for i in range(n+1)]+[(hw,y,lerp(h0,z0,(i+1)/m)) for i in range(m)]
def sector(cx, cy, r0, r1, z0, z1, a0, a1, n, bev=.04):
    """bloque curvo: ángulos medidos desde +Y"""
    rows = []
    for i in range(n+1):
        a = lerp(a0,a1,i/n); d = V((sin(a),cos(a),0)); c = V((cx,cy,0)); b = bev
        rows.append([c+d*r+V((0,0,z)) for r, z in ((r0+b,z0),(r1-b,z0),(r1,z0+b),(r1,z1-b),(r1-b,z1),(r0+b,z1),(r0,z1-b),(r0,z0+b))])
    return grid(rows, us=1, vs=(a1-a0)*(r0+r1)/2)

# ================= plataforma central
X.add(lathe([(2.62,0),(2.62,.10),(2.56,.14),(2.44,.14)], 72, cap0=False, cap1=False), BRASS)
X.add(lathe([(2.50,.10),(2.50,.18),(2.46,.20),(2.30,.20)], 72, cap0=False, cap1=False), LEDTEAL)
X.add(lathe([(2.36,.16),(2.36,.32),(2.31,.36),(2.12,.36)], 72, cap0=False, cap1=False), CREAM)
X.add(torus((0,0,.365), 2.12, .035, 72, 8, R(-pi/2)), BRASS)
bulbs(None, [(2.40*sin(2*pi*i/36), -2.40*cos(2*pi*i/36), .245) for i in range(36)], .045)
top = lathe([(2.11,.36),(.001,.36)], 72, cap0=False, cap1=False); tm = MB(); tm.add((top[0], top[1], [[(top[0][i].x/4.24+.5, top[0][i].y/4.24+.5) for i in f] for f in top[1]])); nodes['platform_top'] = (tm, 'platform')

# ================= portal dorado (cara a -Y en origen)
PG, PB = T((-3.25,3.4,0), .30), T((3.25,3.4,0), -.30)
def step(mb, xf, w, col, led):
    for i in range(3):
        r = w-.30*i; z = .10*i; out = [V((r*spow(sin(a),.8), -(.95-.26*i)*max(0,cos(a))*1.15 + (.55 if cos(a) < 0 else 0), 0)) for a in [2*pi*j/56 for j in range(56)]]
        mb.add(grid([[p+V((0,0,z+q)) for p in [V((o.x*k,o.y*k,0)) for o in out]] for q,k in ((0,1),(.075,1),(.10,.985))]), col, xf=xf)
        mb.add(grid([[V((o.x*1.006,o.y*1.006,z+q)) for o in out] for q in (.03,.055)], cap0=False, cap1=False), led, xf=xf)
step(X, PG, 1.85, CREAM, LEDGOLD)
for s in (1,-1):           # columnas estriadas con capitel
    prof = [(.34,.0),(.34,.12),(.29,.16),(.30,.22),(.245,.28)]; q = 1.36*s; X.add(place(lathe(prof,36),(q,0,.28)), BRASS, xf=PG)
    fl = []
    for i in range(9): z = .55+2.05*i/8; fl.append([V((q+(.215+.018*abs(cos(a*8)))*(1+.06*sin(pi*i/8))*sin(a), -(.215+.018*abs(cos(a*8)))*(1+.06*sin(pi*i/8))*cos(a), z)) for a in [2*pi*j/64 for j in range(64)]])
    X.add(grid(fl), CREAM, xf=PG); X.add(place(lathe([(.23,0),(.28,.05),(.24,.09),(.33,.24),(.35,.30),(.35,.36),(.02,.37)],36),(q,0,2.58)), BRASS, xf=PG)
    X.add(ell((q,0,3.17),(.24,.24,.24),24,16), BRASS, xf=PG); X.add(ell((q,-.02,3.17),(.10,.27,.10),12,8), LEDGOLD, xf=PG)
ap = archpath(1.10, 2.35, 0, 26, .28)
X.add(tube(ap, [(.16,.22)]*len(ap), 16, .7), CREAM, xf=PG); ap2 = archpath(.955, 2.35, -.10, 26, .28); X.add(tube(ap2, [(.05,.13)]*len(ap2), 12, .8), BRASS, xf=PG)
bulbs(PG, [(p[0]*1.0,-.235,p[2]) for p in archpath(1.10,2.35,0,14,.55,5)], .052)
for i in range(15):         # rayos de sol
    a = -1.42+2.84*i/14; L = 1.05 if i % 2 == 0 else .72; w = .15 if i % 2 == 0 else .10; r0 = 1.18
    P = [(-w*.55,0),(w*.55,0),(w,L*.62),(0,L),(-w,L*.62)]; g = extrude(P, .10, .03, 2); g = place(g, (0,0,r0)); g = place(g, (0,.12,2.35), (0,a,0)); X.add(g, BRASS if i % 2 == 0 else CORAL, xf=PG)
sz = V((0,-.12,3.72))         # sol sonriente
X.add(place(lathe([(.02,-.10),(.40,-.10),(.47,-.03),(.46,.05),(.36,.13),(.2,.17),(.02,.18)], 40), sz, (pi/2,0,0)), BRASS, xf=PG)
X.add(torus(sz+V((0,-.03,0)), .47, .045, 40, 8), CREAM, xf=PG)
for s in (1,-1):
    X.add(cap_tube(bez([sz+V((s*.27,-.165,.04)),sz+V((s*.17,-.215,.17)),sz+V((s*.07,-.195,.04))],8), .025, 8, k=2), DARK, xf=PG); X.add(ell(sz+V((s*.28,-.135,-.08)),(.075,.04,.055),12,8), CORAL, xf=PG)
X.add(cap_tube(bez([sz+V((-.19,-.17,-.10)),sz+V((0,-.215,-.30)),sz+V((.19,-.17,-.10))],10), .028, 8, k=2), DARK, xf=PG)
for s in (1,-1):            # alas y nubes
    fe = []
    for k in range(5): L = .95-.13*k; fe.append(cap_tube(bez([(s*1.55,.16,2.30-.17*k),(s*(1.75+.35*L),.20,2.75-.30*k),(s*(1.55+L*.95),.22,3.20-.46*k)],8), [.11+.05*sin(pi*i/8) for i in range(9)], 10))
    X.add(fuse(fe,.035,2,tris=1500), WHITE, xf=PG)
    cl = [ell((s*(1.45+dx),-.42+dy,.28+dz),(r,r*.9,r*.8),14,9) for dx,dy,dz,r in ((0,0,0,.26),(.26,.06,.03,.22),(-.18,-.08,-.06,.17),(.12,-.06,.16,.18),(.42,.10,-.06,.17))]; X.add(fuse(cl,.04,2,tris=900), WHITE, xf=PG)
for s, nm in ((-1,'good_doorL'),(1,'good_doorR')):     # hojas
    D = MB(); ho = []; k = 12
    for y in (0,1): ho.append([(0,.0),(.92,.0)] )
    P = [(0,0),(-s*.905,0)]+[(-s*(.905-.905*cos(a)*1.0) if False else -s*.905+ -s*0, 0) for a in ()]
    P = [(0,0),(-s*.90,0),(-s*.90,2.07+.90)]+[(-s*(.90-.90*sin(pi/2*i/k)), 2.07+.90*cos(pi/2*i/k)) for i in range(1,k+1)]
    D.add(extrude(P,.09,.02,2), CREAM)
    for z in (.45,1.25): D.add(extrude([(-s*.16,z-.26),(-s*.74,z-.26),(-s*.74,z+.28),(-s*.16,z+.28)],.13,.03,2), TEAL); D.add(place(extrude(star_poly(5,.17,.085,rnd=.3),.05,.02,2),(-s*.45,-.09,z)), BRASS)
    Q = [(-s*.16,1.72),(-s*.74,1.72),(-s*.74,2.62)]+[(-s*(.74-.58*i/8), 2.62-.58*(i/8)**1.8) for i in range(1,9)]; D.add(extrude(Q,.13,.03,2), TEAL)
    D.add(torus((-s*.78,-.12,1.05),.075,.02,20,8), BRASS); D.add(ell((-s*.78,-.09,1.13),(.05,.05,.05),10,8), BRASS)
    nodes[nm] = (D, None, PG @ T((s*.90,.02,.29)))
def glow_plane(hw, h0, z0, y):
    P = [(p[0],y,p[2]) for p in archpath(hw,h0,y,28,z0)]; c = (0,y,(z0+h0+hw)/2); v = [V(p) for p in P]+[V(c)]; n = len(P); f = [[i,(i+1)%n,n] for i in range(n)]
    return v, f, [[((v[i].x)/2.2+.5,(v[i].z-z0)/(h0+hw-z0)) for i in q] for q in f]
g = MB(); g.add(glow_plane(.98,2.35,.28,.10)); nodes['good_glow'] = (g, 'portal_good', PG)

# ================= portal malo: boca de monstruo travieso
step(X, PB, 1.85, PURPLE, LEDPURPLE)
lump = [tube(archpath(1.34,2.10,.02,24,.18), [.40+.05*sin(i*1.9) for i in range(37)], 14)]
for i in range(16):         # pelaje/púas
    a = -1.75+3.5*i/15; d = V((sin(a),0,cos(a))); c = V((0,.05,2.10))+d*1.60; lump.append(cap_tube(bez([c,c+d*.20+V((0,-.02,.02)),c+d*(.36+.10*(i%2))+V((.06*(1 if a>0 else -1),0,.05))],6), [.20,.19,.17,.14,.10,.06,.025], 9, k=2))
for s in (1,-1):
    lump += [ell((s*1.42,-.05,.30),(.52,.50,.34),18,12), ell((s*1.55,-.38,.16),(.20,.22,.15),12,8), ell((s*1.25,-.46,.16),(.19,.22,.15),12,8), ell((s*1.82,-.22,.16),(.18,.20,.14),12,8)]
    lump += [ell((s*.55,-.06,3.62),(.46,.42,.44),20,14), cap_tube(bez([(s*.12,-.40,3.72),(s*.55,-.52,4.02),(s*1.02,-.36,3.98)],8), .13, 10)]
X.add(fuse(lump,.05,3,tris=11000), PURPLE, xf=PB)
lp = archpath(1.02,2.10,-.14,26,.28); X.add(tube(lp, [(.13,.20)]*len(lp), 14), ORANGE, xf=PB)
for i in range(9):          # dientes
    a = -1.32+2.64*i/8; d = V((sin(a),0,cos(a))); c = V((0,-.16,2.10))+d*.98; L = (.30,.22)[i%2]; X.add(cap_tube(bez([c,c-d*L*.6,c-d*L],5), [.125,.13,.125,.11,.085,.055], 12, 1, k=3), WHITE, xf=PB)
for s in (1,-1): X.add(cap_tube([(s*.86,-.22,.36),(s*.84,-.22,.52),(s*.80,-.22,.66)], [.12,.10,.05], 12, k=3), WHITE, xf=PB)
for s in (1,-1):
    X.add(ell((s*.55,-.30,3.60),(.34,.26,.34),26,18), WHITE, xf=PB)
    hp = bez([(s*.98,.10,3.55),(s*1.45,.10,3.85),(s*1.62,.0,4.35),(s*1.28,-.10,4.72)],20); rr = [.235*(1-.85*(i/20)**1.2) for i in range(21)]
    for i in range(0,20,2): X.add(tube(hp[i:i+3], rr[i:i+3], 16, cap0=i==0, cap1=True), ORANGE if (i//2)%2 else CREAM, xf=PB)
    hp2 = [ell((s*(1.0+.0),-.28,3.38),(.10,.06,.08),10,8)]
    L_ = MB(); gg = ell((0,0,0),(.37,.29,.37),26,16); keep = [k for k, f in enumerate(gg[1]) if min(gg[0][i].z for i in f) > .03]; L_.add((gg[0],[gg[1][k] for k in keep],[gg[2][k] for k in keep]), PURPLE)
    L_.add(tube([(.37*cos(a),.29*sin(a),.035) for a in [2*pi*i/24 for i in range(25)]], .03, 8, cap0=False, cap1=False), ORANGE)
    nodes['bad_lid'+('L' if s > 0 else 'R')] = (L_, None, PB @ T((s*.55,-.30,3.60)))
    E_ = MB(); E_.add(place(lathe([(.17,0),(.155,.03),(.10,.05),(.01,.058)],24,cap0=False),(0,-.245,0),(pi/2,0,0)), ORANGE); E_.add(place(ell((0,0,0),(.050,.03,.115),12,8),(0,-.30,0)), DARK); E_.add(ell((-.05,-.315,.07),(.028,.02,.028),8,6), LEDGOLD)
    nodes['bad_eye'+('L' if s > 0 else 'R')] = (E_, None, PB @ T((s*.55,-.30,3.60)))
tg = MB(); rows = []          # lengua-alfombra
for i in range(25):
    t = i/24; y = lerp(.25,-2.35,t); z = .315 if t < .30 else lerp(.315,.035,sstep(.30,.78,t)); w = .62*(1-.10*t)*(1-sstep(.86,1.02,t)**2*.85); ro = []
    for j in range(20): a = 2*pi*j/20; xx = w*spow(sin(a),.6); ro.append(V((xx, y, z+.045*spow(cos(a),.7)-.035*math.exp(-(xx/.07)**2)*(cos(a)>0))))
    rows.append(ro)
tg.add(grid(rows), PINK); nodes['bad_tongue'] = (tg, None, PB)
g = MB(); g.add(glow_plane(1.0,2.10,.28,.10)); nodes['bad_glow'] = (g, 'portal_bad', PB)

# ================= mesa del juez
CX, CY, ZB = 0, 6.95, .9
A0, A1 = pi-1.15, pi+1.15
X.add(sector(CX,CY,.2,4.1,0,.45,pi-1.45,pi+1.45,48,.06), TEALDARK); X.add(sector(CX,CY,.2,4.12,.16,.24,pi-1.45,pi+1.45,48,.01), LEDTEAL); X.add(sector(CX,CY,.2,3.7,.45,.9,pi-1.35,pi+1.35,48,.06), CREAM)
X.add(sector(CX,CY,2.62,2.95,.9,3.30,A0,A1,40,.05), WOOD); X.add(sector(CX,CY,2.4,3.12,.9,1.10,A0,A1,40,.05), BRASS)
X.add(sector(CX,CY,1.55,3.20,3.30,3.46,A0-.02,A1+.02,48,.06), CREAM); X.add(sector(CX,CY,1.6,3.23,3.24,3.33,A0-.02,A1+.02,48,.03), BRASS)
for i in range(9):
    a = lerp(A0,A1,i/8); d = V((sin(a),cos(a),0)); X.add(place(lathe([(.13,1.1),(.10,1.2),(.085,1.35),(.10,2.2),(.085,2.95),(.13,3.1),(.14,3.24)],20), V((CX,CY,0))+d*2.98), BRASS)
for i in range(8):
    a = lerp(A0,A1,(i+.5)/8); X.add(sector(CX,CY,2.90,2.99,1.35,2.95,a-.095,a+.095,6,.03), TEAL)
    if i in (3,4): continue
    d = V((sin(a),cos(a),0)); X.add(place(extrude(star_poly(5,.19,.095,rnd=.3),.05,.025,2), V((CX,CY,2.15))+d*3.01, (0,0,pi-a)), BRASS)
md = V((0,CY-3.02,2.15)); X.add(place(lathe([(.02,-.05),(.62,-.05),(.68,.02),(.64,.10),(.55,.12),(.52,.08),(.02,.08)],48), md, (pi/2,0,0)), BRASS); X.add(place(lathe([(.02,0),(.53,0),(.02,.03)],40), md+V((0,-.07,0)), (pi/2,0,0)), CORAL)
X.add(place(text3d('?',FONT,1.15,.07,.02,2),md+V((0,-.13,.0))), CREAM); bulbs(None,[md+V((.60*sin(2*pi*i/16),-.13,.60*cos(2*pi*i/16))) for i in range(16)],.04)
for i in range(26): a = lerp(A0+.03,A1-.03,i/25); X.add(ell(V((CX,CY,3.38))+V((sin(a),cos(a),0))*3.21,(.045,.045,.045),8,6), LAMP)
for s, nm, c1 in ((-1,'btn_good',LEDGOLD),(1,'btn_bad',LEDPURPLE)):  # botones gigantes
    p = V((1.18*s,6.6-1.66,3.46)); X.add(place(lathe([(.50,0),(.50,.05),(.45,.11),(.40,.12),(.36,.08)],40,cap1=False),p), BRASS)
    b = MB(); b.add(lathe([(.35,0),(.36,.14),(.33,.20),(.22,.245),(.02,.26)],36), c1); nodes[nm] = (b, None, T(p))
for i in range(7):
    x = -.55+1.1*i/6; X.add(cap_tube([(x,4.62-.02*abs(i-3),3.46),(x,4.62,3.50)],.045,10,k=2), (LEDTEAL,LEDGOLD,LEDPURPLE)[i%3]); 
X.add(cap_tube([(-.35,4.95,3.46),(.35,4.95,3.46)],.05,10), DARK)

# ================= gradas y muro
GC = V((0,1.5,0)); fans = []
for lv in range(4):
    r0 = 7.0+1.0*lv; z = 3.5+.85*lv
    for s in (1,-1):
        a0, a1 = (.33 if lv > 1 else .46), 1.28; aa, ab = (a0,a1) if s > 0 else (-a1,-a0)
        X.add(sector(GC.x,GC.y,r0,r0+1.05,z-1.0 if lv else 0,z,aa,ab,28,.04), TEALDARK if lv % 2 else TEAL); X.add(sector(GC.x,GC.y,r0-.05,r0+.07,z-.03,z+.09,aa,ab,28,.03), BRASS)
        if lv == 0:
            X.add(sector(GC.x,GC.y,r0-.10,r0+.02,2.3,3.25,aa,ab,28,.03), CORAL)
            for i in range(10): a = lerp(aa,ab,(i+.5)/10); X.add(ell(GC+V((sin(a),cos(a),0))*(r0-.12)+V((0,0,2.80)),(.13,.13,.13),12,8), LAMP)
        n = int((a1-a0)*(r0+.5)/.80)
        for i in range(n): a = lerp(aa,ab,(i+.5)/n)+random.uniform(-.012,.012); fans.append((GC+V((sin(a),cos(a),0))*(r0+.55)+V((0,0,z)), a))
for i in range(34):          # muro curvo con pilastras
    a0 = -1.7+3.4*i/34; a1 = a0+.1; am = (a0+a1)/2; X.add(sector(GC.x,GC.y,11.4,11.6,0,15,a0,a1,2,.02), (TEAL,TEALDARK)[i%2]); d = V((sin(a0),cos(a0),0))
    X.add(tube([GC+d*11.38+V((0,0,z)) for z in (0,5,10,15)], .10, 8), BRASS)
    for z in (9.6,11.6,13.4):
        if i % 2 == 0: X.add(place(extrude(star_poly(5,.30,.14,rnd=.3),.06,.02,1), GC+V((sin(am),cos(am),0))*11.3+V((0,0,z+.5*(i%4==0))), (0,0,-am)), BRASS)
def drape(cx, cy, w, z0, z1, rz, amp=.16, k=9, pinch=None):
    rows = []; n = k*10
    for i in range(22):
        t = i/21; z = lerp(z1,z0,t); p = 1.; sh = 0
        if pinch: q = math.exp(-((t-pinch)/.20)**2); p = 1-.62*q; sh = q*w*.26
        rows.append([V((((j/n)-.5)*w*p+sh, -amp*(1+.5*(1-p))*cos(2*pi*k*j/n)+.05*cos(j*.7+t*3), z)) for j in range(n+1)])
    vv, f, u = grid(rows, closed=False, us=k/2, vs=(z1-z0)/2); return place((vv,f,u),(cx,cy,0),(0,0,rz))
for s in (1,-1):
    vv = drape(s*3.15,9.3,3.4,0.5,13.4,-s*.18,pinch=.52); 
    if s < 0: vv = ([V((-(p.x+3.15)-3.15 if False else p.x,p.y,p.z)) for p in vv[0]],vv[1],vv[2])
    X.add(drape(s*3.3,10.6,3.6,0,14,-s*.2), VELVET); X.add(drape(s*8.6,6.6,3.0,0,14,-s*.85,.18,8), VELVET)
X.add(drape(0,11.2,6.5,0,14,0,.18,15), VELVET)
for i in range(9):            # bambalina en ondas
    a0 = -.95+1.9*i/9; a1 = a0+1.9/9; rows = []
    for k in range(9):
        t = k/8; ro = []
        for j in range(15): q = j/14; a = lerp(a0,a1,q); drop = .3+1.35*t*(.35+.65*sin(pi*q)); ro.append(GC+V((sin(a),cos(a),0))*(10.2-.10*sin(pi*t*5)-.25*sin(pi*q)*t)+V((0,0,14.3-drop)))
        rows.append(ro)
    X.add(grid(rows, closed=False), VELVET); X.add(tube(rows[-1],.05,6), BRASS); a = a0; X.add(ell(GC+V((sin(a),cos(a),0))*10.0+V((0,0,13.6)),(.16,.16,.22),12,8), BRASS)

# ================= pantallas y cartel
def screen(name, c, w, h, rz, col=CREAM, tilt=0.):
    m_ = Matrix.Translation(V(c)) @ Euler((tilt,0,rz)).to_matrix().to_4x4()
    X.add(rbox((0,.12,0),(w+.5,.26,h+.5),.12,4), col, xf=m_); X.add(rbox((0,-.0,0),(w+.22,.10,h+.22),.045,2), DARK, xf=m_)
    P = [(x,-.04,z) for x, z in [(lerp(-1,1,i/16)*(w/2+.17),h/2+.17) for i in range(17)]+[(w/2+.17,lerp(1,-1,i/9)*(h/2+.17)) for i in range(1,9)]+[(lerp(1,-1,i/16)*(w/2+.17),-h/2-.17) for i in range(17)]+[(-w/2-.17,lerp(-1,1,i/9)*(h/2+.17)) for i in range(1,9)]]; bulbs(m_, P, .062)
    s_ = MB(); v = [V((-w/2,-.055,-h/2)),V((w/2,-.055,-h/2)),V((w/2,-.055,h/2)),V((-w/2,-.055,h/2))]; s_.add((v,[[0,1,2,3]],[[(0,0),(1,0),(1,1),(0,1)]])); nodes[name] = (s_, name, m_)
screen('screen_main',(0,8.3,10.35),5.6,2.5,0,CREAM,.10)
screen('screen_l',(-4.75,7.6,8.7),1.9,3.0,.42,CORAL,.06); screen('screen_r',(4.75,7.6,8.7),1.9,3.0,-.42,CORAL,.06)
def sign(txt, c, size, col, back): X.add(place(text3d(txt,FONT,size,.22,.05,2),c,(.10,0,0)), col); X.add(place(text3d(txt,FONT,size,.12,.13,1),V(c)+V((0,.16,0)),(.10,0,0)), back)
sign('¿BUENO', (-1.85,7.6,12.75), 1.42, CREAM, CORAL); sign('MALO?', (2.05,7.6,12.75), 1.42, CREAM, PURPLE); sign('O', (.20,7.5,12.70), .95, CREAM, TEALDARK)

# ================= estructura de focos
tr = [(9.2*sin(a), 1.2+6.0*cos(a)*1., 14.3) for a in [-1.45+2.9*i/30 for i in range(31)]]
for dz, dy in ((0,0),(.42,.0),(.2,.38)): X.add(tube([(p[0],p[1]+dy,p[2]+dz) for p in tr], .045, 8), DARK)
for i in range(30): a, b = tr[i], tr[i+1]; X.add(tube([a,(b[0],b[1],b[2]+.42)],.025,5), DARK); X.add(tube([(a[0],a[1],a[2]+.42),(b[0],b[1]+.38,b[2]+.2)],.025,5), DARK)
lights = [tr[i] for i in (3,7,10,13,17,20,23,27)]
mh = MB(); mh.add(rbox((0,0,-.02),(.34,.34,.16),.04,2), DARK); [mh.add(rbox((s*.24,0,-.32),(.07,.18,.52),.03,2), DARK) for s in (1,-1)]
nodes['lamp_yoke'] = (mh, None); hb = MB(); hb.add(lathe([(.14,.22),(.19,.14),(.20,-.12),(.24,-.30),(.21,-.31),(.19,-.26)],28,cap1=False), DARK); hb.add(lathe([(.20,-.27),(.01,-.29)],24,cap0=False), LAMP); [hb.add(place(lathe([(.205,0),(.225,.015),(.205,.03)],24,cap0=False,cap1=False),(0,0,z)), BRASS) for z in (-.05,.03)]; nodes['lamp_head'] = (hb, None)
for s in (1,-1):               # columnas de globos-lámpara
    for k, (x, y, h) in enumerate(((5.6,1.6,3.2),(6.6,-.4,2.5))):
        X.add(place(lathe([(.42,0),(.42,.10),(.20,.22),(.09,.40),(.08,h-.2),(.16,h-.05),(.10,h)],28),(s*x,y,0)), BRASS); X.add(ell((s*x,y,h+.36),(.42,.42,.42),24,16), LAMP); X.add(torus((s*x,y,h+.36),.43,.035,32,8,R(-pi/2)), BRASS)
X.add(place(text3d('?',FONT,2.6,.4,.10,2),(-6.4,3.6,1.35),(0,0,.35)), CORAL); X.add(place(text3d('!',FONT,2.6,.4,.10,2),(6.4,3.6,1.35),(0,0,-.35)), ORANGE)

# ================= fila: alfombra y postes
qp = bez([(-1.65,-1.5,.0),(-2.65,-1.45,0),(-2.62,-2.6,0),(-2.2,-4.6,0),(-2.0,-8.0,0)],24); rows = []
for i, p in enumerate(qp):
    d = (qp[min(i+1,24)]-qp[max(i-1,0)]).normalized(); sd = V((-d.y,d.x,0)); rows.append([p+sd*(.62*k)+V((0,0,.018-(abs(k)==1)*.02)) for k in (-1,-.98,-.88,0,.88,.98,1)])
X.add(grid(rows, closed=False, vs=6), VELVET)
prev = None
for i in (3,9,15,21):
    p = qp[i]; d = (qp[i+1]-qp[i-1]).normalized(); q = p+V((d.y,-d.x,0))*(-.86 if False else .86)*(1 if (V((d.y,-d.x,0))).x < 0 else -1); X.add(place(lathe([(.17,0),(.17,.03),(.06,.08),(.032,.12),(.03,.78),(.05,.82),(.02,.86)],20),q), BRASS); X.add(ell(q+V((0,0,.90)),(.065,)*3,14,10), BRASS)
    if prev: X.add(tube(bez([prev+V((0,0,.76)),(prev+q)/2+V((0,0,.28)),q+V((0,0,.76))],12), .032, 8), CORAL)
    prev = q
rim = lathe([(12.7,-.8),(12.9,-.3),(12.9,-.04),(12.8,0)], 96, cap0=False, cap1=False); X.add(place(rim,(0,6,0)), BRASS)

# ================= trampolín
TP = T((2.95,-.15,0))
for i in range(8): a = 2*pi*i/8; X.add(cap_tube(bez([(.80*sin(a),-.80*cos(a),.40),(.98*sin(a),-.98*cos(a),.25),(.92*sin(a),-.92*cos(a),.04)],6), .045, 8), DARK, xf=TP)
X.add(torus((0,0,.42),.84,.085,48,12,R(-pi/2),rb=.06), ORANGE, xf=TP)
for i in range(0,16,2): X.add(torus((0,0,.422),.84,.090,3,12,R(-pi/2),2*pi*i/16,2*pi*(i+1)/16,rb=.066), CREAM, xf=TP)
tp = MB(); rr = [(.765,0),(.60,-.006),(.42,-.012),(.22,-.015),(.001,-.016)]; g = lathe(rr,40,cap0=False,cap1=False); tp.add((g[0],g[1],[[(g[0][i].x/1.53+.5,g[0][i].y/1.53+.5) for i in f] for f in g[1]]), PURPLE); [tp.add(place(lathe([(r,0),(r-.07,.002)],40,cap0=False,cap1=False),(0,0,z)), ORANGE) for r, z in ((.66,.0),(.36,-.007))]; nodes['tramp_bed'] = (tp, None, TP @ T((0,0,.44)))

# ================= guante gigante (nudillos hacia abajo) y muelle
fi = [ell((0,0,.62),(.56,.46,.50),24,16,2.6)]
for i in range(4): x = -.39+.26*i; fi.append(cap_tube(bez([(x,-.36,.80),(x,-.62,.42),(x,-.42,.06),(x,.02,.10),(x,.12,.34)],12), [.150]*13, 12))
fi.append(cap_tube(bez([(.60,.12,.86),(.78,-.30,.62),(.42,-.74,.52),(.05,-.76,.50)],10), [.17,.175,.18,.18,.175,.17,.165,.16,.155,.15,.14], 12))
gl = MB(); gl.add(fuse(fi,.034,2,tris=6500), WHITE)
gl.add(lathe([(.40,1.00),(.50,1.04),(.56,1.12),(.56,1.24),(.50,1.32),(.44,1.34),(.40,1.30)],40), CORAL); gl.add(place(torus((0,0,1.18),.565,.03,40,8,R(-pi/2)),(0,0,0)), BRASS); gl.add(lathe([(.36,1.30),(.36,1.50),(.22,1.56),(.02,1.58)],32), BRASS)
for s in (-1,0,1): gl.add(cap_tube([(s*.17,.44+.03*(s==0),.86),(s*.17,.47,.60)],.026,8,k=2), DARK)
nodes['glove'] = (gl, None)
sp = MB(); hx = [(.20*cos(2*pi*8*i/200),.20*sin(2*pi*8*i/200),i/200) for i in range(201)]; sp.add(tube(hx,.032,8), BRASS); nodes['spring'] = (sp, None)
# estrellita para efectos
st = MB(); st.add(extrude(star_poly(5,.16,.08,rnd=.45),.05,.03,3), BRASS); nodes['fx_star'] = (st, None)

# ================= público (instancias): 3 siluetas, uv1.x = parte
def fan(k):
    f = MB(); SK, TP_, HR, EY, TH = 0, 1, 2, 3, 4
    f.add(grid([ring((0,0,z),rx,ry,10) for z,rx,ry in ((0,.20,.16),(.12,.24,.19),(.34,.22,.17),(.46,.13,.11),(.50,.07,.07))]), TP_)
    f.add(ell((0,0,.74),(.27,.25,.26),12,8,2.4), SK)
    for s in (1,-1): f.add(ell((s*.10,-.235,.77),(.045,.03,.062),6,4), EY); f.add(cap_tube(bez([(s*.19,0,.36),(s*.36,-.06,.46),(s*.40,-.08,.74)],4), .055, 5, k=1), TP_ if k != 1 else SK); f.add(ell((s*.40,-.085,.80),(.075,.05,.085),6,4), SK)
    f.add(ell((0,-.235,.65),(.075,.03,.045),10,6), 5)
    if k == 0: f.add(fuse([ell((0,.03,.86),(.285,.27,.18),16,10),ell((0,-.14,.95),(.20,.13,.10),10,8)]+[ell((s*.22,.05,.76),(.09,.18,.16),10,8) for s in (1,-1)],.035,2,tris=200), HR)
    if k == 1: f.add(fuse([ell((0,.05,.84),(.29,.27,.20),16,10)]+[ell((s*.26,.07,.62),(.09,.16,.22),10,8) for s in (1,-1)]+[ell((s*.20,.02,1.05),(.10,.10,.10),10,8) for s in (1,-1)],.035,2,tris=240), HR)
    if k == 2: f.add(lathe([(.36,.88),(.37,.90),(.27,.92),(.25,1.08),(.18,1.14),(.02,1.15)],18), TH); f.add(ell((0,.06,.76),(.285,.24,.20),12,8), HR)
    return f
for k in range(3): nodes['fan_%d' % k] = (fan(k), 'fan')

# ================= exportar
import time; t0 = time.time()
ao = ao_bake(X, 20, 1.3, floor=0., strength=1.05, gmin=.05); print('AO', time.time()-t0)
X.obj('set', M, ao=ao, sharp=40, color_ao=True)
extra = {}
for n, d in nodes.items():
    mb, mt = d[0], d[1]; xf = d[2] if len(d) > 2 else None
    if mt: extra.setdefault(mt, material(mt)); ob = mb.obj(n, [extra[mt]], ao=ao_bake(mb,20,.3) if mt == 'fan' else None, color_ao=False)
    else: ob = mb.obj(n, M, ao=ao_bake(mb,24,.4), sharp=40, color_ao=True)
    if xf is not None: ob.matrix_world = xf
for i, (p, a) in enumerate(fans): e = bpy.data.objects.new('seat_%03d' % i, None); bpy.context.collection.objects.link(e); e.location = p; e.rotation_euler = (0,0,-a)
for i, p in enumerate(lights): e = bpy.data.objects.new('light_%d' % i, None); bpy.context.collection.objects.link(e); e.location = p
print('TRIS', sum(len(f)-2 for f in X.f), 'fans', len(fans), {n: sum(len(f)-2 for f in d[0].f) for n, d in nodes.items()})
export(OUT); print('OK', os.path.getsize(OUT))

# ================= texturas (numpy): suelo con AO, plataforma, madera, velvet
import numpy as np
from PIL import Image, ImageFilter
TX = os.path.join(HERE, '../assets/textures/'); rng = np.random.default_rng(3)
def noise(n, cells, wrap=True):
    g = rng.random((cells, cells)); im = Image.fromarray((np.tile(g,(3,3))*255).astype('uint8')).resize((n*3,n*3), Image.BICUBIC); return np.asarray(im)[n:2*n,n:2*n]/255.
def fbm(n, c, o=4): return sum(noise(n, c*2**i)*.5**i for i in range(o))/sum(.5**i for i in range(o))
def rgb(h): return np.array([int(h[i:i+2],16) for i in (0,2,4)], float)
def terrazzo(n, base, chips, count, smin, smax):
    from PIL import ImageDraw
    im = Image.fromarray(base.astype('uint8')); d = ImageDraw.Draw(im)
    for _ in range(count):
        x, y = rng.random(2)*n; s = smin+(smax-smin)*rng.random()**2; k = rng.integers(4,7); a0 = rng.random()*6.28; P = [(x+s*(.6+.5*rng.random())*math.cos(a0+6.28*i/k), y+s*(.6+.5*rng.random())*math.sin(a0+6.28*i/k)) for i in range(k)]; c = chips[rng.integers(len(chips))]; d.polygon(P, fill=tuple(int(v) for v in c))
    return np.asarray(im, float)
n = 2048; EXT = 14.0; yy, xx = np.mgrid[0:n,0:n]; wx = (xx/n-.5)*2*EXT; wy = -(yy/n-.5)*2*EXT   # centro (0,0) = plataforma; +y fondo
r = np.hypot(wx,wy); th = np.arctan2(wx,-wy); px = 2*EXT/n
cre, tea, cor, gold = rgb('f3e6cc'), rgb('2f9c9a'), rgb('ee6a4b'), rgb('d9a441')
base = np.broadcast_to(cre,(n,n,3)).copy(); w = np.floor(th/(2*pi)*32) % 2 == 0; alt = np.where(w, 1, 0); m1 = (r > 3.3)&(r < 6.6)&(alt==1); base[m1] = tea; m2 = (r >= 7.0)&(alt==0); base[m2] = tea*.92; ring_ = (r >= 6.6)&(r < 7.0); base[ring_] = cor; base[(r > 2.95)&(r < 3.3)] = cor
soft = lambda c: c*.55+255*.45*(c/255)**.6
base = terrazzo(n, base, [rgb('fff8ea'),rgb('d9c7a5'),rgb('e98a6e'),rgb('7fc4bd'),rgb('b9a27c')], 26000, 1.2, 5.5)
lines = np.zeros((n,n),bool)
for R0 in (2.95,3.3,6.6,7.0): lines |= abs(r-R0) < px*1.6
fr = (th/(2*pi)*32) % 1; lines |= (np.minimum(fr,1-fr)*2*pi/32*r < px*1.1)&(r > 3.3)&~ring_
base[lines] = gold; base *= (.93+.12*fbm(n,6))[...,None]
from mathutils.bvhtree import BVHTree
bv = BVHTree.FromPolygons(X.v, X.f); k = 150; A = np.ones((k,k)); D = []; ga = (sqrt(5)-1)/2
for i in range(26): q = sqrt((i+.5)/26); a = 2*pi*i*ga; D.append(V((q*cos(a),q*sin(a),sqrt(max(.0,1-q*q)))))
for i in range(k):
    for j in range(k):
        p = V(((j+.5)/k*2*EXT-EXT, EXT-(i+.5)/k*2*EXT, .04))
        if p.x**2+(p.y-6)**2 > 170: continue
        h = 0
        for d in D:
            z = bv.ray_cast(p,d,2.6)
            if z[0] is not None: h += 1-z[3]/2.6
        A[i,j] = max(.12, 1-1.15*h/26)
A = np.asarray(Image.fromarray((A*255).astype('uint8')).resize((n,n),Image.BICUBIC).filter(ImageFilter.GaussianBlur(9)),float)/255
Image.fromarray((base*(A[...,None]**np.array([1.0,.86,.82]))).clip(0,255).astype('uint8')).save(TX+'floor.jpg', quality=86)
n = 1024; yy, xx = np.mgrid[0:n,0:n]; x = xx/n*2-1; y = 1-yy/n*2; r = np.hypot(x,y); th = np.arctan2(x,-y); base = np.broadcast_to(rgb('1f7f83'),(n,n,3)).copy()
w = np.floor(th/(2*pi)*20) % 2 == 0; base[w&(r > .45)] = rgb('f3e6cc'); base[(r > .86)] = rgb('ee6a4b'); base[(r < .47)] = rgb('f7ecd6')
from PIL import ImageDraw, ImageFont
base = terrazzo(n, base, [rgb('fff8ea'),rgb('d9c7a5'),rgb('e98a6e'),rgb('7fc4bd')], 5200, 1.5, 6)
im = Image.fromarray(base.astype('uint8')); d = ImageDraw.Draw(im)
for R0 in (.47,.86,.975): q = R0*n/2; d.ellipse([n/2-q,n/2-q,n/2+q,n/2+q], outline=(217,164,65), width=7)
f = ImageFont.truetype(FONT_P, 330); d.text((n/2+6,n/2+8),'?',font=f,anchor='mm',fill=(160,60,40)); d.text((n/2,n/2),'?',font=f,anchor='mm',fill=(238,106,75)); im.save(TX+'platform.jpg', quality=88)
n = 512; yy, xx = np.mgrid[0:n,0:n]/n; q = fbm(n,4,3); s = np.sin((xx*6+q*2.2+.35*np.sin(yy*6.283))*6.283*1.0)*.5+.5; s2 = noise(n,8); g = np.asarray(Image.fromarray((rng.random((8,n))*255).astype('uint8')).resize((n,n),Image.BICUBIC),float)/255
t = (.55*s+.45*g)[...,None]; Image.fromarray((rgb('5a2f1c')*(1-t)+rgb('a8623a')*t).clip(0,255).astype('uint8')).save(TX+'wood.jpg', quality=85)
g1 = fbm(n,5,5); sc = rng.random((n,n)); G = (.5+.35*(g1-.5)*2+.10*(sc-.5)).clip(0,1); Image.fromarray((G*255).astype('uint8')).convert('RGB').save(TX+'grunge.jpg', quality=82)
print('TEX', os.listdir(TX), time.time()-t0)
