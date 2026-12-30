"""Animated sheet of a biome's Mochi.  species_gif.py <biome> <out.gif>"""
import json, pathlib, sys
from PIL import Image, ImageDraw, ImageFont
R = pathlib.Path(__file__).parent.parent; P = R / 'public/assets/mochi_hollow/pets'; b = sys.argv[1]
S = json.load(open(R / f'src/data/species_{b}.json', encoding='utf-8')); T = ['Common','Uncommon','Rare','Epic','Legendary','Glitched','Forged','Voltaic','Celestial','Abyssal','Encrypted','Glitched Encrypted']
# Use the game's bundled font so review sheets work on Windows and Linux.
f = lambda n: ImageFont.truetype(str(R / 'public/assets/startup/fonts/Nunito-Bold.ttf'), n); W, H = 150, 190; out = []
def sheet(s):
    if 'front' in s: return Image.open(P / b / s['id'] / 'idle_4x2_128px.png').convert('RGBA')
    d = next(P.glob(f"pet_*_{s['id']}"), None)  # a pilot Mochi: its idle clip, or its front held still
    if d is None: sys.exit(f"{s['id']} has neither new art nor a pilot folder in {P}")
    if (d / 'south/idle_4x2_128px.png').exists(): return Image.open(d / 'south/idle_4x2_128px.png').convert('RGBA')
    still = Image.open(d / 'south/rotation_128px.png').convert('RGBA'); im = Image.new('RGBA', (512, 256))
    for n in range(8): im.paste(still, (n % 4 * 128, n // 4 * 128))
    return im
sh = [sheet(s) for s in S]
for k in range(8):
    im = Image.new('RGBA', (W * 9 + 20, H * 4 + 20), (255, 245, 223, 255)); d = ImageDraw.Draw(im)
    for n, s in enumerate(S):
        x, y = 10 + n % 9 * W, 10 + n // 9 * H; fr = s.get('front', {}).get('frames', range(8)); c = fr[k] if k < len(fr) else fr[-1]
        im.alpha_composite(sh[n].crop((c % 4 * 128, c // 4 * 128, c % 4 * 128 + 128, c // 4 * 128 + 128)), (x + 11, y + 6))
        d.text((x + 75, y + 138), s['name'], font=f(16), fill=(83, 68, 86), anchor='mt'); d.text((x + 75, y + 160), T[s['tier']], font=f(12), fill=(160, 110, 80), anchor='mt')
    out.append(im.convert('RGB'))
out[0].save(sys.argv[2], save_all=True, append_images=out[1:], duration=170, loop=0)
