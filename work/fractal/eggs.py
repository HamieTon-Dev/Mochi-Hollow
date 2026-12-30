"""Eggs in three styles, five rarities each, moving. python eggs.py <out folder> <A|B|C>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from engine import *
TIERS = ['Echo', 'Prism', 'Kaleido', 'Infinite', 'Paradox']
COLS = [['#8affd6', '#5fb7ff', '#b7fff0'], ['#7fe3ff', '#8a7bff', '#ff9be8'], ['#ffd97a', '#ff7aa8', '#a06bff'], ['#ff8ad8', '#6b6bff', '#6bffe6'], ['#fff2b0', '#ff6bd0', '#6b8bff', '#7affd0']]
WINTER = ['Frost', 'Candy', 'Evergreen', 'Aurora', 'Everwinter']
WCOLS = [['#e8fbff', '#8fd0ff', '#b9b4ff'], ['#ff5f74', '#fff4f0'], ['#ffd45e', '#3fce8a', '#ff6a7a'], ['#7dffc4', '#6fb7ff', '#c78bff'], ['#fff6d0', '#ffd45e', '#9fe4ff', '#ff8fa8']]
PAT = dict(W=['snow', 'candy', 'pines', 'nebula', 'snow'], A=['spiral', 'triangles', 'mandala', 'gasket', 'julia'], B=['nebula', 'triangles', 'mandala', 'julia', 'gasket'], C=['spiral', 'gasket', 'triangles', 'mandala', 'julia'])
def one(style, t, p, W=160, H=184):
    P = Pic(W, H, 2); cx, cy, h = W / 2, H / 2 + 2 + 2.5 * math.sin(TAU * p), 112; C = (WCOLS if style == 'W' else COLS)[t]; pt = PAT[style][t]; halo(P, cx, cy, 58 + 5 * t, rgb(C[1]), .16 + .07 * t + .04 * math.sin(TAU * p)); seed = 11 + t
    rings = {3: 1, 4: 2}.get(t, 0)
    for i in range(rings): ring(P, cx, cy + 6, 68 - 4 * i, 17 + 3 * i, (-.35, .5)[i], rgb(C[i]), p if i == 0 else -p, True)
    if style == 'W':
        kw = dict(base='#1c3f7a' if t in (0, 4) else '#8a1f3c' if t == 1 else '#123a3f', light=.45 if t == 1 else .8)
        (broken(P, cx, cy, h * .94, pt, C, p, n=11, sep=.07, seed=seed, **kw) if t == 4 else egg(P, cx, cy, h, pt, C, p, **kw))
        for i in range(5 + 3 * t):   # snow falls round it
            g = np.random.default_rng(90 + t * 20 + i); q = (p + g.random()) % 1; P.dot(12 + g.random() * (W - 24) + 5 * math.sin(TAU * (p + i / 5)), 14 + q * (H - 28), 1.7, np.ones(3), .9 * math.sin(math.pi * q))
    if style == 'A': egg(P, cx, cy, h, pt, C, p, light=.6 + .14 * t)
    if style == 'B': broken(P, cx, cy, h * .92, pt, C, p, n=[4, 6, 9, 13, 18][t], sep=[.03, .05, .07, .09, .12][t], seed=seed)
    if style == 'C':
        egg(P, cx, cy, h, pt, C, p, base='#0b0820', glass=1, light=.9 + .12 * t)
        for i in range(1, t + 1):   # an egg inside the egg inside the egg
            s = .70 ** i; x, y, z, q = egg_field(P.X, P.Y, cx, cy + h * .02 * i, h * s); P.put((q < 1) * 1., rgb('#120b30'), .42); e = np.exp(-((q - 1) * h * s / 2 / 1.1) ** 2); c = ramp(np.full(q.shape, i / 5 - p), C); P.light(e, c, 1.1); P.light(np.exp(-((q - 1) * h * s / 2 / 4) ** 2), c, .3)
        if t: P.dot(cx, cy + h * .05, 5 + t, np.ones(3), 1 + .4 * math.sin(TAU * p))
    for i in range(rings): ring(P, cx, cy + 6, 68 - 4 * i, 17 + 3 * i, (-.35, .5)[i], rgb(C[i]), p if i == 0 else -p, False)
    motes(P, cx, cy, h, C, p, 4 + 4 * t, seed)
    if t == 4:   # small copies circle the greatest egg
        for i in range(3): a = TAU * (p + i / 3); x, y = cx + 64 * math.cos(a), cy + 4 + 30 * math.sin(a); egg(P, x, y, 17 + 3 * math.sin(a), 'snow' if style == 'W' else 'mandala', C, p, light=1.2)
    return pixel(P.over())
if __name__ == '__main__':
    out, st = sys.argv[1], sys.argv[2]; N = 16; fr = []
    for f in range(N):
        s = Image.new('RGBA', (5 * 160, 184), '#2a2450')
        for t in range(5): im = one(st, t, f / N); s.alpha_composite(im, (t * 160, 0))
        fr.append(crisp(s, 2).convert('RGB'))
    save_anim(fr, f'{out}/eggs_{st}.webp', 80); fr[3].save(f'{out}/eggs_{st}.png')
