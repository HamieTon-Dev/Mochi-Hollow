# The Crystals icon: a cut gem in the middle of the blue circle, to choose from.
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from icon_kit import Icon, arc, rgba
from PIL import Image, ImageDraw, ImageFont

ICE, PALE, MID, DEEP, INK = 'ice', 'pale', 'mid', 'deep', 'ink'
COL = {'ink': rgba(0x534456), 'ice': rgba(0xffffff), 'pale': rgba(0xd9f0ff), 'mid': rgba(0xa9dafa), 'deep': rgba(0x6fb9ee), 'spark': rgba(0xffffff), 'gold': rgba(0xfff3b0)}
def star4(c, r):
    return [(c[0] + (r if i % 2 == 0 else r * 0.34) * math.cos(math.radians(i * 45 - 90)), c[1] + (r if i % 2 == 0 else r * 0.34) * math.sin(math.radians(i * 45 - 90))) for i in range(8)]
def brilliant(w=1.5, spark=False):
    ic = Icon(); tl, tr, r, b, l = (7.0, 5.0), (17.0, 5.0), (21.4, 10.2), (12, 21.0), (2.6, 10.2); a, c, m = (8.9, 10.2), (15.1, 10.2), (12, 5.0)
    ic.fill([tl, tr, r, b, l], PALE)
    ic.fill([l, tl, a], MID).fill([tl, m, a], ICE).fill([m, c, a], PALE).fill([m, tr, c], ICE).fill([tr, r, c], MID)
    ic.fill([l, a, b], MID).fill([a, c, b], ICE).fill([c, r, b], DEEP)
    for p, q in [(l, r), (tl, a), (m, a), (m, c), (tr, c), (a, b), (c, b)]: ic.line([p, q], w * 0.62)
    ic.line([tl, tr, r, b, l], w, closed=True)
    if spark: s = star4((19.6, 4.4), 3.6); ic.fill(s, 'spark').line(s, w * 0.6, closed=True)
    return ic
def tall(w=1.5):
    ic = Icon(); p = [(12, 2.4), (18.2, 7.6), (18.2, 15.6), (12, 21.6), (5.8, 15.6), (5.8, 7.6)]
    ic.fill(p, PALE).fill([(12, 2.4), (18.2, 7.6), (12, 9.6)], ICE).fill([(12, 2.4), (12, 9.6), (5.8, 7.6)], MID).fill([(12, 9.6), (18.2, 7.6), (18.2, 15.6), (12, 21.6)], DEEP).fill([(5.8, 7.6), (12, 9.6), (12, 21.6), (5.8, 15.6)], PALE)
    for a, b in [((12, 2.4), (12, 9.6)), ((5.8, 7.6), (12, 9.6)), ((18.2, 7.6), (12, 9.6)), ((12, 9.6), (12, 21.6))]: ic.line([a, b], w * 0.62)
    ic.line(p, w, closed=True); return ic
def round_cut(w=1.5):
    ic = Icon(); o = [(12 + 9.4 * math.cos(math.radians(i * 45 + 22.5)), 12 + 9.4 * math.sin(math.radians(i * 45 + 22.5))) for i in range(8)]; n = [(12 + 4.6 * math.cos(math.radians(i * 45 + 22.5)), 12 + 4.6 * math.sin(math.radians(i * 45 + 22.5))) for i in range(8)]
    ic.fill(o, MID)
    for i in range(8): ic.fill([o[i], o[(i + 1) % 8], n[(i + 1) % 8], n[i]], [PALE, MID, DEEP, DEEP, MID, PALE, ICE, ICE][i])
    ic.fill(n, ICE)
    for i in range(8): ic.line([o[i], n[i]], w * 0.6)
    ic.line(n, w * 0.6, closed=True).line(o, w, closed=True); return ic
GEMS = [('1  Cut diamond', brilliant()), ('2  Cut diamond with a sparkle', brilliant(spark=True)), ('3  Tall crystal', tall()), ('4  Round cut, from above', round_cut())]

