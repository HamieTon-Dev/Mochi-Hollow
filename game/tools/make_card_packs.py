# The 12 card packs (Mochi face on foil, picked by the owner 2026-12-21): touches up three faces and gives the Glitched and Glitched Encrypted packs their glitch.
# Reads work/raw/cards/foil_XX.png, writes work/raw/cards/packs. They move to public/ when the packs are built into the game. Run from game/.
import os
import numpy as np
from PIL import Image
R, O = '../work/raw/cards/', '../work/raw/cards/packs/'; os.makedirs(O, exist_ok=True)
load = lambda i: np.array(Image.open(f'{R}foil_{i:02}.png').convert('RGBA'))
def dark(a): return a[..., :3].sum(-1) < 330
def stamp(a, x, y, rows, ink):
    for j, r in enumerate(rows):
        for i, c in enumerate(r):
            if c in ink: a[y + j, x + i, :3] = ink[c]

packs = [load(i) for i in range(12)]
g = packs[5]; face = tuple(int(v) for v in g[60, 40, :3]); src = g.copy()          # Glitched: two normal eyes
m = np.zeros(g.shape[:2], bool); m[65:75, 30:39] = dark(g)[65:75, 30:39]; g[m, :3] = face
box = src[62:73, 54:65]; d = np.abs(box[..., :3].astype(int) - np.array(src[61, 53, :3])).sum(-1) > 150; pink = (box[..., 0] > 230) & (box[..., 1] < 170) & (box[..., 2] < 235); d &= ~pink
g[62:73, 30:41][d] = box[d]
f = packs[6]; src = f.copy(); face = f[62, 40, :3].copy(); m = np.zeros(f.shape[:2], bool); m[62:71, 27:40] = dark(f)[62:71, 27:40]; f[m, :3] = face   # Forged: both eyes smile
eye = src[62:71, 55:67][:, ::-1]; d = dark(eye); f[62:71, 28:40][d] = eye[d]
e = packs[10]; face = e[60, 46, :3].copy(); grey = np.abs(e[..., :3].astype(int) - face).sum(-1) > 90     # Encrypted: chip eyes and a happy mouth
for x0, x1, y0, y1 in ((28, 40, 61, 69), (56, 68, 61, 69), (41, 55, 67, 74)):
    b = e[y0:y1 + 1, x0:x1 + 1]; hit = grey[y0:y1 + 1, x0:x1 + 1] & ~((b[..., 0] > 200) & (b[..., 1] < 200)); b[hit, :3] = face
D, chip = (62, 14, 40), ['..D.D.D..', '.DDDDDDD.', 'DDWWGGGDD', '.DWWDDGD.', 'DDGDDDGDD', '.DGDDDGD.', 'DDGGGGGDD', '.DDDDDDD.', '..D.D.D..']
ink = {'D': D, 'W': (255, 255, 255), 'G': (74, 230, 140), 'P': (255, 130, 150)}
stamp(e, 30, 61, chip, ink); stamp(e, 57, 61, chip, ink); stamp(e, 44, 69, ['D.......D', 'DDDDDDDDD', '.DPPPPPD.', '..DPPPD..', '...DDD...'], ink)
for i, a in enumerate(packs): Image.fromarray(a).save(f'{O}pack_{i:02}.png')

# Glitched: slipping slices and colour ghosts, the same idea as the Glitched Mochi (mochi_fx.py), 12 frames that loop
def glitch(a, n=12, seed=5):
    cells = []
    for b in range(n):
        c, on = a.copy(), a[..., 3] > 0; big = b in (3, 4, 9)
        if big:
            for k in range(3):
                q = np.random.default_rng(seed + b * 7 + k); t = int(q.integers(12, 106)); h = int(q.integers(5, 12)); dx = int(q.integers(4, 9)) * (1 if k % 2 else -1); c[t:t + h] = np.roll(a[t:t + h], dx, 1)
        y = 10 + b * 9; row = c[y:y + 2]; s = row[..., 3] > 0; row[s, :3] = (row[s, :3] * .6 + 102).astype('uint8')   # a bright line runs down
        s = c[..., 3] > 0; w = 3 if big else 1 + (b % 6 == 1)
        for dx, col in ((-w, (56, 240, 255)), (w, (255, 79, 208))): r = np.roll(s, dx, 1) & ~s; c[r] = (*col, 215)
        cells.append(c)
    return cells
for k, seed in ((5, 5), (11, 23)):
    cells = glitch(packs[k], seed=seed); Image.fromarray(np.vstack([np.hstack(cells[r * 4:r * 4 + 4]) for r in range(3)])).save(f'{O}pack_{k:02}_4x3.png')
