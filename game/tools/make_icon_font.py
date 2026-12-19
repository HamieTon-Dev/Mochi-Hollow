"""Builds public/assets/startup/fonts/MochiIcons.ttf: one colour glyph, the coin, at U+E000.

It matches the coin in the top bar. Text can then show a coin like any letter (src/ui/format.ts).
Run from game/:  py -3.13 tools/make_icon_font.py   (needs fontTools)
The cent sign inside is redrawn here from circles and bars; no other font is copied.
"""
import math
from fontTools.colorLib.builder import buildCOLR, buildCPAL
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

PLUM, HONEY, LIGHT = (0x53, 0x44, 0x56, 255), (0xE4, 0xB6, 0x57, 255), (0xF4, 0xCC, 0x82, 255)   # theme.ts
CX, CY, ADV = 430, 345, 860


def ring(pen, cx, cy, r, hole=False, n=48):
    pts = [(round(cx + r * math.cos(2 * math.pi * i / n)), round(cy + r * math.sin(2 * math.pi * i / n))) for i in range(n)]
    poly(pen, pts if hole else pts[::-1])


def poly(pen, pts):
    pen.moveTo(pts[0])
    for p in pts[1:]:
        pen.lineTo(p)
    pen.closePath()


def disc(r, dx=0, dy=0):
    p = TTGlyphPen(None); ring(p, CX + dx, CY + dy, r); return p.glyph()


def cent():
    """An open C with a bar through it."""
    p = TTGlyphPen(None); a0, a1, n = math.radians(48), math.radians(312), 30
    arc = [a0 + (a1 - a0) * i / n for i in range(n + 1)]
    outer = [(round(CX + 175 * math.cos(a)), round(CY + 175 * math.sin(a))) for a in arc]
    inner = [(round(CX + 98 * math.cos(a)), round(CY + 98 * math.sin(a))) for a in arc]
    poly(p, (outer + inner[::-1])[::-1])
    for y0, y1 in ((150, 235), (-235, -150)):
        poly(p, [(CX - 34, CY + y0), (CX - 34, CY + y1), (CX + 34, CY + y1), (CX + 34, CY + y0)])
    return p.glyph()


glyphs = {'.notdef': TTGlyphPen(None).glyph(), 'coin': disc(390), 'coin.rim': disc(390), 'coin.gold': disc(325), 'coin.light': disc(262), 'coin.cent': cent()}
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(list(glyphs))
fb.setupCharacterMap({0xE000: 'coin'})
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({g: (ADV, 0 if g == '.notdef' else fb.font['glyf'][g].xMin) for g in glyphs})
fb.setupHorizontalHeader(ascent=1011, descent=-353)   # same line height as Nunito
fb.setupNameTable({'familyName': 'MochiIcons', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=1011, sTypoDescender=-353, usWinAscent=1011, usWinDescent=353)
fb.setupPost()
fb.font['COLR'] = buildCOLR({'coin': [('coin.rim', 0), ('coin.gold', 1), ('coin.light', 2), ('coin.cent', 0)]}, version=0)
fb.font['CPAL'] = buildCPAL([[tuple(c / 255 for c in col) for col in (PLUM, HONEY, LIGHT)]])
fb.save('public/assets/startup/fonts/MochiIcons.ttf')
