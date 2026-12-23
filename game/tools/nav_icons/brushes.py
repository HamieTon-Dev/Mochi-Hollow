# Twelve cute mini paintbrushes for the Decorate button, in the line style of the owner's icon pack, each with a little paint colour.
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from icon_kit import Icon, bez, arc, rot, move, grow, flip, rgba
from PIL import Image, ImageDraw, ImageFont

def head_round(bw=5.4, yb=7.6):
    left = bez((-bw / 2, yb), (-bw / 2 - 0.9, yb * 0.55), (-1.3, yb * 0.26), (0, 0))
    return left + [(-x, y) for x, y in reversed(left)][1:]
def cut(path, yp, wave=0.42, waves=1.5):
    """The part of a head above yp, closed below by a wavy line of paint."""
    top = [p for p in path if p[1] <= yp]
    xl, xr = top[0][0], top[-1][0]
    edge = [(xr + (xl - xr) * i / 16, yp + wave * math.sin(i / 16 * math.pi * 2 * waves)) for i in range(17)]
    return top + edge
def handle(hw, he, y0, y1):
    return [(-hw / 2, y0), (-he, y1 - he)] + arc(0, y1 - he, he, he, 180, 0, 20) + [(hw / 2, y0)]

def brush(paint='a', bw=6.6, yb=8.4, fl=2.2, hw=3.6, he=1.3, L=21.0, kind='round', yp=None, band=True, w=1.8):
    ic = Icon()
    if kind == 'round': hd = head_round(bw, yb)
    elif kind == 'flat': hd = [(-bw / 2, yb), (-bw / 2 - 0.3, 1.5)] + arc(-bw / 2 + 0.9, 1.5, 1.2, 1.2, 180, 270, 8) + arc(bw / 2 - 0.9, 1.5, 1.2, 1.2, 270, 360, 8) + [(bw / 2 + 0.3, 1.5), (bw / 2, yb)]
    elif kind == 'fan': hd = [(-bw * 0.26, yb)] + arc(0, yb + 1.4, bw / 2 + 1.9, yb + 1.2, 205, 335, 24) + [(bw * 0.26, yb)]
    else: hd = arc(0, yb * 0.5, bw / 2, yb * 0.5, 180, 540, 40)
    yp = yb * 0.62 if yp is None else yp
    ic.fill(hd, 'paper'); ic.fill(cut(hd, yp, 0.5) if kind != 'blob' else hd, paint)
    hx = hw / 2 if kind != 'fan' else bw * 0.26
    y0 = yb + (fl if band else 0)
    hl = handle(hw, he, y0, L)
    ic.fill(hl, 'wood'); ic.line(hl, w, closed=True)
    if band:
        bd = [(-hx - 0.25, yb), (hx + 0.25, yb), (hx + 0.25, y0), (-hx - 0.25, y0)]
        ic.fill(bd, 'metal'); ic.line(bd, 1.3, closed=True)
    ic.line(hd, w, closed=True)
    return ic

def fit(ic, pad=1.5, big=1.0):
    xs = [x for it in ic.items for x, _ in it[1]]; ys = [y for it in ic.items for _, y in it[1]]
    wmax = max((it[3] for it in ic.items if it[0] == 'line'), default=2.0) / 2
    x0, x1, y0, y1 = min(xs) - wmax, max(xs) + wmax, min(ys) - wmax, max(ys) + wmax
    k = min(big, (24 - 2 * pad) / max(x1 - x0, y1 - y0)); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    return ic.tf(lambda pts: [(12 + (x - cx) * k, 12 + (y - cy) * k) for x, y in pts])

def star4(c, r, layer='b'):
    pts = []
    for i in range(8):
        a = math.radians(i * 45 - 90); k = r if i % 2 == 0 else r * 0.36
        pts.append((c[0] + k * math.cos(a), c[1] + k * math.sin(a)))
    return pts
def heart(c, s):
    l = bez((0, 1.0), (-1.6, -0.2), (-1.2, -1.5), (0, -0.55), 14)
    pts = l + [(-x, y) for x, y in reversed(l)][1:]
    return [(c[0] + x * s, c[1] + y * s) for x, y in pts]
