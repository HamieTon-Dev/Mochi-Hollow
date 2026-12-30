"""Award-only prizes (owner, 2026-12-22): five star Mochi, the star egg and five decorations, drawn with PixelLab into work/raw/awards.
  py tools/make_award_art.py
Writes pets/lands/star/<id>/, world/lands/egg_star.png, world/awards/<id>.png and src/data/species_stars.json.
ORDER IS SAVE DATA: each Mochi owns one egg number. Append only."""
import json, pathlib
import numpy as np
from PIL import Image
import make_sprout_extra as mse, make_more_mochi as mm
G = pathlib.Path(__file__).resolve().parent.parent; RAW = G.parent / 'work/raw/awards'; ROOT = G / 'public/assets/mochi_hollow'
TIER = 8   # Celestial, provisional
# id, name, where its movement frames are: (clip, quarter) of a 256 px clip of four, or (clip, None) of its own
MOCHI = [('trophybun', 'Trophybun', 'a', 0), ('medalotter', 'Medalotter', 'a', 1), ('champcub', 'Champcub', 'a', 2), ('crownwhale', 'Crownwhale', 'a', 3), ('cometfox', 'Cometfox', 'fox', None), ('starhoot', 'Starhoot', 'owl', None),
  ('starseal', 'Sandyseal', 'b', 0), ('leimonkey', 'Leimonkey', 'b', 1), ('pearlturtle', 'Pearlturtle', 'b', 2), ('leaftoucan', 'Junglebeak', 'b', 3), ('spabara', 'Spabara', 'c', 0), ('leafraccoon', 'Mosscoon', 'c', 1), ('scarfpenguin', 'Scarfguin', 'c', 2), ('candysheep', 'Flossheep', 'c', 3), ('clouddragon', 'Nimbusdrake', 'd', 0), ('crownocto', 'Crownopus', 'd', 1)]
DECOR = ['trophy', 'gold_bunny', 'star_lamp', 'star_fountain', 'podium']
rgba = lambda p: np.array(Image.open(p).convert('RGBA'))
def frame(clip, q, n):
    a = rgba(RAW / f'clips/{clip}_{n}.png')
    return a if q is None else a[q // 2 * 128:q // 2 * 128 + 128, q % 2 * 128:q % 2 * 128 + 128].copy()
data = []
for k, (sid, name, clip, q) in enumerate(MOCHI):
    F = [mm.clean(rgba(RAW / f'{sid}.png') if n == 0 else frame(clip, q, n)) for n in range(8)]; d = ROOT / f'pets/lands/star/{sid}'; d.mkdir(parents=True, exist_ok=True)
    Image.fromarray(F[0]).save(d / 'front_128px.png', optimize=True); mse.grid(F, 2).quantize(224, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(d / 'idle_4x2_128px.png', optimize=True)
    on, _, _, eyes = mse.fx.parts(F[0].astype(float)); bx = np.nonzero(on)[1]; off = float(np.nonzero(eyes)[1].mean() - (bx.min() + bx.max()) / 2) if eyes.any() else 0
    data.append({'id': sid, 'name': name, 'concept': f'S{k}', 'tier': TIER, 'front': {**mse.facts(F[0]), 'blink': mse.blink_of(F, []), 'frames': list(range(8)), 'left': off < -7}})
(G / 'src/data/species_stars.json').write_text('[\n' + ',\n'.join(' ' + json.dumps(e) for e in data) + '\n]\n', encoding='utf-8')
Image.open(RAW / 'egg_star.png').convert('RGBA').save(ROOT / 'world/lands/egg_star.png', optimize=True)
out = ROOT / 'world/awards'; out.mkdir(parents=True, exist_ok=True)
for n in DECOR:   # like the painted props: 256 px, standing on line 232
    im = Image.open(RAW / f'{n}.png').convert('RGBA'); im = im.crop(im.getbbox()); im = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
    c = Image.new('RGBA', (256, 256)); c.alpha_composite(im, ((256 - im.width) // 2, 232 - im.height)); c.save(out / f'{n}.png', optimize=True)
print(len(data), 'Mochi', len(DECOR), 'decorations'); [print(' ', e['id'], e['front']) for e in data]
