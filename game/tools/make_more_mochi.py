"""200 more Mochi per biome: 60 drawn ones (work/raw/roster/more) plus 140 special versions painted by mochi_fx.py.
  py tools/make_more_mochi.py <biome> [--preview sheet.png]
Writes pets/<biome>/<id>/ and src/data/species_<biome>_more.json.
ORDER IS SAVE DATA: each entry owns one egg number. Never change, reorder or remove a shipped entry; a later batch gets its own file."""
import json, pathlib, random, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy.ndimage import label
import make_sprout_extra as mse
from make_sprout_extra import GAME, DATA, LOOKS, blink_of, facts, fx, grid, sheet_frames
RAW = GAME.parent / 'work/raw/roster/more'; BIOMES = ['sprout_meadow', 'petal_creek', 'honey_orchard', 'tide_lagoon', 'starlight_grotto']
INSTEAD = {'Pomegranowl': 'Blossomowl'}   # the owner did not like Pomegranowl
SKIP = {'buggybee': [3, 4], 'copperpot': [3], 'subfish': [7], 'zapdragonfly': [4, 5], 'keybat': [2, 6, 7], 'dripnewt': [2, 3], 'lagwave': [3]}
RENAME = {'Dandelamb': 'Wishlamb'}   # drawing name -> game name, where the name was taken
BLINK, LEFT = {}, {'codecrane': True}
FIRST = {'sprout_meadow': 33}; MAXED = 2
# word, main colour, second colour, accent: twelve new looks per rarity, plain to spectacular
MORE = [
 "Apricot fcb880 fff4e0 fcb880|Mellow e8d488 fffce8 e8d488|Fuzzy c8a488 f8ecdc c8a488|Powdery b4ccec fafcff b4ccec|Heather b494c4 f4ecf8 b494c4|Mossy 8ca468 f0f4d8 8ca468|Toasty c88858 fcecd0 c88858|Petunia e090b8 fff0f8 e090b8|Seafoam 98d8c4 f4fffa 98d8c4|Misty b0bcc8 f8fafc b0bcc8|Buttery f8e08c fffdf0 f8e08c|Rustic b86c54 f8e0cc b86c54",
 "Tropic ff9c6c fff4cc 40c4b0|Bubbly f49cc4 fff4fa 80d8f4|Fizzy a8dc70 fcffe4 f4d048|Twilight 6c6cc0 ece4ff f498a0|Jammy c04c80 ffe4ec f8b050|Minted 70d0a8 f4fff4 5890e0|Honeyed f0b048 fff8dc b06838|Frosty a8d4f4 ffffff f498c8|Grapey 8858b8 f4e4ff 70cc90|Zesty d4e050 ffffe0 f88048|Cosy d07c64 ffece0 70a0b0|Autumn d87c3c fff0cc a83848",
 "Lustrous d0b0d8 fff8ff d0b0d8|Velvet a04868 fce0e8 a04868|Porcelain ccdcf0 ffffff ccdcf0|Lacquer c84040 ffe8d8 c84040|Glazed e0a060 fff6e4 e0a060|Crystal 90d8ec f4ffff 90d8ec|Nacre ecd8dc ffffff ecd8dc|Marble b8b8c4 fafafc b8b8c4|Enamel 4888b0 e4f4fc 4888b0|Amberlit e8983c fff0cc e8983c|Seaglass 78c0a0 ecfff4 78c0a0|Sugared f0a0bc fffafc f0a0bc",
 "Hyacinth 7c80dc f4f4ff c0c8ff|Camellia d84870 fff0f0 ffc0cc|Lupine 6468c4 f0ecff f0a8d8|Marigold f4a030 fff8dc ffdc70|Azalea f070a0 fff4f8 ffd4e8|Foxglove b870b8 fcf0fc f8d0f0|Anemone 5880d0 f0f8ff f4f4ff|Buttercup f0d040 fffff0 ffffff|Hibiscus e84c58 fff0e4 ffd880|Snowdrop dcecdc ffffff a0d8a8|Larkspur 4c64b8 e8ecff a8c0ff|Zinnia e87840 fff4dc ffc0d8",
 "Regal 7848b0 fff0c8 f0c858|Opulent b03058 ffecc8 f8d070|Pewter 8c94a0 f0f4f8 d0d8e0|Amber e09028 fff0c4 ffcc60|Topaz e8b050 fffae0 ffe494|Amethyst 9058c8 f4e4ff d0a4ff|Turquoise 30b0b0 dcfffa 88f0e4|Garnet 98283c ffdcd8 f07878|Peridot 98c040 f8ffd8 d4f080|Onyx 484450 e8e0ec b0a8c0|Imperial 3048a0 fff0cc f0c860|Majestic a82868 ffe8f4 ffa0d0",
 "Corrupted 704890 e4ccf0 50ff90|Jittery f8a040 fff0d4 50a0ff|Dithered 606c90 dce4f4 ffd060|Blocky 50a8d8 e4f8ff ff8050|Crashed 4060c0 f0f4ff ffffff|Jumbled f06080 ffe4e8 60f0c0|Flickering 60c8a0 e4fff0 ff70c0|Digital 30a090 d4fff0 70ffe0|Patchy c8a060 fff0d8 8060ff|Warped 9050c0 f0dcff ffb040|Error d84048 ffe0dc 50e8ff|Offline 788088 e8ecf0 ff6080",
 "Molten c85030 ffd0a0 ffa030|Smoldering 704848 e8c8bc ff6030|Tempered 687890 dce8f4 ff9040|Ironclad 606468 d8dce0 ff7030|Scorched 904028 f8c8a0 ffb840|Sulfur c0a838 fff8c8 f0ff40|Slag 504c58 c4c0cc ff4878|Coalfire 483c40 ccb8b8 ff8828|Geothermal 387878 ccf0e8 ff9850|Steelforged 7088a8 e4f0fc 60d0ff|Pyric d06028 ffe8b8 fff050|Riveted a07050 f4dcc0 ffa858",
 "Galvanic 4080c0 dcf0ff f0ff60|Zippy 60d060 ecffe0 ffff70|Tesla 7060d8 e8e4ff 70f0ff|Crackling f09048 fff0d8 fff880|Magnetic c04870 ffe0ec 60c8ff|Overcharged f0e040 fffff0 ff6080|Humming 50b8c8 e0fcff ffe880|Powered d05048 ffe8dc 80e0ff|Turbo f07030 fff0d0 80fff8|Buzzing e8c030 fffbd8 a060ff|Fluxing 9060e0 f0e4ff 80ffb0|Shocking f060b8 ffe8f8 80ffff",
 "Astro 4068c8 e0ecff ffd0f0|Moonlit a0a8d0 f8f8ff fff4c0|Sunlit f0b040 fffadc ffffff|Pulsar 6040b8 e8dcff 70ffe8|Quasar c05890 ffe4f4 ffd880|Supernova e87050 fff0d8 fff4a0|Saturnine c8a070 fff4e0 f0d0ff|Martian c05038 ffe0d0 ffb890|Venusian e8b088 fff8ec ffd0c0|Skyborne 70b0f0 f0f9ff ffffff|Gravity 383c88 d8dcff 90a0ff|Twinkling 8878e0 f4f0ff fff0a0",
 "Duskfall 604060 e4d0e0 ff90b0|Grim 404850 c8d0d8 90ffc8|Moonless 2c3858 b8c8e4 70a8ff|Spectre 687898 e4ecf8 b0d8ff|Hexed 583068 e0c4f0 b0ff60|Bewitched 703868 f0d0e8 ff80f0|Sombre 4c4450 d0c8d4 d0a0ff|Ashen 706c74 e0dce4 ff9080|Dread 401c30 d8b0c0 ff5080|Murky 384c48 c0d8d0 50e0c0|Raven 28283c b4b4d0 8890ff|Vesper 504078 dcd0f4 ffb0e0",
 "Encrypted 40d890 d8ffe8 70ffb0|Hashed 60a8f0 e4f2ff 90d0ff|Compiled c0e050 fcffd8 e0ff70|Protocol f09050 fff0dc ffb878|Virtual b080ff f4e8ff d0a8ff|Uplink 50c8f0 e0faff 78f0ff|Recursive f070a0 ffe4f0 ff98c0|Syntax 70e0b0 ecfff8 90ffd8|Debugged 90f060 f4ffe4 b8ff88|Mainframe 6888f0 e8eeff 90a8ff|Token f8d060 fff8dc ffe880|Cached d0a0e0 fcf4ff f0c0ff",
 "Opaline ffd0e0 ffffff ffffff|Luminous fff090 ffffff ffffff|Celestine 90c8ff f4faff ffffff|Transcendent c090ff faf4ff ffffff|Fabled ffb070 fff6e8 ffffff|Dreamlit ffa8d0 fff6fb ffffff|Chromatic 80f090 f4fff4 ffffff|Boundless 60a8ff f0f7ff ffffff|Ethereal d0f0ff ffffff ffffff|Legendborn ff9060 fff2e8 ffffff|Sublime 90e8d0 f4fffc ffffff|Ultimate ff80c0 fff2fa ffffff",
]
assert all(len(r.split('|')) == 12 for r in MORE) and not {l.split()[0] for r in MORE for l in r.split('|')} & {l.split()[0] for r in LOOKS for l in r.split('|')}

