"""Opens the fox guitarist's eyes (owner, 2026-12-21: "why is foxes eye always closed. fine to wink sometimes but this doesnt look so good
for him to look like this all the time"). Two of his outfits were drawn with happy shut eyes, and the picture he rests on between strums
is one of them, so he looked asleep. This puts his own open eye (taken from outfit 1, first picture) over every shut eye in the pictures the
show uses: the first one and the calm round. Then it adds a winking copy of each of those nine pictures at the end of the strip (pictures
17 to 25, WINK in src/data/concert.ts), so he can wink now and then (owner: "let the fox wink sometimes but not every time strum").
Run it after tools/concert_art.py; running it twice changes nothing.
  py -3.13 -I tools/concert_fox_eyes.py [outfits...]"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import label, find_objects, binary_fill_holes
D, F, USED = 'public/assets/mochi_hollow/world/concert/', 128, [0, *range(9, 17)]
def parts(a):
    """Dark shapes of the face: (x, y, w, h, mask)."""
    dark = (a[:, :, :3].sum(2) < 170) & (a[:, :, 3] > 200); dark[:28] = False; dark[66:] = False
    lab, _ = label(dark, structure=np.ones((3, 3))); out = []
    for k, sl in enumerate(find_objects(lab), 1): out.append((sl[1].start, sl[0].start, sl[1].stop - sl[1].start, sl[0].stop - sl[0].start, lab == k))
    return out
def middle(ps):
    ears = sorted([p for p in ps if p[3] >= 30], key=lambda p: p[0]); return (ears[0][0] + ears[0][2] + ears[-1][0]) / 2 if len(ears) >= 2 else 66
def stamps():
    a = np.array(Image.open(D + 'band_guitar_1.png').convert('RGBA'))[:, :F].astype(int); ps = parts(a); mid = middle(ps)
    eyes = sorted([p for p in ps if 7 <= p[2] <= 9 and 7 <= p[3] <= 10 and abs(p[0] + p[2] / 2 - mid) >= 7], key=lambda p: p[0]); assert len(eyes) == 2, eyes
    return [(a[y:y + h, x:x + w].copy(), binary_fill_holes(m[y:y + h, x:x + w])) for x, y, w, h, m in eyes]
def fix(a, eye):
    """Opens the shut eyes of one picture; returns how many."""
    ps = parts(a); mid = middle(ps); n = 0
    for x, y, w, h, m in ps:
        cx = x + w / 2
        if not (2 <= h <= 5 and 6 <= w <= 12 and 40 <= y <= 56 and 7 <= abs(cx - mid) <= 24): continue
        side = 0 if cx < mid else 1; pix, mask = eye[side]; eh, ew = mask.shape
        box = a[y - 2:y + h + 2, x - 2:x + w + 2, :3].reshape(-1, 3); fur = np.median(box[box.sum(1) > 330], axis=0).astype(int)
        for yy in range(y - 1, y + h + 1):
            for xx in range(x - 1, x + w + 1):
                if a[yy, xx, 3] > 200 and a[yy, xx, :3].sum() < fur.sum() - 110: a[yy, xx, :3] = fur
        x0, y0 = int(round(cx - ew / 2)), y + h - 1 - 6
        for dy in range(eh):
            for dx in range(ew):
                if mask[dy, dx]: a[y0 + dy, x0 + dx] = pix[dy, dx]
        n += 1
    return n
ARC = ['..####..', '.######.', '##....##']   # a happy shut eye
def wink(fr):
    """The picture with the eye on the right shut."""
    a = fr.copy(); ps = parts(a); mid = middle(ps)
    eyes = [p for p in ps if 6 <= p[2] <= 10 and 6 <= p[3] <= 11 and 40 <= p[1] <= 56 and 7 <= p[0] + p[2] / 2 - mid <= 24]; assert len(eyes) == 1, eyes
    x, y, w, h, m = eyes[0]; full = binary_fill_holes(m); dark = a[m][:, :3].min(0)
    box = a[y - 2:y + h + 2, x - 2:x + w + 2, :3].reshape(-1, 3); fur = np.median(box[(box.sum(1) > 330) & (box.sum(1) < 640)], axis=0).astype(int)
    a[full, :3] = fur; x0, y0 = x + (w - 8) // 2, y + h // 2 - 2
    for dy, row in enumerate(ARC):
        for dx, c in enumerate(row):
            if c == '#': a[y0 + dy, x0 + dx, :3] = dark
    return a
eye = stamps()
for o in sys.argv[1:] or ['0', '1', '2', '3']:
    im = Image.open(f'{D}band_guitar_{o}.png').convert('RGBA'); a = np.array(im).astype(int); done = []
    for i in USED:
        if i * F >= a.shape[1]: break
        fr = a[:, i * F:(i + 1) * F]; n = fix(fr, eye)
        if n: done.append(f'{i}:{n}')
    if a.shape[1] >= 17 * F: a = np.concatenate([a[:, :17 * F]] + [wink(a[:, i * F:(i + 1) * F]) for i in USED], axis=1)
    Image.fromarray(a.astype(np.uint8)).save(f'{D}band_guitar_{o}.png', optimize=True); print('outfit', o, 'eyes opened in pictures', ' '.join(done) or 'none')
