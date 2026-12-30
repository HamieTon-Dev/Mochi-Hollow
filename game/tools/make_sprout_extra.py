"""Sprout Meadow's 204 extra Mochi: 60 drawn ones plus 144 special versions painted by mochi_fx.py.
  py tools/make_sprout_extra.py [--preview sheet.png]
Reads work/raw/roster/sprout_extra/{front,idle}, writes pets/sprout_meadow/<id>/ and src/data/species_sprout_meadow_extra.json.
ORDER IS SAVE DATA: each entry owns one egg number. Only ever add to the end of a rarity's list."""
import json, math, pathlib, random, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
HERE = pathlib.Path(__file__).resolve().parent; GAME = HERE.parent; sys.path.insert(0, str(HERE))
import mochi_fx as fx
RAW = GAME.parent / 'work/raw/roster/sprout_extra'; PETS = GAME / 'public/assets/mochi_hollow/pets/sprout_meadow'; DATA = GAME / 'src/data'
sys.path.insert(0, str(RAW))
from fronts import SHEETS
SKIP = {'solpeep': [6, 7]}
BLINK = {'ampillar': 1, 'nightcoil': 5, 'anvilpup': 1}   # where the automatic pick was not the sleepiest frame
LEFT = {'kiwipeck', 'lilyquack', 'hibiscoo', 'gildegoose', 'waffleduck', 'bulbchick', 'ampillar', 'starshell', 'solpeep', 'cubebun'}   # drawn looking to the viewer's left
PER_TIER = 20
# prefix: main colour, second colour, accent. One line per rarity, plain to spectacular.
LOOKS = [
 "Blush f4a6bd fff0ea f4a6bd|Minty 8fdcc0 f2fff4 8fdcc0|Skylit 8cc4f0 f4fbff 8cc4f0|Peachy ffb48a fff2dc ffb48a|Lilac c2a4ec f8f0ff c2a4ec|Cocoa 96664c f0d8b8 96664c|Lemon f6dc5c fffbe0 f6dc5c|Rosy e8788c ffe8e0 e8788c|Sagey a4b88c f4f4dc a4b88c|Creamy f2e2c4 ffffff d8b890|Berry 8c62b4 f2dcf4 8c62b4|Coral f48872 fff0dc f48872",
 "Sherbet ffb46a fff0d8 ff78a8|Sunset f88c5c ffe4c0 9464c8|Lagoon 5cc4d4 ecfff8 4a78d8|Mulberry b45c9c fbe4f0 5c4cb0|Orchard 9cc860 f8ffdc f07060|Taffy f898c8 fff2f8 78c8f0|Dusky 7888d0 eceaff f498b0|Melony 84d090 f4ffe8 ff8c7c|Sorbet ffe078 fffce4 f890b8|Plummy 7c5cae ece0fc e87ca8|Citrus f8c840 fffbd8 6cc470|Breezy b4e0f0 ffffff b49cf0",
 "Pearl e8e0ec ffffff e8e0ec|Satin d484a4 ffe8f0 d484a4|Silken 9cb0e4 f4f8ff 9cb0e4|Opal a0dcd8 fff0fc a0dcd8|Frosted b4dcf8 ffffff b4dcf8|Glossy 5c9c8c e0f8e8 5c9c8c|Dewy 8cd078 f0ffe4 8cd078|Shelly f0bca4 fff8f0 f0bca4|Moonstone 8490b8 e4ecfc 8490b8|Icing f8c4dc ffffff f8c4dc|Glassy 6cbce4 e8fcff 6cbce4|Candied e46c7c ffecec e46c7c",
 "Cherry f8c0d0 fffaf4 f0809c|Violet 9478d4 f4ecff d8b4f8|Primrose f0dc84 fffdec f4a0b8|Daisy 8cc88c fcfff0 ffffff|Wisteria b4a0f0 fbf6ff 7c60c8|Poppy f07c60 fff0e0 ffd0b0|Bluebell 80a0ec f2f6ff dce4ff|Magnolia f0e0e4 ffffff d878a8|Jasmine a4d4b0 fbfff4 fff4c0|Peony e87cac fff0f6 ffd0e4|Dahlia a84c78 ffe0ea ff98b8|Orchid d08ce4 fff2ff 8c4cc0",
 "Golden f0b83c fff0b8 ffd860|Silver b4bccc f8fcff e4ecf8|Copper cc7c50 ffdcc0 f8ac78|Rosegold e8a098 fff0e8 ffccb8|Bronze a87840 f0dca8 dcac60|Platinum d0d8dc ffffff f0fcff|Brass c8a848 fff4c4 f0dc80|Jade 48a478 dcffe4 90f0b4|Sapphire 4470c8 dcecff 88b8ff|Ruby c83c54 ffdce0 ff8c98|Champagne ecd4a0 fffcf0 fff0c0|Emerald 2c9468 d4fce0 6cf0a8",
 "Glitchy 6858c8 dcd0ff 38f0ff|Pixel 48b878 dcffe0 f8f060|Static 808898 e8ecf4 ffffff|Buggy 98c838 f4ffc8 ff60b0|Laggy f07850 ffe8d0 60e0f0|Bitmap 3c70d8 d4e8ff ff78d0|Scrambled f0c840 fffbd0 b060f0|Neon f048a8 ffd8f0 48f8e0|Vapor 78c8e8 ffe4fc ff90d8|Arcade 5038a8 ffe070 ff5070|Noisy b86cdc f8e4ff 90ff90|Retro c88850 ffecc8 50c8a8",
 "Magma a84830 ffc898 ff5a1f|Ember c86840 ffdcb4 ff7c28|Cinder 686068 d8c8c8 ff4c38|Frostforge 5080a8 d4ecff 38b8ff|Obsidian 403850 b8a8d0 b058ff|Furnace b05828 ffe0a0 ffa020|Verdigris 487868 d0f0dc 38f098|Basalt 586070 d0d8e4 ffc030|Kiln b87858 ffe4d0 ff6858|Volcanic 803038 f0b8a0 ff3828|Wildfire d88838 fff0b8 ff8c18|Blueflame 384880 c8d4ff 5890ff",
 "Thunder 5868b0 e8ecff ffe848|Volty ffd84a fff8d0 48c8ff|Sparky f0a838 fff4cc 60f0ff|Stormy 60708c e0e8f4 a0d8ff|Plasma a850d8 f8dcff ff78f0|Dynamo 40b098 dcfff4 d0ff50|Ionic 48a0e0 e0f8ff 80fff0|Charged e8585c ffe4dc ffd840|Lightning f4f0c8 ffffff 70a8ff|Ampy 78c840 f4ffd4 fff048|Surging 3878c8 d8ecff 58ffd0|Zappy f078a8 fff0f4 fff060",
 "Nebula 7c58d0 e4d4ff f080d0|Cometary 4890d0 dcf0ff 90f0ff|Lunar 8c98c8 f4f4ff e0e8ff|Stellar 5850c0 e8e0ff ffd878|Cosmic a048b0 fcd8ff 60b0ff|Galactic 3c58b8 d4e0ff d070ff|Eclipse 5c3858 f0d0c0 ff9848|Orbital 40a0a8 d8fff8 88ffd0|Meteor b05848 ffdccc ffb060|Solar d89038 fff0c0 ffe070|Zodiac 4858a0 f0e4c0 f0c860|Starlit 6878d8 f0f0ff ffc0e8",
 "Shadow 584878 d0c0e8 a878ff|Midnight 384880 c8d0f0 5c90ff|Phantom 607088 dce8f0 98f0e8|Umbral 683860 e4c0dc ff68c8|Gloomy 485860 ccd8dc 68d0a8|Voidborn 382858 c8b8e8 8050ff|Nightshade 503878 dcc8f4 c850f0|Eerie 486048 d0e4c4 98ff58|Haunted 586878 d8e4ec 70c8ff|Inky 303850 bcc4dc 5878e8|Wraith 706880 e4dcec f0e0ff|Crimson 682838 e8bcc0 ff4868",
 "Cipher 48e0c0 c8fff0 5affc8|Binary 58e068 d8ffd8 80ff70|Holo 60c0f8 e0f8ff 80e8ff|Vector f070d0 ffe0f8 ff88e8|Cyber 5880ff d8e4ff 70a8ff|Codex f0b848 fff0d0 ffd060|Quantum a070ff ecdcff c090ff|Encoded 50d8e8 d8fcff 60fff0|Datastream 88d848 ecffd0 b0ff50|Firewall ff7850 ffe4d8 ff9060|Proxy c0c8e0 ffffff e0f0ff|Kernel f8e058 fffcd8 fff070",
 "Prismatic ffb0e0 ffffff ffffff|Rainbow ffe070 ffffff ffffff|Aurora 70f0c0 f0fff8 ffffff|Infinity 8070ff f0ecff ffffff|Paradox ff70a0 fff0f4 ffffff|Kaleido 60d0ff f0fcff ffffff|Spectral c8c0ff ffffff ffffff|Mythic ffc060 fff8ec ffffff|Radiant fff0b0 ffffff ffffff|Astral a070f0 f8f0ff ffffff|Eternal 60e0e0 f0ffff ffffff|Iridescent f0a0ff ffffff ffffff|Omega ff8070 fff4f0 ffffff",
]
MAXED = 2   # no Mochi lends its shape more than this often

