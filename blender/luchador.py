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

# Cada parte: (pesos por hueso, geometría, región). Los volúmenes se esculpen uniendo masas musculares como arcilla (remallado voxel de Blender)
from mathutils import noise
def two(lo, hi, z, w):                   # articulación: mezcla suave de dos huesos alrededor de la altura z
    return lambda v: (lambda k: {lo: 1-k, hi: k})(sstep(z-w, z+w, v.z))
def clay(gs, vox, tris, sm=3, f=.5): return fuse(gs, vox, sm, tris=tris, factor=f)
def bump(geo, fn): v, f, u = geo; return [p+fn(p) for p in v], f, u
def sq(c, r, p=2.6, rot=None, nu=22, nv=14): return ell(c, r, nu, nv, p, rot)
SIDES = ((1, '.L'), (-1, '.R')); ALL = []
def trunk_w(v):                          # torso: cadera, columna, pecho y algo de clavícula en los hombros
    k = sstep(.94, 1.06, v.z); q = sstep(1.10, 1.24, v.z); c = .55*sstep(.16, .30, abs(v.x))*sstep(1.24, 1.38, v.z); S = '.L' if v.x > 0 else '.R'
    return {'hips': 1-k, 'spine': k*(1-q), 'chest': k*q*(1-c), 'clavicle'+S: k*q*c}
base = lambda g=0.: [loft([(.80,.205+g,.135+g),(.93,.198+g,.128+g),(1.02,.200+g,.130+g),(1.16,.245+g,.150+g,0,-.004),(1.30,.292+g,.160+g),(1.40,.255+g,.138+g),(1.47,.12+g,.100+g,0,.006)], .68, .04, 32)]
torso_h = base() + [sq((s*.122,-.112,1.318), (.124,.074,.088), 2.8, Euler((.10,0,-s*.16)).to_quaternion()) for s, _ in SIDES] + [sq((s*.215,.035,1.23), (.092,.105,.16), 2.3) for s, _ in SIDES] \
    + [sq((s*.050,-.118,z), (.045,.042,.033), 3.) for s, _ in SIDES for z in (1.186,1.108,1.030)] + [sq((s*.044,-.108,.945), (.040,.032,.045), 2.6) for s, _ in SIDES] \
    + [cap_tube([(s*.05,.03,1.50),(s*.16,.03,1.445),(s*.29,.01,1.40)], [.060,.072,.050], 12) for s, _ in SIDES] + [cap_tube([(s*.030,-.118,1.415),(s*.23,-.085,1.425)], [.014,.018], 10) for s, _ in SIDES] \
    + [cap_tube([(s*.150,-.098+.012*i,1.165-.062*i),(s*.196,-.048,1.200-.062*i)], [.017,.022], 8) for s, _ in SIDES for i in range(3)] + [sq((s*.105,.115,1.33), (.105,.055,.11), 2.3) for s, _ in SIDES]
PARTS = []
def part(w, g, r, n=1): PARTS.append((w, g, r, n))
HERO_T = [(trunk_w, clay(torso_h, .011, 6400, 2, .35), SKIN, 34)]
# camiseta sin mangas de los espectadores: tela con pliegues, cuello y sisas con ribete
def folds(p): k = sstep(1.18, 1.0, p.z); return V((p.x, p.y, 0)).normalized()*(.010*k*sin(11*math.atan2(p.x, -p.y)+7*p.z)+.005*noise.noise(p*9)) if abs(p.x)+abs(p.y) > .02 else V((0,0,0))
shirt = bump(clay(base(.012)+[sq((s*.118,-.110,1.305), (.125,.062,.092), 2.4) for s, _ in SIDES]+[sq((s*.205,.03,1.23), (.095,.11,.15), 2.2) for s, _ in SIDES]+[sq((s*.10,.11,1.32), (.11,.055,.11), 2.2) for s, _ in SIDES], .014, 3600, 5), folds)
GUEST_T = [(trunk_w, shirt, TOP, 1), (trunk_w, bump(torus((0,0,0), .098, .016, 26, 8, Euler((pi/2-.16,0,0)).to_quaternion()), lambda p: V((0,-.006,1.468))), TRIM, 1), (trunk_w, clay([cap_tube([(s*.05,.03,1.49),(s*.16,.03,1.44),(s*.29,.01,1.39)], [.058,.070,.050], 12) for s, _ in SIDES], .016, 500), SKIN, 1)] \
    + [({'chest': .45, 'clavicle'+S: .55}, torus((s*.292,0,1.325), .118, .015, 24, 8, Euler((0,0,s*pi/2)).to_quaternion()), TRIM, 1) for s, S in SIDES]
part({'chest': .5, 'head': .5}, loft([(1.38,.088,.086),(1.44,.082,.080,0,.004),(1.53,.086,.084,0,.006)], .9, .02, 20, 2), SKIN, 2)
# cabeza: bloque redondeado reconocible, con mandíbula, pómulos, nariz y orejas
head = clay([loft([(1.470,.135,.150,0,-.012),(1.520,.188,.190,0,-.008),(1.60,.216,.210),(1.74,.226,.217),(1.86,.220,.212),(1.930,.170,.168)], .64, .06, 40), sq((0,-.176,1.512), (.085,.034,.036), 2.6)] + [sq((s*.135,-.172,1.625), (.058,.040,.045), 2.) for s, _ in SIDES]
    + [cap_tube([(0,-.212,1.705),(0,-.232,1.668)], [.014,.021], 10)] + [sq((s*.014,-.224,1.660), (.014,.013,.011), 2.) for s, _ in SIDES] + [cap_tube([(s*.225,.005,1.735),(s*.246,.026,1.715),(s*.243,.022,1.665),(s*.224,.0,1.645)], [.020,.028,.024,.018], 10) for s, _ in SIDES], .0125, 4600, 3, .5)
