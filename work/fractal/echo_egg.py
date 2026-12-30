"""The hidden egg of Starlight Grotto: three designs, faint in the real town and close up. python echo_egg.py <folder with star.png>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from engine import *
C = ['#8affe8', '#8a7bff', '#ff9be8']
def one(k, p, W=230, H=250):
    P = Pic(W, H, 2); cx, cy, h = W / 2, H / 2 + 3 * math.sin(TAU * p), 128; halo(P, cx, cy, 80, rgb(C[1]), .3 + .08 * math.sin(TAU * p))
    if k == 0: broken(P, cx, cy, h, 'julia', C, p, n=12, sep=.1 + .035 * math.sin(TAU * p), seed=21, base='#171040'); 
    if k == 1:   # a doorway: the shell stands open and another sky is inside
        x, y, z, q = egg_field(P.X, P.Y, cx, cy, h); neb, l2 = nebula(x * 1.1, y * 1.1, p); a = np.arctan2(y, x); open_ = .62 + .075 * np.cos(a * 7 + .6) + .05 * np.cos(a * 13 - 1) + .03 * math.sin(TAU * p); ins = smooth(.02, -.02, q - open_); egg(P, cx, cy, h, 'gasket', C, p, base='#171040', cut=1 - ins)
        P.put(ins, mix(rgb('#0a0626'), ramp(neb, C), clamp(l2 * .9))); P.light(np.exp(-np.abs(q - open_) * 26), rgb(C[0]), .9); g = np.random.default_rng(5)
        for i in range(22): r, t = g.uniform(0, .52), g.uniform(0, TAU); P.dot(cx + r * h * .39 * math.cos(t), cy + r * h * .5 * math.sin(t), 1, np.ones(3), 1.1 * (.5 + .5 * math.sin(TAU * p + i)))
        for i in range(6): t = TAU * (i / 6 + p / 6); egg(P, cx + 74 * math.cos(t), cy + 6 + 72 * math.sin(t), 13, 'triangles', C, p, light=1.2)
    if k == 2:   # an egg inside an egg inside an egg, sinking forever
        egg(P, cx, cy, h, 'mandala', C, p, base='#0e0830', glass=1, light=.7)
        for i in range(7): s = .74 ** (i + p); x, y, z, q = egg_field(P.X, P.Y, cx, cy + 4 * (1 - s), h * s); f = (min(1, (1 - s) * 6)); col = ramp(np.full(q.shape, (i + p) / 7 * 2), C); P.put((q < 1) * 1., rgb('#150c38'), .16 * f); P.light(np.exp(-((q - 1) * h * s / 2 / 1.1) ** 2), col, f); P.light(np.exp(-((q - 1) * h * s / 2 / 4) ** 2), col, .28 * f)
        P.spark(cx, cy + 3, 9, np.ones(3), 1.2 + .4 * math.sin(TAU * p))
    motes(P, cx, cy, h, C, p, 12, 7); return pixel(P.over())
if __name__ == '__main__':
    O = sys.argv[1]; bg = Image.open(O + '/star.png').convert('RGBA').crop((180, 440, 660, 940)); fr = []; N = 20
    for f in range(N):
        s = Image.new('RGBA', (1480, 1010), '#1d1838')
        for k in range(3):
            im = one(k, f / N); t = bg.copy(); q = np.asarray(im.resize((230, 250), Image.NEAREST), float).copy(); q[..., 3] *= .62 + .12 * math.sin(TAU * f / N); t.alpha_composite(Image.fromarray(q.astype('uint8'), 'RGBA'), (440 - 180 - 115, 610 - 440 - 125)); s.alpha_composite(t, (k * 495 + 5, 0)); s.alpha_composite(crisp(im, 2), (k * 495 + 15, 510))
        fr.append(s.convert('RGB'))
    save_anim(fr, O + '/echo.webp', 85); fr[6].save(O + '/echo.png')