def drop(c, s):
    l = bez((0, -1.4), (-0.3, -0.6), (-1.0, 0.1), (-1.0, 0.75), 10) + arc(0, 0.75, 1.0, 1.0, 180, 0, 16)
    r = bez((1.0, 0.75), (1.0, 0.1), (0.3, -0.6), (0, -1.4), 10)
    return [(c[0] + x * s, c[1] + y * s) for x, y in l + r[1:]]
def flower(c, r):
    pts = []
    for i in range(120):
        a = i / 120 * math.tau; k = r * (0.72 + 0.28 * math.cos(5 * a))
        pts.append((c[0] + k * math.cos(a - math.pi / 2), c[1] + k * math.sin(a - math.pi / 2)))
    return pts

def make():
    out = []
    out.append(('Classic', fit(brush('a').place(45, (0, 0)))))
    ic = brush('b').place(45, (0, 0), 0.86)
    ic.fill(star4((-11.6, 1.6), 2.9), 'b').line(star4((-11.6, 1.6), 2.9), 1.4, closed=True)
    ic.fill(star4((1.2, 14.4), 2.0), 'b').line(star4((1.2, 14.4), 2.0), 1.3, closed=True)
    out.append(('Sparkle', fit(ic)))
    ic = brush('c', bw=9.4, yb=7.4, hw=3.8, L=19.5, kind='flat', yp=3.9).place(45, (0, 0))
    ic.fill(drop((3.4, 10.4), 1.5), 'c').line(drop((3.4, 10.4), 1.5), 1.4, closed=True)
    out.append(('Wide', fit(ic)))
    ic = brush('a').place(45, (0, 0), 0.88)
    ic.fill(heart((-11.8, 1.4), 2.6), 'a').line(heart((-11.8, 1.4), 2.6), 1.5, closed=True)
    out.append(('Heart', fit(ic)))
    ic = Icon(); sw = bez((-9.6, 7.6), (-5.0, 11.6), (3.0, 11.2), (9.6, 5.8), 30)
    ic.line(sw, 3.7, 'ink'); ic.line(sw, 2.0, 'd')
    ic.add(brush('d', yp=5.6).place(225, (-4.6, 7.0), 0.9))
    out.append(('Swoosh', fit(ic)))
    ic = brush('e', bw=9.6, yb=9.4, hw=7.6, he=3.4, L=22.6, kind='round', band=False, yp=6.6)
    ic.dot((-1.6, 14.6), 0.72); ic.dot((1.6, 14.6), 0.72)
    ic.line(arc(0, 15.6, 1.05, 0.95, 25, 155, 10), 1.2)
    ic.fill(arc(-2.9, 16.1, 0.8, 0.55, 0, 360, 16), 'a'); ic.fill(arc(2.9, 16.1, 0.8, 0.55, 0, 360, 16), 'a')
    out.append(('Chubby', fit(ic.place(14, (0, 0)))))
    ic = brush('c').place(135, (0, 0), 0.88)
    ic.fill(drop((5.2, 5.4), 1.7), 'c').line(drop((5.2, 5.4), 1.7), 1.5, closed=True)
    out.append(('Droplet', fit(ic)))
    one = brush('c', bw=5.4, yb=7.2, hw=3.0, he=1.15, L=21.0, w=1.6).place(-38, (-6.4, -6.8))
    two = brush('a', bw=5.4, yb=7.2, hw=3.0, he=1.15, L=21.0, w=1.6).place(38, (6.4, -6.8))
    out.append(('Pair', fit(one.add(two))))
    out.append(('Fan', fit(brush('e', bw=8.6, yb=7.6, hw=3.2, L=21.0, kind='fan', yp=3.4).place(45, (0, 0)))))
    ic = brush('f').place(35, (0, 0), 0.84)
    ic.fill(flower((-13.4, 1.2), 3.9), 'a').line(flower((-13.4, 1.2), 3.9), 1.5, closed=True).dot((-13.4, 1.2), 1.15, 'b')
    out.append(('Flower', fit(ic)))
    ic = brush('d', bw=5.6, yb=7.4, hw=3.0, he=1.15, L=17.0, w=1.6).place(24, (2.6, -10.6))
    pot = [(-7.4, 1.0), (7.4, 1.0), (6.2, 10.0), (-6.2, 10.0)]
    ic.fill(pot, 'paper').fill([(-7.4, 1.0), (7.4, 1.0), (7.05, 3.6)] + [(7.05 - i * 14.1 / 12, 3.6 + (1.5 if i % 4 == 2 else 0.0)) for i in range(13)], 'd')
    ic.line(pot, 1.8, closed=True).line([(-8.5, 1.0), (8.5, 1.0)], 1.9)
    out.append(('Paint pot', fit(ic)))
    ic = Icon()
    for k, lay in enumerate(['a', 'b', 'c']): ic.line(arc(-8.4, 10.6, 5.6 + k * 2.9, 5.6 + k * 2.9, 272, 352, 24), 2.4, lay)
    ic.add(brush('a').place(45, (4.4, -5.0), 0.82))
    out.append(('Rainbow', fit(ic)))
    return out

