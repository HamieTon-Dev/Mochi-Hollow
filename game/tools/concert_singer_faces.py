"""Snow Baby's body moves with the beat and her mouth with the voice, separately (owner, 2026-12-21: no twitching, mouth and eyes only on vocals).
  py -3.13 -I tools/concert_singer_faces.py [sheet.png]
The drawn animation couples everything: in one picture the arm is up and the mouth open, in the next the arm is down and the eyes shut.
So for each of her nine body pictures this makes three: the face (eyes, nose, mouth, cheeks) is taken from one chosen picture with the
mouth closed, half open or wide open, always with the eyes open, and laid over the face of the body picture, lined up by the cheeks.
She has two moves: the arm with the microphone going down and up (pictures <outfit>_0..8), and a dance on the spot that ends where it
begins (pictures <outfit>_d1..d8 after the same first picture; owner: "you can even add double that amount of animations for her").
Writes public/assets/mochi_hollow/world/concert/band_singer_<outfit>.png: nine pictures a row, six rows: (move * 3 + mouth) * 9 + body."""
import os
import sys
import numpy as np
from PIL import Image
RAW, OUT = '../work/raw/concert_band/frames', 'public/assets/mochi_hollow/world/concert'
# per outfit: the picture whose face has the mouth closed, half open, wide open (chosen by eye; eyes open in all of them)
FACES = {'0': (5, 3, 0), '1': (3, 0, 2), '2': (0, 4, 2), '3': (3, 0, 2), 'abyssal': (4, 3, 0), 'celestial': (4, 2, 0), 'glitched': (2, 0, 3),
         'legendary': (2, 0, 1), 'voltaic': (2, 3, 0), 'encrypted': (5, 4, 0), 'forged': (3, 6, 5)}

def cheeks(a):
    """The middle between the two pink cheeks: the anchor of the face."""
    r, g, b, al = (a[..., i].astype(int) for i in range(4))
    pink = (al > 200) & (r > 225) & (g > 150) & (g < 215) & (b > 140) & (b < 215) & (r - g > 28) & (abs(g - b) < 28)
    ys, xs = np.nonzero(al[14:60] > 128); cx = int(np.median(xs)); top = 14 + int(ys.min())
    rows = slice(top + 22, top + 52); m = np.zeros_like(pink); m[rows] = pink[rows]
    L = np.nonzero(m[:, :cx - 6]); R = np.nonzero(m[:, cx + 6:])
    if len(L[0]) < 4 or len(R[0]) < 4: return None
    lx, ly, rx, ry = L[1].mean(), L[0].mean(), R[1].mean() + cx + 6, R[0].mean()
    return (lx + rx) / 2, (ly + ry) / 2, rx - lx
def face_mask(cx, cy, w):
    """An egg around eyes, nose, mouth and cheeks."""
    yy, xx = np.mgrid[0:128, 0:128]; rx = w * 0.5 + 9
    return ((xx - cx) / rx) ** 2 + ((yy - (cy - 1)) / 17.5) ** 2 <= 1
def build(outfit):
    pic = lambda n: np.asarray(Image.open(f'{RAW}/singer_{outfit}_{n}.png').convert('RGBA')).copy()
    arm = [pic(i) for i in range(9)]; has = os.path.exists(f'{RAW}/singer_{outfit}_d8.png'); dance = [arm[0]] + [pic(f'd{i}') for i in range(1, 9)] if has else arm
    frames = arm + dance; anchors = [cheeks(f) for f in frames]; out = Image.new('RGBA', (128 * 9, 128 * 6)); notes = [] if has else ['no dance yet: the arm move twice']
    for state, donor in enumerate(FACES[outfit]):
        d, da = frames[donor], anchors[donor]; assert da, (outfit, donor)
        dmask = face_mask(*da)
        for body in range(18):
            t = frames[body].copy(); ta = anchors[body]
            if ta is None: notes.append(f'{body}: no cheeks'); ta = anchors[body - 1] if body and anchors[body - 1] else da; anchors[body] = ta
            dx, dy = int(round(ta[0] - da[0])), int(round(ta[1] - da[1]))
            if body != donor and (ta[2] > da[2] * 0.72):   # a head turned far to the side keeps its own face
                ys, xs = np.nonzero(dmask)
                ty, tx = ys + dy, xs + dx; ok = (ty >= 0) & (ty < 128) & (tx >= 0) & (tx < 128)
                ys, xs, ty, tx = ys[ok], xs[ok], ty[ok], tx[ok]
                keep = (t[ty, tx, 3] > 200) & (d[ys, xs, 3] > 200)      # only where both pictures have her
                t[ty[keep], tx[keep]] = d[ys[keep], xs[keep]]
            out.paste(Image.fromarray(t), (body % 9 * 128, ((body // 9) * 3 + state) * 128))
    return out, notes

if __name__ == '__main__':
    sheet = []
    for k in FACES:
        im, notes = build(k); im.save(f'{OUT}/band_singer_{k}.png', optimize=True); print(k, im.size, notes or 'ok'); sheet.append(im)
    if len(sys.argv) > 1:
        sh = Image.new('RGB', (128 * 9 * len(sheet), 128 * 6), (70, 66, 84))
        for i, im in enumerate(sheet): sh.paste(im, (i * 128 * 9, 0), im)
        sh.save(sys.argv[1])
