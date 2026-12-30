# Makes the Decoration shop's art for the game from the raw drawings in work/raw/decor_stand, and writes src/data/decorShop.ts.
#   py -3 -I tools/make_decor_shop.py        (from game/)
# Per biome: one sheet of the 45 decorations on sale (80 px cells), a strip of frames for every animated one, the hut.
# Also the Decorator (front picture and a breathing idle made from it). Nothing is drawn anew: no PixelLab generations.
import json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.dirname(HERE); RAW = os.path.join(GAME, '..', 'work', 'raw', 'decor_stand')
sys.path.insert(0, HERE)
from decorator_eyes import look_at, white_eyes
OUT = os.path.join(GAME, 'public', 'assets', 'mochi_hollow', 'world', 'decor_shop')
ANIM = os.path.join(os.path.dirname(OUT), 'decor_anim')   # the strips of the animated ones, in a folder of their own
# The Decorator's sheet: frames of 128 px, 8 in a row, every movement beginning on a new row (owner, 2026-12-22: he walks in and out, blinks and moves his arms,
# and sometimes pulls out a little birdhouse and paints it with long strokes, looking down at it).
# idle: the standing picture breathing (made here). The others are drawn (work/raw/decor_stand/decorator_anim/<name>/f<n>.png): the frames listed are the ones used.
# reach, stroke and leave are written by tools/make_decorator_strokes.py: the brush comes to the birdhouse, two long strokes across it, the brush goes back.
# Every frame gets the whites of his eyes here (tools/decorator_eyes.py; owner, 2026-12-22): white eyeballs, the lids of a blink keep his own colors.
# name, the drawn frames used (None: made here from the standing picture; 'stand': the standing picture itself), and where he looks in each frame (None: ahead)
DOWN, HALF = ('down', 1), ('down', 0.5)
DECORATOR = [('idle', None, None), ('walk', [2, 3, 4, 5, 6, 7, 8], None), ('blink', [2, 3, 7], None), ('wave', [1, 2, 3, 4, 5, 6, 7, 8], None),
    ('take', [2, 3, 4, 5, 6, 7, 8], None),                                    # frame 1 is left out: one eye is half shut in it
    ('reach', list(range(7)), [None, None, None, HALF, HALF, DOWN, DOWN]), ('stroke', list(range(16)), [DOWN] * 16), ('leave', list(range(7)), [DOWN, DOWN, HALF, HALF, None, None, None]),
    ('look', 'stand', [('left', 0.5), ('left', 1), ('right', 0.5), ('right', 1)]),   # he glances about: half left, left, half right, right
    ('tape', list(range(1, 16)), None),                                       # he looks down at the roll of tape at his apron, lifts it, turns it over, puts it back
    ('smile', [1, 2, 3], 'shut')]                                             # his happy smile: eyes shut, the mouth opens wide (played there and back)
BIOMES = {'sprout_meadow': 'sprout', 'petal_creek': 'petal', 'honey_orchard': 'honey', 'tide_lagoon': 'tide', 'starlight_grotto': 'grotto'}
# The hut of each biome: chosen by the owner on 2026-12-22 from the eight ("Huts 2, 3, 4, 6 and 7" of the sheet: a_1, a_2, a_3, b_1, b_2). Not used: a_0, b_0, b_3.
HUTS = {'sprout_meadow': 'b_2', 'petal_creek': 'a_1', 'honey_orchard': 'a_2', 'tide_lagoon': 'a_3', 'starlight_grotto': 'b_1'}
CELL, COLS, STRIP_COLS = 80, 9, 8
# Rules the owner gave for single decorations (tracker 81). every: plays once, then rests so many seconds.
EXTRA = {
    ('sprout_meadow', 13): {'every': [25, 60]},            # the bird comes only now and then
    ('sprout_meadow', 41): {'every': [8, 20]},             # the flags too
    ('starlight_grotto', 30): {'every': [27, 27]},         # the owl: once in a round of 29 seconds
    ('starlight_grotto', 9): {'day': 4, 'night': [0], 'lamp': 190},   # Moon Pond: its moon shows only at night
    ('tide_lagoon', 21): {'lamp': 260},                    # the campfire: a large warm glow
    ('honey_orchard', 22): {'day_folder': 'bees_day'},     # the bees fly by day too, without the glow
    ('starlight_grotto', 35): {'day': 0, 'night': list(range(1, 25))},   # Moon Swing: frame 0 by day; at night one slow breath of 24 frames over its cycle, cross-faded
}

