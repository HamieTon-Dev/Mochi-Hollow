"""Fractal Meadow design engine: every picture here is computed, no PixelLab. Concept stage, nothing is shipped from here."""
import math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
TAU = 2 * math.pi
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
clamp = lambda v, a=0., b=1.: np.clip(v, a, b)
def mix(a, b, t):
    t = np.asarray(t, float); return a + (b - a) * (t[..., None] if t.ndim == 2 else t)
def smooth(a, b, x): t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
def ramp(t, cols):
    """Cyclic colour ramp."""
    C = np.array([rgb(c) for c in cols]); n = len(C); t = (np.asarray(t) % 1) * n; i = np.floor(t).astype(int); f = t - i; f = f * f * (3 - 2 * f)
    return C[i % n] * (1 - f[..., None]) + C[(i + 1) % n] * f[..., None]
# ---------------------------------------------------------------- fractals: each gives (tone 0..1 cyclic, light 0..1)
def julia(x, y, p, cx=-.79, cy=.156, r=.018, zoom=1.35, n=70):
    z = (x + 1j * y) * zoom; c = complex(cx + r * math.cos(TAU * p), cy + r * math.sin(TAU * p)); it = np.zeros(x.shape); trap = np.full(x.shape, 9.); live = np.ones(x.shape, bool)
    for k in range(n):
        z = np.where(live, z * z + c, z); a = np.abs(z); trap = np.minimum(trap, np.where(live, np.abs(a - .55), 9)); out = live & (a > 8); it[out] = k + 1 - np.log2(np.log2(a[out] + 1e-9)); live &= ~out
    it[live] = n; return (np.maximum(it, 0) / 26 + trap * .4) % 1, clamp(np.sqrt(np.maximum(it, 0) / n) * 1.25) * (1 - .5 * live)
def gasket(x, y, p, zoom=.85, n=8):
    X, Y = np.abs(x) * zoom + .02, y * zoom + 1.02; s = 1.16 + .05 * math.sin(TAU * p); sc = np.ones(x.shape); trap = np.full(x.shape, 9.)
    for _ in range(n):
        X = -1 + 2 * ((.5 * X + .5) % 1); Y = -1 + 2 * ((.5 * Y + .5) % 1); r = X * X + Y * Y + 1e-6; trap = np.minimum(trap, r); k = s / r; X, Y, sc = X * k, Y * k, sc * k
    d = np.minimum(np.abs(X), np.abs(Y)) / sc; return (np.log(sc + 1) * .11 + p) % 1, clamp(np.exp(-d * 60) * .95 + .5 * (1 - np.sqrt(clamp(trap * 1.6))))
def mandala(x, y, p, k=8, n=6):
    r, a = np.hypot(x, y) + 1e-6, np.arctan2(y, x) + .12 * math.sin(TAU * p); w = TAU / k; a = np.abs((a % w) - w / 2); X, Y = r * np.cos(a) * 1.5, r * np.sin(a) * 1.5; lit = np.zeros(x.shape); t = np.zeros(x.shape)
    for i in range(n):
        X, Y = np.abs(X) - .42 / (1 + i * .32), np.abs(Y) - .2 / (1 + i * .3); c, s = math.cos(.62 + .08 * math.sin(TAU * p)), math.sin(.62 + .08 * math.sin(TAU * p)); X, Y = X * c - Y * s, X * s + Y * c; d = np.minimum(np.abs(X), np.abs(Y)); lit += np.exp(-d * 60) * .55; t += np.hypot(X, Y) * .35
    return (t * .6 + r * .5 - p) % 1, clamp(lit)
def triangles(x, y, p, n=5):
    """Sierpinski's triangle, tiled: every triangle is made of three smaller ones."""
    q = math.sqrt(3) / 2; v = (y + 1.02) / 1.9 ; u = x / 1.9 / q * .87 + .5 - v / 2; N = 2 ** n; A, B = np.floor(u * N).astype(int), np.floor(v * N).astype(int); fu, fv = u * N - A, v * N - B
    a, b = np.where(fu + fv > 1, N, A) % N, B % N; lit = np.zeros(x.shape)
    for i in range(n): lit = np.where((lit == 0) & (((a >> (n - 1 - i)) & 1) & ((b >> (n - 1 - i)) & 1) == 1), .1 + .05 * i, lit)
    lit = np.where(lit == 0, .95, lit); lit = np.where(fu + fv > 1, .22, lit); return (u * .5 + v * .8 - p) % 1, clamp(lit)
def gnoise(x, y, seed):
    g = np.random.default_rng(seed).random((64, 64)); x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - x0, y - y0; fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy); G = lambda j, i: g[j % 64, i % 64]
    return (G(y0, x0) * (1 - fx) + G(y0, x0 + 1) * fx) * (1 - fy) + (G(y0 + 1, x0) * (1 - fx) + G(y0 + 1, x0 + 1) * fx) * fy
