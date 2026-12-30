"""Esqueleto del luchador y utilidades de animación, compartidos por luchador.py y epico.py. Importar después de reset()."""
from lib import *
# ---------------------------------------------------------------- esqueleto
B = {'hips': (None,(0,0,.82),(0,0,.95)), 'spine': ('hips',(0,0,.95),(0,0,1.10)), 'chest': ('spine',(0,0,1.10),(0,0,1.42)), 'head': ('chest',(0,0,1.46),(0,0,1.90))}
for s, S in ((1,'.L'),(-1,'.R')):
    m = lambda p: (p.x*s, p.y, p.z)
    B['clavicle'+S] = ('chest', (.06*s,0,1.40), m(SH)); B['upperarm'+S] = ('clavicle'+S, m(SH), m(EL)); B['forearm'+S] = ('upperarm'+S, m(EL), m(WR)); B['hand'+S] = ('forearm'+S, m(WR), (WR.x*s,0,WR.z-.2))
    B['thigh'+S] = ('hips', m(HP), m(KN)); B['shin'+S] = ('thigh'+S, m(KN), m(AN)); B['foot'+S] = ('shin'+S, m(AN), (AN.x*s,-.2,.04))
arm = armature('rig', B)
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
        # el hombro acompaña al puño: se adelanta al extender el brazo y se encoge al subirlo
        fw = c['H'+S][0]-c['P'][0]-.32; hi = c['H'+S][2]-1.36; rot['clavicle.'+S] = R(0, -s*max(-.12, min(.34, .42*hi)), -s*max(-.40, min(.42, .62*fw)))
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
def shiver(a, hz, t0=0):
    def f(c, t):
        k = a*sstep(t0, t0+.5, t); c['HR'] = add(c['HR'], k*sin(t*hz), k*cos(t*hz*1.3), k*sin(t*hz*.8+1)); c['ch'] = add(c['ch'], k*.5*sin(t*hz*1.1), 0, k*.5*cos(t*hz)); c['P'] = add(c['P'], 0, 0, k*.4*sin(t*hz*.9))
    return f
CH = dict(P=(-.12,-.04,-.27), hp=(.10,0,-.75), sp=(.08,0,-.15), ch=(.10,0,-.38), hd=(-.10,0,1.05), HR=(-.22,-.36,1.02), ER=(-1,-.5,.1), HL=(.58,.10,1.32), EL=(-.1,.8,-.7), FL=(.34,.04,0,.08,0), FR=(-.34,-.06,0,-.85,0))
