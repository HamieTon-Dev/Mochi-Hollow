"""The fractal Mochi: 275, 250, 225, 210 and 200 of the five rarities and 8 of each holiday egg, spread over the five towns, only drawn Mochi whose eyes are found (they have to glow). Writes game/src/data/fractal_species.json."""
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
# the first 100 (part 2) keep their numbers and bodies; every body appears three times, never twice in one rarity
import names, collections
MANY = [275, 250, 225, 210, 200, 40]; OUT = D + 'fractal_species.json'; had = [x for x in json.load(open(OUT, encoding='utf8')) if int(x['id'][-3:]) < 20 and not x.get('winter')]; assert len(had) == 100
g = np.random.default_rng(2612); every = [(b, i) for b in TOWNS for i in pool[b]]; g.shuffle(every); every = [tuple(q) for q in every]; assert len(every) * 3 == sum(MANY), len(every); left = collections.Counter({q: 3 for q in every}); rows = [[(x['town'], x['body']) for x in had if x['tier'] == t] for t in range(5)] + [[]]
for q in sum(rows, []): left[q] -= 1
for t in (5, 0, 1, 2, 3, 4):   # first the bodies that have the fewest rarities to spare, so that it comes out even
    here = set(rows[t]); rest = [u for u in range(5) if t == 5 or u >= t]; free = sorted((q for q in every if q not in here and left[q] > 0), key=lambda q: sum(q not in rows[u] for u in rest) - left[q])
    if t == 5: free = [q for q in free if names.animal(drawn[q[1]]['name']) in 'deer bun fox kitty bear owl penguin mouse snowbird seal hamster lamb sheep drake polar'.split()]
    add = free[:MANY[t] - len(here)]; left.subtract(add)
    k = [q for i in range(5) for q in ()]; by = {b: [q for q in add if q[0] == b] for b in TOWNS}
    while any(by.values()): k += [v.pop(0) for v in by.values() if v]   # the towns take turns, so neighbours in the book differ
    rows[t] += k
taken = {x['name'].lower() for x in drawn.values()}
for f in glob.glob(D + '*.json'):
    if 'fractal' in f: continue
    def walk(v):
        if isinstance(v, dict): [taken.add(str(v['name']).lower()) if 'name' in v else 0, [walk(q) for q in v.values()]]
        elif isinstance(v, list): [walk(q) for q in v]
    walk(json.load(open(f, encoding='utf8')))
used = set(); out = []
def name(words, body, n):
    a = names.animal(drawn[body]['name'])
    for off in range(len(words)):
        w = words[(n * 7 + off) % len(words)]; s = w[:-1] + a if w[-1] == a[0] else w + a   # Opal + lamb: Opalamb
        if s.lower() not in taken | used and not any(q in s.lower() for q in names.BAD) and len(s) <= 15 and not w.lower().endswith(a): used.add(s.lower()); return s
    raise SystemExit(f'no name for {body} {a}')
for t in range(5):
    for n, (b, i) in enumerate(rows[t]): out.append((f'fr{t}_{n:03d}', name(names.STEM[t], i, n), t, b, i, False))
for n, (b, i) in enumerate(rows[5]): out.append((f'fw{n // 8}_{n % 8}', name(names.COLD[n // 8], i, n), n // 8, b, i, True))
js = []
for id_, nm, t, b, i, w in out:
    q = drawn[i]['front']; js.append(dict(id=id_, name=nm, tier=t, town=b, body=i, feet=q['feet'], height=q['height'], left=q['left'], **({'winter': True} if w else {})))
assert len(js) == 1200 == len({x['name'] for x in js}) == len({x['id'] for x in js}) and all(left[q] >= 0 for q in every)
for t in range(6): assert len(set(rows[t])) == len(rows[t]) == MANY[t]
open(OUT, 'w', encoding='utf8', newline='\n').write('[\n' + ',\n'.join('  ' + json.dumps(x, ensure_ascii=False) for x in js) + '\n]\n'); print(len(js), max(len(x['name']) for x in js), len(set(b for r in rows for _, b in r)))
for t in range(5): print(' '.join(x['name'] for x in js if x['tier'] == t and not x.get('winter')))
print(' '.join(x['name'] for x in js if x.get('winter')))