def fbm(x, y, seed=1, n=5): return sum(gnoise(x * 2 ** i, y * 2 ** i, seed + i) * .5 ** i for i in range(n)) / (2 - .5 ** (n - 1))
def nebula(x, y, p, seed=3):
    c, s = .5 * math.cos(TAU * p), .5 * math.sin(TAU * p); a = fbm(x * 2 + 9 + c, y * 2 + 9 + s, seed); b = fbm(x * 2 + 4 * a + 20 - s, y * 2 + 4 * a + 20 + c, seed + 7); return (b * 1.6 + a) % 1, clamp((1 - np.abs(b * 2 - 1)) ** 5 * 1.1 + a * .3)
def spiral(x, y, p, arms=3):
    r, a = np.hypot(x, y) + 1e-4, np.arctan2(y, x); u = np.log(r) * 1.9; w = (a * arms / TAU + u * .9 + p) % 1; f = (u * 1.6 - p * 1) % 1; d = np.minimum(np.abs(w - .5), np.abs(f - .5) + .12); return (w * .5 + f * .5) % 1, clamp(np.exp(-d * 13) * 1.05 + .16 / (r + .25) * .3)
def snow(x, y, p, k=6):
    r, a = np.hypot(x, y) + 1e-6, np.arctan2(y, x) + math.pi / 2 + .1 * math.sin(TAU * p); w = TAU / k; a = np.abs(((a + w / 2) % w) - w / 2); X, Y = r * np.cos(a), r * np.sin(a); seg = lambda ax, ay, L: np.hypot(ax - np.clip(ax, 0, L), ay)
    d = seg(X, Y, .92); c, s = math.cos(1.047), math.sin(1.047)
    for t, L in ((.2, .2), (.38, .3), (.56, .25), (.72, .16)):
        u, v = (X - t) * c + Y * s, -(X - t) * s + Y * c; d = np.minimum(d, seg(u, v, L) * 1.15)
        for q in (.4, .72): uu, vv = (u - L * q) * c + np.abs(v) * s, -(u - L * q) * s + np.abs(v) * c; d = np.minimum(d, seg(uu, vv, L * .34) * 1.4)
    return (r * .7 - p) % 1, clamp(np.exp(-(d / .028) ** 1.3) + .1 * (1 - r))
def candy(x, y, p):
    r, a = np.hypot(x, y) + 1e-4, np.arctan2(y, x); w = (a * 5 / TAU + np.log(r) * 1.1 + p) % 1; f = .5 + .5 * np.sin(a * 10 + r * 26); return np.where(w < .5, .02, .5), clamp(.62 + .38 * f * smooth(0, .12, np.minimum(np.abs(w - .5), np.minimum(w, 1 - w))))
def pines(x, y, p):
    """A tree made of trees."""
    lit = np.zeros(x.shape); tone = np.zeros(x.shape)
    def tree(cx, cy, s, n):
        nonlocal lit, tone
        X, Y = (x - cx) / s, (y - cy) / s; w = (.12 + .62 * ((Y + 1) * 3 % 1 * .35 + (Y + 1) / 2 * .65)); m = (np.abs(X) < w * .75) & (Y > -1) & (Y < .92); lit = np.where(m, .45 + .45 * smooth(.3, 1, (Y + 1) * 3 % 1), lit); tone = np.where(m, .33 + .06 * n, tone)
        if n:
            for a, b, k in ((0, .5, .42), (-.42, .62, .3), (.42, .62, .3), (0, -.32, .26)): tree(cx + a * s, cy + b * s, s * k, n - 1)
    tree(0, .02, .82, 2); star_ = np.hypot(x, y + .8); tw = np.sin(x * 31 + 3) * np.sin(y * 29) > .86; on = tw & (lit > 0); lit = np.where(on, .75 + .25 * np.sin(TAU * p + x * 9), lit); tone = np.where(on, np.where(x * 7 % 1 > .5, .0, .66), tone); return tone, clamp(lit + np.exp(-(star_ / .07) ** 2))
