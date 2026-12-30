"""Angel, Fairy and Elemental Mochi: installs the finished drawings and writes src/data/species_families.json.  No generations.
  py tools/make_families.py [--preview file.png]     Only families whose twelve sheets are drawn AND animated are put in.
Sheet NN of a family holds the four Mochi of rarity NN. Every drawn one also lends its shape to four special versions in four other rarities;
those are painted by the game itself (src/core/mochiPaint.ts), so only their look and shape number are written down here.
What is in the file already keeps its place for ever (egg numbers are save data)."""
import io, time
import json, pathlib, random, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
import make_sprout_extra as mse, make_more_mochi as mm
G = pathlib.Path(__file__).resolve().parent.parent; RAW = G.parent / 'work/raw/roster/families'; OUT = G / 'src/data/species_families.json'; PETS = G / 'public/assets/mochi_hollow/pets'
BIOMES = dict(sprout='sprout_meadow', petal='petal_creek', honey='honey_orchard', tide='tide_lagoon', star='starlight_grotto'); FAM = dict(an='angel', fa='fairy', el='elemental')
BAD = json.loads((RAW / 'bad_frames.json').read_text()) if (RAW / 'bad_frames.json').exists() else {}   # name -> frames that must not be shown (replaced by the one before)
def keep(p, im):
    """Writes a picture only when it changed; another program may be reading the old one for a moment."""
    b = io.BytesIO(); im.quantize(200, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(b, 'PNG', optimize=True)
    if p.exists() and p.read_bytes() == b.getvalue(): return
    for n in range(20):
        try: p.write_bytes(b.getvalue()); return
        except OSError: time.sleep(0.2)
    raise OSError(str(p))


def one(job):
    name, folder = job; sid = name.lower(); F = [mm.clean(np.array(Image.open(RAW / (f'idle/{sid}_{n}.png' if n else f'front/{sid}.png')).convert('RGBA'))) for n in range(8)]
    for n in BAD.get(sid, []): F[n] = F[n - 1]
    d = PETS / folder / sid; d.mkdir(parents=True, exist_ok=True); keep(d / 'front_128px.png', Image.fromarray(F[0])); keep(d / 'idle_4x2_128px.png', mse.grid(F, 2))
    on, _, _, eyes = mse.fx.parts(F[0].astype(float)); bx = np.nonzero(on)[1]; off = float(np.nonzero(eyes)[1].mean() - (bx.min() + bx.max()) / 2) if eyes.any() else 0; f = mse.facts(F[0])
    return [name, f['feet'], f['height'], f['scale'], int(mse.blink_of(F, [])), int(off < -7)]
def main():
    sheets = json.loads((RAW / 'sheets.json').read_text()); old = json.loads(OUT.read_text(encoding='utf-8')) if OUT.exists() else {'biomes': {}}; looks = [[l.split() for l in (a + '|' + b).split('|')] for a, b in zip(mse.LOOKS, mm.MORE)]; out = {'looks': looks, 'biomes': {}}; made = 0
    taken = {s['id'] for f in (G / 'src/data').glob('species_*.json') if f != OUT for x in [json.loads(f.read_text(encoding='utf-8'))] for s in (x if isinstance(x, list) else sum(x.values(), []))}; seen = set()
    with ProcessPoolExecutor(8) as ex:
        for bi, (word, biome) in enumerate(BIOMES.items()):
            out['biomes'][biome] = {}
            for fi, (k, fam) in enumerate(FAM.items()):
                keys = [f'{k} {word} {n:02d}' for n in range(12)]
                if any(q not in sheets for q in keys): continue
                names = [n for q in keys for n in sheets[q]['names']]
                if any(not (RAW / (f'idle/{n.lower()}_{i}.png' if i else f'front/{n.lower()}.png')).exists() for n in names for i in range(8)): print('not ready:', k, word); continue
                assert len(names) == 48 and not {n.lower() for n in names} & (taken | seen), sorted({n.lower() for n in names} & (taken | seen)); seen |= {n.lower() for n in names}
                drawn = [[r[0], i // 4, *r[1:]] for i, r in enumerate(ex.map(one, [(n, biome) for n in names], chunksize=4))]; prev = old['biomes'].get(biome, {}).get(fam); rnd = random.Random(20261221 + bi * 10 + fi)
                if prev: special = prev['special']; assert [d[0] for d in prev['drawn']] == names
                else:
                    special = []; used = [0] * 48
                    for t in range(12):
                        L = rnd.sample(range(len(looks[t])), 16); pool = [b for b in range(48) if b // 4 != t]; rnd.shuffle(pool); pool.sort(key=lambda b: used[b]); special.append([[l, b] for l, b in zip(L, pool)])
                        for b in pool[:16]: used[b] += 1
                    assert max(used) <= 5
                out['biomes'][biome][fam] = {'drawn': drawn, 'special': special}; made += 1
    OUT.write_text(json.dumps(out, separators=(',', ':')).replace('],[["', '],\n[["').replace('"drawn"', '\n"drawn"') + '\n', encoding='utf-8')
    print('families', made, 'drawn', made * 48, 'all', made * 240, 'MB', round(sum(p.stat().st_size for n in seen for b in BIOMES.values() for p in (PETS / b / n).glob('*.png')) / 1e6, 1))
if __name__ == '__main__': main()
