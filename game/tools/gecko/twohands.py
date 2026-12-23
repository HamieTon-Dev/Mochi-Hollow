# Page turn with two hands (owner, 2026-12-23): while the hand at the top turns the page, the hand that held the book at the bottom right is gone from there.
# In the frames named below the holding hand is taken away: the cover and its edge are drawn on down from a row above the hand, and what stood beside the book becomes empty.
# Usage: twohands.py <page_turn folder> <out folder>
import sys, os
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
# frame: (last painted column of the cover's right edge, the row to copy from, first and last row of the hand)
FIX = {0: (80, 65, 67, 83), 1: (80, 65, 67, 83), 2: (80, 65, 67, 83), 3: (81, 65, 67, 83), 4: (82, 66, 68, 83)}
for n in range(9):
    im = Image.open(os.path.join(src, f'{n}.png')).convert('RGBA')
    if n in FIX:
        xr, srow, top, bottom = FIX[n]; px = im.load()
        for y in range(top, bottom + 1):
            for x in range(xr - 8, xr + 9): px[x, y] = px[x, srow] if x <= xr else (0, 0, 0, 0)
    im.save(os.path.join(out, f'{n}.png'))
print('done')
