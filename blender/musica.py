"""Música original de los dos regalos grandes: 8 s a 150 bpm (golpe en 4,8 s = compás 4) y cola. Uso: python blender/musica.py assets/audio   (numpy y ffmpeg)"""
import sys, os, subprocess, wave, numpy as np
SR = 44100; B = .4; L = 10.6; N = int(SR*L); OUT = sys.argv[1]; rng = np.random.default_rng(4)
hz = lambda m: 440*2**((m-69)/12)
def env(n, a, r, s=1., curve=4.):
    t = np.arange(n)/SR; d = n/SR; e = np.minimum(1, t/a)*np.minimum(1, np.maximum(0, d-t)/r); return e**1.3*(s+(1-s)*np.exp(-t*curve))
class Mix:
    def __init__(s): s.dry = np.zeros((2, N)); s.wet = np.zeros((2, N))
    def add(s, x, t, g=1., pan=0., wet=.35):
        i = int(t*SR); n = min(len(x), N-i)
        if n <= 0: return
        lr = np.array([np.cos((pan+1)*np.pi/4), np.sin((pan+1)*np.pi/4)])[:, None]*g*1.3; s.dry[:, i:i+n] += lr*x[:n]; s.wet[:, i:i+n] += lr*x[:n]*wet
def tone(m, d, a, r, bright, voices=3, det=.0035, vib=0., form=None, open_=0., s=.8):
    """suma de armónicos por voz; bright: caída de los armónicos; open_: el brillo se abre con la nota"""
    n = int(d*SR); t = np.arange(n)/SR; x = np.zeros(n); e = env(n, a, r, s); f0 = hz(m)
    for v in range(voices):
        f = f0*(1+det*(v-(voices-1)/2)); ph = 2*np.pi*(f*t+rng.random())+vib*np.sin(2*np.pi*(5.2+.4*v)*t+v)*np.minimum(1, t/.25)*f/80
        for h in range(1, int(min(34, 9000/f0))+1):
            w = h**-bright
            if form: w *= .06+sum(g*np.exp(-((h*f0-c)/b)**2) for c, b, g in form)
            x += w*np.sin(h*ph)*(np.minimum(1, (t/a)*4/h) if open_ else 1)
    return x*e/voices
AH = [(720, 170, 1.), (1150, 200, .75), (2700, 420, .35)]
def choir(M, t, d, g, pan=0): [M.add(tone(m, d, .10, .22, .55, 4, .006, .9, AH, s=1.), t, g, pan+p, .8) for m, p in ((M_, .5*((i % 2)*2-1)) for i, M_ in enumerate(choir.notes))]
def brass(M, m, t, d, g, pan=0.): M.add(tone(m, d, .035, .10, .85, 3, .004, .15, open_=1, s=.72), t, g, pan, .4)
def stab(M, m, t, g, pan): M.add(tone(m, .13, .006, .07, .95, 2, .006, s=.4, ), t, g, pan, .3)
def taiko(M, t, g, f=62, d=.75):
    n = int(d*SR); q = np.arange(n)/SR; x = np.sin(2*np.pi*(f*q+f*1.5*.045*(1-np.exp(-q/.045))))*np.exp(-q*6.5)+.5*np.convolve(rng.normal(size=n), np.ones(24)/24, 'same')*np.exp(-q*38)*3; M.add(np.tanh(x*1.6), t, g, rng.uniform(-.25, .25), .45)
def noise(d, lo, hi): 
    n = int(d*SR); F = np.fft.rfft(rng.normal(size=n)); f = np.fft.rfftfreq(n, 1/SR); F *= (f > lo)*(f < hi)/np.sqrt(np.maximum(f, 40)/1000); x = np.fft.irfft(F, n); return x/np.abs(x).max()
def crash(M, t, g, d=2.6): q = np.arange(int(d*SR))/SR; M.add(noise(d, 3000, 15000)*np.exp(-q*2.4), t, g, .15, .5)
def riser(M, t, d, g): q = np.arange(int(d*SR))/SR/d; M.add(noise(d, 500, 9000)*q**2.6, t, g, 0, .3); f = 130*2**(2*q); M.add(np.sin(2*np.pi*np.cumsum(f)/SR)*q**2*.6, t, g, 0, .4)
def boom(M, t, g):
    q = np.arange(int(3*SR))/SR; M.add(np.tanh(2.2*np.sin(2*np.pi*(30*q+5.5*(1-np.exp(-q/.09))))*np.exp(-q*1.5)), t, g, 0, .15); M.add(noise(3, 40, 1800)*np.exp(-q*3.2), t, g*.7, 0, .5)
