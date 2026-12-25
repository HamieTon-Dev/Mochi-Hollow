"""Puts the card pictures into the game: 12 packs, 12 frames (one drawn frame in the colours of the rarities), 5 scenes and the back. Run: py -3.13 tools/make_card_art.py
The owner chose this look (C, full picture) on 2026-12-21."""
import colorsys, json, re
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
RAW = Path('../work/raw/cards'); OUT = Path('public/assets/mochi_hollow/world/cards'); OUT.mkdir(parents=True, exist_ok=True)
save = lambda im, n: im.save(OUT / f'{n}.png', optimize=True)
colors = re.findall(r"row\(\d+, '[^']+', '[^']+', '(#[0-9a-fA-F]{6})'", Path('src/data/rarity.ts').read_text(encoding='utf-8')); assert len(colors) == 12, colors
base = Image.open(RAW / 'fr_full_0.png').convert('RGBA'); a = np.array(base)
for t, c in enumerate(colors):
    r, g, b = (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)); h, s, v = colorsys.rgb_to_hsv(r, g, b); o = a.copy()
    for y, x in zip(*np.nonzero(a[..., 3] > 60)):
        _, ps, pv = colorsys.rgb_to_hsv(*(a[y, x, :3] / 255))
        if pv < .3: continue   # the dark outline stays
        q = min(1, (pv - .2) * 1.55); o[y, x, :3] = [int(255 * k) for k in colorsys.hsv_to_rgb(h, max(0, min(1, s * (1.25 - .55 * q))), min(1, .35 + .7 * q))]
    o[..., 3] = np.where(a[..., 3] > 60, 255, 0); f = Image.fromarray(o); im = Image.new('RGBA', f.size)
    im.alpha_composite(f); save(im, f'frame_{t:02d}')
    save(Image.open(RAW / f'packs/pack_{t:02d}.png').convert('RGBA'), f'pack_{t:02d}')
for t in (5, 11): save(Image.open(RAW / f'packs/pack_{t:02d}_4x3.png').convert('RGBA'), f'pack_{t:02d}_4x3')
for b in ('sprout_meadow', 'petal_creek', 'honey_orchard', 'tide_lagoon', 'starlight_grotto'): save(Image.open(RAW / f'sc_{b}.png').convert('RGB').quantize(128, dither=0), f'scene_{b}')
# the back: the sample on lilac foil with an edge like the frames
back = Image.new('RGBA', (128, 176)); d = ImageDraw.Draw(back); d.rounded_rectangle((2, 2, 125, 173), 6, fill='#4a2e4a'); d.rounded_rectangle((3, 3, 124, 172), 5, fill='#e9d3f5'); d.rounded_rectangle((7, 7, 120, 168), 4, fill='#a98ad0')
for y in range(8, 168):
    for x in range(8, 120):
        k = (x + y) % 28; back.putpixel((x, y), (178, 148, 216, 255) if k < 9 else (169, 138, 208, 255))
