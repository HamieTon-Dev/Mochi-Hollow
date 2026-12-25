"""Draws the little symbols of the cards (owner, 2026-12-21): one for every rarity, one for every biome.
A plain rarity is a block in its colour with a sign in it; Legendary, Glitched, Celestial, Encrypted and Glitched Encrypted are shiny signs, 8 pictures each (a light runs over them).
Biomes are round badges. One sheet, 16 x 16 each, 8 across: rows 0-11 the rarities, then the biomes in the order of ZONES. Run: py -3.13 tools/make_card_symbols.py"""
import re
from pathlib import Path
from PIL import Image
OUT = Path('public/assets/mochi_hollow/world/cards'); S, N = 16, 8
colors = re.findall(r"row\(\d+, '[^']+', '[^']+', '(#[0-9a-fA-F]{6})'", Path('src/data/rarity.ts').read_text(encoding='utf-8')); assert len(colors) == 12
ZONES = {'sprout_meadow': '#7cc56a', 'petal_creek': '#f08fb8', 'honey_orchard': '#f0aa2e', 'tide_lagoon': '#3fb6d6', 'starlight_grotto': '#8a70d8'}
DARK, CREAM = (74, 46, 74, 255), (255, 250, 238, 255)
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
mix = lambda a, b, k: tuple(round(a[i] + (b[i] - a[i]) * k) for i in range(3)) + (255,)
G = {  # signs inside a block or badge, 9 x 9
 0: ['.........', '.........', '...###...', '..#####..', '..#####..', '..#####..', '...###...', '.........', '.........'],
 1: ['.........', '.........', '.........', '.##...##.', '####.####', '####.####', '.##...##.', '.........', '.........'],
 2: ['....#....', '...###...', '..#####..', '.#######.', '#########', '.#######.', '..#####..', '...###...', '....#....'],
 3: ['.........', '.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'],
 6: ['....#....', '....##...', '...###...', '..####.#.', '.#####.##', '.########', '.########', '..######.', '...####..'],
 7: ['.....###.', '....###..', '...###...', '..######.', '....###..', '...###...', '..###....', '..##.....', '..#......'],
 9: ['#...#...#', '#...#...#', '##..#..##', '.#######.', '..#####..', '....#....', '....#....', '....#....', '...###...'],
 'sprout_meadow': ['.....####', '...######', '..#######', '.###.####', '.##.#####', '.#.#####.', '.######..', '#.###....', '#........'],
 'petal_creek': ['...###...', '..#####..', '.#.###.#.', '###...###', '###.#.###', '###...###', '.#.###.#.', '..#####..', '...###...'],
 'honey_orchard': ['....#....', '....#....', '...###...', '...###...', '..#####..', '.#######.', '.#######.', '.#######.', '..#####..'],
 'tide_lagoon': ['.........', '.##...##.', '####.####', '#..###..#', '.........', '.##...##.', '####.####', '#..###..#', '.........'],
 'starlight_grotto': ['...####..', '..###....', '.###.....', '.###...#.', '.###..###', '.###...#.', '.####....', '..######.', '...####..'],
}
BIG = {  # shiny signs, 12 x 12
 4: ['.....##.....', '#....##....#', '##...##...##', '##..####..##', '###.####.###', '############', '############', '############', '.##########.', '............', '.##########.', '.##########.'],
 5: ['...######...', '...######...', '...######...', '.######.....', '.######.....', '.....######.', '.....######.', '...######...', '...######...', '...######...', '..######....', '..######....'],
 8: ['.....##.....', '.....##.....', '....####....', '....####....', '############', '.##########.', '..########..', '...######...', '..########..', '..###..###..', '.###....###.', '.##......##.'],
 10: ['...######...', '..##....##..', '..##....##..', '..##....##..', '.##########.', '.##########.', '.####..####.', '.####..####.', '.####..####.', '.##########.', '.##########.', '............'],
 11: ['....####....', '...######...', '...##..##...', '...##..##...', '...######...', '....####....', '.....##.....', '.....##.....', '.....####...', '.....##.....', '.....####...', '.....##.....'],
}
def block(color, sign, round_):
    im = Image.new('RGBA', (S, S)); c = rgb(color); px = im.load()
    for y in range(1, 15):
        for x in range(1, 15):
            corner = (x in (1, 14) and y in (1, 14)) or (round_ and (min(x - 1, 14 - x) + min(y - 1, 14 - y) < 3 or (x - 7.5) ** 2 + (y - 7.5) ** 2 > 46))
            if corner: continue
            px[x, y] = mix(c, (255, 255, 255), .28) if y < 4 else mix(c, (60, 30, 60), .22) if y > 12 else c + (255,)
    edge = [(x, y) for y in range(S) for x in range(S) if px[x, y][3] and any(not (0 <= x + i < S and 0 <= y + j < S) or not px[x + i, y + j][3] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
    for x, y in edge: px[x, y] = DARK
    shade = mix(c, (60, 30, 60), .5)
    for j, r in enumerate(sign):
        for i, v in enumerate(r):
            if v == '#' and px[4 + i, 4 + j] != DARK: px[4 + i, 4 + j] = shade
    for j, r in enumerate(sign):
        for i, v in enumerate(r):
            if v == '#': px[3 + i, 3 + j] = CREAM
    return im
def shiny(color, sign, frame, glitch):
    im = Image.new('RGBA', (S, S)); c = rgb(color); px = im.load(); rows = list(sign)
    shift = [0] * 12
    if glitch and frame in (2, 5): shift = [(1 if (j // 2 + frame) % 3 == 0 else -1 if (j // 2 + frame) % 3 == 1 else 0) for j in range(12)]
    on = {(2 + i + shift[j], 2 + j) for j, r in enumerate(rows) for i, v in enumerate(r) if v == '#'}
    if glitch and frame in (2, 5):
        for x, y in on:
            for dx, col in ((-2, (90, 230, 255, 255)), (2, (255, 90, 200, 255))):
                if 0 <= x + dx < S and (x + dx, y) not in on: px[x + dx, y] = col
    for x, y in on:
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                if 0 <= x + i < S and 0 <= y + j < S and (x + i, y + j) not in on: px[x + i, y + j] = DARK
    band = (frame - 1) * 5 if 1 <= frame <= 6 else -99
    for x, y in on:
        k = (y - 2) / 11; col = mix(mix(c, (255, 255, 255), .38), mix(c, (60, 30, 60), .16), k)
        if 0 <= x + y - band < 3: col = (255, 255, 255, 255)
        px[x, y] = col
    if frame in (0, 7):
        x, y = min(on, key=lambda p: p[0] + p[1] * 1.5); px[x, y] = (255, 255, 255, 255)
    return im
sheet = Image.new('RGBA', (S * N, S * (12 + len(ZONES))))
for t, c in enumerate(colors):
    for f in range(N): sheet.alpha_composite(shiny(c, BIG[t], f, t in (5, 11)) if t in BIG else block(c, G[t], False), (f * S, t * S))
for k, (z, c) in enumerate(ZONES.items()):
    for f in range(N): sheet.alpha_composite(block(c, G[z], True), (f * S, (12 + k) * S))
sheet.save(OUT / 'symbols.png', optimize=True); print('symbols.png', (OUT / 'symbols.png').stat().st_size, 'bytes')
# The same symbols with a white border, for the cards (owner, 2026-12-21: on a card they must read as icons, not blend into the picture). Cells of 20 x 20.
B = 2; S2 = S + 2 * B; rows = 12 + len(ZONES); card = Image.new('RGBA', (S2 * N, S2 * rows)); WHITE = (255, 255, 255, 255)
for r in range(rows):
    for f in range(N):
        cell = Image.new('RGBA', (S2, S2)); cell.alpha_composite(sheet.crop((f * S, r * S, f * S + S, r * S + S)), (B, B)); px = cell.load()
        solid = {(x, y) for y in range(S2) for x in range(S2) if px[x, y][3]}
        for y in range(S2):
            for x in range(S2):
                if (x, y) not in solid and any((x + i, y + j) in solid for i in range(-B, B + 1) for j in range(-B, B + 1) if abs(i) + abs(j) <= B + 1): px[x, y] = WHITE
        card.alpha_composite(cell, (f * S2, r * S2))
card.save(OUT / 'symbols_card.png', optimize=True); print('symbols_card.png', (OUT / 'symbols_card.png').stat().st_size, 'bytes')
