"""The pictures of Fractal Meadow for the game: world/fractal/*.webp, and where trees and plants stand. python bake.py [part ...]"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from planet import *
import echo_egg, tempfile
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../game/public/assets/mochi_hollow/world/fractal/'); os.makedirs(OUT, exist_ok=True); want = sys.argv[1:]
def save(im, name, q=88): im.save(OUT + name + '.webp', quality=q, method=6, alpha_quality=95); print(name, im.size, os.path.getsize(OUT + name + '.webp') // 1000, 'kB', flush=True)
on = lambda n: not want or n in want
if on('ground'):
    b, ins = ground(.5, -2100, -2100, 2100, 2100); b.g *= np.where(ins < 0, smooth(-48, -6, ins), 1)[..., None]; g = np.random.default_rng(1).normal(0, .006, b.a.shape); b.c = clamp(b.c + g[..., None]); save(b.over(), 'ground', 90)   # a breath of grain, so that dark colours do not show steps
if on('space'):
    P = space(1100, 1100, 0); P.c = mix(rgb('#0b0a22'), P.c, .55) + np.random.default_rng(2).normal(0, .006, P.a.shape)[..., None]; P.g *= .7; save(P.over(Image.new('RGB', (1100, 1100))).convert('RGB'), 'space', 88)
    for i, C in enumerate((['#ffb0e8', '#8a6bff', '#6be0ff'], ['#8affd8', '#3f8bff', '#c08aff'])): Q = Pic(420, 300); planet(Q, 210, 150, 96, C, 0, i == 0); save(Q.over(), 'far_%d' % i)
if on('props'):
    TC = [['#c9b4ee', '#7f7cc8', '#7674b4'], ['#a8dcdc', '#6f8cc8', '#6c7cb4'], ['#e2bcd8', '#8a7cc4', '#8078b8']]
    for i in range(6): save(tree(430, TC[i % 3], i, 7, .4 + .04 * (i % 4), .08 * (i % 2)), 'tree_%d' % i)
    for i, n in enumerate(['glow_mushroom_cluster', 'amethyst_crystals', 'lavender_cluster', 'tulip_cluster']): save(glassy(n, 190, CALM[(0, 1, 2, 4)[i]], .2, .55, 22), 'plant_%d' % i)
    for k, n, c in (('pool', 'hot_spring_pool', 0), ('nest', 'wicker_pet_bed', 3), ('star', 'plush_star', 2)): save(glassy(n, 300, CALM[c], .1 * c, .42, 30), k)
if on('echo'):   # the hidden egg: the doorway, 16 pictures in one sheet
    S = Image.new('RGBA', (230 * 4, 250 * 4)); [S.paste(echo_egg.one(1, f / 16), (f % 4 * 230, f // 4 * 250)) for f in range(16)]; save(S, 'echo_egg', 86)
if on('places'):
    g = np.random.default_rng(12); trees, plants = [], []; foot = [(x, y, s) for _, _, (x, y), s, _ in ALL]
    free = lambda x, y, pad: math.hypot(x, y) < R - 170 and all(abs(x - a) > s / 2 + pad or not -s - pad < y - b < 110 + pad * .6 for a, b, s in foot)
    for _ in range(4000):
        x, y = g.uniform(-R, R, 2)
        if len(trees) < 11 and math.hypot(x, y) > 420 and free(x, y, 40) and not any(abs(a - x) < s / 2 + 225 and y - 450 < b + 120 and y + 20 > b - s for a, b, s in foot) and all(math.hypot(x - a, (y - b)) > 640 for a, b in trees): trees.append((x, y))
    for _ in range(6000):
        x, y = g.uniform(-R, R, 2)
        if len(plants) < 40 and free(x, y, 55) and all(math.hypot(x - a, y - b) > 210 for a, b, _ in plants) and all(abs(x - a) > 90 or abs(y - b) > 70 for a, b in trees): plants.append((x, y, int(g.integers(4))))
    r = lambda t: [round(v) for v in t]; print(json.dumps(dict(trees=[r(t) for t in trees], plants=[r(t) for t in plants], places=[[n, *r(p), s, c] for n, _, p, s, c in ALL])))
if on('eggs'):   # the owner's pick C, an egg inside an egg: 16 pictures each, the shell 100 px tall and standing on line 114 of 128, as every egg of the game (ui/hatchShow.ts cuts it open)
    import eggs
    for t in range(5):
        S = Image.new('RGBA', (608, 512))
        for f in range(16):
            q = eggs.one('C', t, f / 16).resize((143, 164), Image.LANCZOS); S.paste(q.crop((0, 20, 143, 148)), (f % 4 * 152 + 4, f // 4 * 128))
        save(S, 'egg_%d' % t, 88)
if on('basin'): save(glassy('lotus_basin', 420, CALM[1], .1, .42, 40), 'basin')
if on('machines'):   # machines.py; the wings of the mill turn in the game round their hub (160, 170)
    import machines
    for i, n in enumerate(machines.IDS): save(machines.draw(i), 'm_' + n, 90)
    save(machines.draw(4, 'wings').crop((20, 30, 300, 310)), 'm_wings', 90)
if on('houses'):   # the approved draft of the planet: homes, basket, cart, arcade, hut
    import meadow; _h = Image.open(meadow.PROP('hut')).convert('RGBA'); _h = _h.crop(_h.getbbox()); _h = _h.resize((_h.width * 2, _h.height * 2), Image.NEAREST); _p = os.path.join(tempfile.gettempdir(), 'fractal_hut.png'); _h.save(_p); _was = meadow.PROP; meadow.PROP = lambda n: _p if n == 'hut' else _was(n)
    for k, n, c, w in (('home', 'mushroom_cottage', 1, 270), ('egg_merchant', 'three_egg_basket_empty', 2, 270), ('food_cart', 'cart', 3, 300), ('mochi_arcade', 'arcade', 4, 330), ('decoration_hut', 'hut', 0, 270)): save(glassy(n, w, CALM[c], .1 * c, .42, 40), 'b_' + k, 90)
if on('winter'):   # the approved holiday eggs, in the same cells as the others
    import eggs
    for t in range(5):
        S = Image.new('RGBA', (608, 512))
        for f in range(16): q = eggs.one('W', t, f / 16).resize((143, 164), Image.LANCZOS); S.paste(q.crop((0, 20, 143, 148)), (f % 4 * 152 + 4, f // 4 * 128))
        save(S, 'egg_w%d' % t, 88)
