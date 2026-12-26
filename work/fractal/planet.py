"""The larger tiny planet with everything a town needs (owner's pick C, 2026-12-26). python planet.py map|phone <out>
Places in map pixels from the planet's centre. The small town map is 2160 x 3840; the planet is 4000 across."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import meadow; from meadow import *
WLD = G + 'mochi_hollow/world/'; EXTRA = dict(arcade='arcade/arcade.png', cart='kitchen/cart_starlight_grotto.png', hut='decor_shop/hut_starlight_grotto.png'); old = meadow.PROP; import tempfile
_t = os.path.join(tempfile.gettempdir(), 'fractal_arcade_%d.png' % os.getpid()); _a = Image.open(WLD + EXTRA['arcade']); _a.crop((0, 0, _a.height, _a.height)).save(_t)
meadow.PROP = lambda n: _t if n == 'arcade' else WLD + EXTRA[n] if n in EXTRA else old(n)
R = 2000; pol = lambda r, d: (r * math.sin(math.radians(d)), -r * math.cos(math.radians(d)))
CALM = [['#a8ece0', '#7fa6e8', '#b9b0f0'], ['#b4d8f8', '#9a94e6', '#d6b8ee'], ['#d9c4f4', '#8f9ce6', '#a8dcec'], ['#a6d6ee', '#8c92dc', '#c4b4ee'], ['#eec6de', '#a498e4', '#b4dcee']]   # owner: very easy and peaceful on the eyes
# name, picture, place (foot), width, look
CENTRE = [('Hatchery', 'lotus_basin', (0, 40), 330, 1), ('Egg Merchant', 'three_egg_basket_empty', (-520, 250), 270, 2), ('Food Cart', 'cart', (520, 250), 300, 3), ('Mochi Arcade', 'arcade', (0, 640), 330, 4), ('Decoration Hut', 'hut', (0, -560), 270, 0)]
MACH = ['Prism Harvester', 'Gravity Loom', 'Comet Engine', 'Echo Fountain', 'Quantum Mill', 'Crystal Reactor', 'Orbit Swing', 'Memory Cube']; ART = ['moonstone_pillar', 'braided_rope_hoop', 'star_telescope', 'water_fountain', 'pastel_windmill', 'crystal_incubator_empty', 'moon_swing', None]
RING1 = [(MACH[i], ART[i], pol((1090, 1190, 1120, 1210, 1080, 1180, 1130, 1200)[i], (24, 63, 115, 160, 205, 248, 292, 337)[i]), 290, i % 5) for i in range(8)]
HOMES = [('Home', 'mushroom_cottage', pol((1600, 1640, 1590, 1620, 1650, 1600)[i], (2, 57, 124, 178, 236, 303)[i]), 270, (i + 1) % 5) for i in range(6)]
REST = [('Rest pool', 'hot_spring_pool', pol(1620, 30), 260, 0), ('Star bed', 'pet_cushions', pol(1620, 90 + 0), 0, 1)][:1] + [('Rest pool', 'hot_spring_pool', pol(1640, 210), 260, 1), ('Sleep nest', 'wicker_pet_bed', pol(1640, 150), 210, 3), ('Sleep nest', 'wicker_pet_bed', pol(1640, 330), 210, 2), ('Play star', 'plush_star', pol(1640, 270), 200, 2), ('Play star', 'plush_star', pol(1640, 90), 200, 4)]
ALL = CENTRE + RING1 + HOMES + REST
def stick(im, q, a, b):   # paste, also half outside the picture
    x0, y0, x1, y1 = max(0, -a), max(0, -b), min(q.width, im.width - a), min(q.height, im.height - b)
    if x1 > x0 and y1 > y0: im.alpha_composite(q.crop((x0, y0, x1, y1)), (max(0, a), max(0, b)))
def ground(k, x0, y0, w, h):   # the planet itself, with nothing on it
    X, Y = (np.mgrid[0:h, 0:w][1] / k + x0), (np.mgrid[0:h, 0:w][0] / k + y0); r = np.hypot(X, Y); ins = (R - r) * k; u, v = X / R, Y / R; z = np.sqrt(clamp(1 - u * u - v * v)); base = Pic(w, h); base.X, base.Y = np.mgrid[0:h, 0:w][1].astype(float), np.mgrid[0:h, 0:w][0].astype(float)   # ground pattern keeps its size at any scale
    f = 1.15 / (z * .55 + .6); t, l = PATTERN['mandala'](u * f * 1.25, v * f * 1.25, 0, 8, 7); n = fbm(X / 330 + 40, Y / 330 + 40, 4); m = smooth(-.8, .8, ins)
    base.put(m, mix(mix(rgb('#232a5e'), rgb('#2b4a74'), n), rgb('#40397c'), .8 * smooth(.4, .8, fbm(X / 700 + 25, Y / 700 + 20, 14)))); base.light(m * l, ramp(t, CALM[0]), .045)
    im = Image.new('L', (w, h)); dr = ImageDraw.Draw(im); q0 = np.random.default_rng(3); dust = []
    for i, (_, _, (tx, ty), _, _) in enumerate(ALL[1:]):   # trails that wander from the Hatchery, each starting from the nearest place further in
        near = min(((0, 60),) + tuple(a[2] for a in ALL[1:] if math.hypot(*a[2]) < math.hypot(tx, ty) - 250), key=lambda a: math.hypot(a[0] - tx, a[1] - ty)); L = math.hypot(tx - near[0], ty - near[1]); ph, am = q0.uniform(0, TAU), L * .1; nx, ny = -(ty - near[1]) / L, (tx - near[0]) / L
        pts = [(near[0] + (tx - near[0]) * j / 40 + nx * am * math.sin(math.pi * j / 40) * math.sin(ph + j / 9), near[1] + (ty - near[1]) * j / 40 + ny * am * math.sin(math.pi * j / 40) * math.sin(ph + j / 9)) for j in range(41)]
        dr.line([((x - x0) * k, (y - y0) * k) for x, y in pts], fill=255, width=max(3, round(74 * k)), joint='curve'); dust += pts[4:-4:4]
    base.light(m * np.asarray(im.filter(ImageFilter.GaussianBlur(26 * k)), float) / 255, rgb('#b4c4ff'), .085)
    for x, y in dust: base.dot((x + q0.uniform(-30, 30) - x0) * k, (y + q0.uniform(-30, 30) - y0) * k, 1.1 + 3 * k, rgb('#dfe6ff'), .22) if -9 < (x - x0) * k < w + 9 and -9 < (y - y0) * k < h + 9 else None
    base.light(np.exp(-((ins - 2) / 2) ** 2), rgb('#c4e4ff'), .4); base.light(np.exp(-((ins) / (150 * k)) ** 2) * m, rgb('#7f9cf0'), .2); base.light(np.exp(-np.maximum(-ins, 0) / (120 * k)) * (ins < 0), rgb('#8fb4f4'), .42); shade = clamp(.5 + .55 * z - .14 * u - .14 * v, 0, 1.08); base.c *= np.where(m > .5, shade, 1)[..., None]
    return base, ins
def view(k, x0, y0, w, h, frames, texts=True):
    """Draw the part of the map that starts at x0, y0; k = picture pixels per map pixel."""
    base, ins = ground(k, x0, y0, w, h)
    P0 = [(round((x - x0) * k), round((y - y0) * k)) for _, _, (x, y), _, _ in ALL]; pic = [glassy(a, max(8, round(s * k)), CALM[c], .1 * c, .42, max(3, round(40 * k))) if a else None for _, a, _, s, c in ALL]; g = np.random.default_rng(12); plants = []; foot = [(x, y, s) for _, _, (x, y), s, _ in ALL]
    free = lambda x, y, pad: math.hypot(x, y) < R - 170 and all(abs(x - a) > s / 2 + pad or not -s - pad < y - b < 110 + pad * .6 for a, b, s in foot)
    trees = [];
    for _ in range(4000):
        x, y = g.uniform(-R, R, 2)
        if len(trees) < 11 and math.hypot(x, y) > 420 and free(x, y, 40) and not any(abs(a - x) < s / 2 + 225 and y - 450 < b + 120 and y + 20 > b - s for a, b, s in foot) and all(math.hypot(x - a, (y - b)) > 640 for a, b in trees): trees.append((x, y))
    for _ in range(6000):
        x, y = g.uniform(-R, R, 2)
        if len(plants) < 40 and free(x, y, 55) and all(math.hypot(x - a, y - b) > 210 for a, b, _ in plants) and all(abs(x - a) > 90 or abs(y - b) > 70 for a, b in trees): plants.append((x, y, int(g.integers(4))))
    pp = [glassy(n, max(6, round(105 * k)), CALM[(0, 1, 2, 4)[i]], .2, .55, max(2, round(20 * k))) for i, n in enumerate(['glow_mushroom_cluster', 'amethyst_crystals', 'lavender_cluster', 'tulip_cluster'])]; TC = [['#c9b4ee', '#7f7cc8', '#3a3a72'], ['#a8dcdc', '#6f8cc8', '#34406e'], ['#e2bcd8', '#8a7cc4', '#3e3870']]; tt = [tree(160, TC[i % 3], i, 7, .4 + .04 * (i % 4), .08 * (i % 2)).resize((max(1, round(430 * k)),) * 2, Image.LANCZOS) for i in range(6)]
    mo = []
    for _ in range(6000):
        x, y = g.uniform(-R, R, 2)
        if len(mo) < 20 and math.hypot(x, y) < R - 200 and all(abs(x - a) > s / 2 + 70 or not -s < y - b < 150 for a, b, s in foot) and all(math.hypot(x - a, y - b) > 300 for a, b in mo) and all(abs(x - a) > 190 or not -400 < y - b < 60 for a, b in trees): mo.append((x, y))
    on = lambda x, y, pad: -pad < (x - x0) * k < w + pad and -pad < (y - y0) * k < h + pad; fr = []; msz = round(170 * k)
    for fi in range(frames):
        p = fi / max(1, frames); S = space(w, h, p); S.g *= .7; S.c = mix(rgb('#0b0a22'), S.c, .55); P = Pic(w, h); P.c = S.c * (1 - base.a[..., None]) + base.c * base.a[..., None]; P.a += 1; P.g = S.g * (1 - base.a[..., None]) + base.g
        if k < .4: planet(P, w * .925, h * .085, w * .035, ['#ffb0e8', '#8a6bff', '#6be0ff'], p); planet(P, w * .06, h * .93, w * .025, ['#8affd8', '#3f8bff', '#c08aff'], p, False)
        im = P.over(Image.new('RGB', (w, h))).convert('RGBA'); T = [((y - y0) * k, (x - x0) * k, pp[i], 0) for x, y, i in plants if on(x, y, 60)] + [((y - y0) * k, (x - x0) * k, tt[i % 6], 0) for i, (x, y) in enumerate(trees) if on(x, y, 220)]
        for i, (nm, a, (x, y), s, c) in enumerate(ALL):
            if not on(x, y, 200): continue
            px, py = P0[i]; dw = round((s + 90) * k)
            if i < 13: d = pool(dw, CALM[c]); stick(im, d, px - dw // 2, py - dw // 4 - round(18 * k))
            q = pic[i]
            if a is None: q = cube(round(300 * k), p)
            if nm == 'Hatchery':
                b = Image.new('RGBA', (q.width, q.height + round(120 * k))); b.alpha_composite(q, (0, round(120 * k)))
                for j, tr_ in enumerate((1, 4, 2)): e = eggpic('C', tr_, p).resize((round(190 * k), round(218 * k)), Image.LANCZOS); b.alpha_composite(e, (max(0, round(b.width / 2 + (j - 1) * 95 * k - e.width / 2)), max(0, round((55 if j != 1 else 5) * k))))
                q = b
            if nm == 'Egg Merchant':
                q = q.copy(); [q.alpha_composite(eggpic('C', j, p).resize((round(150 * k), round(172 * k)), Image.LANCZOS), (max(0, round(q.width / 2 + (j - 1) * 62 * k - 75 * k)), max(0, round(38 * k)))) for j in (0, 2, 1)]
            T.append((py + .1, px, q, (3 * math.sin(TAU * p + i) if 5 <= i < 13 else 0) - 14 * k))
        for i, (x, y) in enumerate(mo):
            if on(x, y, 120): T.append(((y - y0) * k, (x - x0) * k, floaty(i, (p + i * .37) % 1, msz, frames), 0))
        for y, x, q, up in sorted(T, key=lambda t: t[0]):
            a, b = round(x - q.width / 2), round(y - q.height + up + 20 * k); stick(im, q, a, b)
        fr.append(im)
    return fr, [(nm, (x - x0) * k, (y - y0) * k + (62 if i < 13 else 14) * k) for i, (nm, _, (x, y), _, _) in enumerate(ALL)], len(trees), len(plants), len(mo)
def pool(w, C):   # plain soft light instead of a patterned disc
    P = Pic(w, w // 2 + 8); r = np.hypot((P.X - w / 2) / (w * .47), (P.Y - w / 4 - 2) / (w * .22)); P.light(clamp(1 - r) ** 1.3, rgb(C[0]), .38); return P.over()
def cube(s, p):
    F = Pic(s, s)
    for sx, k in ((1., 0), (.62, 1), (.36, 2)):
        a = TAU / 4 * p * (1 if k % 2 else -1) + .4; r = s * .42 * sx; q = [(s / 2 + r * math.cos(a + TAU * j / 4), s / 2 + r * .42 * math.sin(a + TAU * j / 4)) for j in range(4)]; u = r * .62
        for j in range(4): A, D = q[j], q[(j + 1) % 4]; [F.line(z_, rgb(CALM[2][k]), max(1, s / 110), .9) for z_ in ([(A[0], A[1] - u), (D[0], D[1] - u)], [(A[0], A[1] + u), (D[0], D[1] + u)], [(A[0], A[1] - u), (A[0], A[1] + u)])]
    return F.over()
MEMO = {}; POOL = [('capcub', 1), ('cavemouse', 0), ('amethog', 2), ('blackholecat', 3), ('capcub', 4), ('cavemouse', 2), ('amethog', 1), ('astrodeer', 3), ('blackholecat', 0), ('astrodeer', 4)]
def floaty(i, p, size, frames):   # Dream float, the owner's pick
    n = max(1, frames); j = int(p * n) % n; key = (i % 10, j)
    if key not in MEMO:
        nm, t = POOL[i % 10]; q = mochis.body(nm, t, j / n, 'B', move=False); w = math.sin(TAU * j / n); F = Pic(192, 214); F.light(np.exp(-((F.X - 96) / 36) ** 2 - ((F.Y - 194) / 6) ** 2), rgb(COLS[t][0]), .7 + .25 * w); o = F.over(); o.alpha_composite(q.rotate(2.5 * math.cos(TAU * j / n), Image.BICUBIC), (0, round(12 - 8 * w))); MEMO[key] = o.resize((size, round(size * 214 / 192)), Image.LANCZOS)
    return MEMO[key]
if __name__ == '__main__':
    from PIL import ImageFont; OUT = sys.argv[2]; font = lambda n: ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', n)
    def names(im, L, z, sc):
        d = ImageDraw.Draw(im); [d.text((x * sc, y * sc), n, font=font(z), fill='#f7f2ff', stroke_width=max(2, z // 7), stroke_fill='#1a1240', anchor='mm') for n, x, y in L]; return im
    if sys.argv[1] == 'map': fr, L, *c = view(.375, -2230, -2200, 1672, 1650, 1); im = names(fr[0].convert('RGB'), L, 21, 1); im.save(OUT + '/8-planet.png'); print(c)
    else:
        z = .72; w, h = round(430 / z / 2), round(932 / z / 2); fr, L, *c = view(.5, -298, -530, w, h, 16); L = [q for q in L if 60 < q[1] < w - 60 and 0 < q[2] < h]; save_anim([names(crisp(f.convert('RGB'), 3), L, 30, 3) for f in fr], OUT + '/9-planet-on-a-phone.webp', 110); names(crisp(fr[4].convert('RGB'), 3), L, 30, 3).save(OUT + '/9-planet-on-a-phone.png'); print(w, h, c)
