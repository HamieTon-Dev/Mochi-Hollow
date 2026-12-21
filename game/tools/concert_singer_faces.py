"""Snow Baby's body moves with the beat and her mouth with the voice, separately (owner, 2026-12-21: no twitching, mouth and eyes only on vocals).
  py -3.13 -I tools/concert_singer_faces.py [sheet.png]
The drawn animation couples everything: in one picture the arm is up and the mouth open, in the next the arm is down and the eyes shut.
So for each of her nine body pictures this makes three: the face (eyes, nose, mouth, cheeks) is taken from one chosen picture with the
mouth closed, half open or wide open, always with the eyes open, and laid over the face of the body picture, lined up by the cheeks.
She has five moves, nine pictures each, all beginning (and all but the first ending) in the same pose, so one can follow another:
  0 arm    the arm with the microphone goes down and up            <outfit>_0..8
  1 dance  a dance on the spot                                     <outfit>_d1..d8   (owner: "you can even add double that amount")
  2 walk   a strut, for walking the stage                          <outfit>_w1..w8   (owner: "She could walk the stage and dance and
  3 twirl  she spins around once                                   <outfit>_t1..t8    look so free like a real K pop star")
  4 jump   she jumps and points at the sky                         <outfit>_j1..j8
A move that is not drawn yet is filled with the dance. A picture in which her face is turned away (the twirl) keeps its own face.
Writes public/assets/mochi_hollow/world/concert/band_singer_<outfit>.webp (lossless: the same pixels at a tenth of a PNG's size): nine pictures a row, fifteen rows: (move * 3 + mouth) * 9 + body."""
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
    return (lx + rx) / 2, (ly + ry) / 2, rx - lx, ry - ly
def face_mask(cx, cy, w):
    """An egg around eyes, nose, mouth and cheeks."""
    yy, xx = np.mgrid[0:128, 0:128]; rx = w * 0.5 + 9
    return ((xx - cx) / rx) ** 2 + ((yy - (cy - 1)) / 17.5) ** 2 <= 1
MOVES = ['', 'd', 'w', 't', 'j']
def build(outfit):
    pic = lambda n: np.asarray(Image.open(f'{RAW}/singer_{outfit}_{n}.png').convert('RGBA')).copy()
    arm = [pic(i) for i in range(9)]; frames, notes = [], []
    for letter in MOVES:
        has = not letter or os.path.exists(f'{RAW}/singer_{outfit}_{letter}8.png'); src = letter if has else 'd'
        if not has: notes.append(f'no {letter} yet')
        frames += arm if not src else [arm[0]] + [pic(f'{src}{i}') for i in range(1, 9)]
    anchors = [cheeks(f) for f in frames]; out = Image.new('RGBA', (128 * 9, 128 * 3 * len(MOVES)))
    for state, donor in enumerate(FACES[outfit]):
        d, da = frames[donor], anchors[donor]; assert da, (outfit, donor)
        dmask = face_mask(*da[:3])
        for body in range(len(frames)):
            t = frames[body].copy(); ta = anchors[body]
            # her own face stays where no cheeks are seen (she has her back to us) or the head is turned far to the side
            if ta is not None and body != donor and da[2] * 0.72 < ta[2] < da[2] * 1.3 and abs(ta[3] - da[3]) < 5:   # same tilt of the head as the face laid over it
                dx, dy = int(round(ta[0] - da[0])), int(round(ta[1] - da[1]))
                ys, xs = np.nonzero(dmask)
                ty, tx = ys + dy, xs + dx; ok = (ty >= 0) & (ty < 128) & (tx >= 0) & (tx < 128)
                ys, xs, ty, tx = ys[ok], xs[ok], ty[ok], tx[ok]
                keep = (t[ty, tx, 3] > 200) & (d[ys, xs, 3] > 200)      # only where both pictures have her
                t[ty[keep], tx[keep]] = d[ys[keep], xs[keep]]
            elif body != donor and body >= 9: notes.append(f'{MOVES[body // 9] or "arm"}{body % 9} own face')
            out.paste(Image.fromarray(t), (body % 9 * 128, ((body // 9) * 3 + state) * 128))
    return out, sorted(set(notes))

if __name__ == '__main__':
    sheet = []
    for k in FACES:
        if len(sys.argv) > 2 and k not in sys.argv[2:]: continue
        im, notes = build(k); im.save(f'{OUT}/band_singer_{k}.webp', lossless=True, quality=100, method=6); print(k, im.size, notes or 'ok'); sheet.append(im)
    if len(sys.argv) > 1:
        sh = Image.new('RGB', (128 * 9 * len(sheet), 128 * 3 * len(MOVES)), (70, 66, 84))
        for i, im in enumerate(sheet): sh.paste(im, (i * 128 * 9, 0), im)
        sh.save(sys.argv[1])
