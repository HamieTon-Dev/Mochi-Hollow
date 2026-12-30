"""Colour-correct PixelLab loops: undo global drift, use only the still picture's own colours, freeze what did not move."""
import sys
import numpy as np
from PIL import Image
from pathlib import Path
T = Path('SCRATCH')   # folder with cook/, cook2/ and cook2/an/ (PixelLab downloads)
A = T / 'cook2/an'; OUT = T / 'cook2/loop'; OUT.mkdir(exist_ok=True)
names = sys.argv[1:] or [c + str(i) for c in 'wheat sugar rice peach corn apple pineapple mango starberry moonmelon'.split() for i in range(3)]
def still(n):
    m = {'wheat0': 'cook/p0', 'wheat1': 'cook/p1', 'wheat2': 'cook2/wheat_grand', 'sugar0': 'cook/p2', 'sugar1': 'cook/p3', 'sugar2': 'cook2/sugar_grand', 'starberry0': 'cook2/starberry0_fix', 'starberry2': 'cook2/starberry2_fix'}
    return np.array(Image.open(T / (m.get(n, 'cook2/' + n) + '.png')).convert('RGBA'))
def palette(a):
    im = Image.fromarray(a[..., :3][a[..., 3] > 128].reshape(1, -1, 3)).quantize(96, method=Image.Quantize.MEDIANCUT)
    return np.array(im.getpalette()[:96 * 3]).reshape(-1, 3).astype(float)
for n in names:
    s = still(n); S = s[..., :3].astype(float); so = s[..., 3] > 128; P = palette(s); out = [s.copy()]; out[0][~so] = 0; out[0][so, 3] = 255
    st = []
    for i in range(1, 7):
        f = np.array(Image.open(A / f'{n}_{i}.png').convert('RGBA')); F = f[..., :3].astype(float); fo = f[..., 3] > 128; both = so & fo
        X = np.c_[F[both], np.ones(both.sum())]; w = np.ones(len(X))
        for _ in range(8):   # robust fit: moving pixels count little
            M = np.linalg.lstsq(X * w[:, None], S[both] * w[:, None], rcond=None)[0]; r = np.abs(X @ M - S[both]).mean(1); w = 1 / (1 + (r / 12) ** 2)
        G = np.clip(np.c_[F.reshape(-1, 3), np.ones(F.size // 3)] @ M, 0, 255).reshape(F.shape)
        d = np.abs(G - S).mean(-1); keep = both & (d < 26)
        q = P[((G[fo][:, None] - P[None]) ** 2).sum(-1).argmin(1)]
        o = np.zeros_like(s); o[fo, :3] = q; o[fo, 3] = 255; o[keep, :3] = S[keep]
        out.append(o); st.append(round(float((fo & ~keep).sum() / so.sum()), 2))
    print(n, 'moved', st)
    Image.fromarray(np.concatenate(out, 1)).save(OUT / f'{n}.png')
for k in range(0, len(names), 10):
    g = names[k:k + 10]; o = Image.new('RGB', (7 * 168, len(g) * 170), '#8db36b')
    for r, n in enumerate(g):
        im = Image.open(OUT / f'{n}.png'); im = im.crop((0, im.height - 168, im.width, im.height)); o.paste(im, (0, r * 170), im)
    o.save(T / f'loops{k // 10}.png')
# loops that flashed or grew odd bits: our own sway, 1-2 px, only where leaves and stems are
from PIL import ImageFilter
import colorsys
def sway(n, hue, amp=1.7, top=None):
    s = still(n); H, W = s.shape[:2]; so = s[..., 3] > 128; s[~so] = 0; s[so, 3] = 255
    v = s[..., :3] / 255; hsv = np.array([[colorsys.rgb_to_hsv(*v[y, x]) if so[y, x] else (0, 0, 0) for x in range(W)] for y in range(H)])
    m = so & (hsv[..., 0] * 360 > hue[0]) & (hsv[..., 0] * 360 < hue[1]) & (hsv[..., 1] > hue[2])
    if top: m[top:] = False
    soft = np.array(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.BoxBlur(5))) / 255
    w = np.clip((soft - .28) * 2.6, 0, 1); yy, xx = np.mgrid[0:H, 0:W]; out = [s]
    for t in range(1, 7):
        a = 2 * np.pi * t / 7; d = np.round(amp * w * np.sin(a + xx * .035 + yy * .02) - amp * w * np.sin(xx * .035 + yy * .02) * 1.0).astype(int)
        d = np.clip(d, -2, 2); f = s[yy, np.clip(xx - d, 0, W - 1)]; out.append(f)
    Image.fromarray(np.concatenate(out, 1)).save(OUT / f'{n}.png')
G = (55, 175, .18)
if not sys.argv[1:] or 'sway' in sys.argv:
    for n in ('sugar0', 'peach0', 'corn0', 'apple0', 'apple2', 'mango2'): sway(n, G)
    for n, top in (('starberry0', 106), ('starberry1', 122), ('starberry2', 122), ('moonmelon0', 112), ('moonmelon1', 120), ('moonmelon2', 118)): sway(n, (150, 235, .15), 1.7, top)
    for n, order in (('corn2', (0, 1, 2, 3, 4, 3, 2)),):
        im = Image.open(OUT / f'{n}.png'); o = Image.new('RGBA', im.size)
        for i, j in enumerate(order): o.paste(im.crop((j * 168, 0, j * 168 + 168, im.height)), (i * 168, 0))
        o.save(OUT / f'{n}.png')
    im = np.array(Image.open(OUT / 'wheat1.png')); white = (im[..., :3].min(-1) > 205) & (im[..., 3] > 0); im[white & (np.arange(168)[:, None] < 90)] = 0; Image.fromarray(im).save(OUT / 'wheat1.png')
    g = ['sugar0', 'peach0', 'corn0', 'corn2', 'apple0', 'apple2', 'mango2', 'wheat1', 'starberry0', 'starberry1', 'starberry2', 'moonmelon0', 'moonmelon1', 'moonmelon2']
    o = Image.new('RGB', (7 * 168, len(g) * 140), '#8db36b')
    for r, n in enumerate(g):
        im = Image.open(OUT / f'{n}.png'); im = im.crop((0, im.height - 156, im.width, im.height - 16)); o.paste(im, (0, r * 140), im)
    o.save(T / 'cmp.png')
if not sys.argv[1:] or 'sway' in sys.argv: sway('wheat2', (33, 60, .45), 1.7, 112)
