# The Watering Can Fountain of Sprout Meadow (Decoration shop, number 6): its pouring water, made from the drawing itself.
#   py -3 -I tools/make_watering_can.py [preview.gif]        (from game/), then  py -3 -I tools/make_decor_shop.py
# Owner, 2026-12-23: "why is the watering can fountain not animated". It was one of the decorations left as a still drawing.
# Nothing is drawn anew and no PixelLab generation is spent: every colour used is one the drawing already has.
# Writes work/raw/decor_stand/decor/sprout_meadow/anim/s1_05/0.png (the still) and 1.png to 8.png (one loop, 8 pictures a second).
# The owner's water rules (2026-12-22): water flows one way, nothing flashes.
#   - the stream: eight rows of the drawing's own stream, repeated down the stream and moved two pixels down in every picture (16 pixels a second)
#   - the bowl: rings one pixel wide that travel outward from where the stream lands, each a single shade lighter than the water under it
#   - the drops: one on each side leaves the splash, rises outward, falls and is gone; the two are half a loop apart
import os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); RAW = os.path.join(HERE, '..', '..', 'work', 'raw', 'decor_stand', 'decor', 'sprout_meadow')
STILL, OUT, N = os.path.join(RAW, 's1_05.png'), os.path.join(RAW, 'anim', 's1_05'), 8
# The drawing's water colours, darkest first: the ring makes a pixel one step lighter.
A, E, G, I, K = (135, 158, 180), (163, 180, 188), (173, 188, 195), (199, 214, 218), (225, 239, 248)
LIGHTER = {A: G, E: G, G: I, I: K}
# The stream: its inner five pixels, row by row (the outline pixels left and right of them stay as drawn). It leaves the rose at row 33 and bends left twice.
TILE_ROWS, TILE_X = range(39, 47), 27                       # the eight rows of the drawing that are repeated
def stream_x(y): return 29 if y == 33 else 28 if y <= 36 else 27
STREAM = range(33, 59)
# The bowl's water: rows 59 to 64. The rings are flat ovals around the place where the stream lands.
BOWL, CX, CY, FLAT = range(59, 65), 29.0, 60.5, 2.4
# The drops: where each is in the eight pictures (None: not there). The four drawn drops of the still are taken away in the moving pictures.
DRAWN = [(23, 51), (24, 52), (35, 50), (35, 51)]
LEFT = [(25, 52, E), (24, 51, A), (23, 50, A), (22, 50, A), (21, 51, A), (21, 52, E), None, None]
RIGHT = [(34, 52, E), (35, 51, A), (36, 50, A), (37, 50, A), (38, 51, A), (38, 52, E), None, None]

def frame(still, t):
    im = still.copy(); px, src = im.load(), still.load()
    for y in STREAM:
        for j in range(5):
            x = stream_x(y) + j
            if src[x, y][3] > 16: px[x, y] = src[TILE_X + j, TILE_ROWS[(y - TILE_ROWS[0] - 2 * t) % N]]
    for y in BOWL:
        for x in range(80):
            c = src[x, y]
            if c[3] > 16 and c[:3] in LIGHTER and round(((x - CX) ** 2 + (FLAT * (y - CY)) ** 2) ** 0.5 - t) % N == 0: px[x, y] = LIGHTER[c[:3]] + (255,)
    for x, y in DRAWN: px[x, y] = (0, 0, 0, 0)
    for drop in (LEFT[t], RIGHT[(t + N // 2) % N]):
        if drop:
            assert src[drop[0], drop[1]][3] == 0 or (drop[0], drop[1]) in DRAWN, drop      # a drop is only ever drawn on empty air
            px[drop[0], drop[1]] = drop[2] + (255,)
    return im

def main():
    still = Image.open(STILL).convert('RGBA'); assert still.size == (80, 80)
    seen = {still.getpixel((x, y))[:3] for y in range(80) for x in range(80) if still.getpixel((x, y))[3] > 16}
    assert {A, E, G, I, K} <= seen, 'the drawing changed: its water colours are not the ones this tool knows'
    frames = [frame(still, t) for t in range(N)]
    os.makedirs(OUT, exist_ok=True); still.save(os.path.join(OUT, '0.png'), optimize=True)
    for t, f in enumerate(frames): f.save(os.path.join(OUT, f'{t + 1}.png'), optimize=True)
    for f in frames: assert {f.getpixel((x, y))[:3] for y in range(80) for x in range(80) if f.getpixel((x, y))[3] > 16} <= seen     # no new colour
    print(f'{N} frames written to {os.path.relpath(OUT, os.path.join(HERE, ".."))}')
    if len(sys.argv) > 1:    # a preview for the owner: on grass, six times as large
        k, grass = 6, Image.new('RGBA', (80, 80), (104, 158, 92, 255)); big = []
        for f in frames: c = grass.copy(); c.alpha_composite(f); big.append(c.resize((80 * k, 80 * k), Image.NEAREST).convert('P', palette=Image.ADAPTIVE, colors=64))
        big[0].save(sys.argv[1], save_all=True, append_images=big[1:], duration=120, loop=0); print('preview:', sys.argv[1])

main()