def sheet_frames(path): s = Image.open(path).convert('RGBA'); return [np.array(s.crop((n % 4 * 128, n // 4 * 128, n % 4 * 128 + 128, n // 4 * 128 + 128))) for n in range(8)]
def grid(cells, rows): s = Image.new('RGBA', (512, rows * 128)); [s.paste(Image.fromarray(c), (n % 4 * 128, n // 4 * 128)) for n, c in enumerate(cells)]; return s
def facts(a):
    ys, xs = np.nonzero(a[..., 3] > 127); w, h = xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
    return {'feet': int(ys.max()), 'height': int(h), 'scale': round(min(1, max(.75, math.sqrt(8225 / (w * h)))), 2)}
def blink_of(F, skip):
    """The frame with the least dark in the eye area (the closed-eyes line is thin)."""
    _, _, _, eyes = fx.parts(F[0].astype(float)); L = lambda a: a[..., :3] @ [.3, .59, .11]; zone = fx.grow(eyes, 4)
    return min((n for n in range(1, 8) if n not in skip), key=lambda n: ((L(F[n]) < 80) & zone).sum())

def drawn():
    out = []
    for tier, sid, name in (s for _, l in SHEETS for s in l):
        F = [np.array(Image.open(RAW / f'idle/{sid}_{n}.png').convert('RGBA')) for n in range(8)]; F[0] = np.array(Image.open(RAW / f'front/{sid}.png').convert('RGBA'))
        skip = SKIP.get(sid, []); d = PETS / sid; d.mkdir(exist_ok=True)
        Image.fromarray(F[0]).save(d / 'front_128px.png', optimize=True); grid(F, 2).save(d / 'idle_4x2_128px.png', optimize=True)
        out.append({'id': sid, 'name': name, 'tier': tier, 'front': {**facts(F[0]), 'blink': BLINK.get(sid) or blink_of(F, skip), 'frames': [n for n in range(8) if n not in skip], 'left': sid in LEFT}})
    return out

def special(job):
    sid, look, tier, seed, b = job; F = sheet_frames(PETS / b['id'] / 'idle_4x2_128px.png'); f = b['front']
    cells = fx.paint([F[n] for n in f['frames']], F[f['blink']], look, tier, seed); d = PETS / sid; d.mkdir(exist_ok=True)
    g = grid(cells, 4); g.quantize(192, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(d / 'idle_4x4_128px.png', optimize=True)
    Image.fromarray(cells[0]).save(d / 'front_128px.png', optimize=True)
    return sid

def main():
    core = json.loads((DATA / 'species_sprout_meadow.json').read_text(encoding='utf-8')); new = drawn()
    bases = [s for s in core + new if 'front' in s]; used = {b['id']: 0 for b in bases}; rnd = random.Random(20261218); out, jobs = [], []
    for tier, row in enumerate(LOOKS):
        mine = [s for s in new if s['tier'] == tier]; looks = [l.split() for l in row.split('|')][:PER_TIER - 3 - len(mine)]; assert 3 + len(mine) + len(looks) == PER_TIER, tier
        pool = [b for b in bases if b['tier'] != tier and used[b['id']] < MAXED]; rnd.shuffle(pool); pool.sort(key=lambda b: used[b['id']])
        n = 16
        for s in mine: out.append({'id': s['id'], 'name': s['name'], 'concept': f'T{tier:02d}-{n}', 'tier': tier, 'front': s['front']}); n += 1
        for (word, *cols), b in zip(looks, pool):
            used[b['id']] += 1; sid = f"{word.lower()}_{b['id']}"; f = b['front']
            out.append({'id': sid, 'name': f"{word} {b['name']}", 'concept': f'T{tier:02d}-{n}', 'tier': tier, 'base': b['id'],
                        'front': {'feet': f['feet'], 'height': f['height'], 'scale': f['scale'], 'blink': 12, 'frames': list(range(12)), 'left': f['left'], 'cells': 16}}); n += 1
            jobs.append((sid, ['#' + c for c in cols], tier, 1000 + tier * 50 + n, b))
    with ProcessPoolExecutor(6) as ex: list(ex.map(special, jobs, chunksize=6))
    ids = [s['id'] for s in core + out]; assert len(set(ids)) == len(ids) == PER_TIER * 12
    (DATA / 'species_sprout_meadow_extra.json').write_text('[\n' + ',\n'.join(json.dumps(e) for e in out) + '\n]\n', encoding='utf-8')
    print('INSTALLED', len(out), 'special', len(jobs), 'MB', round(sum(p.stat().st_size for p in PETS.rglob('*.png')) / 1e6, 1))
    if '--preview' in sys.argv:
        dst = pathlib.Path(sys.argv[sys.argv.index('--preview') + 1]); W = Image.new('RGB', (13 * 120, 12 * 120), (160, 190, 130)); B = Image.new('RGB', (12 * 130, 5 * 130), (180, 208, 140))
        for t in range(12):
            for k, s in enumerate([s for s in out if s['tier'] == t and 'base' in s]):
                im = Image.open(PETS / s['id'] / 'idle_4x4_128px.png').convert('RGBA'); c = (k * 5) % 12; im = im.crop((c % 4 * 128, c // 4 * 128, c % 4 * 128 + 128, c // 4 * 128 + 128)).resize((118, 118), 0); W.paste(im, (k * 120, t * 120), im)
        for k, s in enumerate(new):
            im = Image.fromarray(sheet_frames(PETS / s['id'] / 'idle_4x2_128px.png')[s['front']['blink']]); B.paste(im, (k % 12 * 130, k // 12 * 130), im)
        W.save(dst); B.save(dst.with_name('blinks.png'))

if __name__ == '__main__': main()
