"""Installs the Winter Mochi: 3 per rarity per biome.  py tools/make_winter.py [--preview sheet.png]
Reads work/raw/roster/winter/{front,idle}, writes pets/<biome>/<id>/ and src/data/species_winter.json.
ORDER IS SAVE DATA: a Mochi's place in its biome's list is its egg number. Only ever add at the end."""
import json, pathlib, sys
import numpy as np
from PIL import Image
HERE = pathlib.Path(__file__).resolve().parent; GAME = HERE.parent; sys.path.insert(0, str(HERE))
from make_sprout_extra import facts, blink_of, grid
RAW = GAME.parent / 'work/raw/roster/winter'; PETS = GAME / 'public/assets/mochi_hollow/pets'
sys.path.insert(0, str(RAW)); sys.modules.pop('fronts', None)
import importlib.util
_s = importlib.util.spec_from_file_location('winter_fronts', RAW / 'fronts.py'); W = importlib.util.module_from_spec(_s); _s.loader.exec_module(W)
BLINK, LEFT, SKIP = getattr(W, 'BLINK', {}), set(getattr(W, 'LEFT', '').split()), getattr(W, 'SKIP', {})
rgba = lambda p: np.array(Image.open(p).convert('RGBA'))
out = {}; tiles = []
for biome, _, names in W.BIOMES:
    rows = []
    for n, name in enumerate(names.split()):
        sid = name.lower(); F = [rgba(RAW / f'front/{sid}.png')] + [rgba(RAW / f'idle/{sid}_{k}.png') for k in range(1, 8)]
        skip = SKIP.get(sid, []); d = PETS / biome / sid; d.mkdir(parents=True, exist_ok=True)
        Image.fromarray(F[0]).save(d / 'front_128px.png', optimize=True)
        g = grid(F, 2); q = g.quantize(224, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE); q.save(d / 'idle_4x2_128px.png', optimize=True)
        try: b = BLINK.get(sid) or blink_of(F, skip)
        except Exception: b = 1
        rows.append({'id': sid, 'name': name, 'concept': f'W{n:02d}', 'tier': W.TIER(n, name), 'front': {**facts(F[0]), 'blink': b, 'frames': [k for k in range(8) if k not in skip], 'left': sid in LEFT}})
        tiles.append((sid, F[b]))
    assert all(sum(r['tier'] == t for r in rows) == 3 for t in range(12)), biome
    out[biome] = rows
(GAME / 'src/data/species_winter.json').write_text('{\n' + ',\n'.join(f' {json.dumps(b)}: [\n' + ',\n'.join('  ' + json.dumps(r) for r in rows) + '\n ]' for b, rows in out.items()) + '\n}\n', encoding='utf-8')
print('INSTALLED', len(tiles), 'MB', round(sum(p.stat().st_size for b in out for r in out[b] for p in (PETS / b / r['id']).glob('*.png')) / 1e6, 1))
if '--preview' in sys.argv:
    o = Image.new('RGB', (18 * 80, 10 * 80), (150, 190, 130))
    for k, (_, f) in enumerate(tiles): im = Image.fromarray(f).resize((80, 80), Image.BOX); o.paste(im, (k % 18 * 80, k // 18 * 80), im)
    o.save(sys.argv[sys.argv.index('--preview') + 1])
