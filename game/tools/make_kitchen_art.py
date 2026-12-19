"""Food cart update art: PixelLab pictures -> the files the game loads, plus two small sounds we synthesise ourselves.
Run: py -3.13 -X utf8 tools/make_kitchen_art.py <folder with the PixelLab downloads>"""
import sys, wave, colorsys
from pathlib import Path
import numpy as np
from PIL import Image
src, out = Path(sys.argv[1]), Path('public/assets/mochi_hollow/world')
(out / 'kitchen').mkdir(parents=True, exist_ok=True)
ICONS = {  # file -> picture
    'berry': 'a0', 'wheat': 'a1', 'sugar': 'a2', 'petal': 'a3', 'honey': 'a4', 'berry_jam': 'a5', 'petal_tea': 'a6', 'sweet_bread': 'a7',
    'honey_toast': 'a8', 'berry_tart': 'a9', 'petal_cookies': 'a10', 'honey_candy': 'a11', 'berry_pancakes': 'a12', 'petal_macarons': 'a13',
    'honeycomb_pudding': 'a14', 'berry_shortcake': 'a15', 'petal_roll': 'b0', 'honey_cake': 'b1', 'rainbow_cake': 'b2',
    'fruit_common': 'b3', 'fruit_gold': 'b4', 'fruit_glitched': 'b5', 'backpack': 'b6', 'spoon': 'b9', 'bowl': 'b10'}
def recolor(im, fn):
    a = np.array(im.convert('RGBA'))
    for y, x in zip(*np.nonzero(a[..., 3])):
        r, g, b = (a[y, x, :3] / 255).tolist(); h, s, v = colorsys.rgb_to_hsv(r, g, b); q = fn(h * 360, s, v)
        if q: a[y, x, :3] = [round(c * 255) for c in colorsys.hsv_to_rgb(q[0] / 360, min(1, q[1]), min(1, q[2]))]
    return Image.fromarray(a)
# the berry patch grows red berries, so the brown ones turn red (leaves and pastry keep their colours)
berry = lambda limit: lambda h, s, v: (352, s * 1.12, v * 1.28 + .03) if (h < 24 or h > 330) and s > .3 and .2 < v < limit else None
green = lambda h, s, v: (95 if h < 75 else 120, max(s, .35) * .9, v * 1.02) if v > .25 and 30 < h < 260 else (110, .42, v) if v > .3 else None
FIX = {'berry': berry(.9), 'berry_jam': berry(.72), 'berry_tart': berry(.62), 'berry_pancakes': berry(.5), 'berry_shortcake': berry(.8), 'fruit_common': green}
for name, f in ICONS.items():
    im = Image.open(src / f'{f}.png').convert('RGBA')
    (recolor(im, FIX[name]) if name in FIX else im).save(out / 'kitchen' / f'{name}.png', optimize=True)
# the cart: the still smoke comes off (the game draws moving smoke), and for cooking the pot and its lid become their own pictures
cart = np.array(Image.open(src / 'cart.png').convert('RGBA')); cart[:23] = 0
Image.fromarray(cart).save(out / 'kitchen' / 'cart.png', optimize=True)
opened = np.array(Image.open(src / 'cart_open.png').convert('RGBA')); opened[:24] = 0
Image.fromarray(opened).save(out / 'kitchen' / 'cart_open.png', optimize=True)
yy, xx = np.mgrid[0:256, 0:256]; solid = cart[..., 3] > 0
lid = solid & (yy >= 138) & (yy <= 146) & (xx >= 205) & (xx <= 227)
pot = solid & (((yy >= 147) & (yy <= 153) & (xx >= 205) & (xx <= 241)) | ((yy >= 145) & (yy <= 146) & (xx >= 228) & (xx <= 241)))
for y, l, r in ((154, 207, 226), (155, 207, 225), (156, 208, 225), (157, 209, 224), (158, 211, 223)): pot |= solid & (yy == y) & (xx >= l) & (xx <= r)
for name, m in (('pot', pot), ('lid', lid)):
    p = cart.copy(); p[~m] = 0; Image.fromarray(p[132:164, 200:244]).save(out / 'kitchen' / f'{name}.png', optimize=True)
bare = cart.copy(); bare[lid | pot] = 0; bare[pot & (yy >= 154)] = (0x4b, 0x35, 0x3c, 255)   # the stove under the pot
Image.fromarray(bare).save(out / 'kitchen' / 'cart_bare.png', optimize=True)
for a, b in {'p0': 'wheat_basic', 'p1': 'wheat_improved', 'p2': 'sugar_basic', 'p3': 'sugar_improved', 'q0': 'laundry', 'q1': 'toys', 'q2': 'kites'}.items():
    Image.open(src / f'{a}.png').convert('RGBA').save(out / 'sprout_meadow' / 'stations' / f'{b}.png', optimize=True)
SR = 22050
def save(name, x):
    with wave.open(str(out / 'kitchen' / f'{name}.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32000).astype('<i2').tobytes())
t = np.arange(int(SR * .9)) / SR   # oven bell: one bright strike
save('ding', sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, a, d in ((1568, .45, 5), (3136, .18, 8), (4704, .08, 13), (2093, .12, 7))) * np.minimum(1, t * 400))
t = np.arange(int(SR * .16)) / SR   # drop in the pot: a soft rising blip
save('plop', .6 * np.sin(2 * np.pi * (260 * t + 1500 * t * t)) * np.exp(-t * 22) * np.minimum(1, t * 300))
t = np.arange(int(SR * .42)) / SR   # coin: two soft bell notes, quick fade
note = lambda f, at: np.where(t >= at, np.sin(2 * np.pi * f * (t - at)) * np.exp(-(t - at) * 14) * np.minimum(1, np.maximum(0, t - at) * 250), 0)
save('coin', .42 * note(1319, 0) + .4 * note(1760, .07) + .07 * note(3520, .07))
t = np.arange(int(SR * .2)) / SR   # gather: a leafy rustle with a small pluck
rng = np.random.default_rng(7); hush = np.convolve(rng.normal(size=t.size), np.ones(5) / 5, 'same')
save('gather', .22 * hush * np.exp(-t * 26) * np.minimum(1, t * 120) + .45 * np.sin(2 * np.pi * (520 * t + 500 * t * t)) * np.exp(-t * 24) * np.minimum(1, t * 300))
