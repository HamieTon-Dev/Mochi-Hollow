"""Neonpup (took the place of Boltcorgi; the id `boltcorgi` stays, it is save data) with its two special versions, and Glowpup (owner, 2026-12-21).
  py tools/make_neon_pups.py [--preview file.png]     Reads work/raw/roster/neon."""
import json, sys
import numpy as np
from PIL import Image
import make_sprout_extra as mse
from make_sprout_extra import GAME, DATA, PETS, facts, grid
RAW = GAME.parent / 'work/raw/roster/neon'
CELLS = {'boltcorgi': ['a1_0', 'a1_1', 'a2_1', 'a1_1', 'a1_0', 'a1_3', 'a1_5', 'a1_1'], 'glowpup': ['g1_0', 'nA_1', 'g1_0', 'g1_7', 'g1_0', 'g1_4', 'g1_3', 'g1_7']}
NAMES = {'boltcorgi': 'Neonpup', 'glowpup': 'Glowpup'}
SPECIAL = {'enamel_boltcorgi': (['#4888b0', '#e4f4fc', '#4888b0'], 2, 90146), 'moonlit_boltcorgi': (['#a0a8d0', '#f8f8ff', '#fff4c0'], 8, 90439)}

def tidy(a):
    """Only the Mochi itself: loose sparks go, and the light that shot out above the head."""
    a = a.copy(); a[:30] = 0; on = a[..., 3] > 20; seen = np.zeros_like(on); best = []
    for y, x in zip(*np.nonzero(on)):
        if seen[y, x]: continue
        q = [(y, x)]; seen[y, x] = True
        for v, u in q:
            for n, m in ((v + 1, u), (v - 1, u), (v, u + 1), (v, u - 1)):
                if 0 <= n < 128 and 0 <= m < 128 and on[n, m] and not seen[n, m]: seen[n, m] = True; q.append((n, m))
        if len(q) > len(best): best = q
    keep = np.zeros_like(on); keep[tuple(zip(*best))] = True; a[~keep] = 0
    while on.any() and (r := np.nonzero(a[..., 3].any(1))[0])[0] < 127 and (a[r[0], :, 3] > 20).sum() < 9: a[r[0]] = 0   # a spike of light on the head
    return a

f = DATA / 'species_sprout_meadow_more.json'; late = DATA / 'species_sprout_meadow_late.json'; lines = f.read_text(encoding='utf-8').split('\n'); fronts = {}
for sid, names in CELLS.items():
    F = [tidy(np.array(Image.open(RAW / f'{n}.png').convert('RGBA'))) for n in names]; d = PETS / sid; d.mkdir(exist_ok=True)
    Image.fromarray(F[0]).save(d / 'front_128px.png', optimize=True); grid(F, 2).quantize(224, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(d / 'idle_4x2_128px.png', optimize=True)
    fronts[sid] = {**facts(F[0]), 'blink': 5, 'frames': list(range(8)), 'left': False}
special = lambda v: {k: v[k] for k in ('feet', 'height', 'scale')} | {'blink': 12, 'frames': list(range(12)), 'left': False, 'cells': 16}
for sid, (look, tier, seed) in SPECIAL.items(): mse.special((sid, look, tier, seed, {'id': 'boltcorgi', 'front': fronts['boltcorgi']}))
for i, l in enumerate(lines):
    if 'boltcorgi"' not in l: continue
    e = json.loads(l.rstrip(',')); e['name'] = e['name'].replace('Boltcorgi', 'Neonpup'); e['front'] = special(fronts['boltcorgi']) if 'base' in e else fronts['boltcorgi']; lines[i] = json.dumps(e) + (',' if l.endswith(',') else '')
f.write_text('\n'.join(lines), encoding='utf-8', newline='\n')
late.write_text('[\n' + json.dumps({'id': 'glowpup', 'name': 'Glowpup', 'concept': 'T05-50', 'tier': 5, 'front': fronts['glowpup']}) + '\n]\n', encoding='utf-8', newline='\n')
if '--preview' in sys.argv:
    ids = [*CELLS, *SPECIAL]; W = Image.new('RGB', (8 * 160, len(ids) * 160), (170, 200, 140))
    for r, sid in enumerate(ids):
        n = 4 if sid in SPECIAL else 2; im = Image.open(PETS / sid / f'idle_4x{n}_128px.png').convert('RGBA')
        for c in range(8): k = c * 2 if n == 4 else c; t = im.crop((k % 4 * 128, k // 4 * 128, k % 4 * 128 + 128, k // 4 * 128 + 128)).resize((160, 160), 0); W.paste(t, (c * 160, r * 160), t)
    W.save(sys.argv[-1])
print(fronts)
