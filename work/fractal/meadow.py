"""The Fractal Meadow itself, three shapes, and its machines. python meadow.py <out> <A|B|C|stations>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from engine import *
from eggs import COLS, one as eggpic
import mochis
G = HERE = os.path.dirname(os.path.abspath(__file__)) + '/../../game/public/assets/'
PROP = lambda n: next(p for p in (G + 'mochi_expansion/props/illustrated/' + n + '.png', G + 'mochi_expansion/batch2/props/' + n + '.png', G + 'mochi_hollow/world/stations/' + n + '.png') if os.path.exists(p))
def glassy(name, size, C, p=0., keep=.35, pad=16):
    """An existing prop turned into night glass with lines of light."""
    im = Image.open(PROP(name)).convert('RGBA'); im = im.crop(im.getbbox()); im.thumbnail((size, size), Image.LANCZOS); w, h = im.width + pad * 2, im.height + pad * 2; o = Image.new('RGBA', (w, h)); o.paste(im, (pad, pad)); a = np.asarray(o, float); on = a[..., 3] / 255; L = a[..., :3] @ [.3, .59, .11] / 255; P = Pic(w, h); c = [rgb(x) for x in C]
    v = (P.Y - pad) / im.height; ln = ramp(v * .6 - p, C); edge = clamp(np.hypot(*np.gradient(blur(L * on, .6))) * 5); own = a[..., :3] / 255; body = mix(mix(rgb('#0e0a2a'), c[1] * .55, clamp(L * 1.1)), own, keep); P.put(on, body); P.put(on * edge, ln, .85); P.light(blur(on * edge, 1.3), ln, .5); out = blur(on, 1.5) * (1 - on); P.light(out, c[2 % len(c)], .9); P.light(on * clamp(L - .72) * 2, c[0], .5); return P.over()
def tree(size, C, seed, depth=7, spread=.5, curl=.0):
    """A tree that branches like a fractal."""
    P = Pic(size, size); g = np.random.default_rng(seed); segs = []
    def go(x, y, a, l, n):
        X, Y = x + l * math.cos(a), y + l * math.sin(a); segs.append((x, y, X, Y, n))
        if n: s = spread + g.uniform(-.06, .06); go(X, Y, a - s, l * g.uniform(.7, .78), n - 1); go(X, Y, a + s + curl, l * g.uniform(.7, .78), n - 1)
    go(size / 2, size - 8, -math.pi / 2, size * .235, depth); im = [Image.new('L', (size * 3, size * 3)) for _ in range(depth + 1)]
    for x, y, X, Y, n in segs: ImageDraw.Draw(im[n]).line([(x * 3, y * 3), (X * 3, Y * 3)], fill=255, width=max(2, int(1.05 * (n + 1))))
    for n in range(depth, -1, -1): m = np.asarray(im[n].resize((size, size), Image.BOX), float) / 255; c = ramp(np.array([[n / depth * .62]]), C)[0, 0]; P.put(m, mix(c, np.ones(3), .25 if n < 3 else 0) * (1 if n < 4 else .62), 1); P.light(blur(m, 1.6), c, .55 if n < 4 else .25)
    return P.over()
def disc(w, C, p):   # the light a machine floats on
    P = Pic(w, w // 2 + 8); x, y = (P.X - w / 2) / (w * .45), (P.Y - w / 4 - 2) / (w * .2); r = np.hypot(x, y); t, l = mandala(x, y, p, 6); P.put(smooth(1.02, .97, r), rgb('#120c34'), .85); P.light((r < .95) * l, ramp(t, C), .55); P.light(np.exp(-((r - .97) / .05) ** 2), rgb(C[0]), 1.); return P.over()
def space(w, h, p, C=('#6b5bff', '#ff6bc8', '#3fd0ff'), seed=2):
    Y, X = np.mgrid[0:h, 0:w].astype(float); a, b, d = (fbm(X / w * k + 7, Y / w * k * .8 + X / w + j, seed + j, 4) for k, j in ((1.6, 1), (2.1, 5), (2.6, 9))); band = np.exp(-((X / w - .5 + (Y / h - .5) * .75 + (a - .5) * .9) / .33) ** 2); c = rgb('#070416') + sum(rgb(q)[None, None] * (smooth(.42, .85, v) * band * k)[..., None] for q, v, k in ((C[0], a, .55), (C[1], b, .34), (C[2], d, .26))); g = np.random.default_rng(seed)
    P = Pic(w, h); P.c = c; P.a += 1
    for i in range(170): x, y = int(g.integers(w)), int(g.integers(h)); P.g[y, x] += g.uniform(.3, 1.2) * (.65 + .35 * math.sin(TAU * p + i * 1.9))
    for i in range(9): P.spark(g.integers(w), g.integers(h), 5, mix(rgb(C[i % 3]), np.ones(3), .6), .7 + .3 * math.sin(TAU * p + i))
    return P
def planet(P, cx, cy, r, C, p, ringed=True):
    if ringed: ring(P, cx, cy, r * 1.8, r * .42, -.35, rgb(C[0]), p, True, w=2)
    x, y = (P.X - cx) / r, (P.Y - cy) / r; q = np.hypot(x, y); z = np.sqrt(clamp(1 - q * q)); t, l = nebula(x * .8 + 3, y * 2.2, 0, 9); P.put(smooth(1.02, .97, q), mix(rgb(C[1]) * .5, ramp(t, C), clamp(l + .25)) * clamp(.15 + .95 * (-.5 * x - .5 * y + .6 * z))[..., None])
    if ringed: ring(P, cx, cy, r * 1.8, r * .42, -.35, rgb(C[0]), p, False, w=2)
GC = ['#5affd0', '#6b7bff', '#d07bff']
def land(P, inside, depthpx, p, flow):
    """Glowing ground in any shape: inside is a signed field in pixels (positive = land)."""
    m = smooth(-.8, .8, inside); n = fbm(P.X / 26, P.Y / 26, 4)
    for d in range(depthpx, 0, -2): mm = np.roll(m, d, 0); mm[:d] = 0; k = d / depthpx; P.put(mm, mix(rgb('#5a3fa8'), rgb('#120a34'), k) * (.75 + .5 * gnoise(P.X / 5, np.zeros_like(P.X) + 1, 8))[..., None], 1); 
    P.light(np.roll(m, depthpx, 0) * 0 + np.exp(-(np.minimum(inside, 0) / 9) ** 2) * (inside < 0), rgb('#7a6bff'), .32)
    grass = mix(rgb('#1f2f6a'), rgb('#2b6f86'), n); grass = mix(grass, rgb('#5a3f9a'), smooth(.45, .75, fbm(P.X / 60 + 5, P.Y / 60, 14))); P.put(m, grass); bl = gnoise(P.X / 1.6, P.Y / 4, 5); P.light(m * smooth(.8, 1, bl), rgb('#6bffd8'), .28)
    t, l = flow; P.light(m * l, ramp(t - p, GC), .5); P.light(np.exp(-((inside - 2) / 1.6) ** 2), rgb('#9affea'), .95); P.light(np.exp(-((inside - 5) / 6) ** 2) * m, rgb('#5a8bff'), .35)
def path(P, pts, w=9, p=0.):
    d = np.full(P.X.shape, 1e9); run = np.zeros(P.X.shape); s0 = 0
    for (x, y), (X, Y) in zip(pts, pts[1:]):
        L = math.hypot(X - x, Y - y); t = clamp(((P.X - x) * (X - x) + (P.Y - y) * (Y - y)) / L ** 2); e = np.hypot(P.X - x - t * (X - x), (P.Y - y - t * (Y - y)) * 1.35); run = np.where(e < d, s0 + t * L, run); d = np.minimum(d, e); s0 += L
    P.put(smooth(w + 1, w - 1, d), rgb('#c9b8ff'), .30); P.light(np.exp(-((d - w) / 1.2) ** 2), rgb('#a08bff'), .5); P.light((d < 3.2) * (np.cos(run / 13 * TAU - TAU * 2 * p) > .3), rgb('#d8fff6'), .5)
CAST = [('capcub', 0), ('cavemouse', 1), ('amethog', 2), ('blackholecat', 3), ('astrodeer', 4), ('cavemouse', 2), ('capcub', 3)]
def mochi(i, p, size): n, t = CAST[i % len(CAST)]; return mochis.body(n, t, p, 'B').crop((22, 14, 170, 182)).resize((size, round(size * 168 / 148)), Image.LANCZOS)
def koch(cx, cy, r, n=3, turn=0.):
    P = [(cx + r * math.cos(turn + TAU * i / 5), cy + r * .92 * math.sin(turn + TAU * i / 5)) for i in range(5)]
    for _ in range(n):
        Q = []
        for (x, y), (X, Y) in zip(P, P[1:] + P[:1]): dx, dy = (X - x) / 3, (Y - y) / 3; Q += [(x, y), (x + dx, y + dy), (x + 1.5 * dx + dy * .72, y + 1.5 * dy - dx * .72), (x + 2 * dx, y + 2 * dy)]
        P = Q
    return P
def field(draw, W, H, soft=2.2):   # signed distance of a drawn shape
    from scipy.ndimage import distance_transform_edt as E
    im = Image.new('L', (W, H)); draw(ImageDraw.Draw(im)); m = np.asarray(im.filter(ImageFilter.GaussianBlur(soft))) > 127; return E(m) - E(~m)
W, H = 430, 680
def scene(kind):
    N = 12; fr = []; S = []   # S: things: (x, y foot, picture or function of p)
    if kind == 'A':
        ins = field(lambda d: d.polygon(koch(215, 330, 172, 3, -math.pi / 2), fill=255), W, H); pts = [[(215, 190), (215, 330), (110, 300)], [(215, 330), (330, 300)], [(215, 330), (150, 455)], [(215, 330), (285, 455)]]; f = mandala((np.mgrid[0:H, 0:W][1] - 215) / 210., (np.mgrid[0:H, 0:W][0] - 330) / 200., 0, 5, 6)
        spots = [(215, 335), (105, 300), (326, 300), (150, 470), (285, 470), (215, 185)]; trees = [(122, 232), (308, 232), (215, 505), (74, 392), (356, 392)]; walk = [(170, 360), (262, 372), (215, 440), (120, 345), (320, 350), (215, 255)]
    if kind == 'B':
        sp = [(215 + (30 + 150 * (i / 90)) * math.cos(-1.2 + i / 90 * TAU * 1.45), 335 + (30 + 225 * (i / 90)) * math.sin(-1.2 + i / 90 * TAU * 1.45)) for i in range(91)]
        def dr(d):
            for i, (x, y) in enumerate(sp): r = 30 + 20 * (.5 + .5 * math.cos(i / 90 * TAU * 5.5)); d.ellipse((x - r, y - r * .82, x + r, y + r * .82), fill=255) if (i % 90 < 58 or i % 8 < 5) else None
            d.ellipse((165, 290, 265, 372), fill=255)
        ins = field(dr, W, H); pts = [sp[::4]]; f = spiral((np.mgrid[0:H, 0:W][1] - 215) / 190., (np.mgrid[0:H, 0:W][0] - 335) / 260., 0, 2); spots = [(215, 338)] + [(round(sp[i][0]), round(sp[i][1]) + 6) for i in (22, 38, 54, 70, 87)]; trees = [(round(sp[i][0] + 24), round(sp[i][1]) - 14) for i in (30, 46, 62, 79)]; walk = [(round(sp[i][0]), round(sp[i][1]) + 12) for i in (12, 30, 47, 62, 78, 84)]
    if kind == 'C':
        yy, xx = np.mgrid[0:H, 0:W].astype(float); ins = 196 - np.hypot(xx - 215, yy - 345); pts = []; u, v = (xx - 215) / 196, (yy - 345) / 196; z = np.sqrt(clamp(1 - u * u - v * v)); f = gasket(u / (z * .6 + .6), v / (z * .6 + .6), 0); spots = [(215, 340), (120, 285), (312, 285), (140, 445), (292, 445), (215, 215)]; trees = [(66, 330), (364, 330), (215, 520), (95, 205), (335, 205)]; walk = [(170, 370), (262, 380), (215, 465), (85, 390), (345, 390), (215, 275)]
    names = ['lotus_basin', 'moonstone_pillar', 'star_telescope', 'water_fountain', 'pastel_windmill', 'moon_swing']; st = [glassy(n, 74, COLS[i % 5], .1 * i) for i, n in enumerate(names)]; tr = [tree(112, [['#ff9be8', '#7a5bff', '#2a2266'], ['#8affe0', '#5a7bff', '#2a2266'], ['#ffe08a', '#ff6bb0', '#3a2266']][i % 3], i, 7, .42 + .05 * (i % 3), .08 * (i % 2)) for i in range(len(trees))]; plants = [glassy(n, 26, COLS[i], .2, .5, 8) for i, n in enumerate(['glow_mushroom_cluster', 'amethyst_crystals', 'lavender_cluster', 'tulip_cluster'])]
    g = np.random.default_rng(6); pl = []
    while len(pl) < 34:
        x, y = int(g.integers(20, W - 20)), int(g.integers(60, H - 60))
        if ins[y, x] > 12 and all(abs(x - a) > 40 or not -62 < y - b < 24 for a, b in spots) and all(abs(x - a) > 15 or abs(y - b) > 13 for a, b, _ in pl) and all(abs(x - a) > 22 or abs(y - b) > 18 for a, b in trees): pl.append((x, y, int(g.integers(4))))
    for fi in range(N):
        p = fi / N; P = space(W, H, p); planet(P, 352, 62, 27, ['#ffb0e8', '#8a6bff', '#6be0ff'], p); planet(P, 52, 610, 15, ['#8affd8', '#3f8bff', '#c08aff'], p, False)
        if kind == 'C': P.light(np.exp(-np.maximum(-ins, 0) / 16) * (ins < 0), rgb('#7ad8ff'), .8)
        land(P, ins, 0 if kind == 'C' else 26, p, f)
        for q in pts: path(P, q, 9, p)
        if kind == 'C': P.c *= clamp(.35 + .8 * (z * .8 - .25 * u - .3 * v))[..., None] ** (ins > 0)[..., None]; [ring(P, 215, 345, 208, 40 + 0 * i, -.12, rgb('#ffb0f0'), p, b, w=2.4) for i, b in enumerate((False,))]
        im = P.over(Image.new('RGB', (W, H))).convert('RGBA'); T = [(y, x, plants[k], 6) for x, y, k in pl] + [(y, x, tr[i], 8) for i, (x, y) in enumerate(trees)]
        for i, (x, y) in enumerate(spots): im.alpha_composite(disc(92, COLS[i % 5], p), (x - 46, y - 27)); T.append((y + 6, x, st[i], 20 + round(2.5 * math.sin(TAU * p + i))))
        eg = eggpic('B', 4, p).resize((104, 120), Image.LANCZOS); T.append((spots[0][1] + 7, spots[0][0], eg, 32)); T = [t for t in T if t[2] is not st[0]]
        for i, (x, y) in enumerate(walk): T.append((y, x + 7 * math.sin(TAU * p + i), mochi(i, p, 44), 2))
        for y, x, q, up in sorted(T, key=lambda t: t[0]): im.alpha_composite(q, (max(0, min(W - q.width, round(x - q.width / 2))), max(0, round(y - q.height + up - (12 if up >= 20 else 0)))))
        fr.append(crisp(im.convert('RGB'), 2))
    save_anim(fr, f'{OUT}/meadow_{kind}.webp', 95); fr[2].save(f'{OUT}/meadow_{kind}.png')
ST = [('Prism Harvester', 'moonstone_pillar', 'capcub'), ('Gravity Loom', 'braided_rope_hoop', 'cavemouse'), ('Comet Engine', 'star_telescope', 'amethog'), ('Echo Fountain', 'water_fountain', 'blackholecat'), ('Quantum Mill', 'pastel_windmill', 'astrodeer'), ('Crystal Reactor', 'crystal_incubator_empty', 'cavemouse'), ('Orbit Swing', 'moon_swing', 'capcub'), ('Memory Cube', 'supply_crate', 'amethog')]
def stations():
    N = 16; fr = []; w, h = 210, 200; base = [glassy(n, 104, COLS[i % 5], 0, .3) for i, (_, n, _) in enumerate(ST)]; ro = [np.random.default_rng(i).random(9) for i in range(8)]
    for f in range(N):
        p = f / N; s = Image.new('RGBA', (w * 4, h * 2), '#1b1640')
        for i, (nm, n, who) in enumerate(ST):
            C = COLS[i % 5]; t = Image.new('RGBA', (w, h)); t.alpha_composite(disc(150, C, p), (30, 118)); b = base[i]; up = 4 * math.sin(TAU * p + i); B = Pic(w, h); F = Pic(w, h); cx, cy = 105, 96 + up
            m = mochis.body(who, min(4, i % 5), p, 'B', move=False).resize((92, 92), Image.LANCZOS); mx, my = 150, 128
            if i == 0: F.line([(cx, cy - 34), (mx + 4, my - 8)], rgb(C[0]), 1.6, .8); [F.dot(cx + (mx - cx) * ((p + k / 5) % 1), cy - 34 + (my - 8 - cy + 34) * ((p + k / 5) % 1), 3, rgb(C[k % 3]), 1.2) for k in range(5)]
            elif i == 1: [B.line([(cx + 44 * math.cos(TAU * (p + k / 7)), cy + 40 * math.sin(TAU * (p + k / 7))), (cx + 44 * math.cos(TAU * (p + k / 7 + 3 / 7)), cy + 40 * math.sin(TAU * (p + k / 7 + 3 / 7)))], rgb(C[k % 3]), 1, .8) for k in range(7)]; my -= 26 * abs(math.sin(TAU * p))
            elif i == 2: [F.dot(cx - 50 + 120 * ((p + k / 3) % 1), 30 + 34 * ((p + k / 3) % 1) + 12 * k, 4, rgb(C[k % 3]), 1.3 * math.sin(math.pi * ((p + k / 3) % 1))) for k in range(3)]
            elif i == 3: [F.dot(cx + 34 * math.sin(k * 2.4) * ((p + v) % 1), cy + 26 - 92 * ((p + v) % 1), 2.6, rgb(C[k % 3]), 1.2 * math.sin(math.pi * ((p + v) % 1))) for k, v in enumerate(ro[i])]
            elif i == 4: [F.line([(cx, cy - 20), (cx + 46 * math.cos(TAU * (p / 4 + k / 4)), cy - 20 + 46 * math.sin(TAU * (p / 4 + k / 4)))], rgb(C[k % 3]), 2.4, .85) for k in range(4)]
            elif i == 5: egg(F, cx, cy - 4, 30, 'julia', C, p, light=1.4); ring(F, cx, cy, 58, 16, .3, rgb(C[0]), p, False); ring(B, cx, cy, 58, 16, .3, rgb(C[0]), p, True)
            elif i == 6: mx, my = 105 + 62 * math.cos(TAU * p), 96 + 24 * math.sin(TAU * p)
            else:
                for sx, k in ((1., 0), (.62, 1), (.36, 2)):
                    a = TAU / 4 * p * (1 if k % 2 else -1) + .4; R = 46 * sx; q = [(cx + R * math.cos(a + TAU * j / 4), cy + R * .42 * math.sin(a + TAU * j / 4)) for j in range(4)]; u = R * .62
                    for j in range(4): A, D = q[j], q[(j + 1) % 4]; F.line([(A[0], A[1] - u), (D[0], D[1] - u)], rgb(C[k]), 1.2, .9); F.line([(A[0], A[1] + u), (D[0], D[1] + u)], rgb(C[k]), 1.2, .9); F.line([(A[0], A[1] - u), (A[0], A[1] + u)], rgb(C[k]), 1.2, .9)
            back = i == 6 and math.sin(TAU * p) < 0; M = lambda: t.alpha_composite(m, (max(0, min(w - 92, round(mx - 46))), max(0, round(my - 46))))
            t.alpha_composite(B.over()); M() if back else None
            if i != 7: t.alpha_composite(b, (max(0, round(cx - b.width / 2)), max(0, round(cy - b.height / 2))))
            t.alpha_composite(F.over()); M() if not back else None; s.alpha_composite(t, (i % 4 * w, i // 4 * h))
        fr.append(crisp(s.convert('RGB'), 2))
    save_anim(fr, f'{OUT}/stations.webp', 80); fr[5].save(f'{OUT}/stations.png')
if __name__ == '__main__':
    OUT = sys.argv[1]; stations() if sys.argv[2] == 'stations' else scene(sys.argv[2])