PATTERN = dict(snow=snow, candy=candy, pines=pines, julia=julia, gasket=gasket, mandala=mandala, triangles=triangles, nebula=nebula, spiral=spiral)
# ---------------------------------------------------------------- canvas helpers (float RGBA, additive light)
class Pic:
    def __init__(s, w, h, ss=1): s.ss, s.w, s.h = ss, w, h; W, H = w * ss, h * ss; s.c = np.zeros((H, W, 3)); s.a = np.zeros((H, W)); s.g = np.zeros((H, W, 3)); s.Y, s.X = (np.mgrid[0:H, 0:W] + .5) / ss - .5
    def put(s, m, col, k=1.):
        t = clamp(np.asarray(m, float) * k); col = np.broadcast_to(col, s.c.shape); na = t + s.a * (1 - t); s.c = np.where(na[..., None] > 1e-4, (col * t[..., None] + s.c * (s.a * (1 - t))[..., None]) / np.maximum(na, 1e-4)[..., None], s.c); s.a = na
    def light(s, m, col, k=1.): s.g += np.asarray(m, float)[..., None] * np.broadcast_to(col, s.c.shape) * k
    def dot(s, x, y, r, col, k=1.):   # only the few pixels it reaches: large pictures have hundreds
        q = 5 * r + 2; a, b = (slice(max(0, int((v - q) * s.ss)), max(0, int((v + q + 1) * s.ss))) for v in (y, x)); X, Y = s.X[a, b], s.Y[a, b]
        if X.size: s.g[a, b] += np.exp(-((X - x) ** 2 + (Y - y) ** 2) / (r * r))[..., None] * col * k
    def spark(s, x, y, r, col, k=1.):
        dx, dy = np.abs(s.X - x), np.abs(s.Y - y); s.light(np.exp(-dx / (r * .22) - dy / r) + np.exp(-dy / (r * .22) - dx / r), col, k)
    def line(s, pts, col, w=1., k=1., soft=2.2):
        im = Image.new('L', (s.w * 3, s.h * 3)); ImageDraw.Draw(im).line([(x * 3, y * 3) for x, y in pts], fill=255, width=max(1, int(w * 3)), joint='curve'); m = np.asarray(im.resize((s.w, s.h), Image.BOX), float) / 255; s.put(m, mix(np.asarray(col), np.ones(3), .45), min(1, k)); s.light(blur(m, soft), col, .9 * k)
    def over(s, bg=None):
        """RGBA picture with premade glow: the light also makes its own alpha."""
        if s.ss > 1:
            k = s.ss; bx = lambda v: v.reshape(s.h, k, s.w, k, -1).mean((1, 3)); a = bx(s.a)[..., 0]; s.c = bx(s.c * s.a[..., None]) / np.maximum(a, 1e-4)[..., None]; s.a, s.g, s.ss = a, bx(s.g), 1
        g = np.clip(s.g, 0, 3); gl = 1 - np.exp(-g); la = gl.max(-1); a = s.a + (1 - s.a) * la; c = 1 - (1 - s.c * s.a[..., None]) * (1 - gl)
        if bg is not None: return Image.fromarray((clamp(1 - (1 - (np.asarray(bg, float) / 255 * (1 - s.a[..., None]) + s.c * s.a[..., None])) * (1 - gl)) * 255).astype('uint8'))
        return Image.fromarray((np.dstack([clamp(c / np.maximum(a, 1e-3)[..., None]), clamp(a)]) * 255).astype('uint8'), 'RGBA')
