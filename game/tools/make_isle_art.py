"""Art of Paradise Island made from what is already drawn: the mended pier (built from the broken pier's own planks and posts), copies of the sample
pieces, and eight small pixel fish. No generations.   py tools/make_isle_art.py"""
import math, pathlib, shutil
import numpy as np
from PIL import Image
G = pathlib.Path(__file__).resolve().parent.parent; RAW = G.parent / 'work/raw/paradise'; OUT = G / 'public/assets/mochi_hollow/world/isle'
OUT.mkdir(parents=True, exist_ok=True)
for n in ('coco', 'hut', 'boat'): Image.open(RAW / f'{n}.png').convert('RGBA').save(OUT / f'{n}.png', optimize=True)

# ---- the pier: 256 wide, 360 high for both, the shore end at the same place
src = Image.open(RAW / 'pier.png').convert('RGBA'); UP = 104
broken = Image.new('RGBA', (256, 256 + UP)); broken.alpha_composite(src, (0, UP)); broken.save(OUT / 'pier_broken.png', optimize=True)
whole = Image.new('RGBA', (256, 256 + UP)); part = src.crop((0, 94, 256, 149)); mid = 105.5   # one pair of posts with the planks between them
def seg(k):
    w, h = round(256 * k), round(60 * k); im = part.resize((w, h), Image.LANCZOS); a = np.array(im); a[..., 3] = np.where(a[..., 3] > 120, 255, 0); return Image.fromarray(a), round(mid - mid * k)
y = UP + 94; tops = []
for k in (0.93, 0.865, 0.805, 0.75): y -= round(48 * k); tops.append((k, y))
for k, t in reversed(tops): im, x = seg(k); whole.alpha_composite(im, (x, t))
body = src.crop((0, 94, 256, 256)); whole.alpha_composite(body, (0, UP + 94)); a = np.array(whole); t = int(np.nonzero(a[..., 3].any(1))[0][0]); a[t:t + 2][a[t:t + 2, :, 3] > 0] = [92, 46, 42, 255]; whole = Image.fromarray(a); whole.save(OUT / 'pier.png', optimize=True)

# ---- fish: 48 x 32, light from above, one dark outline
def hexa(c): return np.array([int(c[i:i + 2], 16) for i in (0, 2, 4)], float)
FISH = {   # body, belly, fin, marking, marking colour, length, height, tail
 'sardine': ('8fc4e8', 'f4fbff', '5a8fc4', 'dots', '4a78b0', 15, 6.2, 1.0), 'guppy': ('ffb48a', 'fff0dc', 'ff8a7a', 'cheek', 'ff7088', 10, 8, 1.35),
 'mackerel': ('8fdcb8', 'f4fff4', '4fae90', 'bars', '3f9480', 16, 7, 1.0), 'puff': ('ffe08a', 'fffbe8', 'f0b04a', 'spots', 'd98f3a', 11, 10.5, 0.7),
 'angel': ('c8b0f0', 'f8f0ff', '9a7cd8', 'bars', '7c5cc0', 10, 11, 1.0), 'moonfish': ('b8c8ff', 'ffffff', '7a8ce8', 'moon', 'fff3a8', 13, 11, 0.9),
 'starry': ('5c5ca8', 'a8a8e0', '42427e', 'stars', 'fff3a8', 15, 8.4, 1.1), 'golden': ('ffd24a', 'fff6c8', 'f59a2a', 'shine', 'ffffff', 14, 8.6, 1.4)}
for n, (body, belly, fin, mark, mc, L, H, T) in FISH.items():
    a = np.zeros((32, 48, 4)); cx, cy = 26, 16; yy, xx = np.mgrid[0:32, 0:48]; dx, dy = (xx - cx) / L, (yy - cy) / H; r = dx * dx + dy * dy
    def put(m, c): a[m] = [*hexa(c), 255]
    tx = cx - L + 1; put((xx <= tx) & (xx >= tx - 8 * T) & (np.abs(yy - cy) <= 1 + (tx - xx) * 0.95) & (np.abs(yy - cy) >= (tx - xx - 5 * T) * 0.9), fin)              # tail
    put((np.abs(xx - cx + 1 + (cy - yy) * 0.25) < L * 0.45) & (yy < cy) & (yy > cy - H - 4 + np.abs(xx - cx + 2) * 0.4), fin)                                       # top fin
    put((np.abs(xx - cx + 2) < L * 0.3) & (yy > cy) & (yy < cy + H + 3 - np.abs(xx - cx + 2) * 0.5), fin)
    on = r <= 1; put(on, body); put(on & (dy > 0.32 + 0.1 * np.sin(xx * .6)), belly)
    B = hexa(body); hi = on & (dy < -0.45) & (dx > -0.7); a[hi, :3] = a[hi, :3] * .55 + 255 * .45
    side = on & (dx < 0.35) & (dy < 0.3)
    if mark == 'bars': put(side & ((xx - (cx - L)) % 6 < 2) & (dy > -0.85), mc)
    if mark == 'dots': put(on & (np.abs(yy - cy) < 1) & (xx % 4 < 2) & (dx < 0.3), mc)
    if mark == 'spots': put(side & ((xx // 2 + yy // 2) % 4 == 0) & (yy % 4 < 2), mc)
    if mark == 'cheek': put((np.abs(xx - cx - 3) < 2) & (np.abs(yy - cy - 2) < 1), mc)
    if mark == 'moon': m = np.hypot(xx - cx + 3, yy - cy); put((m < 4.6) & (np.hypot(xx - cx + 1, yy - cy + 1) > 3.8), mc)
    if mark == 'stars': 
        for sx, sy in ((-9, -2), (-4, 2), (-2, -4), (2, 3)): put(((np.abs(xx - cx - sx) + np.abs(yy - cy - sy)) <= 1), mc)
    if mark == 'shine': put(on & (np.abs((xx + yy) - (cx + cy - 8)) < 1.5), mc)
    fx = cx - 1; put((np.hypot(xx - fx, (yy - cy - 2) * 1.3) < 3.2) & (xx <= fx), fin)                                                                              # side fin
    ex, ey = round(cx + L * 0.55), round(cy - H * 0.18); put((np.abs(xx - ex) < 1.5) & (np.abs(yy - ey) < 1.5), '3a2c42'); a[ey - 1, ex - 1] = [255, 255, 255, 255]
    a[ey + 4, ex + 1] = a[ey + 4, ex + 2] = [*hexa('8a5a62'), 255]
    al = a[..., 3] > 0; p = np.pad(al, 1); edge = (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]) & ~al; a[edge] = [*hexa('3e3242'), 255]
    Image.fromarray(a.astype('uint8')).save(OUT / f'fish_{n}.png', optimize=True)
print('ok', sum(f.stat().st_size for f in OUT.glob('*.png')) // 1024, 'KB')
