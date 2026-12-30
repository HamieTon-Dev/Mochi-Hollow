"""Fractal Mochi: the drawn sprites get a living texture, glowing eyes and pieces that float. python mochis.py <out> <A|B|C|W|moves>"""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, HERE + '/../../game/tools']
from engine import *
from eggs import COLS, WCOLS
import mochi_fx as fx, json, glob
PETS = HERE + '/../../game/public/assets/mochi_hollow/pets/'
def load(biome, name):
    im = np.asarray(Image.open(f'{PETS}{biome}/{name}/front_128px.png').convert('RGBA'), float); on, L, dark, eyes = fx.parts(im); med = np.median(L[on])
    if med < 95:   # a dark Mochi: lift it first, so that its line work and eyes can be told from its fur
        k = im.copy(); k[..., :3] = np.clip((im[..., :3] - 14) * (150 / max(30, med - 14)), 0, 255); on, L, dark, eyes = fx.parts(k); im = np.dstack([k[..., :3] * .8, im[..., 3]])
    sh = Image.open(glob.glob(f'{PETS}{biome}/{name}/idle_4x2_128px.png')[0]).convert('RGBA'); return im, on, L, dark, eyes
def grow(m, n): return fx.grow(m, n)
def wrap(m, S=192): o = np.zeros((S, S) + m.shape[2:], m.dtype); d = (S - 128) // 2; o[d + 8:d + 136, d:d + 128] = m; return o
def body(name, t, p, style='A', C=None, S=192, pat=None, biome='starlight_grotto', seed=0, move=True):
    im, on, L, dark, eyes = load(biome, name); im, on, L, dark, eyes = (wrap(v, S) for v in (im, on, L, dark, eyes)); P = Pic(S, S); C = C or COLS[t]; c = np.array([rgb(x) for x in C]); ys, xs = np.nonzero(on); cx, cy, x0, x1, y0, y1 = xs.mean(), ys.mean(), xs.min(), xs.max(), ys.min(), ys.max(); r = (x1 - x0 + y1 - y0) / 4
    ey, ex = np.nonzero(eyes) if eyes.any() else (np.array([cy]), np.array([cx])); fy, fxx = ey.mean() + 4, ex.mean(); face = np.exp(-(((P.X - fxx) / 27) ** 2 + ((P.Y - fy) / 13) ** 2) ** 2)
    pat = pat or ['spiral', 'triangles', 'mandala', 'gasket', 'julia'][t]; tone, lit = PATTERN[pat]((P.X - cx) / r * .95, (P.Y - cy - r * .12) / r * .95, p); col = ramp(tone, C); shade = clamp(L / max(1, np.median(L[on & ~dark])), .3, 1.25)[..., None]
    rim = grow(~on, 2) & on; halo(P, cx, cy, r * 1.45, c[1], .16 + .06 * t); skin = on & ~dark
    if style == 'A':   # the fractal lives in the fur
        tint = im[..., :3] / 255; k = clamp((.55 + .1 * t) * (1 - .6 * face)); P.put(on * 1., mix(tint, clamp(mix(c[1] * .5, col, lit) * shade + .08), np.where(skin, k, .12))); P.light(skin * lit ** 2 * (1 - .75 * face), col, .35 + .1 * t)
    if style == 'B':   # night glass with lines of light: only the light is drawn
        edge = np.clip(np.hypot(*np.gradient(blur(np.where(on, L, 0) / 255, .7))) * 5, 0, 1); glass = mix(rgb('#0d0a26'), c[1] * .35, clamp((P.Y - y0) / (y1 - y0))); P.put(on * 1., glass, .93); ln = ramp((P.Y - y0) / (y1 - y0) * .6 - p, C); P.put(on * edge, ln, .95); P.light(blur(edge * on, 1.6), ln, .5 + .1 * t); P.light(skin * lit ** 1.5 * (1 - .85 * face), col, .3 + .1 * t)
        ch = on & (im[..., 0] > im[..., 2] + 45) & (im[..., 0] > 170) & (face > .35); P.light(blur(ch * 1., 1), rgb('#ff8fb0'), .5)
    if style == 'C':   # in pieces round a bright heart; the face always stays whole
        tint = clamp(mix(im[..., :3] / 255, mix(c[1] * .55, col, lit) * shade, np.where(skin, .5 * (1 - .8 * face), .1))); n = [5, 7, 9, 11, 13][t]; g = np.random.default_rng(seed + 3); pts = np.stack([g.uniform(x0, x1, n * 3), g.uniform(y0, y1, n * 3)], 1); keep = []
        for q in pts:
            if all(np.hypot(*(q - k)) > r * 1.5 / math.sqrt(n) for k in keep) and (abs(q[0] - fxx) > 24 or abs(q[1] - fy) > 13): keep.append(q)
        keep = [np.array([fxx, fy])] + keep[:n]; D = np.stack([np.hypot(P.X - a, (P.Y - b) * (1.4 if i == 0 else 1)) - (15 if i == 0 else 0) for i, (a, b) in enumerate(keep)]); near = D.argmin(0); s2 = np.sort(D, 0); gap = s2[1] - s2[0]; P.light(np.exp(-((P.X - cx) ** 2 + (P.Y - cy) ** 2) / (r * .75) ** 2), mix(c[0], np.ones(3), .4), .75)
        for i, (a, b) in enumerate(keep):
            m = on & (near == i); dx, dy = a - cx, b - cy; d = math.hypot(dx, dy) + 1; far = (0 if i == 0 else (1.5 + 1.2 * t) * (1 + .55 * math.sin(TAU * p + i * 2.1))); sx, sy = round(dx / d * far), round(dy / d * far + (0 if i == 0 else 1.5 * math.sin(TAU * p + i))); rl = lambda v: np.roll(v, (sy, sx), (0, 1)); P.put(rl(m & (gap > 1.6)) * 1., rl(tint)); P.light(rl(m & (gap > 1.2) & (gap < 3.6)) * 1., mix(c[0], np.ones(3), .35), .8)
    if style != 'C': P.light(blur(rim * 1., 1.2), c[0], .55 + .1 * t); P.light(blur(grow(on, 2) & ~on, 1.6), c[2 % len(c)], .5 + .16 * t)
    eg = c[0] if style != 'A' else mix(c[0], np.ones(3), .3); beat = .85 + .15 * math.sin(TAU * p); P.put(eyes * 1., mix(eg, np.ones(3), .35)); P.put((eyes & (L > 200)) * 1., np.ones(3)); P.light(blur(eyes * 1., 2.6), eg, 1.25 * beat); P.light(blur(eyes * 1., 7), eg, .8 * beat)
    if t >= 1:
        g = np.random.default_rng(seed + t)
        for i in range(3 + 3 * t):
            a, q = TAU * (g.random() + p * (1 if i % 2 else -1)), r * g.uniform(1.12, 1.42); (P.spark if i % 3 == 0 else P.dot)(cx + q * math.cos(a), cy + q * .85 * math.sin(a), 4.5 if i % 3 == 0 else 1.7, c[i % len(c)], .8 + .3 * math.sin(TAU * p + i))
    if t >= 3: ring(P, cx, cy + 8, r * 1.24, r * .3, -.2, c[0], p, False)
    if t == 4:
        for i in range(3): a = TAU * (p + i / 3); egg(P, cx + r * 1.18 * math.cos(a), cy + 4 + r * .5 * math.sin(a), 15 + 3 * math.sin(a), 'mandala', C, p)
    im = P.over(); dy = round(-3 - 3 * math.sin(TAU * p)) if move else 0; o = Image.new('RGBA', im.size); o.paste(im, (0, dy)); return o
