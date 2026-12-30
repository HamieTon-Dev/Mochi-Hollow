"""Mochi Push: the drop button and the coin slot change places, so the button is far from the joystick (owner, 2026-12-21).
Works on the art as it was before (work/raw/machines/pusher/before_swap), in the mini game's cabinet and in all frames of the small machine on the map.
  py tools/swap_pusher_controls.py"""
import pathlib
import numpy as np
from PIL import Image
from scipy.ndimage import binary_fill_holes, label
G = pathlib.Path(__file__).resolve().parent.parent; OLD = G.parent / 'work/raw/machines/pusher/before_swap'; OUT = G / 'public/assets/mochi_hollow/world'
def cut(a, box, t):
    """The thing inside a box: everything unlike the paint around it."""
    x0, y0, x1, y1 = box; p = a[y0:y1, x0:x1].astype(int); rim = np.concatenate([p[0], p[:, 0], p[:, -1]])[:, :3]; bg = np.median(rim, 0)
    lab, n = label(np.abs(p[..., :3] - bg).sum(2) > t, np.ones((3, 3))); sizes = np.bincount(lab.ravel()); sizes[0] = 0; return p.astype('uint8'), binary_fill_holes(lab == sizes.argmax()), bg
def swap(a, button, slot, coin, to, back, t=60):
    b, s, c = cut(a, button, t), cut(a, slot, t), cut(a, coin, t); out = a.copy()
    for box, (_, m, bg) in ((button, b), (slot, s), (coin, c)):   # paint over the old places, a little wider than the thing itself
        g = m.copy(); g[1:] |= m[:-1]; g[:-1] |= m[1:]; g[:, 1:] |= g[:, :-1].copy(); g[:, :-1] |= g[:, 1:].copy(); v = out[box[1]:box[3], box[0]:box[2]]; v[g, :3] = bg
    for box, (p, m, _), dx in ((slot, s, -back), (coin, c, -back), (button, b, to)): v = out[box[1]:box[3], box[0] + dx:box[2] + dx]; v[m] = p[m]
    return out
a = np.array(Image.open(OLD / 'cabinet.png').convert('RGBA')); Image.fromarray(swap(a, (215, 486, 281, 536), (308, 483, 348, 532), (348, 496, 370, 518), 88, 80)).save(OUT / 'pusher/cabinet.png', optimize=True)
for n in ('pusher',):   # the glow of the lamps (pusher_lit) does not reach down here
    im = Image.open(OLD / f'{n}.png').convert('RGBA'); a = np.array(im)
    for r in range(a.shape[0] // 256):
        for k in range(a.shape[1] // 256):
            f = a[r * 256:r * 256 + 256, k * 256:k * 256 + 256]
            if f[..., 3].any(): f[:] = swap(f, (107, 180, 141, 207), (153, 180, 174, 206), (174, 186, 185, 198), 42, 40)
    Image.fromarray(a).save(OUT / f'machines/{n}.png', optimize=True)