part({'head': 1}, head, SKIN, 14)
def fold2(a): return lambda p: V((0,0,0)) if a <= 0 else V((noise.noise(p*7), noise.noise(p*7+V((5,1,0))), 0))*a
hipw = lambda S: (lambda v: (lambda k: {'thigh'+S: 1-k, 'hips': k})(sstep(.70, .86, v.z)))
part({'hips': 1}, bump(clay([loft([(.70,.215,.135),(.80,.245,.158),(.93,.228,.146)], .62, .04, 30), sq((0,.075,.80), (.19,.10,.10), 2.4)], .016, 1300, 4), fold2(.010)), SHORTS, 8)
part({'hips': .7, 'spine': .3}, loft([(.872,.238,.156),(.900,.243,.161),(.930,.243,.161),(.955,.236,.155)], .62, .014, 40, 3), TRIM, 4)
for s, S in SIDES:
    a, e, w, h, k, f = (V((p.x*s, p.y, p.z)) for p in (SH, EL, WR, HP, KN, AN)); X = a.x; UA, FA, HD, TH, SN, FT = (b+S for b in ('upperarm','forearm','hand','thigh','shin','foot'))
    arm_ = [sq((X-s*.010,0,1.352), (.116,.122,.118), 2.3), sq((X+s*.024,0,1.300), (.092,.108,.120), 2.1), cap_tube([(X,0,1.33),(X,0,1.10)], [.082,.070], 16), sq((X-s*.004,-.036,1.205), (.070,.066,.098), 2.1), sq((X+s*.004,.040,1.215), (.074,.062,.112), 2.1),
        sq((X,.012,1.062), (.066,.068,.060), 2.3), cap_tube([(X,0,1.06),(X,0,.90),(X,0,.77)], [.066,.064,.054], 16), sq((X+s*.026,-.010,.985), (.056,.068,.086), 2.1), sq((X-s*.018,.010,.965), (.052,.062,.090), 2.1)]
    def aw(v, UA=UA, FA=FA, S=S): t = sstep(EL.z+.050, EL.z-.050, v.z); q = .30*sstep(1.36, 1.47, v.z); return {UA: (1-t)*(1-q), FA: t, 'clavicle'+S: q*(1-t)}
    part(aw, clay(arm_, .0125, 2500, 3), SKIN, 9)
    # guante de boxeo: cuerpo acolchado, pulgar, costura, puño con velcro
    gz = w.z; mitt = [sq((X,-.004,gz-.150), (.112,.126,.108), 2.7), sq((X,.004,gz-.085), (.100,.112,.080), 2.4), sq((X,-.030,gz-.190), (.106,.104,.078), 2.5), cap_tube([(X-s*.050,-.085,gz-.045),(X-s*.082,-.130,gz-.105),(X-s*.070,-.138,gz-.165)], [.040,.050,.043], 14)]
    part({HD: 1}, clay(mitt, .0115, 2100, 3), GLOVE, 7); c0 = [(X+.106*sin(t)*1.02, -.004+.118*cos(t), gz-.112-.016*cos(t)) for t in [2*pi*i/28 for i in range(29)]]
    part({HD: 1}, tube(c0, .0065, 6), ACC2, 1); part({HD: .8, FA: .2}, bump(loft([(gz-.052,.084,.090,X),(gz-.030,.094,.099,X),(gz+.040,.092,.096,X),(gz+.062,.084,.088,X)], .85, .012, 28, 3), lambda p: V((0,0,0))), TRIM, 2)
    part({HD: .8, FA: .2}, loft([(gz-.016,.0985,.1035,X),(gz+.026,.0975,.1025,X)], .85, .008, 28, 2), GLOVE, 1); part({HD: .8, FA: .2}, rbox((X+s*.098,0,gz+.005), (.012,.060,.030), .005, 2), ACC2, 1)
    # piernas: cuádriceps, rodilla y gemelo en una sola pieza
    x = h.x; leg = [cap_tube([(x,0,.72),(x,0,.62),(x,0,.47)], [.106,.104,.082], 18), sq((x+s*.022,-.034,.625), (.086,.082,.140), 2.1), sq((x-s*.020,.036,.625), (.080,.076,.135), 2.1), sq((x-s*.030,-.040,.530), (.052,.050,.050), 2.), sq((x,-.034,.452), (.064,.058,.052), 2.4), cap_tube([(x,0,.45),(x,.004,.30),(x,0,.10)], [.078,.078,.060], 18), sq((x+s*.022,.038,.320), (.058,.062,.100), 2.1), sq((x-s*.024,.040,.305), (.056,.060,.095), 2.1)]
    part((lambda TH, SN: lambda v: (lambda t: {TH: 1-t, SN: t})(sstep(KN.z+.060, KN.z-.060, v.z)))(TH, SN), clay(leg, .0125, 2600, 3), SKIN, 8)
    lg = clay([loft([(.560,.140,.150,x),(.66,.134,.150,x),(.80,.122,.142,x),(.88,.09,.11,x)], .75, .02, 34, 3)], .015, 1500, 2); fl = lambda p, x=x: V((p.x-x, p.y, 0))*(.10*sin(5*math.atan2(p.x-x, -p.y)+1.3*s)+.05*noise.noise(p*8))*sstep(.80, .58, p.z)
    part(hipw(S), bump(lg, fl), SHORTS, 5); part({TH: 1}, bump(loft([(.553,.1425,.1525,x),(.590,.1415,.1525,x)], .75, .008, 44, 2), fl), TRIM, 2)
    part(hipw(S), bump(loft([(.60,.012,.040,x+s*.128),(.78,.012,.040,x+s*.120)], .8, .008, 12, 2), lambda p, s=s: V((s*.010,0,0))), TRIM, 1)
    # botas altas con puntera, lengüeta, cordones y suela con canto
    boot = [loft([(.115,.088,.094,x,.006),(.20,.090,.098,x,.006),(.315,.099,.108,x,.004)], .82, .02, 30, 3), sq((x,.020,.075), (.086,.098,.078), 2.7), sq((x,-.075,.066), (.092,.128,.058), 2.7), sq((x,-.130,.062), (.094,.082,.052), 2.5), sq((x,-.050,.120), (.062,.080,.060), 2.2)]
    bw = (lambda SN, FT: lambda v: (lambda t: {SN: t, FT: 1-t})(sstep(.085, .165, v.z)))(SN, FT)
    part(bw, clay(boot, .0125, 2300, 3), BOOT, 7); part({FT: 1}, loft([(.0,.100,.150,x,-.058),(.014,.108,.162,x,-.058),(.040,.106,.160,x,-.058)], .80, .010, 36, 2), SOLE, 2); part({SN: 1}, loft([(.287,.107,.116,x,.004),(.325,.106,.115,x,.004)], .82, .012, 30, 3), TRIM, 2)
    for i in range(5): z = .140+.034*i; y = -.094-.004*i if i else -.108; part(bw, cap_tube([(x-.042,y+.014,z),(x,y-.010,z+.010),(x+.042,y+.014,z)], .0065, 6, 1, 2), SOLE, 1)
    part({FT: 1}, bump(torus((x,0,0), .070, .006, 20, 6, Euler((pi/2,0,0)).to_quaternion()), lambda p: V((0,-.118-.10*0,.076))), TRIM, 1)

