# The Mochi symbol the owner picked (C), without the wave, with Sproutbun's face, and with thinner lines.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from icon_kit import Icon, arc, rgba
import mochi_symbol
from mochi_symbol import leaf, put
from PIL import Image, ImageDraw, ImageFont

COL = {**mochi_symbol.COL, 'vein': rgba(0xf4efa6), 'body2': rgba(0xbfe3a0), 'belly': rgba(0xfff4d8)}
def sproutbun(w=1.35, belly=False):
    ic = Icon(); cx, cy, rx, ry = 12, 16.6, 6.5, 5.6; ll, lw = 9.6, 3.5
    for deg, at in [(-44, (cx - rx * 0.30, cy - ry * 0.74)), (17, (cx + rx * 0.34, cy - ry * 0.80))]:
        pts = put(leaf(ll, lw), deg, at); ic.fill(pts, 'leaf'); ic.line(pts, w, closed=True)
        ic.line(put([(0, -ll * 0.16), (0, -ll * 0.74)], deg, at), 0.7, 'vein')
    body = arc(cx, cy, rx, ry, 0, 360, 64); ic.erase(body); ic.fill(body, 'body2' if belly else 'body')
    if belly: ic.fill(arc(cx, cy + ry * 0.52, rx * 0.56, ry * 0.4, 0, 360, 40), 'belly')
    ic.line(body, w, closed=True)
    ey, ex = cy - ry * 0.2, rx * 0.42
    ic.dot((cx - ex, ey), 0.8); ic.dot((cx + ex, ey), 0.8)
    ic.line(arc(cx, ey + 0.45, 0.95, 0.85, 18, 162, 12), 0.95)
    for sx in (-1, 1): ic.fill(arc(cx + sx * rx * 0.66, ey + 1.65, 1.05, 0.62, 0, 360, 16), 'blush')
    return ic

if __name__ == '__main__':
    fonts, ref, outp = sys.argv[1], sys.argv[2], sys.argv[3]
    INK = (0x49, 0x3e, 0x46); body = lambda s: ImageFont.truetype(os.path.join(fonts, 'Nunito-Bold.ttf'), s)
    cells = [('Before: the one you picked', mochi_symbol.mochi('colour', wave=True), None), ('1  Your changes', sproutbun(), '1'), ('2  The same, with his cream tummy', sproutbun(belly=True), '2')]
    cw, ch = 330, 388; W, H = 300 + len(cells) * cw + 40, ch + 150
    sheet = Image.new('RGB', (W, H), (0xff, 0xf7, 0xe7)); d = ImageDraw.Draw(sheet)
    d.text((34, 22), 'The Mochi symbol, changed', font=ImageFont.truetype(os.path.join(fonts, 'Fraunces-Bold.ttf'), 44), fill=INK)
    d.text((36, 84), "No wave, Sproutbun's face (small eyes set wide, little smile, pink cheeks), thinner lines.", font=body(24), fill=(0x75, 0x67, 0x6c))
    r = Image.open(ref).convert('RGB'); r = r.resize((250, round(250 * r.height / r.width)), Image.LANCZOS); sheet.paste(r, (40, 150)); d.text((40, 150 + r.height + 10), 'Sproutbun, from your picture', font=body(20), fill=(0x75, 0x67, 0x6c))
    for i, (name, ic, key) in enumerate(cells):
        x, y = 300 + i * cw, 130
        d.rounded_rectangle([x + 10, y + 8, x + cw - 10, y + ch - 14], 26, fill=(0xff, 0xfd, 0xf7), outline=(0xe4, 0xd8, 0xc6), width=2)
        big = ic.render(190, COL); sheet.paste(big, (x + 70, y + 22), big)
        tw = d.textlength(name, font=body(20)); d.text((x + cw / 2 - tw / 2, y + 222), name, font=body(20), fill=(0x75, 0x67, 0x6c))
        for k, sel in enumerate([False, True]):
            cx = x + cw / 2 + (k - 0.5) * 128; cy = y + 316
            d.rounded_rectangle([cx - 58, cy - 58, cx + 58, cy + 58], 24, fill=(0xd9, 0xe9, 0xbf) if sel else (0xff, 0xf7, 0xe7), outline=(0x80, 0x90, 0x65) if sel else (0xd8, 0xc9, 0xb6), width=3)
            col = dict(COL)
            if sel: col['ink'] = rgba(0x385739)
            small = ic.render(62, col); sheet.paste(small, (round(cx - 31), round(cy - 52)), small)
            tw = d.textlength('Mochi', font=body(23)); d.text((cx - tw / 2, cy + 16), 'Mochi', font=body(23), fill=(0x38, 0x57, 0x39) if sel else INK)
    sheet.save(outp); print(sheet.size)