INK, PAPER = 0x493e46, 0xfff7e7
COL = {'ink': rgba(INK), 'paper': rgba(0xfffdf7), 'metal': rgba(0xd9dde6), 'wood': rgba(0xf3d9b4),
       'a': rgba(0xf29bb5), 'b': rgba(0xf7d774), 'c': rgba(0x8fcdf2), 'd': rgba(0x9fdcb4), 'e': rgba(0xc7b0f2), 'f': rgba(0xf6b48c)}

if __name__ == '__main__':
    fonts, outp = sys.argv[1], sys.argv[2]
    body = lambda s: ImageFont.truetype(os.path.join(fonts, 'Nunito-Bold.ttf'), s)
    icons = make(); cols = 6; cw, ch = 300, 388; W, H = cols * cw + 40, 2 * ch + 150
    sheet = Image.new('RGB', (W, H), (0xff, 0xf7, 0xe7)); d = ImageDraw.Draw(sheet)
    d.text((34, 22), 'Decorate button: which paintbrush?', font=ImageFont.truetype(os.path.join(fonts, 'Fraunces-Bold.ttf'), 44), fill=rgba(INK)[:3])
    d.text((36, 84), 'Big on top, and below at its real size in the new bar (shown twice as large as on a phone).', font=body(24), fill=(0x75, 0x67, 0x6c))
    for i, (name, ic) in enumerate(icons):
        x, y = 20 + (i % cols) * cw, 130 + (i // cols) * ch
        d.rounded_rectangle([x + 10, y + 8, x + cw - 10, y + ch - 14], 26, fill=(0xff, 0xfd, 0xf7), outline=(0xe4, 0xd8, 0xc6), width=2)
        big = ic.render(184, COL); sheet.paste(big, (x + 70, y + 28), big)
        d.ellipse([x + 22, y + 20, x + 66, y + 64], fill=(0x49, 0x3e, 0x46)); t = str(i + 1); tw = d.textlength(t, font=body(26)); d.text((x + 44 - tw / 2, y + 24), t, font=body(26), fill=(255, 255, 255))
        tw = d.textlength(name, font=body(22)); d.text((x + cw / 2 - tw / 2, y + 220), name, font=body(22), fill=(0x75, 0x67, 0x6c))
        # the bar cell at twice its size: 58 x 58 -> 116 x 116, icon 24 -> 48, label 11.5 -> 23
        for k, sel in enumerate([False, True]):
            cx = x + cw / 2 + (k - 0.5) * 128; cy = y + 316
            d.rounded_rectangle([cx - 58, cy - 58, cx + 58, cy + 58], 24, fill=(0xd9, 0xe9, 0xbf) if sel else (0xff, 0xf7, 0xe7), outline=(0x80, 0x90, 0x65) if sel else (0xd8, 0xc9, 0xb6), width=3)
            col = dict(COL); 
            if sel: col['ink'] = rgba(0x385739)
            small = ic.render(60, col); sheet.paste(small, (round(cx - 30), round(cy - 50)), small)
            tw = d.textlength('Decorate', font=body(23)); d.text((cx - tw / 2, cy + 16), 'Decorate', font=body(23), fill=(0x38, 0x57, 0x39) if sel else (0x49, 0x3e, 0x46))
    sheet.save(outp); print(sheet.size)