def build(groups, name, others=(), rays=30):
    """groups: listas de partes; cada lista calcula su propia oclusión (los brazos pegados al cuerpo en reposo no se ensucian de sombra)"""
    al = MB(); ao = []
    for parts in groups:
        mb = MB()
        for w, g, r, *_ in parts: mb.add(g, r, w)
        ao += [a*min(1., max(.42, 1.12*c)) for a, c in zip(ao_bake(mb, rays, .22, others, strength=1.05, gmin=.42), ao_bake(mb, rays, .055, others, strength=1.5, gmin=.3))]; o = len(al.v); al.v += mb.v; al.f += [[i+o for i in f] for f in mb.f]; al.uv += mb.uv; al.reg += mb.reg; al.w += mb.w
    ob = al.obj(name, ao=ao); ob.data.materials.append(MAT); return ob, al
MAT = material('luchador'); is_arm = lambda p: min(abs(v.x) for v in map(V, p[1][0][:40])) > .24 and max(V(v).z for v in p[1][0][:40]) < 1.5 and p[2] not in (SHORTS, BOOT)
HEADP = [PARTS[0], PARTS[1]]; ARMS = [p for p in PARTS[2:] if is_arm(p)]; REST = [p for p in PARTS[2:] if not is_arm(p)]
body, BODY = build([HEADP, ARMS, REST], 'body')
TB = MB(); [TB.add(g, r) for _, g, r, _ in REST if r == SHORTS]
OBJ = [body, build([HERO_T], 'torso_h', (TB,))[0], build([GUEST_T], 'torso_g', (TB,))[0]]; HEAD = MB(); HEAD.add(head)

# ---------------------------------------------------------------- pelo: mechones curvos y afilados, colocados en capas
def lock(p, d, L, w, up=0., th=.5, n=6, m=8, nrm=None):
    """mechón: nace en p, sale hacia d, se curva con `up` y termina en punta"""
    p, d = V(p), V(d).normalized(); q = p+d*L*.55; e = p+d*L+V((0,0,up*L)); c = bez([p-d*.03, q, e], n); return tube(c, [(w*th*max(.03, (1-(i/n)**2.2)), w*max(.03, (1-(i/n)**1.8))) for i in range(n+1)], m)
def cap(lo=1.76, g=0., back=1.60): return [loft([(lo,.232+g,.222+g,0,.012),(1.86,.236+g,.226+g,0,.010),(1.945+g,.190,.184,0,.012),(1.972+g,.10,.10,0,.012)], .66, .03, 34, 3), loft([(back,.196,.075,0,.158),(1.72,.232,.100,0,.134),(1.90,.225,.110,0,.11)], .66, .03, 26, 3)]
def sph(a, z): r = sqrt(max(0, 1-z*z)); return V((r*sin(a), -r*cos(a), z))
def scalp(d): return V((d.x*.205, .012+d.y*.198, 1.80+d.z*.150))
H = {}; rd = random.Random(5)
sp = cap(1.80)
for i in range(46):                      # puntas del Campeón: corona alta, laterales y nuca
    a = i*2.39996; z = 1-(i+.5)/46*1.25; d = sph(a, max(-.35, z))
    if d.y < -.55 and z < .30: continue
    L = (.27 if z > .45 else .21)*rd.uniform(.85, 1.25); sp.append(lock(scalp(d), d+V((0,.22,.42 if z > .1 else -.15)), L, .068, .10 if z > .2 else -.20, .62))
