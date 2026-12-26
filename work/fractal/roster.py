"""Picks the bodies of the fractal Mochi: 20 for each rarity so far (part 2), spread over the five towns, only drawn Mochi whose eyes are found (they have to glow). Writes game/src/data/fractal_species.json."""
import sys, os, json, glob; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, HERE + '/../../game/tools']
import numpy as np; from PIL import Image; from scipy import ndimage; import mochi_fx as fx
D = HERE + '/../../game/src/data/'; PETS = HERE + '/../../game/public/assets/mochi_hollow/pets/'; TOWNS = ['sprout_meadow', 'petal_creek', 'honey_orchard', 'tide_lagoon', 'starlight_grotto']; NAMES = ['Echo', 'Prism', 'Kaleido', 'Infinite', 'Paradox']; EACH = 20
drawn = {}
for f in sorted(glob.glob(D + 'species*.json')):
    j = json.load(open(f, encoding='utf8')); rows = j if isinstance(j, list) else [x for v in j.values() if isinstance(v, list) for x in v]
    for x in rows:
        if isinstance(x, dict) and x.get('front') and not x.get('paint') and not x.get('base'): drawn[x['id']] = x
def good(b, i):
    p = f'{PETS}{b}/{i}/front_128px.png'
    if not os.path.exists(p) or not os.path.exists(f'{PETS}{b}/{i}/idle_4x2_128px.png'): return False
    im = np.asarray(Image.open(p).convert('RGBA'), float); on, L, dark, eyes = fx.parts(im); med = np.median(L[on])
    if med < 95: k = im.copy(); k[..., :3] = np.clip((im[..., :3] - 14) * (150 / max(30, med - 14)), 0, 255); on, L, dark, eyes = fx.parts(k)
    lab, n = ndimage.label(ndimage.binary_dilation(eyes))   # nose and mouth may be islands too: a pair of equal ones side by side has to be among them
    if not 2 <= n <= 5: return False
    c = ndimage.center_of_mass(eyes, lab, range(1, n + 1)); s = ndimage.sum(eyes, lab, range(1, n + 1)); return any(abs(c[i][0] - c[j][0]) < 6 and 14 < abs(c[i][1] - c[j][1]) < 60 and min(s[i], s[j]) > .5 * max(s[i], s[j]) for i in range(n) for j in range(i))
pool = {b: [i for i in sorted(os.listdir(PETS + b)) if i in drawn and good(b, i)] for b in TOWNS}; print(len(drawn), {b: len(v) for b, v in pool.items()})
g = np.random.default_rng(2612); [g.shuffle(v) for v in pool.values()]; cast = [('starlight_grotto', x) for x in ('capcub', 'cavemouse', 'amethog', 'blackholecat', 'astrodeer')]; used = {x for _, x in cast}; out = []
for t in range(5):
    row = [cast[t]] if cast[t][1] in drawn else []
    k = 0
    while len(row) < EACH:
        b = TOWNS[k % 5]; k += 1; i = next(i for i in pool[b] if i not in used); used.add(i); row.append((b, i))
    for n, (b, i) in enumerate(row):
        x = drawn[i]; out.append(dict(id=f'fr{t}_{n:03d}', name=f"{NAMES[t]} {x['name']}", tier=t, town=b, body=i, feet=x['front']['feet'], height=x['front']['height'], left=x['front']['left']))
assert len({x['name'] for x in out}) == len(out) and not any('pus' in x['name'].lower() for x in out)
open(D + 'fractal_species.json', 'w', encoding='utf8', newline='\n').write('[\n' + ',\n'.join('  ' + json.dumps(x, ensure_ascii=False) for x in out) + '\n]\n'); print(len(out), [x['name'] for x in out[:6]], max(len(x['name']) for x in out))
