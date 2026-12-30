"""Cuatro bocanadas de humo volumétrico en un atlas de 512 px. R = opacidad, G = luz desde arriba, B = grosor. Uso: python blender/humo.py assets/textures/humo.webp"""
import sys, numpy as np
from PIL import Image
S = 96; rng = np.random.default_rng(8); g = (np.arange(S)+.5)/S*2-1; X, Y, Z = np.meshgrid(g, g, g, indexing='ij')
def fbm():
    out = np.zeros((S,)*3); f = np.fft.fftfreq(S)*S; K = np.sqrt(sum(a*a for a in np.meshgrid(f, f, f, indexing='ij'))); n = np.fft.fftn(rng.normal(size=(S,)*3))*np.where((K > 2) & (K < 26), np.maximum(K, 1)**-2.1, 0); out = np.fft.ifftn(n).real; return out/out.std()
T = []
for _ in range(4):
    r = np.sqrt(X*X+Y*Y+Z*Z); d = np.clip((.62-r+.13*fbm())*7, 0, 1)*np.clip((.97-r)*9, 0, 1); k = .11
    sh = np.exp(-np.cumsum(d[:, ::-1], 1)[:, ::-1]*k*.75); sh = .5*sh+.5*np.exp(-np.cumsum(d[::-1], 0)[::-1]*k*.75); tr = np.exp(-np.cumsum(d, 2)*k*1.6); w = d*tr; a = 1-tr[:, :, -1]; l = (w*sh).sum(2)/np.maximum(w.sum(2), 1e-4); th = np.clip(d.sum(2)/S*1.5, 0, 1)
    l = np.where(a > .02, l, .6); im = np.stack([a, np.clip((l-.12)*1.35, 0, 1), th], 2)[:, ::-1].transpose(1, 0, 2); T.append(np.asarray(Image.fromarray((im*255).astype('u1')).resize((256, 256), Image.BICUBIC)))
Image.fromarray(np.vstack([np.hstack(T[:2]), np.hstack(T[2:])])).save(sys.argv[1], quality=82, method=6)