sp += [lock((x,-.198,1.885), (x*1.5+q,-.75,.55), l, .050, -.95, .5) for x, q, l in ((-.15,-.25,.13),(-.07,.10,.16),(.02,-.15,.14),(.10,.20,.17),(.17,.35,.12))]; H['puntas'] = sp
co = cap(1.785); co += [lock((x,-.150-.04*j,1.950-.022*j), (.55,-.55,.18), .17, .050, -.35, .55) for j in range(3) for x in (-.19,-.11,-.03,.05,.13)] + [lock(scalp(sph(a, .72)), sph(a+.9, .15), .15, .050, -.10, .5) for a in [2*pi*i/9 for i in range(9)]] + [lock((s*.224,-.075+.05*i,1.80), (0,.15,-1), .10+.02*i, .034, 0, .5) for s, _ in SIDES for i in range(3)]; H['corto'] = co
af = [ell((0,.03,1.86),(.285,.265,.215),24,16)]
for i in range(70): a = i*2.39996; z = 1-(i+.5)/70*1.45; d = sph(a, z); (d.y < -.60 and z < .28) or af.append(ell((d.x*.272,.03+d.y*.255,1.865+d.z*.215),(.058,)*3,8,6))
H['afro'] = [clay(af, .0165, 3000, 1, .4)]
la = cap(1.785); la += [lock((s*(.03+.05*i),-.198+.012*i,1.945-.008*i), (s*(.55+.25*i),-.55,-.25), .17+.02*i, .050, -.55, .5) for s, _ in SIDES for i in range(4)] + [lock((s*.222,-.10+.055*i,1.83), (s*.10,.04,-1), .40+.05*i, .050, 0, .45, 7) for s, _ in SIDES for i in range(5)] + [lock((.215*sin(t),.055+.155*cos(t),1.83), (.10*sin(t),.16,-1), .58, .060, 0, .5, 7) for t in [-1.1+.275*i for i in range(9)]] + [lock((x,.04+.05*abs(x)*4,1.965), (x*3,.9,-.1), .20, .06, -.5, .5) for x in (-.12,-.04,.04,.12)]; H['larga'] = la
cr = [loft([(1.80,.226,.217,0,.010),(1.90,.216,.208,0,.010),(1.945,.165,.16,0,.01)], .66, .02, 30, 2)]; cr += [lock((q*.022,-.205+.062*i,1.915+.030*sin(pi*i/8)), (q*.10,-.30+.13*i,1), .25+.09*sin(pi*(i+.7)/8.5), .058, .08, .55) for i in range(8) for q in (-1,1)]; H['cresta'] = cr
ct = cap(1.785, 0, 1.68); ct += [lock((x,-.190,1.90), (.9 if x > -.05 else -.9,-.30,.05), .19, .052, -.55, .5) for x in (-.13,-.05,.02,.10)] + [ell((0,.200,1.945),(.050,.045,.050),12,8)] + [lock((x,.225,1.95), (x*2,.85,.35), .50, .062, -.95, .6, 9) for x in (-.05,0,.05)] + [lock((0,.24,1.97), (0,1,.35), .56, .070, -.90, .6, 9)]; H['coleta'] = ct
def ribbon(ps, wd): return tube(bez(ps, 9), [(.009, wd*(1-.35*i/9)) for i in range(10)], 8, .7)
E = {'banda': [(ACC, loft([(1.800,.2375,.2285,0,.004),(1.858,.2365,.2275,0,.004)], .64, .010, 44, 2)), (ACC2, loft([(1.823,.2400,.2310,0,.004),(1.835,.2400,.2310,0,.004)], .64, .004, 44, 1)), (ACC, sq((0,.246,1.828),(.036,.028,.034),2.4,None,12,8)), (ACC, ribbon([(.02,.25,1.82),(.09,.36,1.86),(.09,.44,1.70),(.15,.56,1.66)],.036)), (ACC, ribbon([(-.02,.25,1.82),(-.05,.38,1.78),(-.03,.42,1.60),(.02,.52,1.50)],.036))],
     'casco': [(ACC, clay([loft([(1.80,.248,.238,0,.008),(1.90,.238,.228,0,.008),(1.972,.17,.165,0,.010)], .66, .05, 30), loft([(1.565,.215,.080,0,.170),(1.84,.245,.11,0,.14)], .66, .04, 24)]+[sq((s*.232,-.035,1.70),(.052,.112,.175),2.8) for s in (1,-1)], .015, 2600, 3)), (ACC, clay([loft([(1.785,.256,.246,0,.004),(1.872,.254,.244,0,.004)], .66, .034, 34, 4)], .015, 1400, 2)), (ACC2, loft([(1.805,.10,.020,0,-.246),(1.855,.10,.020,0,-.244)], .7, .010, 20, 2)), (ACC2, tube([(s*.262,-.10,1.80) if i == 0 else (s*(.262+.010*sin(i)),-.10+.028*i,1.80-.05*i) for i in range(6) for s in (1,)], .006, 6)), (ACC2, loft([(1.90,.032,.226,0,.01),(1.990,.032,.17,0,.01)], .6, .02, 18, 2))],
     'gorra': [(ACC, clay([loft([(1.795,.243,.234,0,.008),(1.88,.240,.231,0,.008),(1.965,.185,.18,0,.012),(1.995,.09,.09,0,.012)], .74, .03, 36)], .015, 1500, 2)), (ACC2, bump(loft([(1.800,.170,.150,0,-.275),(1.820,.176,.158,0,-.268)], .82, .009, 30, 2), lambda p: V((0,0,-.9*p.x*p.x)))), (ACC2, ell((0,.012,1.998),(.022,.022,.013),12,6)), (ACC2, loft([(1.797,.2455,.2365,0,.008),(1.815,.2455,.2365,0,.008)], .74, .006, 40, 1))],
     'cinturon': [(ACC2, loft([(.862,.254,.172),(.966,.250,.168)], .62, .016, 40, 3)), (GOLD, extrude([(.125*cos(a)*(1+.10*cos(4*a)), .915+.092*sin(a)*(1+.10*cos(4*a))) for a in [2*pi*i/40 for i in range(40)]], .024, .009, 2)), (GOLD, extrude([(.092*cos(a), .915+.066*sin(a)) for a in [2*pi*i/32 for i in range(32)]], .044, .007, 2)), (ACC, extrude([(p[0], .915+p[1]) for p in star_poly(5,.050,.022)], .062, .006, 2)), *[(GOLD, extrude([(s*.190+.044*cos(a), .915+.048*sin(a)) for a in [2*pi*i/20 for i in range(20)]], .024, .008, 2)) for s in (1,-1)], *[(GOLD, ell((.106*cos(a), 0, .915+.078*sin(a)), (.008,)*3, 8, 6)) for a in [2*pi*i/12 for i in range(12)]]]}
