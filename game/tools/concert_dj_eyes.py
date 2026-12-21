"""Keeps the DJ cat's eyes open (owner, 2026-12-21: "dj in back need mnore fluid animation and not always winking too"). His calm round
(pictures 9 to 16, drawn like the ones of the keys and the guitar) still shut or winked his eyes in some pictures, and one outfit was
drawn winking from the start. For every outfit this takes his own open eyes from one good picture and puts them over the eyes of each
picture of the round and of the resting picture, so his eyes neither shut nor flicker. The outfit that always winks gets its open eye mirrored first.
Run it after tools/concert_art.py; running it twice changes nothing.
  py -3.13 -I tools/concert_dj_eyes.py"""
import numpy as np
from PIL import Image
D, F, USED = 'public/assets/mochi_hollow/world/concert/', 128, [0, *range(9, 17)]
BOX = (9, 8)   # half width and half height of the patch around an eye
def whites(a):
    """The bright dots in his eyes: (x, y) of each, left eye first."""
    ys, xs = np.nonzero((a[50:68, 34:94, :3].sum(2) > 600) & (a[50:68, 34:94, 3] > 200)); return xs + 34, ys + 50
def eyes(a):
    xs, ys = whites(a); out = []
    if not len(xs): return out
    mid = (xs.min() + xs.max()) / 2 if xs.max() - xs.min() > 14 else None
    for side in ([xs < mid, xs >= mid] if mid is not None else [xs > -1]):
        if side.sum() >= 2: out.append((int(round(xs[side].mean())), int(round(ys[side].mean()))))
    return out
def shift(donor, a):
    """How far the head of picture `a` sits from the donor's: his glasses and hair, which never change, are laid over each other."""
    ref = donor[28:50, 38:90, :3]; best = (1e18, 0, 0)
    for dy in range(-6, 7):
        for dx in range(-6, 7):
            e = np.abs(a[28 + dy:50 + dy, 38 + dx:90 + dx, :3] - ref).sum()
            if e < best[0]: best = (e, dx, dy)
    return best[1], best[2]
for o in '0123':
    im = Image.open(f'{D}band_dj_{o}.png').convert('RGBA'); a = np.array(im).astype(int)
    if a.shape[1] < 17 * F: print('outfit', o, 'has no round yet'); continue
    fr = lambda i: a[:, i * F:(i + 1) * F]
    donor = next((fr(i).copy() for i in [9, 0, 10, 16, 15, 14] if len(eyes(fr(i))) == 2), None)
    if donor is None:   # he winks everywhere: give the resting picture a second open eye, the mirror of the first one
        donor = fr(0).copy(); (ex, ey), = eyes(donor); nose = 61.5; mx = int(round(2 * nose - ex)); w, h = BOX
        donor[ey - h:ey + h + 1, mx - w:mx + w + 1] = donor[ey - h:ey + h + 1, ex - w:ex + w + 1][:, ::-1]
    spots = eyes(donor); assert len(spots) == 2, (o, spots); done = []
    for i in USED:
        t = fr(i); dx, dy = shift(donor, t)
        w, h = BOX; changed = False   # every picture gets the same two open eyes: a half-shut eye counts as shut
        for ex, ey in spots:
            dst, src = t[ey + dy - h:ey + dy + h + 1, ex + dx - w:ex + dx + w + 1], donor[ey - h:ey + h + 1, ex - w:ex + w + 1]
            if not np.array_equal(dst, src): dst[:] = src; changed = True
        if changed: done.append(str(i))
    Image.fromarray(a.astype(np.uint8)).save(f'{D}band_dj_{o}.png', optimize=True); print('outfit', o, 'eyes opened in pictures', ' '.join(done) or 'none')
