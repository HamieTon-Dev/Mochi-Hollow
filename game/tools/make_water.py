"""Makes the moving water and steam from the two still pictures. Nothing is drawn by hand or bought: every frame comes from the picture itself.
Run from game/: py tools/make_water.py <out folder>. Writes <name>_still.png (picture without its painted steam), <name>_water.png (6x4 frames, 12 per second) and <name>.json (where they go)."""
import json, sys
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as nd

N, OUT = 24, sys.argv[1]
SRC = 'public/assets/mochi_expansion/batch2/props/'
Y, X = np.mgrid[0:256, 0:256].astype(float)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def load(name):
    a = np.array(Image.open(SRC + name + '.png').convert('RGBA')); h = cv2.cvtColor(a[..., :3], cv2.COLOR_RGB2HSV)
    return a.astype(float), (h[..., 0] > 76) & (h[..., 0] < 122) & (h[..., 1] > 22) & (a[..., 3] > 200), (h[..., 0] > 85) & (h[..., 0] < 115) & (h[..., 1] > 60) & (a[..., 3] > 200)
def biggest(m, grow):
    m = nd.binary_closing(np.pad(m, 20), iterations=grow)[20:-20, 20:-20]; l, n = nd.label(m); m = l == 1 + np.argmax(nd.sum(m, l, range(1, n + 1))); return nd.binary_fill_holes(m)
def calm(a, clean, mask, s):
    """The water without its painted rings."""
    w = nd.gaussian_filter((clean & mask).astype(float), s) + 1e-6
    return np.dstack([nd.gaussian_filter(a[..., c] * (clean & mask), s) / w for c in range(3)])
def noise(u, v, nu, nv, seed):
    """Soft noise that repeats after nu x nv cells."""
    g = np.random.RandomState(seed).rand(nv, nu); i, j = np.floor(u), np.floor(v); f, k = u - i, v - j; f, k = f * f * (3 - 2 * f), k * k * (3 - 2 * k)
    G = lambda p, q: g[q.astype(int) % nv, p.astype(int) % nu]; return (G(i, j) * (1 - f) + G(i + 1, j) * f) * (1 - k) + (G(i, j + 1) * (1 - f) + G(i + 1, j + 1) * f) * k
def rings(cx, cy, flat, wave, per, t, reach, seed):
    dx, dy = X - cx, (Y - cy) / flat; r = np.hypot(dx, dy); ang = np.arctan2(dy, dx) / (2 * np.pi) + 0.5
    gap = smooth(0.25, 0.6, noise(ang * 9, r / wave * 0.6, 9, 64, seed)); s = np.sin(2 * np.pi * (r / wave - t * per)); fade = np.clip(1 - r / reach, 0, 1) ** 0.8
    return smooth(0.62, 0.97, s) * gap * fade, smooth(0.5, 1, -s) * fade
