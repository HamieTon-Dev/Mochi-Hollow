# ReaderGecko's animations as GIFs for the owner, from the finished frames. Usage: gifs.py <frames folder> <out folder>
import sys, os, random
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
BG = (207, 232, 178)          # a meadow green, like the town's grass
Z = 5                         # each pixel five times as large
def load(rel):
    im = Image.open(os.path.join(src, rel)).convert('RGBA')
    return im
def paint(im, size):
    c = Image.new('RGBA', size, BG + (255,))
    c.alpha_composite(im, ((size[0] - im.width) // 2, size[1] - im.height))   # feet on the bottom line
    return c.resize((size[0] * Z, size[1] * Z), Image.NEAREST).convert('RGB')
stand, sit = load('stand.png'), load('sit.png')
idle = [load(f'idle/{i}.png') for i in range(1, 8)]
down = [load(f'sit_down/{i}.png') for i in range(17)]
look = {(g, dy): load(f'read/look_{g}_{dy}.png') for g in range(5) for dy in (0, 1)}
blink = [load(f'blink/{i}.png') for i in range(5)]
turn = [load(f'page_turn/{i}.png') for i in range(9)]
every = [stand, sit, *idle, *down, *look.values(), *blink, *turn]
size = (max(i.width for i in every) + 8, max(i.height for i in every) + 6)
print('frame sizes', sorted({i.size for i in every}), 'canvas', size)
def save(name, frames):   # frames: [(image, ms)]
    ims = [paint(i, size) for i, _ in frames]
    pal = ims[0].quantize(colors=255, method=Image.MEDIANCUT)
    ims = [i.quantize(palette=pal, dither=Image.NONE) for i in ims]
    p = os.path.join(out, name)
    ims[0].save(p, save_all=True, append_images=ims[1:], duration=[ms for _, ms in frames], loop=0, optimize=False, disposal=1)
    print(name, len(frames), 'frames', round(sum(ms for _, ms in frames) / 1000, 1), 's', os.path.getsize(p) // 1024, 'KB')
rnd = random.Random(7)
def reading(seconds, dy0=0):
    """Eyes as a reader moves them: five stops on a line, now and then one step back, a quick sweep to the next line, a blink at a line's end."""
    f, t, g, dy, lines, since = [], 0, 0, dy0, 0, 0
    while t < seconds * 1000:
        ms = rnd.randint(200, 300); f.append((look[(g, dy)], ms)); t += ms; since += ms
        if g < 4:
            if g > 0 and rnd.random() < 0.12: f.append((look[(g - 1, dy)], rnd.randint(200, 260))); t += 230
            g += 1
        else:
            if since > 8000: f.extend((b, 70) for b in blink[1:4]); t += 210; since = 0
            f.append((look[(1, dy)], 130)); t += 130; g = 0; lines += 1
            if lines == 3: dy = 1
    return f
idle_loop = [(i, 150) for i in idle]
sit_seq = [(d, 70) for d in down]
turn_seq = [(turn[0], 110)] + [(p, 130) for p in turn[1:]]
save('1 standing idle.gif', idle_loop * 3)
save('2 sitting down and standing up.gif', idle_loop + sit_seq + [(sit, 900)] + [(d, 70) for d in reversed(down)] + idle_loop)
save('3 reading with moving eyes and a blink.gif', reading(14))
save('4 turning a page.gif', reading(3, 1) + turn_seq + reading(4, 0))
save('5 hatch reveal - stand, sit, read, turn a page.gif', idle_loop[:7] + sit_seq + reading(9) + turn_seq + reading(6))