for i, (r, (v, f, u)) in enumerate(E['cinturon'][1:]):
    for p in v: p.y = p.y*1. - (.182 if abs(p.x) < .14 else .160) - (.012 if i > 4 else 0)
for n, gs in H.items(): OBJ.append(build([[({'head': 1}, g, HAIR) for g in gs]], 'hair_'+n, (HEAD,), 20)[0])
for n, gs in E.items(): OBJ.append(build([[({'hips': 1} if n == 'cinturon' else {'head': 1}, g, r) for r, g in gs]], 'acc_'+n, (HEAD,), 20)[0])

# ---------------------------------------------------------------- fractura: cada volumen cerrado se corta con planos en trozos cerrados; cada trozo es rígido a su hueso dominante
def thin(geo, k):
    if len(geo[1]) < 300: return geo
    mb = MB(); mb.add(geo); ob = mb.obj('t', uv1=False); ob.modifiers.new('d', 'DECIMATE').ratio = k; bpy.context.view_layer.update(); g = solid(ob); bpy.data.objects.remove(ob); return g
def fract(parts, name):
    me_v, me_f, reg, w, cen, sharp = [], [], [], [], [], []
    for wf, geo, r, n in parts:
        for b in shatter(thin(geo, .36), r, n, INNER):
            c = sum((v.co for v in b.verts), V((0,0,0)))/len(b.verts); rnd = random.random(); q = wf(c) if callable(wf) else wf; bone = max(q, key=q.get)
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
fract(PARTS+HERO_T, 'frac_body')
fract([({'head': 1}, g, HAIR, 1) for g in H['puntas']], 'frac_hair')
fract([({'head': 1} if n != 'cinturon' else {'hips': 1}, g, r, 1) for n in ('banda', 'cinturon') for r, g in E[n]], 'frac_acc')

# ---------------------------------------------------------------- guante suelto para las imágenes residuales de la ráfaga, apuntando a -Y
gl = clay([sq((0,-.17,0), (.34,.36,.37), 2.7, None, 14, 9), sq((0,.10,0), (.30,.30,.32), 2.4, None, 14, 9), cap_tube([(-.16,.30,-.24),(-.27,.10,-.37),(-.23,-.14,-.40)], [.12,.15,.13], 10)], .045, 460, 2)
fl = MB(); fl.add(gl, GLOVE); f2 = fl.obj('fist_low', ao=ao_bake(fl, 32, .22, strength=1.4)); f2.data.materials.append(MAT)

# ---------------------------------------------------------------- esqueleto y animación
from esqueleto import *
for o in OBJ: skin(o, arm)
def bounce(c, t):
    breathe(2.4, 4, 1.1)(c, t); a = 2*pi*t/2.4; k = sin(a); u = max(0, sin(4*a)); f = sstep(.55, .75, t/2.4)*(1-sstep(.80, .97, t/2.4))
    c['P'] = add(c['P'], .025*k, .020*sin(2*a), 0); c['FL'] = add(c['FL'], .012*k, 0, .016*u*max(0,-k), 0, .22*u*max(0,-k)); c['FR'] = add(c['FR'], .010*k, 0, .012*u*max(0,k), 0, .28*u*max(0,k)); c['HL'] = add(c['HL'], .16*f, -.03*f, .07*f); c['ch'] = add(c['ch'], .04*f, 0, -.14*f); c['hd'] = add(c['hd'], 0, .03*sin(2*a), .10*f)
clip('idle', 2.4, {}, HERO, True, fx=bounce)
clip('guard', 1.2, {}, BASE, True, fx=breathe(1.2, 2))
clip('taunt', 2.2, {.35: dict(HR=(.52,-.12,1.30), ch=(-.02,0,.25), hd=(-.12,.10,.05), HL=(.05,.42,1.02)), .60: dict(HR=(.34,-.12,1.42)), .85: dict(HR=(.52,-.12,1.30)), 1.10: dict(HR=(.34,-.12,1.42)), 1.35: dict(HR=(.52,-.12,1.30), hd=(-.12,-.10,.05)), 1.65: dict(HR=(.30,-.24,1.30), HL=(.10,.40,1.05))}, HERO)