def blur(m, r): return np.asarray(Image.fromarray((clamp(m) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), float) / 255
PLUM = rgb('#2b2140')
# ---------------------------------------------------------------- eggs
def egg_field(X, Y, cx, cy, h):
    """Egg shape: q<1 inside; also ball coordinates so patterns wrap round the shell."""
    b = h / 2; y = (Y - cy) / b; w = b * .78 * (1 + .17 * y - .05 * y * y); x = (X - cx) / w; q = np.hypot(x, y); z = np.sqrt(clamp(1 - q * q)); return x, y, z, q
def egg(P, cx, cy, h, pattern, cols, p, seed=0, base='#241a3f', glass=0., rim=None, cut=None, k=1., light=.9, turn=.0):
    x, y, z, q = egg_field(P.X, P.Y, cx, cy, h); m = smooth(1.012, .985, q)
    if cut is not None: m = m * cut
    f = 1.15 / (z * .55 + .6); tone, lit = PATTERN[pattern](x * f + turn, y * f, p)
    col = ramp(tone, cols); sh = clamp(.34 + .72 * clamp(-.42 * x - .55 * y + .75 * z)); body = mix(rgb(base), col, clamp(lit * 1.05 + .16 * (1 - glass))) * (sh[..., None] * .92 + .12)
    P.put(m, clamp(body), k); P.light(m * lit ** 1.6, col, .55 * light)
    edge = np.exp(-((q - .985) * h / 2 / 1.35) ** 2) * (cut if cut is not None else 1); P.put(edge, PLUM, .92); r = rgb(rim or cols[1]); P.light(np.exp(-((q - .93) * h / 2 / 2.4) ** 2) * (cut if cut is not None else 1), r, .38)
    hx = np.exp(-(((x + .36) / .17) ** 2 + ((y + .5) / .22) ** 2) ** 1.5); P.light(hx * m, np.ones(3), .8)
def halo(P, cx, cy, r, col, k=.5):
    d = np.hypot(P.X - cx, P.Y - cy) / (min(P.w, P.h) / 2); P.light(np.exp(-(np.hypot(P.X - cx, P.Y - cy) / r) ** 2) * smooth(1, .55, d), col, k)
def shards(n, seed, w, h, cx, cy, eh):
    """Voronoi pieces of the egg: list of (mask, centre, distance to the crack)."""
    g = np.random.default_rng(seed); pts = []
    while len(pts) < n:
        x, y = g.uniform(-1, 1, 2)
        if x * x + y * y < .9 and all((x - a) ** 2 + (y - b) ** 2 > .9 / n for a, b in pts): pts.append((x, y))
    return pts
def save_anim(frames, path, ms=70): frames[0].save(path, save_all=True, append_images=frames[1:], duration=ms, loop=0, quality=88, method=4)

def pieces(X, Y, cx, cy, h, n, seed):
    x, y, z, q = egg_field(X, Y, cx, cy, h); pts = shards(n, seed, 0, 0, 0, 0, 0); D = np.stack([np.hypot(x - a, (y - b) * 1.25) for a, b in pts]); o = np.argsort(D, 0); near = o[0]; gap = np.take_along_axis(D, o[1:2], 0)[0] - np.take_along_axis(D, o[:1], 0)[0]; return pts, near, gap
def broken(P, cx, cy, h, pattern, cols, p, n=7, sep=.12, seed=5, core='#ffffff', **kw):
    """An egg in pieces that float apart round a bright heart."""
    c = rgb(core); P.light(np.exp(-(((P.X - cx) / (h * .2)) ** 2 + ((P.Y - cy) / (h * .27)) ** 2)), mix(rgb(cols[0]), c, .5), 1.5 + .35 * math.sin(TAU * p)); pts = shards(n, seed, 0, 0, 0, 0, 0); full = P.X, P.Y
    for i, (a, b) in enumerate(pts):
        r = math.hypot(a, b) + .15; k = sep * h * (1 + .3 * math.sin(TAU * p + i * 2.1)); dx, dy = a / r * k * .8, b / r * k + h * .012 * math.sin(TAU * p + i * 1.3); t = .1 * sep * 6 * math.sin(TAU * p + i * 1.7)
        ox, oy = cx + a * h * .39, cy + b * h / 2; ux, uy = full[0] - dx - ox, full[1] - dy - oy; P.X, P.Y = ux * math.cos(t) - uy * math.sin(t) + ox, ux * math.sin(t) + uy * math.cos(t) + oy
        _, near, gap = pieces(P.X, P.Y, cx, cy, h, n, seed); cut = (near == i) * smooth(.05, .09, gap); rimm = (near == i) * np.exp(-((gap - .1) / .055) ** 2) * (egg_field(P.X, P.Y, cx, cy, h)[3] < 1); egg(P, cx, cy, h, pattern, cols, p, cut=cut, **kw); P.light(rimm, mix(rgb(cols[0]), c, .55), .75); P.X, P.Y = full
def ring(P, cx, cy, rx, ry, tilt, col, p, back, k=.9, w=1.4):
    ux, uy = P.X - cx, P.Y - cy; x, y = ux * math.cos(tilt) + uy * math.sin(tilt), -ux * math.sin(tilt) + uy * math.cos(tilt); r = np.hypot(x / rx, y / ry); d = np.abs(r - 1) * np.minimum(rx, ry) * 1.1; half = (y < 0) if back else (y >= 0); run = .55 + .45 * np.cos(np.arctan2(y / ry, x / rx) - TAU * p)
    P.put((d < w) * half * run, mix(np.asarray(col), np.ones(3), .5), k); P.light(np.exp(-(d / 3) ** 2) * half * run, col, .55 * k)
def motes(P, cx, cy, h, cols, p, n, seed=1, up=True):
    g = np.random.default_rng(seed)
    for i in range(n):
        a, r, ph = g.uniform(0, TAU), g.uniform(.42, .72), g.random(); t = (p + ph) % 1; y = cy + math.sin(a) * r * h * .62 - (t * h * .28 if up else 0); x = cx + math.cos(a) * r * h * .72 + 3 * math.sin(TAU * (t + ph)); f = math.sin(math.pi * t); c = rgb(cols[i % len(cols)])
        (P.spark if i % 4 == 0 else P.dot)(round(x), round(y), 5 if i % 4 == 0 else 1.6, c, 1.3 * f)
def crisp(im, k): return im.resize((im.width * k, im.height * k), Image.NEAREST)
def pixel(im, levels=22):
    """The game's hand: hard edges and few tones, the glow stays soft."""
    a = np.asarray(im, float).copy(); c = a[..., :3]; a[..., :3] = np.round(c / 255 * levels) / levels * 255; al = a[..., 3]; a[..., 3] = np.where(al > 200, 255, al); return Image.fromarray(a.astype('uint8'), 'RGBA')
