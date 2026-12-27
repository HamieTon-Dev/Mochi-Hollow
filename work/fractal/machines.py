"""The eight machines of Fractal Meadow: pale porcelain, glass and light, all computed (0 PixelLab). python machines.py <out folder>  -> one picture each + a sheet
Canvas 320 x 340, the foot stands on y = 306. The moving light is drawn by the game (src/world/fractalMachines.ts)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from engine import *
from scipy.ndimage import distance_transform_edt as EDT
W, H, K = 320, 340, 3; CX = 160
CALM = [['#a8ece0', '#7fa6e8', '#b9b0f0'], ['#b4d8f8', '#9a94e6', '#d6b8ee'], ['#ffd9b0', '#c99ce0', '#f0b0cc'], ['#a6e2ee', '#8c92dc', '#c4b4ee'], ['#eec6de', '#a498e4', '#b4dcee']]
IDS = ['prism_harvester', 'gravity_loom', 'comet_engine', 'echo_fountain', 'quantum_mill', 'crystal_reactor', 'orbit_swing', 'memory_cube']
SHELL, DEEP = rgb('#e6defc'), rgb('#4a4590')
def mask(draw, soft=0):
    im = Image.new('L', (W * K, H * K)); draw(ImageDraw.Draw(im)); im = im.filter(ImageFilter.GaussianBlur(soft * K)) if soft else im; return np.asarray(im.resize((W * 2, H * 2), Image.BOX), float) / 255
S = lambda pts: [(x * K, y * K) for x, y in pts]
poly = lambda pts: (lambda d: d.polygon(S(pts), fill=255))
ell = lambda x, y, a, b: (lambda d: d.ellipse(((x - a) * K, (y - b) * K, (x + a) * K, (y + b) * K), fill=255))
def curve(p, w0, w1=None, n=40):
    """A tapering bow through control points (Bezier)."""
    w1 = w0 if w1 is None else w1; p = [np.array(q, float) for q in p]
    def at(t): q = p; 
    out = []
    for i in range(n + 1):
        t = i / n; q = p
        while len(q) > 1: q = [a * (1 - t) + b * t for a, b in zip(q, q[1:])]
        out.append(q[0])
    L, R = [], []
    for i, q in enumerate(out):
        d = out[min(n, i + 1)] - out[max(0, i - 1)]; d /= np.hypot(*d) + 1e-9; w = (w0 + (w1 - w0) * i / n) / 2; L.append(q + w * np.array([-d[1], d[0]])); R.append(q - w * np.array([-d[1], d[0]]))
    return poly([tuple(v) for v in L + R[::-1]])
def solid(P, m, base=SHELL, round_=16, k=1., rim='#ffffff', dark=DEEP, glow=.5, line=.8):
    """A rounded body lit from the upper left, with a line of light along its edge."""
    on = m > .5; e = EDT(on) / 2; h = np.sqrt(clamp(1 - (1 - clamp(e / round_)) ** 2)) * round_; h = blurf(h, 1.6); gy, gx = np.gradient(h); nz = 1 / np.sqrt(1 + (2 * gx) ** 2 + (2 * gy) ** 2); sh = clamp((.55 * -gx * 2 + .62 * -gy * 2 + .62) * nz * -1 + 1.0) if False else clamp((-.5 * -gx * 2 * -1 + .0) * 0 + ((.5 * gx * 2 + .62 * gy * 2) + .66) * nz)
    P.put(m, mix(dark, np.asarray(base), clamp(sh * 1.08)), k); P.light(m * clamp(sh - .86) * 3, np.ones(3), .35 * k)
    r = np.exp(-((e - .9) / .8) ** 2) * m; P.put(r, rgb(rim), line * k); P.light(np.exp(-((e - 1) / 2.4) ** 2) * m, rgb(rim), glow * .5 * k)
def blurf(a, r):
    from scipy.ndimage import gaussian_filter; return gaussian_filter(a, r * 2)
def glass(P, m, col, k=.42, rim=None, up=True):
    on = m > .5; e = EDT(on) / 2; P.put(m, mix(rgb('#221c56'), np.asarray(col), clamp(.35 + .5 * (P.Y / H))), k); r = np.exp(-((e - .9) / .9) ** 2) * m; P.put(r, mix(np.asarray(col), np.ones(3), .55), .85); P.light(np.exp(-((e - 1) / 3.2) ** 2) * m, np.asarray(col), .5)
def strip(P, draw, col, k=1., soft=1.4, wide=.25):
    m = mask(draw); P.put(m, mix(np.asarray(col), np.ones(3), .5), k); P.light(blurf(m, soft), np.asarray(col), 1.1 * k); P.light(blurf(m, soft * 4), np.asarray(col), wide * k * 2)
def pad(P, C, y=288, a=104, b=25, t=15):
    """The floating plate every machine stands on."""
    P.light(np.exp(-((P.X - CX) / (a * .8)) ** 2 - ((P.Y - y - t - 12) / 9) ** 2), rgb(C[0]), .55)
    side = clamp(mask(ell(CX, y + t, a * .96, b)) + mask(lambda d: d.rectangle(((CX - a * .98) * K, y * K, (CX + a * .98) * K, (y + t) * K), fill=255))) * (P.Y > y - 2); solid(P, side, mix(rgb(C[1]), SHELL, .35), 10, glow=.2, line=.35)
    solid(P, mask(ell(CX, y, a, b)), mix(SHELL, rgb(C[0]), .22), 9)
    o, i = mask(ell(CX, y, a * .8, b * .78)), mask(ell(CX, y, a * .8 - 2.2, b * .78 - 1.8)); m = clamp(o - i); P.put(m, mix(rgb(C[0]), np.ones(3), .5)); P.light(blurf(m, 1.2), rgb(C[0]), 1.1)
    P.put(i, rgb('#2c2760'), .55); x, yy = (P.X - CX) / (a * .78), (P.Y - y) / (b * .76); t_, l = mandala(x, yy, 0, 8, 6); P.light(i * l, ramp(t_, C), .5)
    for q in range(7): X = CX + (q - 3) * a * .27; Y = y + t * .62 + b * math.sqrt(max(0, 1 - ((X - CX) / a) ** 2)); strip(P, ell(X, Y - 1.5, 4.5, 1.7), rgb(C[2]), .9, .8, .1)
def crystal(P, x, y, w, h, C, tilt=0., k=1., cut=.27):
    """A six-sided crystal: pointed top, three faces, light inside."""
    c, s = math.cos(tilt), math.sin(tilt); at = lambda u, v: (x + u * c - v * s, y + u * s + v * c); a = w / 2
    f = [([(-a, -h * (1 - cut)), (-a * .28, -h * (1 - cut * .72)), (-a * .28, 0), (-a, -h * .05)], .62), ([(-a * .28, -h * (1 - cut * .72)), (a * .5, -h * (1 - cut * .8)), (a * .5, 0), (-a * .28, 0)], 1.), ([(a * .5, -h * (1 - cut * .8)), (a, -h * (1 - cut)), (a, -h * .05), (a * .5, 0)], .42), ([(-a, -h * (1 - cut)), (0, -h), (-a * .28, -h * (1 - cut * .72))], .8), ([(0, -h), (a * .5, -h * (1 - cut * .8)), (-a * .28, -h * (1 - cut * .72))], 1.15), ([(0, -h), (a, -h * (1 - cut)), (a * .5, -h * (1 - cut * .8))], .55)]
    for q, l in f:
        m = mask(poly([at(*v) for v in q])); g = clamp((P.Y - (y - h)) / h); P.put(m, clamp(mix(rgb(C[0]), rgb(C[1]), g) * (.55 + .5 * l)), .9 * k); P.light(m, rgb(C[2]), .10 * l)
        L = Image.new('L', (W * K, H * K)); ImageDraw.Draw(L).line(S([at(*v) for v in q + q[:1]]), fill=255, width=int(1.1 * K)); e = np.asarray(L.resize((W * 2, H * 2), Image.BOX), float) / 255; P.put(e, np.ones(3), .6 * k); P.light(blurf(e, 1.1), rgb(C[0]), .7 * k)
def orb(P, x, y, r, col, k=1.):
    d = np.hypot(P.X - x, P.Y - y) / r; z = np.sqrt(clamp(1 - d * d)); P.put(smooth(1.03, .96, d), clamp(mix(rgb('#352e74'), np.asarray(col), clamp(.25 + .8 * (z * .7 - .4 * (P.X - x) / r - .45 * (P.Y - y) / r)))), k); P.light(np.exp(-((d - .97) * r / 1.6) ** 2), np.asarray(col), .7); P.light(np.exp(-(((P.X - x + r * .35) / (r * .22)) ** 2 + ((P.Y - y + r * .42) / (r * .15)) ** 2)), np.ones(3), .8)
def torus(P, x, y, R, w, C, sy=1.):
    o, i = mask(ell(x, y, R + w / 2, (R + w / 2) * sy)), mask(ell(x, y, R - w / 2, (R - w / 2) * sy)); solid(P, clamp(o - i), mix(SHELL, rgb(C[1]), .2), w / 2)
    o, i = mask(ell(x, y, R + 1.2, (R + 1.2) * sy)), mask(ell(x, y, R - 1.2, (R - 1.2) * sy)); m = clamp(o - i); P.put(m, mix(rgb(C[0]), np.ones(3), .5), .9); P.light(blurf(m, 1.3), rgb(C[0]), 1.2)
def fractal_in(P, m, pat, x, y, r, C, k=1., p=0.):
    t, l = PATTERN[pat]((P.X - x) / r, (P.Y - y) / r, p); P.light(m * l, ramp(t, C), k)
def draw(n, only=None):
    P = Pic(W, H, 2); C = CALM[[0, 1, 2, 3, 4, 0, 1, 2][n]]; c = [rgb(v) for v in C]; halo(P, CX, 175, 120, c[1], .22); pad(P, C)
    if n == 0:   # a great crystal held between two wings; it gathers starlight
        for s in (-1, 1): solid(P, mask(curve([(CX + s * 44, 286), (CX + s * 118, 240), (CX + s * 92, 120), (CX + s * 52, 66)], 26, 7)), SHELL, 9); strip(P, curve([(CX + s * 56, 270), (CX + s * 110, 232), (CX + s * 88, 130), (CX + s * 56, 80)], 2.4, 1.2), c[0], .9)
        solid(P, mask(ell(CX, 278, 46, 13)), SHELL, 7); crystal(P, CX - 34, 278, 24, 62, [C[2], C[1], C[0]], -.24); crystal(P, CX + 36, 279, 22, 50, [C[2], C[1], C[0]], .28); crystal(P, CX, 274, 76, 226, C); m = mask(poly([(CX - 34, 110), (CX + 34, 110), (CX + 34, 262), (CX - 34, 262)])); fractal_in(P, m, 'gasket', CX, 180, 70, C, .3); orb(P, CX, 170, 11, c[2])
    if n == 1:   # a ring that weaves threads of gravity (the game draws the threads)
        for s in (-1, 1): solid(P, mask(curve([(CX + s * 20, 292), (CX + s * 86, 284), (CX + s * 104, 230), (CX + s * 92, 176)], 24, 14)), SHELL, 9); strip(P, curve([(CX + s * 34, 283), (CX + s * 84, 276), (CX + s * 100, 230), (CX + s * 92, 196)], 2.2), c[2], .9)
        P.put(mask(ell(CX, 150, 84, 84)), rgb('#1b1748'), .5); torus(P, CX, 150, 92, 21, C)
        for q in range(8): a = TAU * q / 8 + TAU / 16; orb(P, CX + 92 * math.cos(a), 150 + 92 * math.sin(a), 8.5, c[2 if q % 2 else 0])
        solid(P, mask(ell(CX, 270, 34, 13)), SHELL, 7)
    if n == 2:   # an engine that catches comets with its mouth and lets their light out at the back
        solid(P, mask(curve([(CX - 40, 290), (CX - 26, 250), (CX - 8, 215)], 22, 16)), SHELL, 8); solid(P, mask(curve([(CX + 40, 290), (CX + 26, 250), (CX + 8, 215)], 22, 16)), SHELL, 8); solid(P, mask(ell(CX, 206, 30, 24)), mix(SHELL, c[1], .3), 12)
        t = -.32; co, si = math.cos(t), math.sin(t); at = lambda u, v: (CX + u * co - v * si, 158 + u * si + v * co)
        for v0, v1, u1 in ((-34, -78, -118), (34, 72, -112)): solid(P, mask(poly([at(-30, v0 * .9), at(-92, v0 * .8), at(u1, v1), at(-78, v1 * .92)])), mix(SHELL, c[2], .5), 8)
        body = [at(u, v) for u, v in [(94 - 0 * i, 0) for i in range(0)]]; top = [(u, -46 * math.sqrt(max(0, 1 - ((u + 4) / 118) ** 4))) for u in np.linspace(-118, 96, 60)]; solid(P, mask(poly([at(u, v) for u, v in top] + [at(u, -v) for u, v in top[::-1]])), SHELL, 34)
        for u in (-74, -52, 40): e = [(u + 9 * math.cos(b), (45 if abs(u) < 60 else 41) * math.sin(b)) for b in np.linspace(-math.pi / 2, math.pi / 2, 24)]; L = Image.new('L', (W * K, H * K)); ImageDraw.Draw(L).line(S([at(*q) for q in e]), fill=255, width=3 * K, joint='curve'); m = np.asarray(L.resize((W * 2, H * 2), Image.BOX), float) / 255; P.put(m, mix(c[0], np.ones(3), .5)); P.light(blurf(m, 1.5), c[0], 1.)
        g = lambda a, b, u=94: poly([at(u + a * math.cos(q), b * math.sin(q)) for q in np.linspace(0, TAU, 50)]); solid(P, mask(g(20, 47)), mix(SHELL, c[1], .25), 8); m = mask(g(14, 36, 97)); P.put(m, rgb('#1d1546')); x, y = at(97, 0); fractal_in(P, m, 'spiral', x, y, 36, C, 1.); orb(P, x + 1, y, 9, c[0])
        m = mask(poly([at(-14 + 17 * math.cos(q), 17 * math.sin(q)) for q in np.linspace(0, TAU, 40)])); P.put(m, rgb('#2a2060')); x, y = at(-14, 0); fractal_in(P, m, 'mandala', x, y, 17, C, 1.); P.light(clamp(blurf(m, 1) - m * .6), c[0], .8)
    if n == 3:   # bowls that float above each other; every drop of light calls its echo
        P.light(np.exp(-((P.X - CX) / 13) ** 2) * smooth(284, 250, P.Y) * smooth(30, 90, P.Y), c[0], .55)
        for y, a, b in ((250, 86, 22), (178, 60, 16), (118, 37, 11)):
            bowl = clamp(mask(ell(CX, y, a, b * 2.1))) * (P.Y > y); solid(P, bowl, mix(SHELL, c[1], .18), 14); solid(P, mask(ell(CX, y, a, b)), mix(SHELL, c[0], .3), 5); m = mask(ell(CX, y, a - 7, b - 3.4)); P.put(m, mix(rgb('#28306e'), c[1], .35)); x, yy = (P.X - CX) / a, (P.Y - y) / b; r = np.hypot(x, yy); P.light(m * (.5 + .5 * np.cos(r * 21)) ** 3, c[0], .8); P.light(m * np.exp(-(r / .25) ** 2), np.ones(3), .7)
            for s in (-1, 0, 1): strip(P, ell(CX + s * a * .5, y + b * (1.62 if s else 1.86), 5, 1.8), c[2], .9, .8, .1)
        orb(P, CX, 66, 17, c[2]); strip(P, lambda d: d.ellipse(S([(CX - 30, 60), (CX + 30, 74)])[0] + S([(CX - 30, 60), (CX + 30, 74)])[1], outline=255, width=int(1.6 * K)), c[0], .9)
    if n == 4:   # a slim tower; the wings of light turn in the game
        if only == 'wings':
            P = Pic(W, H, 2)
            for q in range(4):
                a = TAU * q / 4 + .4; e = lambda r, d: (CX + r * math.cos(a + d), 170 + r * math.sin(a + d)); pts = [e(16, -.3), e(60, -.34), e(112, -.2), e(126, .06), e(98, .1), e(52, .12), e(18, .3)]; m = mask(poly([tuple(v) for v in smoothed(pts)])); glass(P, m, c[q % 3], .62); x, y = e(70, -.06); fractal_in(P, m, 'triangles', x, y, 46, C, .28); strip(P, curve([e(16, 0), e(64, -.1), e(116, -.04)], 2.4, 1), c[0], .8)
            orb(P, CX, 170, 19, c[0]); return P.over()
        solid(P, mask(poly(smoothed([(CX - 47, 284), (CX - 27, 220), (CX - 17, 130), (CX, 112), (CX + 17, 130), (CX + 27, 220), (CX + 47, 284)]))), SHELL, 22); solid(P, mask(ell(CX, 282, 52, 13)), SHELL, 7)
        for y, a in ((176, 17), (214, 23), (250, 33)): strip(P, curve([(CX - a, y), (CX, y + 9), (CX + a, y)], 2.4), c[0], .95)
        m = mask(ell(CX, 232, 11, 13)); P.put(m, rgb('#2a2060')); fractal_in(P, m, 'mandala', CX, 232, 12, C, 1.1)
    if n == 5:   # a glass dome over growing crystals
        P.put(mask(ell(CX, 170, 80, 96)) * (P.Y < 262), rgb('#1b1748'), .5)
        for x, w, h, t in ((CX - 38, 26, 86, -.2), (CX + 40, 26, 74, .22), (CX - 17, 27, 120, -.07), (CX + 19, 27, 104, .09), (CX, 34, 146, 0)): crystal(P, x, 262, w, h, C if w > 26 else [C[2], C[1], C[0]], t)
        dome = clamp(mask(ell(CX, 172, 84, 102))) * (P.Y < 264); on = dome > .5; e = EDT(on) / 2; P.put(dome, c[1], .10); r = np.exp(-((e - 1) / 1.1) ** 2) * dome; P.put(r, np.ones(3), .8); P.light(np.exp(-((e - 1) / 5) ** 2) * dome, c[0], .55); P.light(mask(curve([(CX - 66, 200), (CX - 70, 130), (CX - 34, 94)], 9, 4), 1.2), np.ones(3), .4)
        solid(P, clamp(mask(ell(CX, 268, 96, 20)) + mask(ell(CX, 258, 96, 20))), SHELL, 12); m = clamp(mask(ell(CX, 256, 84, 14)) - mask(ell(CX, 253, 82, 13))); P.put(m, c[0], .8); P.light(blurf(m, 1.5), c[0], .8)
        for s in (-1, 1): solid(P, mask(curve([(CX + s * 98, 282), (CX + s * 112, 240), (CX + s * 104, 196)], 16, 9)), SHELL, 7); orb(P, CX + s * 104, 188, 11, c[2])
        solid(P, mask(ell(CX, 68, 17, 9)), SHELL, 5); orb(P, CX, 58, 9, c[0])
    if n == 6:   # a crescent with a small world hanging in it
        o, i = mask(ell(CX - 8, 160, 116, 116)), mask(ell(CX + 26, 146, 98, 98)); m = clamp(o - i); solid(P, m, mix(SHELL, c[2], .15), 22); fractal_in(P, m, 'spiral', CX - 8, 160, 116, C, .22); a0, a1 = mask(ell(CX - 8, 160, 109, 109)), mask(ell(CX - 8, 160, 107, 107)); r = clamp(a0 - a1) * (EDT(m > .5) > 8); P.put(r, mix(c[0], np.ones(3), .5), .8); P.light(blurf(r, 1.2), c[0], .9)
        solid(P, mask(curve([(CX + 2, 51), (CX + 30, 44), (CX + 60, 60)], 11, 7)), SHELL, 5); orb(P, CX + 60, 61, 7, c[0])
        for x in (CX + 4, CX + 52): strip(P, lambda d, x=x: d.line(S([(x, 54 if x < CX + 9 else 58), (x, 206)]), fill=255, width=int(1.6 * K)), c[0], .9)
        solid(P, mask(lambda d: d.rounded_rectangle((*S([(CX - 12, 203)])[0], *S([(CX + 68, 219)])[0]), 8 * K, fill=255)), mix(SHELL, c[2], .4), 7); solid(P, mask(ell(CX + 28, 202, 34, 8)), mix(SHELL, c[0], .4), 5)
        planet_(P, CX + 28, 112, 23, C); solid(P, mask(ell(CX - 8, 280, 40, 11)), SHELL, 6)
    if n == 7:   # a cube of cubes: it remembers what the Mochi dream
        for s in (-1, 0, 1): solid(P, mask(curve([(CX + s * 24, 290), (CX + s * 70, 274), (CX + s * 60, 236)] if s else [(CX, 296), (CX, 280), (CX, 252)], 17, 8)), SHELL, 7)
        R, x, y = 92, CX, 140; q = [(x, y - R), (x + R * .87, y - R / 2), (x + R * .87, y + R / 2), (x, y + R), (x - R * .87, y + R / 2), (x - R * .87, y - R / 2)]; m0 = (x, y)
        for j, (pts, l) in enumerate((((q[0], q[1], m0, q[5]), 1.), ((q[5], m0, q[3], q[4]), .72), ((m0, q[1], q[2], q[3]), .5))):
            m = mask(poly(list(pts))); P.put(m, clamp(mix(rgb('#2b2566'), c[j], .75) * (.45 + .55 * l)), .82); A, B, D = np.array(pts[0]), np.array(pts[1]), np.array(pts[3]); M = np.linalg.inv(np.array([B - A, D - A]).T); u = M[0, 0] * (P.X - A[0]) + M[0, 1] * (P.Y - A[1]); v = M[1, 0] * (P.X - A[0]) + M[1, 1] * (P.Y - A[1])
            for d in range(1, 4):   # Sierpinski's carpet on each face
                f = 3 ** d; a, b = (u * f) % 3, (v * f) % 3; a, b = (u * f) % 1 * 0 + ((u * f) % 3), ((v * f) % 3); hole = (np.abs(a - 1.5) < .5) & (np.abs(b - 1.5) < .5); P.put(m * hole, rgb('#171241'), .55); edge = np.maximum(np.abs(a - 1.5), np.abs(b - 1.5)); P.light(m * np.exp(-((edge - .5) * R / f / (1.3 if d < 3 else .8)) ** 2), c[(j + d) % 3], (.95, .6, .3)[d - 1])
        for a, b in [(q[i], q[(i + 1) % 6]) for i in range(6)] + [(m0, q[i]) for i in (1, 3, 5)]: strip(P, lambda d, a=a, b=b: d.line(S([a, b]), fill=255, width=int(2 * K)), c[0], .95)
    return P.over()
def smoothed(p, n=12):   # Catmull-Rom round the points
    p = [np.array(v, float) for v in p]; o = []
    for i in range(len(p)):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % len(p)], p[(i + 2) % len(p)]
        for k in range(n): t = k / n; o.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return o
def planet_(P, x, y, r, C): ring(P, x, y, r * 1.75, r * .45, -.3, rgb(C[0]), .2, True); orb(P, x, y, r, mix(rgb(C[2]), rgb('#ffd9c0'), .3)); t, l = nebula((P.X - x) / r, (P.Y - y) / r * 2, 0); P.light((np.hypot(P.X - x, P.Y - y) < r) * l, ramp(t, C), .4); ring(P, x, y, r * 1.75, r * .45, -.3, rgb(C[0]), .2, False)
def whole(n):
    im = draw(n)
    if n == 4: w = draw(4, 'wings'); im.alpha_composite(w.crop((0, 42, W, H)), (0, 0))   # hub at y 128
    return im
if __name__ == '__main__':
    out = sys.argv[1]; todo = [int(v) for v in sys.argv[2:]] or range(8)
    for n in todo: whole(n).save(f'{out}/m{n}.png'); print(IDS[n], flush=True)
