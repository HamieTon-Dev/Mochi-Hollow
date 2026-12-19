"""Draw the proposed biome roster from the 192 concepts. Usage: roster_sheet.py <concepts_dir> <out.png> <out.json>"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
SRC, PNG, JSN = sys.argv[1:4]
BIOMES = ['sprout_meadow', 'petal_creek', 'honey_orchard', 'tide_lagoon', 'starlight_grotto']
TIERS = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Glitched', 'Forged', 'Voltaic', 'Celestial', 'Abyssal', 'Encrypted', 'Glitched Encrypted']
# per tier: three concept numbers for each biome, in BIOMES order
PICKS = [
 [(0,3,14),(11,7,1),(2,10,6),(8,4,12),(5,9,15)], [(0,15,9),(5,6,3),(12,4,14),(11,1,10),(13,8,7)],
 [(11,4,12),(7,1,9),(10,15,6),(0,8,5),(3,13,2)], [(1,14,15),(3,5,4),(7,8,10),(2,9,13),(11,12,0)],
 [(10,13,15),(9,14,8),(1,2,12),(11,7,3),(5,6,4)], [(11,1,14),(8,0,6),(10,12,7),(13,2,15),(3,5,9)],
 [(12,5,0),(6,14,9),(3,10,11),(4,15,7),(8,13,1)], [(2,0,14),(5,6,15),(3,1,4),(9,13,11),(10,12,7)],
 [(6,15,3),(12,10,13),(2,9,11),(7,8,4),(1,5,14)], [(6,4,13),(2,1,9),(8,12,3),(7,10,15),(0,11,14)],
 [(11,14,1),(4,0,2),(9,12,15),(8,5,10),(6,7,13)], [(0,11,8),(10,2,13),(3,15,4),(7,9,6),(12,14,1)]]
F = lambda n, b=True: ImageFont.truetype('C:/Windows/Fonts/' + ('segoeuib.ttf' if b else 'segoeui.ttf'), n)
CW, RH, X0, Y0 = 250, 96, 190, 110
im = Image.new('RGBA', (X0 + CW * 5 + 110, Y0 + RH * 12 + 20), (255, 245, 223, 255)); d = ImageDraw.Draw(im); ink = (83, 68, 86, 255)
d.text((20, 14), 'Proposed Mochi roster: 5 biomes x 12 rarities x 3 = 180 (12 spares)', font=F(26), fill=ink)
for i, b in enumerate(BIOMES): d.text((X0 + i * CW + CW / 2, 70), b.replace('_', ' ').title(), font=F(20), fill=ink, anchor='mt')
d.text((X0 + 5 * CW + 50, 70), 'Spare', font=F(20), fill=ink, anchor='mt')
dirs = sorted(os.listdir(SRC)); out = {}
for t, row in enumerate(PICKS):
    used = [n for trio in row for n in trio]; assert len(set(used)) == 15, (t, used)
    spare = (set(range(16)) - set(used)).pop(); y = Y0 + t * RH
    d.rounded_rectangle((10, y, im.width - 10, y + RH - 8), 14, fill=(255, 255, 255, 255)); d.text((22, y + 30), TIERS[t].replace(' ', '\n'), font=F(16), fill=ink)
    files = sorted(os.listdir(os.path.join(SRC, dirs[t])))
    def put(n, x):
        a = Image.open(os.path.join(SRC, dirs[t], files[n])).convert('RGBA'); im.alpha_composite(a, (int(x), y + 2)); d.text((x + 32, y + 68), f'T{t:02d}-{n:02d}', font=F(12, False), fill=ink, anchor='mt')
    for i, trio in enumerate(row):
        for k, n in enumerate(trio): put(n, X0 + i * CW + 16 + k * 76)
        out.setdefault(BIOMES[i], {})[str(t)] = [f'T{t:02d}-{n:02d}' for n in trio]
    put(spare, X0 + 5 * CW + 18); out.setdefault('spare', {})[str(t)] = f'T{t:02d}-{spare:02d}'
im.convert('RGB').save(PNG); json.dump({'status': 'proposed', 'picks': out}, open(JSN, 'w'), indent=1); print(im.size)
