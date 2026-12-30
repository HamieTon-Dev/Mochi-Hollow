"""The whites of the Decorator's eyes (owner, 2026-12-22: "make his eyes white instead of like the rest of the pale body, maybe some reflection
to make the eyeball look round"; "the eyelids stay his other colors"; "shouldn't it be white even if half closed?").
His drawn eyes are skin-colored inside their outline. white_eyes(picture) finds both eyes in any of his frames and paints the eyeball white,
with a soft shadow along its lower edge and a second small reflection on the pupil. A shut eye stays as it is: that is the lid.
Of a half-shut eye, what shows under the lid turns white, with the lower edge of the pupil in it.
With `look` the pupils are moved, so he can look down at what he paints or glance about.
Used by tools/make_decor_shop.py for every frame of his sheet. No drawing tool is involved: no PixelLab generations.
To look at the result: py -3.13 -X utf8 -I tools/decorator_eyes.py OUT.png STANDING_PICTURE [PICTURE ...]"""
import math, sys
from PIL import Image

WHITE, SOFT, SHADE = (255, 255, 255, 255), (228, 234, 249, 255), (196, 207, 236, 255)   # the eyeball: lit, turning away, in its own shadow
SHINE = (190, 182, 214, 255)                                                            # the second, dimmer reflection on the pupil
N4 = ((1, 0), (-1, 0), (0, 1), (0, -1)); N8 = N4 + ((1, 1), (1, -1), (-1, 1), (-1, -1))
# Where the pupils go for a look, in pixels, for the large eye and for the small one at the edge of his head
LOOKS = {'down': {'large': (2, 3), 'small': (0, 2)}, 'left': {'large': (-3, 0), 'small': (-1, 0)}, 'right': {'large': (3, 0), 'small': (2, 0)},
         'up': {'large': (0, -3), 'small': (0, -2)}, 'tape': {'large': (-1, 3), 'small': (0, 2)}}

def look_at(name, amount=1.0):
    return {k: (round(v[0] * amount), round(v[1] * amount)) for k, v in LOOKS[name].items()} if name else None