# golpes. Cadena real: carga atrás -> giro de cadera -> torso -> brazo; el guante llega al contacto acelerando (la extensión máxima es posterior), se clava y vuelve a la guardia
clip('jab', 1.0, {.19: dict(HL=(.20,.21,1.33), ch=(.09,.03,.30), hp=(.06,0,-.30), P=(-.06,-.01,-.13), FL=(.17,.02,.02,.05,-.12), hd=(-.02,0,.05), HR=(.27,-.14,1.40)),
    .29: dict(HL=(.52,.12,1.55), ch=(.12,0,-.10), hp=(.08,0,-.55), P=(.07,0,-.11), FL=(.36,.02,.03,.05,-.25)), .36: dict(HL=(.90,.00,1.69), ch=(.17,-.02,-.42), hp=(.09,0,-.66), P=(.17,0,-.09), hd=(-.07,0,.68), EL=(-.2,.5,-1), FL=(.38,.02,0,.05,0), HR=(.29,-.12,1.45), FR=(-.20,-.03,0,-.6,.45)),
    .42: dict(HL=(.99,-.02,1.69), ch=(.18,-.02,-.52), P=(.20,0,-.09), hd=(-.07,0,.76)), .50: dict(HL=(.93,-.01,1.67), P=(.20,0,-.10)), .68: dict(HL=(.40,.17,1.40), P=(.07,0,-.10), ch=(.09,0,.02), FL=(.30,.02,.03,.05,-.1), FR=(-.18,-.03,.02,-.55,.1)), .84: dict(HL=(.35,.15,1.31), P=(.01,0,-.095))})
clip('cross', 1.25, {.27: dict(HR=(.05,-.29,1.33), ER=(-.7,-.8,-.7), ch=(.10,-.05,-.36), sp=(.07,0,-.04), hp=(.07,0,-.58), P=(-.10,-.04,-.16), hd=(-.02,.03,.66), HL=(.40,.13,1.42), FR=(-.22,-.04,0,-.65,0)),
    .37: dict(HR=(.32,-.21,1.47), ER=(-.5,-.9,-.7), hp=(.10,0,.02), sp=(.10,0,.10), ch=(.13,0,-.02), P=(.08,.01,-.15), FR=(-.19,-.05,0,-.10,.55)), .46: dict(HR=(.94,.00,1.69), ER=(-.2,-.7,-1), hp=(.12,0,.26), sp=(.11,0,.20), ch=(.15,0,.40), hd=(-.12,0,-.55), P=(.21,.03,-.12), HL=(.20,.21,1.43), FR=(-.17,-.05,0,.12,.85), FL=(.32,.02,0,.12,0)),
    .53: dict(HR=(1.07,.05,1.66), hp=(.15,0,.34), ch=(.18,0,.54), hd=(-.14,0,-.70), P=(.26,.04,-.14)), .64: dict(HR=(1.02,.05,1.64), P=(.26,.04,-.14), ch=(.18,0,.52)), .88: dict(HR=(.40,-.15,1.40), hp=(.05,0,-.22), P=(.08,.01,-.10), ch=(.08,0,.12), FR=(-.18,-.03,.03,-.35,.25), FL=(.27,.02,.02,.06,0)), 1.05: dict(HR=(.24,-.16,1.33), P=(.01,0,-.10))})
clip('hookFace', 1.35, {.28: dict(HL=(.04,.46,1.36), ch=(.13,-.12,.66), sp=(.08,-.04,.18), hp=(.08,0,.0), hd=(-.02,.04,-.38), P=(-.05,.08,-.20), EL=(-.8,1,-.35), FL=(.20,.03,0,.25,0), HR=(.24,-.15,1.46)), .39: dict(HL=(.40,.63,1.58), EL=(-.6,1,-.05), hp=(.08,0,-.46), ch=(.11,0,.36), P=(.09,.04,-.14), FL=(.28,.03,0,-.20,.35), hd=(-.05,0,.15)),
    .50: dict(HL=(.92,.24,1.70), EL=(-.5,1,.08), ch=(.10,.05,-.36), sp=(.06,0,-.04), hp=(.08,0,-.82), hd=(-.08,0,.80), P=(.18,-.01,-.09), FL=(.32,.03,0,-.62,.68), HR=(.25,-.15,1.47)), .58: dict(HL=(.88,-.16,1.68), EL=(-.3,1,.05), ch=(.11,.07,-.74), hp=(.08,0,-.96), hd=(-.08,0,1.10), P=(.20,-.03,-.09)), .68: dict(HL=(.74,-.22,1.62), ch=(.11,.06,-.78), P=(.19,-.03,-.10)), .95: dict(HL=(.40,.10,1.40), EL=(-.2,.6,-.9), hp=(.05,0,-.5), ch=(.08,0,-.02), P=(.05,0,-.11), FL=(.25,.02,.02,-.05,.05)), 1.12: dict(HL=(.35,.15,1.31), P=(.0,0,-.095))})
clip('hookBody', 1.35, {.30: dict(HR=(-.06,-.47,.98), ER=(-.9,-1,-.3), ch=(.30,-.10,-.56), sp=(.14,0,-.10), hp=(.14,0,-.62), P=(-.05,-.07,-.33), hd=(-.28,.06,.80), HL=(.36,.16,1.28), FL=(.24,.06,0,.12,0)), .41: dict(HR=(.36,-.58,.98), ER=(-.7,-1,-.15), hp=(.16,0,-.10), ch=(.27,-.05,-.16), P=(.10,-.03,-.32)),
    .52: dict(HR=(.96,-.18,1.06), ER=(-.5,-1,-.1), ch=(.25,-.06,.36), hp=(.17,0,.18), sp=(.13,0,.12), hd=(-.32,0,-.45), P=(.17,.01,-.29), HL=(.23,.18,1.30), FR=(-.17,-.05,0,.05,.78), FL=(.30,.05,0,.1,0)), .60: dict(HR=(.97,.06,1.10), ch=(.24,-.08,.76), hp=(.17,0,.36), P=(.20,.03,-.28), hd=(-.32,0,-.74)), .70: dict(HR=(.90,.10,1.11), ch=(.23,-.07,.76), P=(.20,.03,-.27)), .98: dict(HR=(.28,-.19,1.28), hp=(.06,0,-.28), ch=(.10,0,.12), P=(.04,0,-.13), FR=(-.18,-.03,.02,-.35,.2)), 1.14: dict(HR=(.24,-.16,1.33), P=(.0,0,-.10))})