def disc(ic, size, k=1):
    """The blue circle of the game with the gem in its middle, size x size pixels."""
    s = size * 4; im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im); lw = max(2, round(s * 0.085))
    d.ellipse([lw / 2, lw / 2, s - lw / 2, s - lw / 2], fill=(0x9f, 0xd8, 0xff, 255), outline=(0x53, 0x44, 0x56, 255), width=lw)
    g = ic.render(round(s * 0.74), COL); im.alpha_composite(g, ((s - g.width) // 2, (s - g.height) // 2 + round(s * 0.02)))
    return im.resize((size, size), Image.LANCZOS)

if __name__ == '__main__':
    fonts, outp = sys.argv[1], sys.argv[2]; body = lambda n: ImageFont.truetype(os.path.join(fonts, 'Nunito-Bold.ttf'), n); INKC = (0x49, 0x3e, 0x46)
    cw, ch = 400, 400; W, H = 300 + len(GEMS) * cw + 40, ch + 150
    sheet = Image.new('RGB', (W, H), (0xff, 0xf7, 0xe7)); d = ImageDraw.Draw(sheet)
    d.text((34, 22), 'The Crystals icon: which gem in the middle?', font=ImageFont.truetype(os.path.join(fonts, 'Fraunces-Bold.ttf'), 44), fill=INKC)
    d.text((36, 84), 'Big on top. Below: in the Crystals pill at the top of the screen, three times its size on a phone and at its real size.', font=body(24), fill=(0x75, 0x67, 0x6c))
    def pill(x, y, k, ic):   # the pill of the top bar: 140 x 58 game units, about 0.43 of that on a phone
        w, h = round(76 * k), round(31 * k); p = Image.new('RGBA', (w * 2, h * 2), (0, 0, 0, 0)); pd = ImageDraw.Draw(p)
        pd.rounded_rectangle([0, 0, w * 2 - 1, h * 2 - 1], h, fill=(0xff, 0xf5, 0xdf, 255), outline=(0x53, 0x44, 0x56, 255), width=max(2, round(2.2 * k * 2)))
        p = p.resize((w, h), Image.LANCZOS); sheet.paste(p, (x, y), p); dd = disc(ic, round(19 * k)); sheet.paste(dd, (x + round(6.5 * k), y + round(6 * k)), dd)
        ImageDraw.Draw(sheet).text((x + round(32 * k), y + h / 2), '98', font=body(round(15.5 * k)), fill=(0x53, 0x44, 0x56), anchor='lm')
    # today's icon, to compare
    x, y = 20, 130; d.rounded_rectangle([x + 10, y + 8, x + 270, y + ch - 14], 26, fill=(0xff, 0xfd, 0xf7), outline=(0xe4, 0xd8, 0xc6), width=2)
    old = Icon(); old.fill([(12, 4.5), (19.5, 12), (12, 19.5), (4.5, 12)], 'ink'); o = disc(Icon(), 170); og = old.render(126, COL); o.alpha_composite(og, (22, 24)); sheet.paste(o, (x + 55, y + 30), o)
    tw = d.textlength('Today', font=body(22)); d.text((x + 140 - tw / 2, y + 222), 'Today', font=body(22), fill=(0x75, 0x67, 0x6c))
    for i, (name, ic) in enumerate(GEMS):
        x, y = 300 + i * cw, 130
        d.rounded_rectangle([x + 10, y + 8, x + cw - 10, y + ch - 14], 26, fill=(0xff, 0xfd, 0xf7), outline=(0xe4, 0xd8, 0xc6), width=2)
        big = disc(ic, 170); sheet.paste(big, (x + (cw - 170) // 2, y + 30), big)
        tw = d.textlength(name, font=body(22)); d.text((x + cw / 2 - tw / 2, y + 222), name, font=body(22), fill=(0x75, 0x67, 0x6c))
        pill(x + 34, y + 270, 3, ic); pill(x + 284, y + 300, 1, ic)
    sheet.save(outp); print(sheet.size)
