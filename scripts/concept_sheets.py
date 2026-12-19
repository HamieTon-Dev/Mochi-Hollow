"""Per-tier Mochi concept option sheets with pick IDs. Usage: concept_sheets.py <workspace_root>"""
import os, sys, json
from PIL import Image, ImageDraw, ImageFont
R = sys.argv[1]; SRC = os.path.join(R, 'work/raw/concepts'); OUT = os.path.join(R, 'assets/mochi_hollow/previews/mochi_options')
os.makedirs(OUT, exist_ok=True)
TIERS = [('t00_sprout','Sprout','COMMON'),('t01_clover','Clover','UNCOMMON'),('t02_tide','Tide','RARE'),('t03_petal','Petal','EPIC'),('t04_honey','Honey','LEGENDARY'),
         ('t05_enchanted','Enchanted','GLITCHED'),('t06_ember','Ember','FORGED'),('t07_sunburst','Sunburst','VOLTAIC'),('t08_starlight','Starlight','CELESTIAL'),
         ('t09_moonshade','Moonshade','ABYSSAL'),('t10_dreambound','Dreambound','ENCRYPTED'),('t11_mythic','Mythic','GLITCHED_ENCRYPTED')]
COUNTS = dict(COMMON=113, UNCOMMON=66, RARE=195, EPIC=146, LEGENDARY=30, GLITCHED=190, FORGED=192, VOLTAIC=111, CELESTIAL=136, ABYSSAL=223, ENCRYPTED=670, GLITCHED_ENCRYPTED=150)
fb = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 22); fr = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 15); fs = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 16)
cream = (255, 245, 223, 255); ink = (83, 68, 86, 255)
allsheet = Image.new('RGBA', (12 * 8 * 34 // 2 + 40, 40), cream)
overview_rows = []
for t, (key, disp, legacy) in enumerate(TIERS):
    files = sorted(os.listdir(os.path.join(SRC, key)))
    cell = 150; W = 8 * cell + 40; H = 2 * (cell + 34) + 90
    s = Image.new('RGBA', (W, H), cream); d = ImageDraw.Draw(s)
    d.text((20, 16), f'{disp}  ({legacy}) — {COUNTS[legacy]} eggs — pick 10+ of 16', font=fb, fill=ink)
    d.text((20, 48), 'Concept roughs at 64px shown 2x. Picks are redrawn as 128px masters with the Sproutbun style anchor.', font=fr, fill=ink)
    row_imgs = []
    for i, f in enumerate(files):
        im = Image.open(os.path.join(SRC, key, f)).convert('RGBA'); row_imgs.append(im)
        x = 20 + (i % 8) * cell; y = 80 + (i // 8) * (cell + 34)
        d.rounded_rectangle((x, y, x + cell - 10, y + cell - 10), 14, fill=(255, 255, 255, 255), outline=(224, 201, 166, 255), width=2)
        s.alpha_composite(im.resize((128, 128), Image.Resampling.NEAREST), (x + 6, y + 6))
        d.text((x + (cell - 10) // 2, y + cell + 2), f'T{t:02d}-{i:02d}', font=fs, fill=ink, anchor='mt')
    s.save(os.path.join(OUT, f'{key}_options.png'))
    overview_rows.append((disp, legacy, row_imgs))
# one-page overview: 12 rows x 16 at 1x
O = Image.new('RGBA', (180 + 16 * 66, 60 + 12 * 72), cream); d = ImageDraw.Draw(O)
d.text((20, 16), 'Mochi Hollow — 192 concept options (12 tiers x 16), IDs T<tier>-<00..15>', font=fb, fill=ink)
for r, (disp, legacy, imgs) in enumerate(overview_rows):
    y = 60 + r * 72; d.text((20, y + 20), f'T{r:02d} {disp}', font=fs, fill=ink)
    for i, im in enumerate(imgs): O.alpha_composite(im, (170 + i * 66, y))
O.save(os.path.join(OUT, '_all_tiers_overview.png'))
print('ok')