clip('uppercut', 1.45, {.32: dict(HR=(.08,-.24,.86), ER=(-1,-.45,-.4), ch=(.36,-.16,-.42), sp=(.16,0,-.08), hp=(.18,0,-.56), P=(-.04,-.08,-.38), hd=(-.42,.05,.62), HL=(.34,.17,1.36), FL=(.22,.05,0,.12,0)), .43: dict(HR=(.46,-.12,1.05), ER=(-.8,-.2,-1), P=(.10,-.01,-.27), hp=(.10,0,-.12), ch=(.18,-.06,.02)),
    .54: dict(HR=(.82,.00,1.50), ER=(-.2,-.2,-1), ch=(-.02,0,.38), hp=(.02,0,.16), sp=(-.02,0,.14), hd=(-.12,0,-.42), P=(.20,.02,-.02), HL=(.20,.22,1.34), FR=(-.16,-.05,0,0,.95), FL=(.30,.02,0,.1,.30)), .66: dict(HR=(.70,.05,2.12), ER=(.6,-.6,-1), ch=(-.22,.04,.54), sp=(-.10,0,.16), P=(.20,.02,.07), hd=(-.40,0,-.40), FL=(.30,.02,.03,.1,.70), FR=(-.12,-.05,.05,0,1.05)), .80: dict(HR=(.66,.05,2.10), P=(.20,.02,.03), ch=(-.20,.04,.52)), 1.05: dict(HR=(.36,-.12,1.46), ER=(-.2,-.5,-1), P=(.05,0,-.15), ch=(.12,0,.10), hd=(-.02,0,.10), FL=(.24,.02,0,.05,0), FR=(-.18,-.03,0,-.4,.15)), 1.22: dict(HR=(.25,-.16,1.33), P=(.0,0,-.10))})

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
# cada una: latigazo en 60-80 ms, inercia que arrastra el cuerpo, paso atrás para no caer y vuelta a la guardia
clip('hitJab', .80, {.055: dict(hd=(-.62,.04,.16), ch=(-.14,0,.08), P=(-.06,0,-.05)), .13: dict(hd=(-.50,.04,.20), ch=(-.16,0,.08), P=(-.12,0,-.07), HL=(.28,.30,1.12), HR=(.20,-.32,1.14)), .34: dict(hd=(.16,0,.24), ch=(.12,0,.10), P=(-.06,0,-.10)), .56: dict(hd=(-.05,0,.20), P=(-.01,0,-.065))}, HERO)
clip('hitCross', 1.15, {.06: dict(hd=(-.78,.12,.62), ch=(-.24,.06,.34), sp=(-.10,0,.12), P=(-.10,.02,-.05)), .17: dict(hd=(-.62,.16,.80), ch=(-.34,.09,.44), sp=(-.14,0,.16), P=(-.27,.05,-.06), HL=(.12,.52,1.10), HR=(-.02,-.52,1.14), FR=(-.30,-.10,.05,-.55,.2), FL=(.16,.09,0,.12,.10)), .32: dict(P=(-.31,.04,-.13), FR=(-.46,-.12,0,-.60,0), hd=(-.20,.06,.40), ch=(-.10,.03,.20)), .55: dict(hd=(.22,0,.10), ch=(.20,0,.02), sp=(.08,0,0), P=(-.22,0,-.17), HL=(.30,.27,1.10), HR=(.20,-.29,1.12)), .85: dict(P=(-.06,0,-.09), FR=(-.24,-.10,.03,-.55,0), hd=(-.04,0,.22), FL=(.18,.09,0,.12,0))}, HERO)
clip('hitHook', 1.30, {.06: dict(hd=(-.10,-.62,-.90), ch=(-.02,-.26,-.42), sp=(0,-.14,-.12), P=(-.03,-.08,-.07)), .18: dict(hd=(-.04,-.70,-1.12), ch=(.02,-.40,-.62), sp=(0,-.20,-.18), hp=(.04,-.06,-.62), P=(-.08,-.25,-.12), HL=(.34,.06,1.00), HR=(.04,-.66,1.16), FR=(-.18,-.24,.05,-.55,.1)), .34: dict(P=(-.09,-.28,-.19), FR=(-.18,-.38,0,-.55,0), hd=(.16,-.34,-.50)), .62: dict(hd=(.20,.10,.05), ch=(.20,-.08,-.06), P=(-.06,-.17,-.17), HL=(.32,.20,1.08), HR=(.22,-.36,1.10)), .95: dict(hd=(-.06,.06,.34), P=(-.01,-.04,-.08), FR=(-.18,-.16,.03,-.55,0), ch=(.06,.02,.12))}, HERO)
clip('hitBody', 1.35, {.06: dict(ch=(.42,.08,.16), sp=(.32,.06,0), hd=(.34,0,.10), P=(-.15,.03,-.08), hp=(-.10,0,-.3)), .17: dict(ch=(.56,.10,.18), sp=(.40,.08,0), hd=(.18,0,.10), P=(-.29,.05,-.13), hp=(-.08,0,-.28), HL=(.30,.16,.95), HR=(.24,-.18,.98), FL=(.14,.09,.02,.12,.3), FR=(-.24,-.10,.03,-.55,.3)), .34: dict(P=(-.31,.03,-.22), FR=(-.40,-.10,0,-.55,0), FL=(.12,.09,0,.12,0), hd=(-.10,.05,.10)), .72: dict(ch=(.44,.02,.10), sp=(.30,0,0), hd=(-.24,-.05,.14), P=(-.22,0,-.23), HL=(.16,.17,.99), HR=(.12,-.19,1.0)), 1.05: dict(ch=(.16,0,.10), sp=(.12,0,.06), P=(-.07,0,-.11), FR=(-.24,-.10,.03,-.55,0), hd=(-.08,0,.20))}, HERO)
clip('hitUpper', 1.55, {.06: dict(hd=(-1.0,0,.10), ch=(-.34,0,0), sp=(-.20,0,0), P=(-.06,0,.03)), .20: dict(hd=(-1.05,.05,.12), ch=(-.55,0,.05), sp=(-.30,0,0), hp=(-.10,0,-.35), P=(-.22,0,.13), HL=(.02,.62,1.22), HR=(-.10,-.62,1.24), FL=(.16,.10,.10,.12,.6), FR=(-.24,-.12,.09,-.5,.8)), .38: dict(P=(-.40,0,-.02), FL=(-.02,.10,.05,.12,.3), FR=(-.46,-.12,0,-.5,.1), hd=(-.60,.05,.12), ch=(-.30,0,.05)), .50: dict(P=(-.44,0,-.20), FL=(-.10,.10,0,.12,0), FR=(-.52,-.12,0,-.5,0)), .78: dict(hd=(.30,-.06,.10), ch=(.32,0,0), sp=(.16,0,0), hp=(.05,0,-.42), P=(-.35,0,-.25), HL=(.10,.32,1.0), HR=(.02,-.34,1.0)), 1.05: dict(hd=(-.06,.05,.20), ch=(.12,0,.08), P=(-.20,0,-.13), FL=(.10,.09,.05,.12,0)), 1.28: dict(FL=(.18,.09,0,.12,0), FR=(-.34,-.10,.04,-.55,.1), P=(-.05,0,-.07)), 1.42: dict(FR=(-.18,-.10,0,-.55,0))}, HERO)
def shaken(c, t):
    a = 2*pi*t/BT; q = lambda k, f=0: sin(a*k+f); c['hd'] = (-.34+.22*q(5), .22*q(4,1), .20+.34*q(6,2)); c['ch'] = (-.16+.12*q(5,.6), .10*q(3), .16*q(5,1)); c['sp'] = (-.08+.06*q(4), .05*q(3,2), 0)
    c['P'] = (-.16+.03*q(5), .035*q(3), -.09+.02*q(4)); c['HL'] = (.16+.06*q(5), .50+.05*q(4), 1.10+.08*q(6)); c['HR'] = (.10+.06*q(4,2), -.52+.05*q(5), 1.12+.08*q(5,1)); c['FL'] = (.14,.09,0,.12,0); c['FR'] = (-.30,-.10,0,-.55,.2)
