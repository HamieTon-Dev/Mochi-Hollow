"""Art of the adventure lands: copies the finished drawings into the game, makes the four Mochi of every land and their list. No generations.
  py tools/make_land_art.py     Order of the Mochi is save data (src/data/lands.ts): never change it."""
import json, pathlib, re, shutil
import numpy as np
from PIL import Image
import make_sprout_extra as mse, make_more_mochi as mm
G = pathlib.Path(__file__).resolve().parent.parent; RAW = G.parent / 'work/raw/lands'; OUT = G / 'public/assets/mochi_hollow/world/lands'; IDLE = G.parent / 'work/raw/roster/families/idle'
OUT.mkdir(parents=True, exist_ok=True); src = (G / 'src/data/lands.ts').read_text(encoding='utf-8'); LANDS = [(i, m.replace("'", '').replace(' ', '').split(',')) for i, m in re.findall(r"id: '(\w+)', name: '[^']+', hearts: \d+, egg: '[^']+', mochi: \[([^\]]+)\]", src)]; assert len(LANDS) == 6
mochi = {m for _, l in LANDS for m in l}; TIERS = [4, 5, 6, 7]
# The three others of every place (Area.sides in src/data/lands.ts), drawn 2026-12-22 like Pelly, Papaya and Kiwi: create_image_pro_flash 128 px, style image Chef Mango. The three of the Beach (BEACH_AREA) lie in work/raw/lands/beach.
SIDES = set('lily dabble mellow lulu tapi zippy miso pon lotta dawdle tock hazel yuzu juniper biscuit bubblepig churro sprinkle zephyr drizzle tambo nari clink octavo chip pinch koa'.split())
for p in sorted([*RAW.glob('*.png'), *(RAW / 'beach').glob('*.png'), G.parent / 'work/raw/paradise/mango.png', G.parent / 'work/raw/paradise/pearl.png', *[G.parent / f'work/raw/paradise/{n}.png' for n in ('pelly', 'papaya', 'kiwi')]]):
    if p.stem in mochi or p.stem.startswith('pack_') or p.stem in ('look', 'egg_angel', 'egg_fairy'): continue
    im = Image.open(p).convert('RGBA'); box = im.getbbox()
    if p.stem in SIDES and box and box[3] < 115: low = Image.new('RGBA', im.size); low.paste(im, (0, 118 - box[3])); im = low   # drawn floating: down to the row where everybody's feet are, so they stand on their shadow
    if im.width >= 200: im = im.quantize(200, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    im.save(OUT / p.name, optimize=True)
NAMES = dict(cocopup='Cocopup', pinehog='Pinehog', tidemingo='Tidemingo', pearlwyrm='Pearlwyrm', mosskit='Mosskit', glowcap='Glowcap', spiritowl='Spiritowl', moonstag='Moonstag', icewal='Icewal', domebun='Domebun', diamondpard='Diamondpard', aurorawoof='Aurorawoof',
  macamouse='Macamouse', gumfrog='Gumfrog', licorikit='Licorikit', lollicorn='Lollicorn', cloudbun='Cloudbun', thunderpup='Thunderpup', dawnix='Dawnix', constellabear='Constellabear', coralcrab='Coralcrab', glimmerjelly='Glimmerjelly', lanternfin='Lanternfin', treasurewyrm='Treasurewyrm')
data = {}
for land, four in LANDS:
    data[land] = []
    for k, sid in enumerate(four):
        F = [mm.clean(np.array(Image.open(RAW / f'{sid}.png' if n == 0 else IDLE / f'{sid}_{n}.png').convert('RGBA'))) for n in range(8)]; d = G / f'public/assets/mochi_hollow/pets/lands/{land}/{sid}'; d.mkdir(parents=True, exist_ok=True)
        Image.fromarray(F[0]).save(d / 'front_128px.png', optimize=True); mse.grid(F, 2).quantize(224, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(d / 'idle_4x2_128px.png', optimize=True)
        on, _, _, eyes = mse.fx.parts(F[0].astype(float)); bx = np.nonzero(on)[1]; off = float(np.nonzero(eyes)[1].mean() - (bx.min() + bx.max()) / 2) if eyes.any() else 0
        data[land].append({'id': sid, 'name': NAMES[sid], 'concept': f'L{k}', 'tier': TIERS[k], 'front': {**mse.facts(F[0]), 'blink': mse.blink_of(F, []), 'frames': list(range(8)), 'left': off < -7}})
(G / 'src/data/species_lands.json').write_text('{\n' + ',\n'.join(f' "{l}": [\n' + ',\n'.join('  ' + json.dumps(e) for e in x) + '\n ]' for l, x in data.items()) + '\n}\n', encoding='utf-8')
print(len(list(OUT.glob('*.png'))), 'pictures', round(sum(p.stat().st_size for p in OUT.glob('*.png')) / 1e6, 2), 'MB', len(mochi), 'Mochi')
