# The Mochi symbol: the logo Mochi (round, two leaf ears, happy face) as a small icon in the style of the owner's icon pack.
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from icon_kit import Icon, bez, arc, rot, move, grow, rgba
from PIL import Image, ImageDraw, ImageFont

def leaf(length, wide):
    l = bez((0, 0), (-wide * 1.25, -length * 0.16), (-wide * 0.95, -length * 0.72), (0, -length), 20)
    return l + [(-x, y) for x, y in reversed(l)][1:]
def put(pts, deg, at): return move(rot(pts, deg), at[0], at[1])

def mochi(style='colour', big=False, vein=True, mouth='open', wave=False, w=1.7):
    ic = Icon()
    cx, cy, rx, ry = (12, 16.7, 6.3, 5.4) if not big else (12, 15.9, 8.2, 6.9)
    ll, lw = (9.6, 3.5) if not big else (7.6, 3.0)
    ears = [(-44, (cx - rx * 0.30, cy - ry * 0.74)), (17, (cx + rx * 0.34, cy - ry * 0.80))]
    solid = style == 'solid'
    for deg, at in ears:
        pts = put(leaf(ll, lw), deg, at)
        if style == 'colour': ic.fill(pts, 'leaf')
        if solid: ic.fill(pts, 'ink')
        ic.line(pts, w, closed=True)
        if vein and style == 'colour': ic.line(put([(0, -ll * 0.16), (0, -ll * 0.7)], deg, at), 0.9)
        if vein and solid: ic.line(put([(0, -ll * 0.3), (0, -ll * 0.68)], deg, at), 1.0, 'cut')
    body = arc(cx, cy, rx, ry, 0, 360, 64)
    if wave:   # one little arm up, as on the app icon
        arm = arc(cx + rx * 0.98, cy - ry * 0.36, 1.5, 1.9, 0, 360, 24); arm = move(rot(move(arm, -(cx + rx * 0.98), -(cy - ry * 0.36)), 28), cx + rx * 0.98, cy - ry * 0.36)
        ic.erase(arm)
        if style == 'colour': ic.fill(arm, 'body')
        if solid: ic.fill(arm, 'ink')
        ic.line(arm, w, closed=True)
    ic.erase(body)
    if style == 'colour': ic.fill(body, 'body')
    if solid: ic.fill(body, 'ink')
    ic.line(body, w, closed=True)
    ex, ey, er = rx * 0.36, cy - ry * 0.12, 0.98 if not big else 1.12
    face = 'cut' if solid else 'ink'
    ic.dot((cx - ex, ey), er, face); ic.dot((cx + ex, ey), er, face)
    if style == 'colour':
        ic.fill(arc(cx - rx * 0.62, ey + 1.75, 1.05, 0.7, 0, 360, 16), 'blush'); ic.fill(arc(cx + rx * 0.62, ey + 1.75, 1.05, 0.7, 0, 360, 16), 'blush')
    my = ey + 1.55
    if mouth == 'open':
        m = [(cx - 1.3, my)] + arc(cx, my, 1.3, 1.5, 180, 0, 16)
        if style == 'colour': ic.fill(m, 'mouth'); ic.line(m, 1.15, closed=True)
        else: ic.fill(m, face)
    else: ic.line(arc(cx, my - 0.2, 1.35, 1.2, 20, 160, 12), 1.25, face)
    return ic

INK = 0x493e46
COL = {'ink': rgba(INK), 'leaf': rgba(0x9ccf78), 'body': rgba(0xdcefbf), 'blush': rgba(0xf4a3b8), 'mouth': rgba(0xe9788f), 'cut': (0, 0, 0, 0), 'paper': rgba(0xfffdf7)}

def variants():
    return [('Colour, as on the logo', mochi('colour')), ('Colour, face up close', mochi('colour', big=True)), ('Colour, waving', mochi('colour', wave=True)),
            ('Line only', mochi('line')), ('Line only, face up close', mochi('line', big=True)), ('Solid', mochi('solid'))]

if __name__ == '__main__':
    fonts, pack, outp = sys.argv[1], sys.argv[2], sys.argv[3]
    body = lambda s: ImageFont.truetype(os.path.join(fonts, 'Nunito-Bold.ttf'), s)
    vs = variants(); cols = 7; cw, ch = 300, 388; W, H = cols * cw + 40, ch + 150
    sheet = Image.new('RGB', (W, H), (0xff, 0xf7, 0xe7)); d = ImageDraw.Draw(sheet)
    d.text((34, 22), 'The Mochi symbol: which one?', font=ImageFont.truetype(os.path.join(fonts, 'Fraunces-Bold.ttf'), 44), fill=rgba(INK)[:3])
    d.text((36, 84), 'Drawn from the Mochi of the main menu and the app icon. On the left the paw of the pack, to compare.', font=body(24), fill=(0x75, 0x67, 0x6c))
    paw = Image.open(os.path.join(pack, 'icons', 'png', 'paw.png')).convert('RGBA')
    def tinted(col, size): t = Image.new('RGBA', paw.size, col); t.putalpha(paw.getchannel('A')); return t.resize((size, size), Image.LANCZOS)
    cells = [('The paw (now in the pack)', None)] + vs
    for i, (name, ic) in enumerate(cells):
        x, y = 20 + i * cw, 130
        d.rounded_rectangle([x + 10, y + 8, x + cw - 10, y + ch - 14], 26, fill=(0xff, 0xfd, 0xf7), outline=(0xe4, 0xd8, 0xc6), width=2)
        big = ic.render(184, COL) if ic else tinted(rgba(INK), 184); sheet.paste(big, (x + 58, y + 26), big)
        if ic:
            d.ellipse([x + 22, y + 20, x + 66, y + 64], fill=(0x49, 0x3e, 0x46)); t = 'ABCDEF'[i - 1]; tw = d.textlength(t, font=body(26)); d.text((x + 44 - tw / 2, y + 24), t, font=body(26), fill=(255, 255, 255))
        tw = d.textlength(name, font=body(20)); d.text((x + cw / 2 - tw / 2, y + 222), name, font=body(20), fill=(0x75, 0x67, 0x6c))
        for k, sel in enumerate([False, True]):
            cx = x + cw / 2 + (k - 0.5) * 128; cy = y + 316
            d.rounded_rectangle([cx - 58, cy - 58, cx + 58, cy + 58], 24, fill=(0xd9, 0xe9, 0xbf) if sel else (0xff, 0xf7, 0xe7), outline=(0x80, 0x90, 0x65) if sel else (0xd8, 0xc9, 0xb6), width=3)
            col = dict(COL)
            if sel: col['ink'] = rgba(0x385739)
            small = ic.render(60, col) if ic else tinted(col['ink'], 56); sheet.paste(small, (round(cx - small.width / 2), round(cy - 50)), small)
            tw = d.textlength('Mochi', font=body(23)); d.text((cx - tw / 2, cy + 16), 'Mochi', font=body(23), fill=(0x38, 0x57, 0x39) if sel else (0x49, 0x3e, 0x46))
    sheet.save(outp); print(sheet.size)
