"""Banda sonora del video (20 s, sin voz): entrada y cierre nuevos con los mismos instrumentos que los temas del juego, y en medio el tema real del Puño Solar.
Uso: python video/musica.py CARPETA   (CARPETA contiene sfx.f32 de video/render.cjs; escribe audio.wav). Necesita numpy, scipy y ffmpeg."""
import sys, os, subprocess, numpy as np
from scipy.io import wavfile
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); DIR = sys.argv[1]
src = open(os.path.join(ROOT, 'blender', 'musica.py')).read().split("def song(")[0].replace('L = 10.6', 'L = 20.0'); exec(src)   # instrumentos del juego
START, HIT = 7.0, 11.8      # el tema solar entra en 7,0 s para que su golpe (4,8 s) caiga en el impacto
M = Mix(); bar = 1.6
# entrada: re menor lento y pesado; 0,6 + 4 compases = 7,0 s
boom(M, 0, .9); choir.notes = [50, 57, 62]; choir(M, 0, .8, .22); brass(M, 26, 0, .8, .5); brass(M, 38, 0, .8, .4)
for b, (ch, ba) in enumerate([([62, 65, 69], 38), ([58, 65, 70], 34), ([57, 64, 69], 33), ([62, 65, 69, 74], 38)]):
    t = .6+b*bar; choir.notes = ch; choir(M, t, bar*1.05, .16+.04*b)
    for m in (ba-12, ba): brass(M, m, t, bar*1.02, .45+.05*b)
    for i in range(16):
        if b == 2 and i >= 12: break                 # respiro antes del regalo
        m = ch[[0, 0, 1, 0, 2, 0, 1, 0][i % 8]]; stab(M, m-12, t+i*B/4, .26 if i % 4 else .42, .4 if i % 2 else -.4)
    for i in (0, 6, 8) if b < 3 else (0, 3, 6, 8, 10, 12, 13, 14, 15): taiko(M, t+i*B/4, .75, 55 if i % 8 == 0 else 74)
for m, t, d in [(62, 1.4, .8), (65, 2.2, .4), (69, 2.6, 1.1), (74, 3.8, .8), (72, 4.6, .35)]: brass(M, m, t, d, .5, .15)
boom(M, 1.45, .8); crash(M, 1.45, .35, 1.8)
riser(M, 4.2, .8, .5); boom(M, 5.0, 1.1); crash(M, 5.0, .55)          # el regalo
for i, m in enumerate([74, 78, 81, 86, 90, 93]): M.add(tone(m, 1.6, .004, .6, 1.5, 2, .003, s=.15), 5.0+i*.055, .30, -.5+i*.2, .9)
riser(M, 5.8, 1.2, .5)
# cierre: re mayor, pregunta en 16,6 y llamada en 17,75
for b, (ch, ba, t, d) in enumerate([([62, 66, 69], 38, 15.3, 1.3), ([58, 62, 65, 70], 34, 16.6, 1.15), ([62, 66, 69, 74], 38, 17.75, 1.9)]):
    choir.notes = ch; g = (.2, .34, .5)[b]; choir(M, t, d, g); [brass(M, m, t, d, (.35, .6, .9)[b]) for m in (ba-12, ba)]
    if b: [brass(M, m, t, d*.9, .4+.1*b, .12) for m in ch[1:]]; boom(M, t, .7+.3*b); crash(M, t, .35+.15*b)
    if b < 2:
        n = round(d/(B/4))
        for i in range(n): stab(M, ch[[0, 1, 2, 1][i % 4]], t+i*d/n, .45, .4 if i % 2 else -.4)
        for i in range(0, n, 3 if b else 4): taiko(M, t+i*d/n, .8, 60)
for i in range(6): taiko(M, 17.75-.4+i*.066, .3+.1*i, 78)
for i in (0, 4, 8, 10, 12, 13, 14, 15): taiko(M, 17.75+i*B/4, .8, 58 if i % 4 == 0 else 76)
q = np.arange(int(2.4*SR))/SR; W = np.zeros((2, N))
for c in range(2): ir = rng.normal(size=len(q))*np.exp(-q*2.9); ir[:int(.012*SR)] = 0; n = N+len(ir); W[c] = np.fft.irfft(np.fft.rfft(M.wet[c], n)*np.fft.rfft(ir, n), n)[:N]
x = M.dry+W*.030; x /= np.percentile(np.abs(x), 99.7); x = np.tanh(x*1.1)*.8
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ROOT, 'assets/audio/solar.mp3'), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
solar = np.frombuffer(raw, '<f4').reshape(-1, 2).T; t = np.arange(N)/SR
x *= np.interp(t, [0, 6.9, 7.25, 15.0, 15.3, 20], [1, 1, 0, 0, 1, 1]); i = int(START*SR); n = min(solar.shape[1], N-i)
x[:, i:i+n] += solar[:, :n]*.95*np.interp(t[i:i+n], [7, 7.15, 15.3, 16.6], [0, 1, 1, 0])
fx = np.fromfile(os.path.join(DIR, 'sfx.f32'), '<f4').reshape(-1, 2).T[:, :N]
y = x*.72+np.tanh(fx*.8)*.55; y = np.tanh(y*1.05); y[:, -int(.35*SR):] *= np.linspace(1, 0, int(.35*SR)); y *= .89/np.abs(y).max()
wavfile.write(os.path.join(DIR, 'audio.wav'), SR, (y.T*32767).astype('<i2')); print('ok', np.abs(y).max())