def mix(base, color, a): return base + (np.array(color, float) - base) * a[..., None]
def save(name, still, frames, box):
    x0, y0, x1, y1 = box; w, h = x1 - x0, y1 - y0; sheet = np.zeros((h * 4, w * 6, 4))
    for i, f in enumerate(frames): sheet[i // 6 * h:(i // 6 + 1) * h, i % 6 * w:(i % 6 + 1) * w] = f[y0:y1, x0:x1]
    sheet[..., 3][sheet[..., 3] < 3] = 0; sheet[sheet[..., 3] == 0] = 0
    Image.fromarray(np.clip(sheet, 0, 255).astype('uint8')).save(f'{OUT}/{name}_water.png', optimize=True); Image.fromarray(np.clip(still, 0, 255).astype('uint8')).save(f'{OUT}/{name}_still.png', optimize=True)
    json.dump({'x': x0, 'y': y0, 'w': w, 'h': h, 'frames': N, 'fps': 12}, open(f'{OUT}/{name}.json', 'w'))

# ------------------------------------------------------------------ hot spring
a, wide, deep = load('hot_spring_pool')
wide &= (Y > 140) & (Y < 198); water = biggest(wide, 4); base = calm(a, deep, water, 5); edge = np.clip(nd.gaussian_filter(nd.binary_erosion(water, iterations=1).astype(float), 0.8) * 1.15, 0, 1)
still = a.copy(); hsv = cv2.cvtColor(a[..., :3].astype('uint8'), cv2.COLOR_RGB2HSV)
zone = (X > 115) & (X < 152) & (Y > 70) & (Y < 152)
ghost = zone & (a[..., 3] > 0) & (hsv[..., 1] < 45) & ((hsv[..., 2] > 196) | (a[..., 3] < 250)) & ~((Y < 98) & (X < 121))
ghost = nd.binary_dilation(ghost, iterations=2) & zone & ~((Y < 98) & (X < 121))
water |= ghost & (Y > 146.5); water = nd.binary_fill_holes(water); ghost &= ~water
base = calm(a, deep, water, 5); edge = np.clip(nd.gaussian_filter(nd.binary_erosion(water, iterations=1).astype(float), 0.8) * 1.15, 0, 1)
still[..., 3][ghost] = 0; still[..., 3][(a[..., 3] < 130) & (X > 104) & (X < 168) & (Y > 70) & (Y < 124) & ~((X < 124) & (Y < 78))] = 0
# the stone that the steam hid: a smaller copy of its neighbour, set behind everything else
box = (60, 109, 116, 152); cut = Image.fromarray(a.astype('uint8')).crop(box); m = Image.new('L', (560, 430), 0)
from PIL import ImageDraw
ImageDraw.Draw(m).ellipse((8, 22, 552, 520), fill=255); m = m.resize(cut.size, 1); g = np.array(cut); g[..., 3] = np.minimum(g[..., 3], np.array(m)); g[..., 3][(g[..., 1] > g[..., 0] * 1.02)] = 0
back = Image.new('RGBA', (256, 256)); rock = Image.fromarray(g).transpose(0).resize((50, 36), 1); back.paste(rock, (107, 117)); back.alpha_composite(Image.fromarray(np.clip(still, 0, 255).astype('uint8'))); still = np.array(back).astype(float)
still[..., 3][(X < 161) & (X > 150) & (Y > 104) & (Y < 118)] = 0   # what is left of the steam beside the lantern
d = np.hypot((X - 163) / 12.0, (Y - 132) / 13.0); corner = (X > 150) & (X < 161) & (Y > 116) & (Y < 131)
still[..., 3][corner & (d > 1)] = 0; still[corner & (d <= 1) & (d > 0.87), :3] = (112, 84, 80)
l, n = nd.label(still[..., 3] > 0); still[..., 3][np.isin(l, 1 + np.flatnonzero(nd.sum(still[..., 3] > 0, l, range(1, n + 1)) < 12))] = 0   # crumbs
still[water, 3] = 255
still[water, :3] = base[water] * 0.85 + a[water, :3] * 0.15
def steam(t):
    al = np.zeros_like(X)
    for x0, y0, top, wide_, amp, force, ph, per in [(138, 158, 46, 7.5, 8.5, 0.72, 0, 2), (109, 166, 84, 4.6, 6, 0.42, 0.37, 2), (166, 163, 88, 4.6, 6, 0.4, 0.71, 2), (150, 174, 100, 4, 5, 0.34, 0.15, 2)]:
        f = np.clip((y0 - Y) / (y0 - top), 0, 1); cx = x0 + np.sin(2 * np.pi * (f * 1.35 - t * per / 2 + ph)) * amp * (0.15 + f) + np.sin(2 * np.pi * (f * 2.6 - t * per + ph)) * 1.6 * f
        w = wide_ * (0.35 + 0.95 * np.sin(np.pi * np.clip(f * 0.8 + 0.12, 0, 1))) * (0.85 + 0.15 * np.sin(2 * np.pi * (f * 2 - t * per)))
        puff = 0.72 + 0.28 * np.sin(2 * np.pi * (f * 2.2 - t * per + ph * 3)); al = 1 - (1 - al) * (1 - force * np.exp(-((X - cx) / w) ** 2 * 1.7) * smooth(0, 0.1, f) * (1 - smooth(0.5, 1, f)) * puff * (Y <= y0))
    return al
frames = []
for i in range(N):
    t = i / N; hi, lo = rings(138, 159, 0.4, 19, 1, t, 72, 3); h2, l2 = rings(104, 170, 0.4, 13, 1, t + 0.4, 30, 8); h3, l3 = rings(168, 172, 0.4, 13, 1, t + 0.75, 28, 5)
    c = mix(base, (70, 132, 146), np.clip(lo * 0.28 + l2 * 0.16 + l3 * 0.16, 0, 1)); c = mix(c, (206, 240, 238), np.clip(hi * 0.8 + h2 * 0.5 + h3 * 0.5, 0, 0.9))
    glint = smooth(0.8, 0.97, noise(X / 9, Y / 3.2, 32, 80, 11) * 0.62 + 0.38 * (0.5 + 0.5 * np.sin(2 * np.pi * (t + noise(X / 14, Y / 6, 20, 44, 4) * 3)))); c = mix(c, (240, 253, 250), glint * 0.75)
    fa = edge; s = steam(t); al = fa + s * (1 - fa); col = (c * (fa * (1 - s))[..., None] + np.array([250, 244, 248.]) * s[..., None]) / np.maximum(fa * (1 - s) + s, 1e-6)[..., None]
    frames.append(np.dstack([col, al * 255]))
save('hot_spring_pool', still, frames, (66, 40, 200, 200))

# ------------------------------------------------------------------ cat fountain
a, wide, deep = load('cat_fountain')
wide &= (X > 38) & (X < 132) & (Y > 88) & (Y < 178); both = biggest(wide, 2)
pts = np.array([(111, 97), (102, 97), (94, 101), (88, 109), (84, 120), (82, 133), (81, 148), (81, 166)], float)
from scipy.interpolate import splprep, splev
tck, _ = splprep(pts.T, s=2); line = np.array(splev(np.linspace(0, 1, 400), tck)).T; seg = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
d = np.hypot(X[..., None] - line[:, 0], Y[..., None] - line[:, 1]); k = d.argmin(-1); along = seg[k]; tan = np.gradient(line, axis=0); side = np.sign((X - line[k, 0]) * tan[k, 1] - (Y - line[k, 1]) * tan[k, 0]) * d.min(-1)
fall = nd.binary_closing(both, iterations=5) & (np.abs(side) < 12) & (Y < 164) & ((Y < 150) | ((X > 70) & (X < 92))); bowl = both & (Y > 148) & ~fall; bowl = nd.binary_fill_holes(nd.binary_closing(bowl | (fall & (Y > 152)), iterations=2)) & (Y > 149) & ((X < 130))
cols = np.zeros_like(a[..., :3]); bins = np.round(side).astype(int)
for b in np.unique(bins[fall]): cols[fall & (bins == b)] = np.median(a[fall & (bins == b) & (Y < 140) & (Y > 104), :3], axis=0) if (fall & (bins == b) & (Y < 140) & (Y > 104)).any() else (120, 172, 205)
cols = np.dstack([nd.gaussian_filter(cols[..., c] * fall, 0.8) / (nd.gaussian_filter(fall.astype(float), 0.8) + 1e-6) for c in range(3)])
pond = calm(a, deep, bowl, 4); eb = np.clip(nd.gaussian_filter(bowl.astype(float), 0.6), 0, 1) * bowl; ef = fall.astype(float)
still = a.copy(); frames = []
for i in range(N):
    t = i / N; hi, lo = rings(81, 165, 0.27, 12, 2, t, 50, 6)
    c = mix(pond, (70, 140, 180), lo * 0.3); c = mix(c, (222, 243, 250), hi * 0.85)
    per = 30.0; v = along / per - t * 2; inner = smooth(10.5, 6.5, np.abs(side))   # the outline stays still, the middle runs
    flow = noise(side / 3.4 + 40, v * 3 + 0.12 * np.sin(side), 64, 3, 2); fine = noise(side / 2.0 + 40, v * 4 + 0.5, 64, 4, 9)
    f = mix(cols, (126, 188, 222), (1 - smooth(0.2, 0.55, flow)) * 0.55 * inner); f = mix(f, (247, 253, 255), np.clip(smooth(0.6, 0.85, flow) * 0.7 + smooth(0.72, 0.95, fine) * 0.4, 0, 0.9) * inner)
    col = np.where(fall[..., None], f, c); al = np.where(fall, ef, eb)
    foam = np.zeros_like(X)
    for n in range(7):   # foam where the water lands
        p = (t * 2 + n * 0.37) % 1; fx = 81 + (n - 3) * 3.6; fy = 164.5 + abs(n - 3) * -0.35 + np.sin(n * 2.4) * 0.8; foam = np.maximum(foam, (1 - smooth(0.55, 1.1, np.hypot((X - fx) / (2.4 + 2 * p), (Y - fy) / (1.2 + p)))) * (0.95 - 0.5 * p))
    drops = np.zeros_like(X)
    for n, (vx, vy) in enumerate([(-13, 17), (11, 19), (-7, 23), (16, 13), (6, 25), (-17, 11)]):
        p = (t * 2 + n / 6) % 1; dx, dy = 81 + vx * p + np.sign(vx) * 6, 163 - vy * p + 26 * p * p; drops = np.maximum(drops, (1 - smooth(0.7, 1.5, np.hypot(X - dx, Y - dy))) * (1 - p * 0.5))
    w = np.maximum(foam * (bowl | fall), drops); col = mix(col, (250, 254, 255), w / np.maximum(al + w * (1 - al), 1e-6)); al = al + w * (1 - al)
    frames.append(np.dstack([col, al * 255]))
save('cat_fountain', still, frames, (38, 88, 134, 180))
