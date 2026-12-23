"""ReaderGecko's pictures for the game, from work/raw/roster/reading_gecko (run from game/: py tools/gecko/install.py).
Writes pets/special/readergecko/{front_128px,idle_4x2_128px,read_8x5_128px}.png and src/data/species_special.json.
The reading sheet, 8 across: 0-16 sitting down (0 stands, 16 sits), 17-26 the eyes on the page (17 + 2 * place in the line + half of the page),
27-29 a blink, 30-38 the page turn with two hands, 39 sitting still. src/game/reading.ts names the same numbers."""
import json, math, pathlib
from PIL import Image

GAME = pathlib.Path(__file__).resolve().parent.parent.parent
RAW, OUT = GAME.parent / 'work/raw/roster/reading_gecko', GAME / 'public/assets/mochi_hollow/pets/special/readergecko'
art = lambda name: Image.open(RAW / name).convert('RGBA')

def sheet(names, cols):
    im = Image.new('RGBA', (cols * 128, math.ceil(len(names) / cols) * 128), (0, 0, 0, 0))
    for n, name in enumerate(names):
        f = art(name); assert f.size == (128, 128), name
        im.paste(f, (n % cols * 128, n // cols * 128))
    return im

OUT.mkdir(parents=True, exist_ok=True)
front = art('stand.png'); front.save(OUT / 'front_128px.png', optimize=True)
sheet(['stand.png'] + [f'idle/{n}.png' for n in range(1, 8)], 4).save(OUT / 'idle_4x2_128px.png', optimize=True)
read = [f'sit_down/{n}.png' for n in range(17)] + [f'read/look_{g}_{half}.png' for g in range(5) for half in range(2)] + [f'blink/{n}.png' for n in (1, 2, 3)] + [f'page_turn/{n}.png' for n in range(9)] + ['sit.png']
assert len(read) == 40
sheet(read, 8).save(OUT / 'read_8x5_128px.png', optimize=True)
x0, y0, x1, y1 = front.getbbox()
entry = {'id': 'readergecko', 'name': 'ReaderGecko', 'concept': 'X0', 'tier': 11,
         'front': {'feet': y1 - 1, 'height': y1 - y0, 'scale': round(min(1, max(.75, math.sqrt(8225 / ((x1 - x0) * (y1 - y0))))), 2), 'blink': 3, 'frames': list(range(8)), 'left': True}}
(GAME / 'src/data/species_special.json').write_text('[\n ' + json.dumps(entry) + '\n]\n', encoding='utf-8')
print(entry, [p.name + ' ' + str(p.stat().st_size) for p in sorted(OUT.iterdir())])
