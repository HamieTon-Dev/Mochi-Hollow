# The Decorator paints his little birdhouse with long strokes, and looks down at it while he does (owner, 2026-12-22).
# The drawing tool would not move his arm across his chest (three tries: the brush only dabbed), so the strokes are made here from
# the drawn frame where the brush already lies on the birdhouse (decorator_anim/long1/f9.png): the brush and the hand that holds it
# are lifted off as one piece and slid across the birdhouse frame by frame, and an arm is drawn behind them.
# (That he looks down at it while painting is done on the sheet, by tools/decorator_eyes.py.)
# Writes work/raw/decor_stand/decorator_anim/{reach,stroke,leave}/f*.png; tools/make_decor_shop.py puts them on his sheet.
# Run from game/:  py -3.13 -X utf8 -I tools/make_decorator_strokes.py [look.png]
import os, sys
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); RAW = os.path.join(HERE, '..', '..', 'work', 'raw', 'decor_stand', 'decorator_anim')
load = lambda clip, i: Image.open(os.path.join(RAW, clip, f'f{i}.png')).convert('RGBA')
dark = lambda c: c[3] > 0 and max(c[:3]) < 100
def brushy(c):   # bristles and handle: ochre and brown
    r, g, b, a = c; return a > 0 and r - b > 30 and r > g and g >= b - 5 and g < 205
LILAC, EDGE = (220, 190, 230, 255), (38, 20, 48, 255)

def main():
    rest, f9 = load('long1', 0), load('long1', 9); R, P = rest.load(), f9.load()
    piece_at = set()
    for y in range(62, 78):
        for x in range(77, 112):
            c = P[x, y]
            if c[3] == 0: continue
            if x >= 97 and 64 <= y <= 73: piece_at.add((x, y))                                   # the hand's right half and the handle
            elif 85 <= x <= 96 and 66 <= y <= 72: piece_at.add((x, y))                          # the ferrule and the hand's left half
            elif 93 <= x <= 96 and y == 65 and dark(c): piece_at.add((x, y))
            elif 78 <= x <= 84 and 66 <= y <= 73 and (brushy(c) or dark(c)): piece_at.add((x, y))   # the bristles and their outline
    piece = Image.new('RGBA', f9.size, (0, 0, 0, 0)); pp = piece.load()
    for (x, y) in piece_at: pp[x, y] = P[x, y]
    plate = f9.copy(); b = plate.load()
    for (x, y) in piece_at: b[x, y] = R[x, y] if x <= 96 else (0, 0, 0, 0)                       # under the piece: the body as drawn at rest; beside the body, nothing
    def stroke(dx, dy):
        im = plate.copy()
        if dx > 2:   # the arm, from the cuff at his side to the hand
            d = ImageDraw.Draw(im); a, z = (98, 74), (100 - dx, 70 + dy)
            d.line([a, z], fill=EDGE, width=6); d.line([a, z], fill=LILAC, width=4)
        moved = Image.new('RGBA', f9.size, (0, 0, 0, 0)); moved.paste(piece, (-dx, dy)); im.alpha_composite(moved); return im
    GLIDE = [0, 3, 7, 10, 12, 13]
    steps = [(dx, 0) for dx in GLIDE] + [(9, -3), (3, -3)] + [(dx, 5) for dx in GLIDE] + [(9, 2), (3, -1)]
    sets = {'stroke': [stroke(dx, dy) for dx, dy in steps],
            'reach': [load('long1', i) for i in (1, 2, 3, 4, 6, 7, 8)],   # frame 5 is left out: in it his eyes are shut for no reason
            'leave': [load('long1', i) for i in range(10, 17)]}
    for name, frames in sets.items():
        os.makedirs(os.path.join(RAW, name), exist_ok=True)
        for i, im in enumerate(frames): im.save(os.path.join(RAW, name, f'f{i}.png'))
    if len(sys.argv) > 1:   # a sheet to look at
        k = 4; box = (14, 14, 126, 122); w, h = box[2] - box[0], box[3] - box[1]; show = sets['reach'][3:] + sets['stroke'] + sets['leave'][:4]
        sheet = Image.new('RGB', (w * k * 6, h * k * 4), (200, 222, 170))
        for j, im in enumerate(show):
            big = im.crop(box).resize((w * k, h * k), Image.NEAREST); sheet.paste(big, ((j % 6) * w * k, (j // 6) * h * k), big)
        sheet.save(sys.argv[1])
    print({k: len(v) for k, v in sets.items()}, len(piece_at), 'pixels move')
main()