b = Image.open(RAW / 'back.png').convert('RGBA'); bb = b.getbbox(); b = b.crop(bb); back.alpha_composite(b, ((128 - b.width) // 2, (176 - b.height) // 2)); save(back, 'back')
print(sum(f.stat().st_size for f in OUT.glob('*.png')) // 1024, 'KB', len(list(OUT.glob('*.png'))))
# ---- the Angel, Fairy and Elemental packs (kinds 12 to 14)
for t in (12, 13, 14):
    p = np.array(Image.open(RAW / f'foil_{t}.png').convert('RGBA'))
    if t == 14:   # no gem on the forehead (owner): the skin beside it runs on
        for y in range(46, 67):
            half = 9 - abs(y - 56) * 9 // 11 + 2; l, r = 48 - half - 1, 49 + half + 1
            for x in range(l, r + 1): p[y, x, :3] = p[y, x, :3] if y < 50 and x < 42 else p[58, 60, :3]
    save(Image.fromarray(p), f'pack_{t}')
# ---- the sign over the binder: the drawn plate, letters lit like the Mochi Push sign, and two pictures of its lamps
from PIL import ImageFont, ImageFilter
plate = Image.open(RAW / 'sign_plate.png').convert('RGBA'); TOP = 18; o = Image.new('RGBA', (256, 88 + TOP)); o.alpha_composite(plate, (0, TOP))
b = Image.open(RAW / 'back.png').convert('RGBA'); q = np.array(b).astype(int); green = (q[..., 3] > 100) & (q[..., 1] > q[..., 0] + 12) & (q[..., 1] > q[..., 2] + 20); ys, xs = np.nonzero(green)
sprout = b.crop((xs.min() - 1, ys.min() - 1, xs.max() + 2, ys.max() + 1)); w = np.array(o); w[:TOP + 4, 60:110] = 0; w[:TOP + 6, 70:80] = 0; w[:TOP + 6, 97:110] = 0; o = Image.fromarray(w); o.alpha_composite(sprout, (88 - sprout.width // 2, TOP + 6 - sprout.height))
H, WORD, WIDE, CX, CY = 21, 'MOCHI*CARDS', 138, 141, TOP + 48; font = ImageFont.truetype('public/assets/startup/fonts/Nunito-Bold.ttf', H * 10)
def glyph(ch, sx):
    f = font.getbbox(ch, stroke_width=11); m = Image.new('L', (f[2] - f[0], f[3] - f[1]), 0); ImageDraw.Draw(m).text((-f[0], -f[1]), ch, font=font, fill=255, stroke_width=11, stroke_fill=255); return m.resize((max(3, round(m.width * H / m.height * sx)), H), Image.LANCZOS).point(lambda v: 255 if v > 120 else 0)
star = ['.....1.....', '....111....', '....111....', '11111111111', '.111111111.', '..1111111..', '..1111111..', '.111111111.', '.111...111.', '.1.......1.']
SW, sx = 15, 1.2; total = lambda k: sum(SW if c == '*' else glyph(c, k).width + 2 for c in WORD) - 2
while total(sx) > WIDE: sx -= .01
full = Image.new('L', o.size, 0); gold = Image.new('L', o.size, 0); x = round(CX - total(sx) / 2); y0 = CY - H // 2
for c in WORD:
    if c == '*':
        for j, r in enumerate(star):
            for i, v in enumerate(r):
                if v == '1': gold.putpixel((x + 1 + i, y0 + 5 + j), 255)
        x += SW; continue
    g = glyph(c, sx); full.paste(g, (x, y0), g); x += g.width + 2
F, G = np.array(full) > 0, np.array(gold) > 0; allm = F | G; size = lambda m, f: np.array(Image.fromarray((m * 255).astype('uint8')).filter(f(3))) > 0
side = (np.roll(allm, 1, 0) | np.roll(allm, 2, 0)) & ~allm; edge = size(allm | side, ImageFilter.MaxFilter) & ~(allm | side)
blur = lambda r: np.array(Image.fromarray((allm * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r))).astype(float) / 255
panel = np.zeros((88 + TOP, 256), bool); panel[TOP + 35:TOP + 62, 69:213] = True
glow = np.round(np.clip(blur(5) + blur(2) * .5, 0, 1) * 6) / 6; A = np.array(o).astype(float); A[..., :3] = np.where(panel[..., None], A[..., :3] * (1 - glow[..., None] * .6) + np.array((110, 190, 255)) * glow[..., None] * .6, A[..., :3])
for m, c in ((edge, (24, 26, 58)), (side, (74, 150, 226)), (F, (255, 255, 255)), (F & (np.arange(88 + TOP)[:, None] > CY + 2), (206, 234, 255)), (G, (255, 214, 92))): A[m, :3] = c; A[m, 3] = 255
o = Image.fromarray(A.astype('uint8')); box = (40, 4, 240, 88 + TOP - 5); save(o.crop(box), 'sign')
lamps = [(65, 32), (81, 29), (100, 29), (120, 29), (141, 29), (162, 29), (182, 29), (200, 29), (215, 32), (219, 47), (215, 63), (200, 68), (182, 68), (162, 68), (141, 68), (120, 68), (100, 68), (81, 68), (65, 63), (62, 47)]
for n in (0, 1):
    l = Image.new('RGBA', o.size); d = ImageDraw.Draw(l)
    for i, (lx, ly) in enumerate(lamps):
        if i % 2 == n:
            for r, a in ((6, 40), (5, 70), (3, 150)): d.ellipse((lx - r, ly + TOP - r, lx + r, ly + TOP + r), fill=(255, 236, 160, a))
            d.ellipse((lx - 1, ly + TOP - 1, lx + 1, ly + TOP + 1), fill=(255, 255, 255, 255))
    save(l.crop(box), f'sign_{"ab"[n]}')