def master(M, name):
    q = np.arange(int(2.4*SR))/SR; W = np.zeros((2, N))
    for c in range(2): ir = rng.normal(size=len(q))*np.exp(-q*2.9); ir[:int(.012*SR)] = 0; n = N+len(ir); W[c] = np.fft.irfft(np.fft.rfft(M.wet[c], n)*np.fft.rfft(ir, n), n)[:N]
    x = M.dry+W*.030; x /= np.percentile(np.abs(x), 99.6); x = np.tanh(x*1.15)*.93; x[:, -int(.9*SR):] *= np.linspace(1, 0, int(.9*SR))**1.5
    w = os.path.join(OUT, name+'.wav'); f = wave.open(w, 'wb'); f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((x.T*32767).astype('<i2').tobytes()); f.close()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-c:a', 'libmp3lame', '-b:a', '128k', os.path.join(OUT, name+'.mp3')], check=True); os.remove(w)

def song(name, chords, bass, tune, arp, kicks, dark):
    """chords/bass: por compás de 1,6 s; 0-2 preparación, 3-4 clímax, acorde final en 8 s"""
    M = Mix(); hit = 12*B
    for b in range(5):
        t = b*4*B; big = b >= 3; choir.notes = chords[b]; d = 4*B*(.90 if b == 2 else 1.06); choir(M, t, d, (.10, .15, .22, .42, .42)[b])
        for m in (bass[b], bass[b]+12): brass(M, m, t, d, (.30, .40, .50, .85, .85)[b]*(.8 if m > bass[b] else 1))
        if b != 2 or True:
            for i in range(16):                       # ostinato de cuerdas en semicorcheas
                if b == 2 and i >= 14: break          # silencio justo antes del golpe
                p = arp[i % len(arp)]; m = chords[b][p % len(chords[b])]+12*(p//len(chords[b])); a = (1.25 if i % 4 == 0 else .8)*(.16+.05*b); stab(M, m, t+i*B/4, a*1.6, -.45); stab(M, m-12, t+i*B/4, a*1.8, .45)
        for i in kicks[b]: taiko(M, t+i*B/4, .62 if not big else .95, 58 if i % 4 == 0 else 78)
    for m, t, d in tune:
        big = t >= 12; g = .34 if not big else .62
        for o in ((0,) if not big else (0, 12)): brass(M, m+o, t*B, d*B, g*(1 if o == 0 else .5), .12)
        if big: brass(M, m-12, t*B, d*B, .40, -.2)
    riser(M, 4*B, 7.6*B, .55); boom(M, 0, .8); crash(M, 0, .25, 1.6); boom(M, hit, 1.7); crash(M, hit, .75); crash(M, 16*B, .5); boom(M, 16*B, .8)
    for i in range(6): taiko(M, 8*B-.4+i*.066, .25+.08*i, 78)
    e = 20*B; choir.notes = chords[5]; choir(M, e, 2.2, .45); [brass(M, m, e, 1.9, .8) for m in (bass[5], bass[5]+12, *[c for c in chords[5]])]; boom(M, e, 1.3); crash(M, e, .6); taiko(M, e, 1.1, 50, 1.2); master(M, name)
P0 = [0, 6, 8, 14]; P1 = [0, 3, 6, 8, 11, 14]; P2 = [0, 2, 4, 6, 8, 9, 10, 11, 12, 13]; P3 = [0, 3, 4, 6, 8, 11, 12, 14, 15]
# Puño Solar: re menor heroico que acaba en re mayor
song('solar', [[62,65,69], [58,65,70], [57,64,69,73], [62,65,69,74], [58,65,70,74], [62,66,69,74]], [38,34,33,38,34,38],
     [(62,4,1.5),(65,5.5,.5),(69,6,2),(69,8,1),(70,9,1),(73,10,1.5), (74,12,1.5),(69,13.5,.5),(74,14,1),(77,15,1),(76,16,1.5),(72,17.5,.5),(74,18,2)], [0,1,2,1,3,2,1,2], [P0,P1,P2,P3,P3], False)
# Puño Meteórico: do menor oscuro, con segundo grado rebajado
song('meteoro', [[60,63,67], [61,65,68], [59,62,65,68], [60,63,67,72], [56,63,68,72], [60,63,67,72]], [36,37,35,36,32,36],
     [(60,2,1),(61,3,1),(60,4,1),(63,5,1),(61,6,2),(65,8,1),(68,9,1),(71,10,1.5), (72,12,1),(67,13,.5),(68,13.5,.5),(67,14,1),(63,15,1),(68,16,1),(67,17,1),(65,18,1),(62,19,1)], [0,0,1,0,0,2,0,1], [P1,P3,P2,P3,P3], True)