def clean(a):
    """Remove crumbs that spilled in from the neighbour on the sheet."""
    lab, n = label(a[..., 3] > 20, np.ones((3, 3)))
    for k in range(1, n + 1):
        ys, xs = np.nonzero(lab == k)
        if len(ys) < 60 and (xs.min() < 3 or xs.max() > 124 or ys.min() < 3 or ys.max() > 124): a[lab == k] = 0
    return a
def drawn(biome, pets, taken):
    sheets = json.loads((RAW / 'sheets.json').read_text()); names = [INSTEAD.get(n, n) for k in sorted(sheets) if k[:-2].strip() == biome and int(k[-2:]) < 15 for n in sheets[k]['names']]; assert len(names) == 60
    clash = {RENAME.get(n, n).lower() for n in names} & taken; assert not clash, clash
    out = []
    for k, name in enumerate(names):
        art = name.lower(); name = RENAME.get(name, name); sid = name.lower(); F = [clean(np.array(Image.open(RAW / (f'idle/{art}_{n}.png' if n else f'front/{art}.png')).convert('RGBA'))) for n in range(8)]; skip = SKIP.get(sid, [])
        d = pets / sid; d.mkdir(exist_ok=True); Image.fromarray(F[0]).save(d / 'front_128px.png', optimize=True); grid(F, 2).quantize(224, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(d / 'idle_4x2_128px.png', optimize=True)
        on, _, _, eyes = fx.parts(F[0].astype(float)); bx = np.nonzero(on)[1]; off = float(np.nonzero(eyes)[1].mean() - (bx.min() + bx.max()) / 2) if eyes.any() else 0
        out.append({'id': sid, 'name': name, 'tier': k // 5, 'front': {**facts(F[0]), 'blink': BLINK.get(sid) or blink_of(F, skip), 'frames': [n for n in range(8) if n not in skip], 'left': LEFT.get(sid, off < -7)}})
    return out
def special(job): mse.PETS = job[-1]; return mse.special(job[:-1])

def main():
    biome = sys.argv[1]; slot = BIOMES.index(biome); pets = GAME / f'public/assets/mochi_hollow/pets/{biome}'; load = lambda f: json.loads((DATA / f).read_text(encoding='utf-8')) if (DATA / f).exists() else []
    old = load(f'species_{biome}.json') + load(f'species_{biome}_extra.json'); taken = {s['id'] for f in DATA.glob('species_*.json') if f.name != f'species_{biome}_more.json' for x in [json.loads(f.read_text(encoding='utf-8'))] for s in (x if isinstance(x, list) else sum(x.values(), []))}; new = drawn(biome, pets, taken)
    bases = [s for s in old + new if 'front' in s and 'base' not in s]; before = {b['id']: sum(s.get('base') == b['id'] for s in old) for b in bases}; used = dict.fromkeys(before, 0); rnd = random.Random(20261220 + slot); out, jobs = [], []
    for tier in range(12):
        looks = MORE[tier].split('|')
        if slot: looks = rnd.sample(looks + LOOKS[tier].split('|')[:12], 24)   # the other biomes mix old and new words
        looks = looks[:11 if tier < 4 else 12]; pool = [b for b in bases if b['tier'] != tier and used[b['id']] < MAXED]; rnd.shuffle(pool); pool.sort(key=lambda b: used[b['id']] + before[b['id']]); n = FIRST.get(biome, 16)
        for s in new:
            if s['tier'] == tier: out.append({'id': s['id'], 'name': s['name'], 'concept': f'T{tier:02d}-{n}', 'tier': tier, 'front': s['front']}); n += 1
        assert len(pool) >= len(looks)
        for l, b in zip(looks, pool):
            word, *cols = l.split(); used[b['id']] += 1; sid = f"{word.lower()}_{b['id']}"; f = b['front']
            out.append({'id': sid, 'name': f"{word} {b['name']}", 'concept': f'T{tier:02d}-{n}', 'tier': tier, 'base': b['id'], 'front': {'feet': f['feet'], 'height': f['height'], 'scale': f['scale'], 'blink': 12, 'frames': list(range(12)), 'left': f['left'], 'cells': 16}}); n += 1
            jobs.append((sid, ['#' + c for c in cols], tier, 90000 + slot * 1000 + tier * 50 + n, b, pets))
    ids = [s['id'] for s in out]; assert len(set(ids)) == len(ids) == 200 and not set(ids) & taken, sorted(set(ids) & taken)
    with ProcessPoolExecutor(6) as ex: list(ex.map(special, jobs, chunksize=4))
    (DATA / f'species_{biome}_more.json').write_text('[\n' + ',\n'.join(json.dumps(e) for e in out) + '\n]\n', encoding='utf-8')
    print(biome, len(out), 'special', len(jobs), 'MB', round(sum(p.stat().st_size for i in ids for p in (pets / i).glob('*.png')) / 1e6, 1), 'left:', *[s['id'] for s in new if s['front']['left']])
    if '--preview' in sys.argv:
        dst = pathlib.Path(sys.argv[sys.argv.index('--preview') + 1]); W = Image.new('RGB', (17 * 104, 12 * 104), (160, 190, 130))
        for t in range(12):
            for k, s in enumerate([s for s in out if s['tier'] == t]):
                f = s['front']; b = 'base' in s; im = Image.open(pets / s['id'] / f"idle_4x{4 if b else 2}_128px.png").convert('RGBA'); c = (k * 5) % 12 if b else f['blink']; im = im.crop((c % 4 * 128, c // 4 * 128, c % 4 * 128 + 128, c // 4 * 128 + 128)).resize((102, 102), Image.BOX); W.paste(im, (k * 104, t * 104), im)
        W.save(dst)

if __name__ == '__main__': main()