clip('shaken', BT, {}, HERO, True, 60, shaken)
clip('brace', .9, {.30: dict(P=(0,0,-.16), ch=(.16,0,.1), hd=(-.10,0,.2), HL=(.38,.13,1.40), HR=(.36,-.13,1.42)), .9: dict(P=(0,0,-.17), ch=(.16,0,.1), hd=(-.10,0,.2), HL=(.38,.13,1.40), HR=(.36,-.13,1.42))}, HERO, ends='start')
clip('power', 1.5, {.35: dict(P=(0,0,-.20), hp=(.1,0,0), ch=(.36,0,0), sp=(.15,0,0), hd=(.15,0,0), HL=(.30,.10,1.02), HR=(.30,-.10,1.02), FL=(.02,.12,0,.35,0), FR=(-.02,-.12,0,-.35,0)), .62: dict(P=(0,0,-.05), hp=(-.02,0,0), ch=(-.24,0,0), sp=(-.10,0,0), hd=(-.28,0,0), HL=(.05,.58,1.10), HR=(.05,-.58,1.10), EL=(-.6,.5,-1), ER=(-.6,-.5,-1)), 1.05: dict(P=(0,0,-.05), ch=(-.24,0,0), hd=(-.30,0,0), HL=(.05,.58,1.12), HR=(.05,-.58,1.12), FL=(.02,.12,0,.35,0), FR=(-.02,-.12,0,-.35,0))}, HERO, fx=lambda c, t: c.update(hd=add(c['hd'], .03*sin(t*70)*(.6 < t < 1.05), 0, 0)))
clip('cheer', 1.1, {.18: dict(P=(0,0,-.16), hp=(.1,0,0), HR=(.20,-.25,1.05), HL=(.15,.32,1.05), hd=(0,0,0)), .42: dict(P=(0,0,.02), hp=(0,0,.12), ch=(-.12,0,.15), hd=(-.28,0,-.05), HR=(.16,-.30,1.98), ER=(.1,-1,-.2), HL=(.10,.38,1.02), FL=(.05,.03,.0,.1,.3), FR=(-.05,-.03,0,-.2,.3)), .80: dict(P=(0,0,-.03), HR=(.16,-.30,1.95), ER=(.1,-1,-.2), hd=(-.25,0,-.05), ch=(-.10,0,.15), hp=(0,0,.12), FL=(.05,.03,0,.1,0), FR=(-.05,-.03,0,-.2,0))})

print('PASO', json.dumps(SPEED)); print('CLIPS', json.dumps(CLIPS)); print('TRIS', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})
export(OUT, True); print('OK', os.path.getsize(OUT))
