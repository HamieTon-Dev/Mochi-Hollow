"""The Mochi Arcade (owner, 2026-12-23): the building with its running sign lights, the lights that shine at night, the two rooms and the side button's picture.
Raw PixelLab pictures: work/raw/arcade (building, wide, tall). Run from game/: py -3.13 -X utf8 -I tools/make_arcade_art.py"""
from PIL import Image, ImageFilter, ImageChops
RAW, OUT = '../work/raw/arcade/', 'public/assets/mochi_hollow/world/arcade/'
import os; os.makedirs(OUT, exist_ok=True)
b = Image.open(RAW + 'building.png').convert('RGBA'); W, H = b.size
FRAME, BOARD = (67, 48, 190, 105), (72, 53, 185, 100)   # the gold frame with its bulbs, and the dark board in it
ROWS = [(54, 76, [84, 108, 129, 146, 164, 172]), (77, 99, [75, 95, 112, 129, 149, 167, 183])]   # MOCHI, ARCADE: where one letter ends and the next begins
lum = lambda p: p[0] * .3 + p[1] * .59 + p[2] * .11
inside = lambda x, y, r: r[0] <= x < r[2] and r[1] <= y < r[3]
px = b.load()
letters = []
for y0, y1, xs in ROWS:
    for a, z in zip(xs, xs[1:]): letters.append({(x, y) for x in range(a, z) for y in range(y0, y1) if lum(px[x, y]) > 85})
# the bulbs, in order around the frame
spots = {(x, y) for x in range(FRAME[0], FRAME[2]) for y in range(FRAME[1], FRAME[3]) if not inside(x, y, BOARD) and lum(px[x, y]) > 215 and px[x, y][2] > 170}
bulbs = []
while spots:
    todo, blob = [spots.pop()], []
    while todo:
        x, y = todo.pop(); blob.append((x, y))
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                if (x + dx, y + dy) in spots: spots.remove((x + dx, y + dy)); todo.append((x + dx, y + dy))
    bulbs.append(blob)
def way(blob):
    x = sum(p[0] for p in blob) / len(blob); y = sum(p[1] for p in blob) / len(blob); x0, y0, x1, y1 = FRAME
    return x - x0 if y < y0 + 6 else (x1 - x0) + y - y0 if x > x1 - 7 else (x1 - x0) + (y1 - y0) + x1 - x if y > y1 - 7 else 2 * (x1 - x0) + (y1 - y0) + y1 - y
bulbs.sort(key=way); print(len(letters), [len(q) for q in letters], len(bulbs), 'bulbs')
def add(im, glow): im.alpha_composite(glow)
def spot(points, blur, col, gain):
    m = Image.new('L', (W, H), 0); q = m.load()
    for x, y in points: q[x, y] = 255
    m = m.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: min(255, int(v * gain))); g = Image.new('RGBA', (W, H), col + (0,)); g.putalpha(m); return g
def lamps(im, f, night):
    on = [p for i, q in enumerate(bulbs) if (i - f) % 4 == 0 for p in q]; q = im.load()
    for i, blob in enumerate(bulbs):
        for x, y in blob: q[x, y] = (255, 255, 236, 255) if (i - f) % 4 == 0 else (255, 214, 130, 255) if night else (240, 196, 120, 255)
    add(im, spot(on, 1.4, (255, 240, 170), 2.6))
day = Image.new('RGBA', (W * 8, H)); lit = Image.new('RGBA', (W * 8, H))
# what shines at night besides the sign: windows, door, the little lamps and neon shapes on the walls, the small sign at the side
ROUND = [(69, 179, 18), (187, 179, 17)]
shine = Image.new('RGBA', (W, H)); s = shine.load()
for y in range(H):
    for x in range(W):
        p = px[x, y]
        if p[3] < 200: continue
        r, g, c = p[:3]; colour = max(r, g, c) - min(r, g, c)
        glass = any((x - a) ** 2 + (y - o) ** 2 <= k * k for a, o, k in ROUND) or 101 <= x < 156 and 163 <= y < 222
        neon = 125 <= y < 157 and (46 <= x < 72 or 175 <= x < 209) and colour > 62
        side = 35 <= x < 44 and 150 <= y < 179 and colour > 45
        if glass: s[x, y] = (min(255, int(r * 1.04 + 8)), min(255, int(g * 1.0 + 4)), int(c * .86), 235 if x < 101 or x >= 156 else 215)
        elif neon or side: s[x, y] = (min(255, r + 40), min(255, g + 40), min(255, c + 40), 255)
for f in range(8):
    d = b.copy(); lamps(d, f, False); day.paste(d, (f * W, 0))
    n = shine.copy(); q = n.load()
    for y in range(FRAME[1], FRAME[3]):
        for x in range(FRAME[0], FRAME[2]):
            if px[x, y][3] > 200: q[x, y] = px[x, y]
    many = [2, 5, 7, 9, 11, 11, 11, 11][f]; bright = [p for l in letters[:many] for p in l]
    for i, l in enumerate(letters):
        for x, y in l:
            r, g, c, _ = px[x, y]; v = lum((r, g, c))
            q[x, y] = ((255, 250, 225, 255) if v > 215 else (255, 190, 80, 255) if v > 150 else (230, 120, 40, 255)) if i < many else (int(v * .56), int(v * .5), int(v * .58), 255)
    under = spot(bright, 3.2, (255, 140, 40), 1.5); core = Image.new('RGBA', (W, H)); core.alpha_composite(under); core.alpha_composite(n)   # the glow lies behind the letters and spills over the frame
    board = Image.new('L', (W, H), 0); board.paste(255, BOARD); haze = under.copy(); keep = {p for l in letters for p in l}; h = haze.load()
    for x, y in keep: h[x, y] = (0, 0, 0, 0)
    core.alpha_composite(haze); lamps(core, f, True); lit.paste(core, (f * W, 0))
day.save(OUT + 'arcade.png', optimize=True); lit.save(OUT + 'arcade_lit.png', optimize=True)
for n in ('wide', 'tall'): Image.open(RAW + n + '.png').convert('RGB').quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(OUT + f'room_{n}.png', optimize=True)
c = b.crop(b.getbbox()); k = min(72 / c.width, 60 / c.height); c = c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS)
i = Image.new('RGBA', (72, 60)); i.alpha_composite(c, ((72 - c.width) // 2, 60 - c.height)); i.save('public/assets/mochi_hollow/world/kitchen/side_arcade.png')
t = Image.new('RGBA', (1024, 768), (32, 30, 62, 255)); dark = Image.eval(b, lambda v: v)
for j, (src, f) in enumerate([(day, 0), (day, 1), (day, 2), (day, 3), (lit, 0), (lit, 2), (lit, 4), (lit, 5)]):
    at = (j % 4 * 256, j // 4 * 256)
    if j >= 4: sh = b.copy(); a = sh.getchannel('A'); sh = Image.merge('RGBA', (*[q.point(lambda v, g=g: int(v * g)) for q, g in zip(sh.convert('RGB').split(), (.38, .36, .6))], a)); t.alpha_composite(sh, at)
    t.alpha_composite(src.crop((f * W, 0, f * W + W, H)), at)
t.alpha_composite(i.resize((288, 240), 0), (0, 520)); t.save('../work/raw/arcade/_look.png')