def box(im):
    b = im.split()[3].point(lambda a: 255 if a > 16 else 0).getbbox()
    return b or (0, 0, im.width, im.height)

def numbered(d):
    return sorted(int(e[:-4]) for e in os.listdir(d) if e.endswith('.png') and e[:-4].isdigit())

def grid(frames, cols):
    rows = (len(frames) + cols - 1) // cols; im = Image.new('RGBA', (CELL * min(cols, len(frames)), CELL * rows), (0, 0, 0, 0))
    for i, f in enumerate(frames): im.paste(f, ((i % cols) * CELL, (i // cols) * CELL))
    return im

def anim_of(biome, x, a, still):
    """The frames of one animated decoration and how to play them. Frame 0 is always the still."""
    f = a['file'].replace('.png', ''); root = os.path.join(RAW, 'decor', biome, 'anim', f); extra = EXTRA.get((biome, x['n']), {})
    if a['kind'] == 'clock':   # the game draws the hands from the device's clock
        return [still, Image.open(os.path.join(root, 'face.png')).convert('RGBA')], {'kind': 'clock', 'seq': [1], 'fps': 1, 'rest': 1}, None
    d = os.path.join(root, a['folder']) if a.get('folder') else root
    idx = a.get('frames') or numbered(d); frames = [Image.open(os.path.join(d, f'{i}.png')).convert('RGBA') for i in idx]; k = len(frames)
    assert all(fr.size == (CELL, CELL) for fr in frames), (biome, x['n'])
    kind, play, lit = a['kind'], a['play'], a['kind'] in ('glow', 'both')
    if play == 'pp': seq = (list(range(1, k)) + list(range(k - 2, 1, -1))) if lit else (list(range(0, k)) + list(range(k - 2, 0, -1)))
    elif play == 'loop': seq = list(range(1, k))
    elif play == 'all': seq = list(range(0, k))
    elif play == 'once': seq = list(range(1, k))
    elif play in ('seq', 'arch'): seq = [idx.index(v) for v in a['seq']]
    else: raise SystemExit(f'{biome} {x["n"]}: play {play}?')
    if play == 'pp' and 'every' in extra: seq = list(range(1, k)) + list(range(k - 2, 0, -1))   # one there-and-back, then rest on the still
    spec = {'kind': kind, 'seq': seq or [0], 'fps': 4 if (kind == 'glow' and play == 'pp') else 5 if play in ('seq', 'arch') else 8, 'rest': 0}
    if 'every' in extra or play == 'once': spec['every'] = extra.get('every', [20, 40])
    if 'day' in extra: spec['rest'] = idx.index(extra['day'])
    if 'night' in extra: spec['seq'] = [idx.index(v) for v in extra['night']]
    if a.get('cycle_seconds'): spec['cycle'] = a['cycle_seconds']
    if 'lamp' in extra: spec['lamp'] = extra['lamp']
    day = None
    if 'day_folder' in extra:
        dd = os.path.join(root, extra['day_folder']); day = [Image.open(os.path.join(dd, f'{i}.png')).convert('RGBA') for i in numbered(dd)]
    return frames, spec, day

def ts(v):
    return json.dumps(v, ensure_ascii=False, separators=(', ', ': '))

def main():
    os.makedirs(ANIM, exist_ok=True)
    lines, total, strips = [], 0, 0
    for biome, short in BIOMES.items():
        items = json.load(open(os.path.join(RAW, 'decor', biome, 'list.json'), encoding='utf-8'))
        kept = sorted((x for x in items if not x.get('spare')), key=lambda x: x['n']); assert len(kept) == 45, (biome, len(kept))
        anims = {a['n']: a for a in json.load(open(os.path.join(RAW, 'decor', biome, 'anim', 'list.json'), encoding='utf-8'))}
        cells, rows = [], []
        for cell, x in enumerate(kept):
            still = Image.open(os.path.join(RAW, 'decor', biome, x['file'] + '.png')).convert('RGBA'); assert still.size == (CELL, CELL)
            did = f'ds_{short}_{x["n"]:02d}'; d = {'id': did, 'n': x['n'], 'name': x['name'], 'cell': cell}
            a, thumb = anims.get(x['n']), still
            if a:
                frames, spec, day = anim_of(biome, x, a, still)
                if a['play'] == 'loop' and a['kind'] in ('move', 'both'): thumb = frames[1]   # the shop shows what the map shows: some loops were drawn anew
                spec['n'] = len(frames); spec['cols'] = min(STRIP_COLS, len(frames)); grid(frames, STRIP_COLS).save(os.path.join(ANIM, did + '.png'), optimize=True); strips += 1
                if day: spec['dayN'] = len(day); grid(day, STRIP_COLS).save(os.path.join(ANIM, did + '_day.png'), optimize=True)
                if a.get('big'): d['big'] = True
                if a.get('sound'): d['sound'] = a['sound'].replace('.wav', '')
                d['anim'] = spec
            x0, y0, x1, y1 = box(thumb); d['base'] = round(y1 / CELL, 4); d['h'] = y1 - y0; d['w'] = x1 - x0
            cells.append(thumb); rows.append(d); total += 1
        grid(cells, COLS).save(os.path.join(OUT, f'{biome}.png'), optimize=True)
        hut = Image.open(os.path.join(RAW, 'huts', HUTS[biome] + '.png')).convert('RGBA'); hut.save(os.path.join(OUT, f'hut_{biome}.png'), optimize=True)
        hx0, hy0, hx1, hy1 = box(hut)
        lines.append(f"  {biome}: {{ hut: {{ base: {round(hy1 / hut.height, 4)}, h: {hy1 - hy0}, w: {hx1 - hx0}, size: {hut.width} }}, list: [")
        lines += [f'    {ts(r)},' for r in rows]; lines.append('  ] },')
    # the Decorator: the front picture, and eight idle frames that breathe (the body is squeezed by one and two pixels, feet staying put)
    said = []; front = white_eyes(Image.open(os.path.join(RAW, 'decorator.png')).convert('RGBA'), said); usual = said[0]
    assert sorted(e['kind'] for e in usual) == ['large', 'small'], 'the standing picture should show both eyes'
    def eyes(im, name, look=None):
        said = []; shut = look == 'shut'; im = white_eyes(im, said, usual, look_at(*look) if look and not shut else None, not shut)
        if shut: assert not said[0], f'{name}: both eyes should be shut, found {[(e["kind"], e["open"]) for e in said[0]]}'
        else: assert name == 'blink' or sorted(e['kind'] for e in said[0] if e['open']) == ['large', 'small'], f'{name}: both eyes should be open, found {[(e["kind"], e["open"]) for e in said[0]]}'
        return im
    x0, y0, x1, y1 = box(front); body = front.crop((x0, y0, x1, y1))
    def breath(k):
        im = Image.new('RGBA', front.size, (0, 0, 0, 0)); im.paste(body.resize((body.width, body.height - k), Image.NEAREST), (x0, y0 + k)); return im
    clips, cells, row = {}, [], 0
    for name, use, looks in DECORATOR:
        if use is None: frames = [breath(k) for k in [0, 0, 1, 2, 2, 2, 1, 0]]
        elif use == 'stand': frames = [eyes(Image.open(os.path.join(RAW, 'decorator.png')).convert('RGBA'), name, look) for look in looks]
        else: frames = [eyes(Image.open(os.path.join(RAW, 'decorator_anim', name, f'f{i}.png')).convert('RGBA'), name, looks if looks == 'shut' else looks[n] if looks else None) for n, i in enumerate(use)]
        clips[name] = [row * 8 + i for i in range(len(frames))]; cells += [(row * 8 + i, im) for i, im in enumerate(frames)]; row += (len(frames) + 7) // 8
    sheet = Image.new('RGBA', (128 * 8, 128 * row), (0, 0, 0, 0))
    for at, im in cells: assert im.size == (128, 128); sheet.paste(im, ((at % 8) * 128, (at // 8) * 128))
    for old in os.listdir(OUT):
        if old.startswith('decorator'): os.remove(os.path.join(OUT, old))
    sheet.save(os.path.join(OUT, 'decorator_128px.png'), optimize=True)
    head = [
        '// Made by tools/make_decor_shop.py from work/raw/decor_stand. Do not edit by hand: change the tool or the lists there and run it again.',
        '// The decorations the Decorator sells: 45 in every biome, found only there. ids never change (the number is the drawing\'s number on the owner\'s sheet).',
        "/** How an animated one plays. The strip (world/decor_anim/<id>.png) has `n` frames in rows of `cols`; frame 0 is the still. seq: the frames to show, in order, `fps` a second. rest: the frame by day (kinds that only glow) and between plays. every: plays once, then rests so many seconds (least, most). cycle: one slow round of seq in so many seconds, each frame fading into the next. dayN: a second strip (<id>_day.png) for the day. lamp: how far its light reaches at night. clock: the game draws the hands. */",
        "export type ShopAnim = { kind: 'glow' | 'move' | 'both' | 'clock'; seq: number[]; fps: number; rest: number; n: number; cols: number; every?: number[]; cycle?: number; dayN?: number; lamp?: number };",
        '/** cell: its place on the biome\'s sheet (world/decor_shop/<biome>.png, 80 px cells, 9 in a row). base: where it stands, as a share of the cell\'s height. h, w: the drawing\'s size in its 80 px cell. */',
        'export type ShopDecor = { id: string; n: number; name: string; cell: number; base: number; h: number; w: number; big?: boolean; sound?: string; anim?: ShopAnim };',
        'export const SHOP_CELL = 80, SHOP_COLS = 9;',
        '/** The Decorator (world/decor_shop/decorator_128px.png, frames of 128 px, 8 in a row): where the feet are, how tall the drawing is, and the frames of each movement. Frame 0 is the standing picture; he looks to the right.',
        ' * Painting the birdhouse: take, reach, stroke (as often as wanted), leave, then take backwards. look: he glances half left, left, half right, right.',
        ' * tape: he looks down at the roll of tape at his apron, lifts it, turns it over and puts it back. smile: his happy smile, played there and back. */',
        f'export const DECORATOR_ART = {{ feet: {y1}, height: {y1 - y0}, rows: {row}, clips: {json.dumps(clips)} }} as const;',
        'export const SHOP_DECOR: Record<string, { hut: { base: number; h: number; w: number; size: number }; list: ShopDecor[] }> = {',
    ]
    tail = ['};',
        'export const shopList = (biome: string): ShopDecor[] => SHOP_DECOR[biome]?.list ?? [];',
        'const BY_ID = new Map(Object.entries(SHOP_DECOR).flatMap(([biome, x]) => x.list.map(d => [d.id, { ...d, biome }] as const)));',
        '/** A decoration of the Decoration shop, and the biome it belongs to. */',
        'export const shopDecor = (id: string): (ShopDecor & { biome: string }) | undefined => BY_ID.get(id);', '']
    open(os.path.join(GAME, 'src', 'data', 'decorShop.ts'), 'w', encoding='utf-8', newline='\n').write('\n'.join(head + lines + tail))
    print(f'{total} decorations, {strips} animated, decorator feet {y1} height {y1 - y0}')

main()
