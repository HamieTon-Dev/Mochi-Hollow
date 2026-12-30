# Draws the sheet of navigation symbols: public/assets/mochi_hollow/world/ui/nav.png, squares of 64 pixels in one row.
# The order is the order of NAV in src/ui/nav.ts: only ever add at the end.
#   cards, goals, towns, menu, lock: white line drawings that take a colour in the game. They are from the Tabler icon set
#                                    (MIT licence: tabler/LICENSE; the same text ships with the game as TABLER_LICENSE.txt).
#   decorate, mochi, adventure, gem: our own painted symbols (owner's choices, 2026-12-22): a paintbrush, Sproutbun's face
#                                    with leaf ears, a signpost, a cut diamond.
#   friends: two friends, also our own (after the owner's picture of the bar at the top).
# Run from game/:  py -3.13 -X utf8 -I tools/nav_icons/make.py
# brushes.py, mochi_symbol.py, mochi_v2.py and gem_sheet.py also draw the sheets the owner chose from.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from PIL import Image
from icon_kit import Icon, arc, rgba
import brushes, mochi_v2, gem_sheet

SIZE = 64
TABLER = ['cards', 'target-arrow', 'map', 'menu-2', 'lock']
BRUSH = 0          # which of the twelve brushes of brushes.make(): the owner has not chosen yet, the first one stands in
BELLY = False      # the Mochi with Sproutbun's cream tummy (version 2 of the choice sheet) or without (version 1)
COL = {**brushes.COL, **mochi_v2.COL, 'cream': rgba(0xfbefc9)}

def signpost():
    ic = Icon(); ic.line([(12, 21.4), (12, 3.0)], 1.9)
    a = [(6.0, 4.8), (15.6, 4.8), (18.6, 7.3), (15.6, 9.8), (6.0, 9.8)]; b = [(18.0, 11.8), (8.4, 11.8), (5.4, 14.3), (8.4, 16.8), (18.0, 16.8)]
    ic.fill(a, 'b').line(a, 1.7, closed=True).fill(b, 'd').line(b, 1.7, closed=True); return ic

def friends():
    """Two friends: the one in front cream, the one behind green."""
    ic = Icon()
    for cx, hy, r, by, rx, ry, col in [(15.9, 7.3, 3.2, 18.6, 5.3, 6.2, 'd'), (8.9, 9.7, 3.5, 20.9, 6.1, 6.7, 'cream')]:
        bust, head = arc(cx, by, rx, ry, 180, 360), arc(cx, hy, r, r, 0, 360, 40)
        ic.fill(bust, col).line(bust, 1.7, closed=True).fill(head, col).line(head, 1.7, closed=True)
    return ic

def white(im):
    """A line drawing as pure white with its own transparency, so the colour the game gives it stays clean at the edges."""
    im = im.convert('RGBA').resize((SIZE, SIZE), Image.LANCZOS); out = Image.new('RGBA', im.size, (255, 255, 255, 0)); out.putalpha(im.getchannel('A')); return out

def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'public', 'assets', 'mochi_hollow', 'world', 'ui', 'nav.png')
    cells = [white(Image.open(os.path.join(HERE, 'tabler', n + '.png'))) for n in TABLER]
    cells += [brushes.make()[BRUSH][1].render(SIZE, COL), mochi_v2.sproutbun(belly=BELLY).render(SIZE, COL), signpost().render(SIZE, COL), gem_sheet.brilliant().render(SIZE, gem_sheet.COL), friends().render(SIZE, COL)]
    sheet = Image.new('RGBA', (SIZE * len(cells), SIZE), (255, 255, 255, 0))
    for i, c in enumerate(cells): sheet.paste(c, (i * SIZE, 0))
    sheet.save(out, optimize=True); print(out, sheet.size, os.path.getsize(out), 'bytes')

if __name__ == '__main__': main()
