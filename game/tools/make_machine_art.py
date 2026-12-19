"""Draws the Lucky Mochi Machine (no PixelLab generations):  py tools/make_machine_art.py
Writes public/assets/mochi_hollow/world/machine/{cabinet,knob,window,world}.png. Coordinates match src/ui/machineWindow.ts."""
import math, pathlib
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
OUT = pathlib.Path(__file__).resolve().parent.parent / 'public/assets/mochi_hollow/world/machine'; OUT.mkdir(parents=True, exist_ok=True)
S = 2   # supersampling
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
INK = rgb('#3e2c4a')
GOLD = ['#fff3c4', '#f6cf6a', '#d9982f', '#a8661f']

def ramp(size, stops, horizontal=False):
    w, h = size; n = w if horizontal else h; t = np.linspace(0, len(stops) - 1, n); c = np.array([rgb(s) for s in stops], float)
    i = np.minimum(t.astype(int), len(stops) - 2); line = c[i] + (c[i + 1] - c[i]) * (t - i)[:, None]
    a = np.tile(line[None], (h, 1, 1)) if horizontal else np.tile(line[:, None], (1, w, 1))
    return Image.fromarray(a.astype('uint8'), 'RGB')

class Art:
    def __init__(s, w, h): s.im = Image.new('RGBA', (w * S, h * S))
    def mask(s, draw): m = Image.new('L', s.im.size); draw(ImageDraw.Draw(m)); return m
    def rr(s, x0, y0, x1, y1, r): return s.mask(lambda d: d.rounded_rectangle([x0 * S, y0 * S, x1 * S, y1 * S], r * S, fill=255))
    def ell(s, x0, y0, x1, y1): return s.mask(lambda d: d.ellipse([x0 * S, y0 * S, x1 * S, y1 * S], fill=255))
    def poly(s, pts): return s.mask(lambda d: d.polygon([(x * S, y * S) for x, y in pts], fill=255))
    def fill(s, m, stops, horizontal=False, alpha=1.0):
        box = m.getbbox(); layer = Image.new('RGBA', s.im.size); layer.paste(ramp((box[2] - box[0], box[3] - box[1]), stops, horizontal), box[:2]); layer.putalpha(m.point(lambda v: int(v * alpha)))
        s.im = Image.alpha_composite(s.im, layer)
    def edge(s, m, w, col=INK):
        n = int(w * S / 2); x0, y0, x1, y1 = m.getbbox(); box = (max(0, x0 - n - 2), max(0, y0 - n - 2), min(m.width, x1 + n + 2), min(m.height, y1 + n + 2))
        part = m.crop(box)
        for _ in range(n): part = part.filter(ImageFilter.MaxFilter(3)) if _ % 2 else ImageChops.lighter(part, ImageChops.lighter(ImageChops.lighter(ImageChops.offset(part, 1, 0), ImageChops.offset(part, -1, 0)), ImageChops.lighter(ImageChops.offset(part, 0, 1), ImageChops.offset(part, 0, -1))))
        big = Image.new('L', m.size); big.paste(part, box[:2]); layer = Image.new('RGBA', s.im.size, col + (0,)); layer.putalpha(big); s.im = Image.alpha_composite(s.im, layer)
    def solid(s, m, stops, ink=4, horizontal=False): s.edge(m, ink * 2); s.fill(m, stops, horizontal)
    def glow(s, m, col, blur, alpha):
        b = m.filter(ImageFilter.GaussianBlur(blur * S)).point(lambda v: int(v * alpha)); layer = Image.new('RGBA', s.im.size, col + (0,)); layer.putalpha(b); s.im = Image.alpha_composite(s.im, layer)
    def cut(s, m): s.im.putalpha(ImageChops.subtract(s.im.getchannel('A'), m))
    def out(s, name, size=None):
        im = s.im.resize(size or (s.im.width // S, s.im.height // S), Image.LANCZOS)
        im.save(OUT / name, optimize=True); return im

WINDOWS = [(46, 194), (153, 194), (260, 194)]; WW, WH = 94, 142
PLUM = ['#a989c4', '#7f62a3', '#5b4480']
def cabinet():
    a = Art(480, 650)
    a.glow(a.ell(20, 606, 400, 646), INK, 8, .45)
    for x, s in ((118, -1), (282, 1)):                                  # Mochi ears on the sign
        ear = a.poly([(x + s * (36 * math.cos(t) * .62 + 10), 58 + 50 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 60)]); a.solid(ear, ['#fff6ea', '#f3d9d9'])
        inner = a.poly([(x + s * (19 * math.cos(t) * .62 + 10), 60 + 35 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 60)]); a.fill(inner, ['#ffc2cf', '#f094ac'])
    a.solid(a.rr(14, 560, 386, 630, 24), GOLD); a.fill(a.rr(26, 572, 374, 618, 16), ['#8f70b4', '#4f3a70'])
    a.solid(a.rr(24, 150, 376, 576, 36), GOLD, horizontal=False)        # body
    a.fill(a.rr(34, 160, 366, 566, 28), PLUM); a.fill(a.rr(42, 166, 82, 556, 20), ['#ffffff', '#c9b2e0'], alpha=.20)
    a.solid(a.rr(36, 60, 364, 176, 50), GOLD); a.fill(a.rr(48, 72, 352, 164, 40), ['#f58aa8', '#d4557f', '#a83a68'])   # sign
    a.fill(a.rr(66, 78, 334, 104, 13), ['#ffffff', '#ffd4e0'], alpha=.35)
    frame = a.rr(34, 182, 366, 348, 20); a.solid(frame, GOLD, 3)
    for x, y in WINDOWS: a.edge(a.rr(x, y, x + WW, y + WH, 12), 6); 
    for x, y in WINDOWS: a.cut(a.rr(x, y, x + WW, y + WH, 12))
    star = lambda cx, cy, r: a.poly([(cx + (r if i % 2 == 0 else r * .48) * math.sin(i * math.pi / 5), cy - (r if i % 2 == 0 else r * .48) * math.cos(i * math.pi / 5)) for i in range(10)])
    a.solid(a.rr(62, 366, 338, 424, 26), ['#5a4380', '#3e2c5c'], 3)       # ledge with jewels
    for x, c in ((104, ['#c8f5dd', '#55bf8f']), (296, ['#cfeaff', '#5a9fe0'])): a.solid(a.ell(x - 17, 378, x + 17, 412), c, 3); a.fill(a.ell(x - 9, 382, x + 3, 391), ['#ffffff', '#ffffff'], alpha=.7)
    a.solid(star(200, 396, 26), GOLD, 3); a.solid(star(146, 396, 13), GOLD, 2); a.solid(star(254, 396, 13), GOLD, 2)
    a.solid(a.rr(88, 444, 312, 548, 30), GOLD); a.fill(a.rr(100, 456, 300, 540, 22), ['#241a36', '#4a3768'])   # egg tray
    a.fill(a.ell(112, 510, 288, 546), ['#f6a9bd', '#d4557f'])
    a.solid(a.rr(372, 296, 418, 372, 14), GOLD); a.solid(a.ell(386, 314, 426, 354), ['#8f70b4', '#4f3a70'], 3)      # lever mount, pivot (406, 334)
    return a

def knob():
    a = Art(72, 72); a.solid(a.ell(8, 8, 64, 64), ['#ff9db4', '#e2456f', '#a3224e']); a.fill(a.ell(18, 14, 40, 32), ['#ffffff', '#ffd0dc'], alpha=.8); return a

def window():
    w, h = 690, 1130; a = Art(w, h); m = a.rr(6, 6, w - 6, h - 6, 44); a.solid(m, GOLD, 3); inner = a.rr(18, 18, w - 18, h - 18, 34); a.fill(inner, ['#5f4687', '#49346e', '#33244f'])
    cx, cy = 226 * S, 470 * S; rays = Image.new('L', a.im.size); d = ImageDraw.Draw(rays)      # soft rays behind the machine
    for i in range(18):
        q = i * math.pi / 9; d.polygon([(cx, cy), (cx + 1500 * S * math.cos(q), cy + 1500 * S * math.sin(q)), (cx + 1500 * S * math.cos(q + .17), cy + 1500 * S * math.sin(q + .17))], fill=255)
    yy, xx = np.mgrid[0:a.im.height, 0:a.im.width]; fall = np.clip(1 - np.hypot(xx - cx, yy - cy) / (620 * S), 0, 1) ** 1.3
    rm = Image.fromarray((np.array(rays) * fall * .22).astype('uint8')); layer = Image.new('RGBA', a.im.size, rgb('#ffe0a0') + (0,)); layer.putalpha(ImageChops.multiply(rm, inner)); a.im = Image.alpha_composite(a.im, layer)
    ring = ImageChops.subtract(a.rr(26, 26, w - 26, h - 26, 28), a.rr(28, 28, w - 28, h - 28, 27)); a.fill(ring, GOLD[:3], alpha=.65)
    for x in (44, w - 44):
        for y in (h - 44,): a.solid(a.poly([(x, y - 12), (x + 9, y), (x, y + 12), (x - 9, y)]), GOLD, 1.5)
    return a

def rod(a, p):
    x, y = 406 + 22, 334 + (-150 + 300 * p)
    m = a.mask(lambda d: d.line([(406 * S, 334 * S), (x * S, y * S)], fill=255, width=12 * S)); a.solid(m, ['#f4f0f8', '#a99bb8'], 3); return x, y

if __name__ == '__main__':
    c = cabinet(); c.out('cabinet.png'); k = knob(); k.out('knob.png'); window().out('window.png')
    w = c; back = Art(480, 650)                                                                    # the map version: lever up, three stars showing
    for x, y in WINDOWS: back.fill(back.rr(x - 4, y - 4, x + WW + 4, y + WH + 4, 12), ['#fffaf0', '#f0dcc0'])
    back.im = Image.alpha_composite(back.im, w.im)
    for (x, y), col in zip(WINDOWS, (['#ffe9a0', '#e8a83c'], ['#ffc2d4', '#e2608a'], ['#bfe9ff', '#5a9fe0'])):
        cx, cy = x + WW / 2, y + WH / 2; back.solid(back.poly([(cx + (34 if i % 2 == 0 else 17) * math.sin(i * math.pi / 5), cy - (34 if i % 2 == 0 else 17) * math.cos(i * math.pi / 5)) for i in range(10)]), col, 3)
    x, y = rod(back, 0); kk = k.im; back.im.alpha_composite(kk, (int((x - 36) * S), int((y - 36) * S)))
    back.out('world.png', (240, 325))
    P = Image.new('RGB', (1500, 1130), (150, 185, 120)); 
    for n, pos in (('window.png', (0, 0)), ('cabinet.png', (60, 180)), ('cabinet.png', (760, 20)), ('world.png', (1240, 20)), ('knob.png', (1240, 400))): i = Image.open(OUT / n).convert('RGBA'); P.paste(i, pos, i)
    import sys
    if len(sys.argv) > 1: P.save(sys.argv[1])