def white_eyes(im, report=None, usual=None, look=None, half=True):
    """usual: what this function reported for his standing picture; with it, half-shut eyes are found too (they have no reflection to go by).
    look: {'large': (dx, dy), 'small': (dx, dy)}, see look_at().
    half=False: an eye without a reflection is shut, never half shut (his happy smile: the line across the eye is the closed lid)."""
    P = im.load(); W, H = im.size; out = im.copy(); O = out.load()
    inside = lambda x, y: 0 <= x < W and 0 <= y < H and P[x, y][3] > 0
    tone = lambda x, y: max(P[x, y][:3]) if inside(x, y) else 0
    dark = lambda x, y: inside(x, y) and tone(x, y) < 105
    white = lambda x, y: inside(x, y) and min(P[x, y][:3]) >= 240

    def pieces(area):
        left, found = set(area), []
        while left:
            piece, todo = set(), [left.pop()]
            while todo:
                c = todo.pop(); piece.add(c)
                for i, j in N4:
                    n = (c[0] + i, c[1] + j)
                    if n in left: left.discard(n); todo.append(n)
            found.append(piece)
        return found

    def closed_in(cx, cy, reach, limit, wide=False):
        """The pixels near (cx, cy) that lines darker than `limit` close in: what cannot be reached from around without crossing an outline.
        wide: the way in is two pixels wide, so a gap of one pixel in an outline lets nothing through."""
        x0, x1, y0, y1 = int(cx - reach - 4), int(cx + reach + 4), int(cy - reach - 4), int(cy + reach + 4)
        free = lambda x, y: x0 <= x <= x1 and y0 <= y <= y1 and inside(x, y) and tone(x, y) >= limit
        seen = set(); todo = [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1) if free(x, y) and (x in (x0, x1) or y in (y0, y1))]   # the empty space around him is a wall too
        while todo:
            c = todo.pop()
            if c in seen: continue
            seen.add(c); todo += [(c[0] + i, c[1] + j) for i, j in N4 if free(c[0] + i, c[1] + j) and (c[0] + i, c[1] + j) not in seen]
        if wide:
            room = lambda x, y: all(free(x + i, y + j) for i in (0, 1) for j in (0, 1)); steps = set()
            todo = [(x, y) for x in range(x0, x1) for y in range(y0, y1) if room(x, y) and (x in (x0, x1 - 1) or y in (y0, y1 - 1))]
            while todo:
                c = todo.pop()
                if c in steps: continue
                steps.add(c); todo += [(c[0] + i, c[1] + j) for i, j in N4 if room(c[0] + i, c[1] + j) and (c[0] + i, c[1] + j) not in steps]
            seen = {(x + i, y + j) for x, y in steps for i in (0, 1) for j in (0, 1)}
        # a pixel darker than `limit` that is no line (the shading inside an eye) belongs to what is closed in, unless it touches the outside:
        # then it is a faded stretch of the outline itself
        shut_in = lambda x, y: (x, y) not in seen and (free(x, y) or (inside(x, y) and tone(x, y) >= 105 and not any((x + i, y + j) in seen for i, j in N4)))
        return {(x, y) for x in range(x0 + 1, x1) for y in range(y0 + 1, y1) if shut_in(x, y) and math.hypot(x - cx, y - cy) <= reach}

    def paint(ball, kind, ex, ey, r, low):
        for c in ball:
            if kind == 'large':
                s = (-0.34 * (c[0] - ex) + 0.94 * (c[1] - ey)) / r                                 # the light comes from above, a little from the right
                O[c] = SHADE if s > 0.70 else SOFT if s > 0.42 else WHITE
            else:
                O[c] = SHADE if c[1] >= low else SOFT if c[1] >= low - 1 else WHITE

    def shine(pupil, colors):
        """The second reflection: one dim pixel low on the far side of the pupil from the bright one."""
        body = [c for c in pupil if max(colors[c][:3]) < 105]; bright = [c for c in pupil if min(colors[c][:3]) >= 240]
        if len(body) < 14 or not bright: return
        x0, x1, y1 = min(c[0] for c in body), max(c[0] for c in body), max(c[1] for c in body)
        left = sum(c[0] for c in bright) / len(bright) <= sum(c[0] for c in body) / len(body); s = (x1 - 1 if left else x0 + 1, y1 - 2)
        if s in body and all((s[0] + i, s[1] + j) in body for i, j in N4): O[s] = SHINE

    near_usual = lambda kind, x, y: not usual or any(e['kind'] == kind and math.hypot(x - e['x'], y - e['y']) < 14 for e in usual)
    # the small white spots of his head: a reflection on a pupil has dark around it, the others lie on a closed lid
    seen, glints, loose = set(), [], []
    for y in range(24, 72):
        for x in range(20, 112):
            if (x, y) in seen or not white(x, y): continue
            spot, todo = [], [(x, y)]; seen.add((x, y))
            while todo:
                c = todo.pop(); spot.append(c)
                for i, j in N4:
                    n = (c[0] + i, c[1] + j)
                    if n not in seen and white(*n): seen.add(n); todo.append(n)
            xs, ys = [c[0] for c in spot], [c[1] for c in spot]
            if len(spot) > 14 or max(xs) - min(xs) > 3 or max(ys) - min(ys) > 3: continue         # the long shine on his head
            around = {(c[0] + i, c[1] + j) for c in spot for i, j in N8} - set(spot)
            (glints if sum(dark(*n) for n in around) >= 3 else loose).append(spot)
    found = []
    for spot in glints:
        gx, gy = sum(c[0] for c in spot) / len(spot), sum(c[1] for c in spot) / len(spot); kind = 'large' if gx < 72 else 'small'
        if not near_usual(kind, gx, gy) or any(e['kind'] == kind for e in found): continue
        # the pupil: the dark around the reflection, no farther than a pupil is wide. Twice: first roughly, then around its own middle.
        mx, my, pupil = gx, gy, set()
        for limit in (4.6, 6.2):
            pupil, todo = set(), [n for c in spot for n in ((c[0] + i, c[1] + j) for i, j in N8) if dark(*n)]
            while todo:
                c = todo.pop()
                if c in pupil or math.hypot(c[0] - mx, c[1] - my) > limit: continue
                pupil.add(c); todo += [(c[0] + i, c[1] + j) for i, j in N4 if dark(c[0] + i, c[1] + j)]
            if not pupil: break
            mx, my = sum(c[0] for c in pupil | set(spot)) / len(pupil | set(spot)), sum(c[1] for c in pupil | set(spot)) / len(pupil | set(spot))
        if len(pupil) < 14: continue
        # what the pupil closes in belongs to it: the reflection and its brown lights
        bx0, bx1, by0, by1 = min(c[0] for c in pupil) - 1, max(c[0] for c in pupil) + 1, min(c[1] for c in pupil) - 1, max(c[1] for c in pupil) + 1
        gaps = {(x, y) for x in range(bx0, bx1 + 1) for y in range(by0, by1 + 1)} - pupil
        blob = set(pupil) | set(spot)
        for piece in pieces(gaps):
            if not any(c[0] in (bx0, bx1) or c[1] in (by0, by1) for c in piece): blob |= piece
        # the part of it that moves when he looks somewhere: the round body of the pupil, without the thin outline it may touch
        core = {c for c in blob if all((c[0] + i, c[1] + j) in blob for i, j in N8)}
        body = {c for c in blob if c in core or any((c[0] + i, c[1] + j) in core for i, j in N8)} or blob
        px, py = sum(c[0] for c in body) / len(body), sum(c[1] for c in body) / len(body)
        round_ = body | (blob - pupil)
        ball = set(); near = {(c[0] + i, c[1] + j) for c in blob for i, j in N8}
        if kind == 'large':
            # the large eye: what its ring closes in around the pupil, wherever in the eye the pupil sits
            for limit, wide in ((105, False), (170, False), (200, False), (105, True), (170, True)):   # a faded stretch of the ring still counts as ring, and so does a gap of one pixel
                for piece in pieces(closed_in(px, py, 19, limit, wide) - blob):
                    if piece & near: ball |= piece
                if 120 <= len(ball) <= 260: break
                ball = set()
        if kind == 'large' and not ball:
            # its ring has a gap: from the pupil outwards in every direction as far as the ring, and at the gap as far as beside it
            hits, walks = [], []
            for a in range(180):
                ux, uy = math.cos(a * math.pi / 90), math.sin(a * math.pi / 90); t, walk, hit = 0.0, [], None
                while t < 7 and (int(round(px + ux * t)), int(round(py + uy * t))) in round_: t += 0.5   # out of the pupil; where it touches the ring, the ring ends the way at once
                while t <= 14:
                    c = (int(round(px + ux * t)), int(round(py + uy * t)))
                    if dark(*c) or not inside(*c): hit = t; break
                    walk.append((t, c)); t += 0.5
                hits.append(hit); walks.append(walk)
            for a in range(180):
                near = sorted(h for h in (hits[(a + k) % 180] for k in range(-10, 11)) if h is not None)
                if not near: continue
                mid = near[len(near) // 2]; reach = hits[a] if hits[a] is not None and hits[a] <= mid + 1.5 else mid
                ball |= {c for t, c in walks[a] if t < reach - 0.2}
        if kind == 'small':
            # the small eye at the edge of his head: everything its outline closes in and that touches the pupil, the part under the pupil too
            for limit in (105, 170):                                                              # a faded stretch of outline still counts as outline
                for piece in pieces(closed_in(px, py, 11, limit) - blob):
                    if piece & near: ball |= piece
                if ball: break
        ball -= blob
        if not 8 <= len(ball) <= (260 if kind == 'large' else 110): continue                      # not an eye after all: leave the picture alone
        whole = ball | body; ex, ey = sum(c[0] for c in whole) / len(whole), sum(c[1] for c in whole) / len(whole)
        r = max(1.0, max(math.hypot(c[0] - ex, c[1] - ey) for c in ball)); low = max(c[1] for c in ball)
        colors = {c: P[c] for c in body}
        dx, dy = (look or {}).get(kind, (0, 0))
        moved = {(c[0] + dx, c[1] + dy): v for c, v in colors.items() if (c[0] + dx, c[1] + dy) in whole}   # the rim of the eye hides what goes past it
        left = body - set(moved)
        # a pixel he no longer covers stays dark where it is also the line between the eye and his head
        edge = {c for c in left if any((not inside(c[0] + i, c[1] + j)) or ((c[0] + i, c[1] + j) not in whole and not dark(c[0] + i, c[1] + j)) for i, j in N4)}
        paint((ball | left) - set(moved) - edge, kind, ex, ey, r, low)
        for c in edge: O[c] = (20, 12, 24, 255)
        for c, v in moved.items(): O[c] = v
        shine(set(moved), moved)
        found.append({'kind': kind, 'x': round(px, 1), 'y': round(py, 1), 'size': len(ball), 'open': True, 'whole': whole, 'pupil': colors, 'ex': ex, 'ey': ey, 'r': r, 'low': low,
                      'ring': {n for n in {(c[0] + i, c[1] + j) for c in whole for i, j in N8} - whole if dark(*n)}})
    kinds = {e['kind'] for e in found}
    if usual and 'large' not in kinds:
        # The large eye shows no reflection: it is shut or half shut. Where is it? Lay the ring of his standing picture over this one and shift it
        # until the most of it lies on dark pixels. Half shut: a dark row, the lid, runs across the eye, and what lies under it is eyeball.
        ref = {e['kind']: e for e in usual}; e = ref['large']
        fit, sx, sy = max((sum(dark(c[0] + i, c[1] + j) for c in e['ring']), i, j) for i in range(-5, 6) for j in range(-5, 6))
        part = set()
        if half and fit >= 0.4 * len(e['ring']):
            here = {(c[0] + sx, c[1] + sy) for c in e['whole']}; rows = {}
            for c in here: rows.setdefault(c[1], []).append(c[0])
            lids = [y for y, xs in rows.items() if len(xs) >= 8 and sum(dark(x, y) for x in xs) >= 0.75 * len(xs)]
            if lids: part = {c for c in here if c[1] > max(lids) and not dark(*c)}
        if len(part) >= 6:
            paint(part, 'large', e['ex'] + sx, e['ey'] + sy, e['r'], e['low'] + sy)
            under = {(c[0] + sx, c[1] + sy): v for c, v in e['pupil'].items() if c[1] + sy > max(lids)}
            if sum(dark(*c) for c in under) < 3:                                                  # no pupil drawn under the lid: his own, as far as it shows
                for c, v in under.items():
                    if c in part: O[c] = v
            found.append({'kind': 'large', 'x': e['x'] + sx, 'y': e['y'] + sy, 'size': len(part), 'open': False})
            if 'small' not in kinds and 'small' in ref:
                # the small eye under its lid: what the outline closes in right below a dark, level line
                s = ref['small']; got = set()
                for piece in pieces(closed_in(s['x'] + sx, s['y'] + sy + 3, 9, 170)):
                    cols = sorted({c[0] for c in piece}); tops = {x: min(c[1] for c in piece if c[0] == x) for x in cols}
                    if len(piece) < 5 or len(cols) < 3: continue
                    mid = cols[len(cols) // 6: len(cols) - len(cols) // 6] or cols
                    if max(tops[x] for x in mid) - min(tops[x] for x in mid) <= 1 and sum(tone(x, tops[x] - 1) < 170 for x in mid) >= 0.8 * len(mid): got |= piece
                if got:
                    paint(got, 'small', 0, 0, 1, max(c[1] for c in got))
                    found.append({'kind': 'small', 'x': s['x'] + sx, 'y': s['y'] + sy, 'size': len(got), 'open': False})
        # the reflections left on the lids go, so nothing white flickers where the eyeball was
        for spot in loose:
            around = [P[n] for n in {(c[0] + i, c[1] + j) for c in spot for i, j in N8} - set(spot) if inside(*n) and not white(*n) and not dark(*n)]
            if around and any(math.hypot(spot[0][0] - u['x'], spot[0][1] - u['y']) < 14 for u in usual):
                fill = max(set(around), key=around.count)
                for c in spot: O[c] = fill
    if report is not None: report.append(found)
    return out

def said(found): return ' '.join(f"{e['kind']}{'' if e['open'] else '(half)'}@{e['x']:.0f},{e['y']:.0f}:{e['size']}" for e in found) or 'shut'

if __name__ == '__main__':
    from PIL import ImageDraw
    k, box = 6, (28, 20, 106, 62); w, h = box[2] - box[0], box[3] - box[1]; files = sys.argv[2:]; cols = 4
    first = []; white_eyes(Image.open(files[0]).convert('RGBA'), first)
    sheet = Image.new('RGB', (w * k * cols, (h * k + 14) * -(-len(files) // cols)), (200, 222, 170)); d = ImageDraw.Draw(sheet)
    for n, f in enumerate(files):
        name, _, want = f.partition('@'); rep = []
        im = white_eyes(Image.open(name).convert('RGBA'), rep, first[0], look_at(want) if want and want != 'shut' else None, want != 'shut'); big = im.crop(box).resize((w * k, h * k), Image.NEAREST)
        x, y = (n % cols) * w * k, (n // cols) * (h * k + 14); sheet.paste(big, (x, y + 14), big); label = '/'.join(name.replace('\\', '/').split('/')[-2:]) + (' ' + want if want else '')
        d.text((x + 3, y + 1), label + '  ' + said(rep[0]), fill=(40, 20, 50)); print(label, said(rep[0]))
    sheet.save(sys.argv[1])