CAST = ['capcub', 'cavemouse', 'amethog', 'blackholecat', 'astrodeer']
def sheet(style):
    fr = []; N = 16
    for f in range(N):
        s = Image.new('RGBA', (5 * 160, 176), '#2a2450')
        for t in range(5):
            kw = dict(C=WCOLS[t], pat=['snow', 'candy', 'pines', 'nebula', 'snow'][t]) if style == 'W' else {}
            s.alpha_composite(body(CAST[t], t, f / N, 'A' if style == 'W' else style, **kw).crop((16, 8, 176, 184)), (t * 160, 0))
        fr.append(crisp(s, 2).convert('RGB'))
    save_anim(fr, f'{OUT}/mochi_{style}.webp', 85); fr[3].save(f'{OUT}/mochi_{style}.png')
def fit(im, k, a=1.):
    q = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.NEAREST)
    if a < 1: v = np.asarray(q, float).copy(); v[..., 3] *= a; q = Image.fromarray(v.astype('uint8'), 'RGBA')
    return q
def mid(s, im, x, y): s.alpha_composite(im, (max(0, round(x - im.width / 2)), max(0, round(y - im.height / 2))))
def moves(k):
    """Four calm movements (owner, 2026-12-26: nothing that flies out in all directions). Each stays with the Mochi."""
    N = 24; fr = []
    for f in range(N):
        p = f / N; s = Image.new('RGBA', (240, 240), '#2a2450'); w = math.sin(TAU * p); F = Pic(240, 240); q = None
        if k == 0:   # dream float: rises a little and sinks, a soft light under it
            im = body('capcub', 1, p, 'B', move=False); y = 116 - 9 * w; F.light(np.exp(-((F.X - 120) / 44) ** 2 - ((F.Y - 192) / 7) ** 2), rgb(COLS[1][0]), .75 + .25 * w); s.alpha_composite(F.over()); mid(s, im.rotate(2.5 * math.cos(TAU * p), Image.NEAREST), 120, y)
        if k == 1:   # light ripple: one slow band of light runs through the fur
            im = body('amethog', 2, 0, 'B', move=False); a = np.asarray(im, float).copy(); on = a[..., 3] > 200; Y = np.mgrid[0:192, 0:192][0]; band = np.exp(-((Y - (20 + 170 * p)) / 9) ** 2) * math.sin(math.pi * p); a[..., :3] = np.where(on[..., None], np.clip(a[..., :3] + band[..., None] * np.array([170, 150, 190]), 0, 255), a[..., :3]); mid(s, Image.fromarray(a.astype('uint8'), 'RGBA'), 120, 118)
        if k == 2:   # keeps a little fractal egg afloat between its paws
            im = body('cavemouse', 1, p, 'B', move=False); mid(s, im.resize((192, round(192 - 3 * abs(w))), Image.NEAREST), 120, 118); y = 158 - 13 * abs(w); halo(F, 120, y, 17, rgb(COLS[2][0]), .4); egg(F, 120, y, 25, 'mandala', COLS[2], p, light=.9); s.alpha_composite(F.over())
        if k == 3:   # shimmer step: walks, one faint echo follows
            for back in (.07, 0): t = (p - back) % 1; im = body('blackholecat', 1, t, 'B', C=COLS[3], pat='gasket', move=False); im = im if math.cos(TAU * t) >= 0 else im.transpose(Image.FLIP_LEFT_RIGHT); mid(s, fit(im, 1, .28 if back else 1.), 120 + 26 * math.sin(TAU * t), 119 - 4 * abs(math.sin(TAU * t * 3)))
        fr.append(s.convert('RGB'))
    np.save(f'{OUT}/mv{k}.npy', np.stack([np.asarray(x) for x in fr]))
if __name__ == '__main__':
    OUT = sys.argv[1]; moves(int(sys.argv[2])) if sys.argv[2].isdigit() else sheet(sys.argv[2])
