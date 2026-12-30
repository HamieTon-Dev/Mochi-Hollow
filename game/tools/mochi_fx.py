"""Special-version Mochi: recolour a drawn Mochi and paint an animated texture on it. No PixelLab generations.
paint(frames, blink, look, tier, seed) -> 16 RGBA cells: 12 looping idle cells, then 4 eyes-closed cells for naps.
Each rarity has its own texture, plainer for common tiers and more spectacular for rare ones. Everything loops exactly."""
import colorsys, math
import numpy as np
from PIL import Image

N, LOOP, NAPS = 128, 12, 4
Y, X = np.mgrid[0:N, 0:N].astype(float)
TAU = 2 * math.pi
PLUM = np.array([62, 50, 66.])
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
mix = lambda a, b, t: a + (b - a) * (t[..., None] if isinstance(t, np.ndarray) else t)
clamp = lambda v, a=0., b=1.: np.clip(v, a, b)


def shift(m, dx, dy):
    r = np.zeros_like(m)
    r[max(0, dy):N + min(0, dy), max(0, dx):N + min(0, dx)] = m[max(0, -dy):N + min(0, -dy), max(0, -dx):N + min(0, -dx)]
    return r
def grow(m, n=1):
    for _ in range(n): m = m | shift(m, 1, 0) | shift(m, -1, 0) | shift(m, 0, 1) | shift(m, 0, -1)
    return m


def noise(seed, size, dx=0., dy=0.):
    """Smooth value noise that repeats every 128 px, so any whole-sheet drift loops."""
    n = N // size; g = np.random.default_rng(seed).random((n, n))
    x, y = ((X + dx) / size) % n, ((Y + dy) / size) % n
    x0, y0 = x.astype(int), y.astype(int); fx, fy = x - x0, y - y0
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy); x1, y1 = (x0 + 1) % n, (y0 + 1) % n; x0 %= n; y0 %= n
    return (g[y0, x0] * (1 - fx) + g[y0, x1] * fx) * (1 - fy) + (g[y1, x0] * (1 - fx) + g[y1, x1] * fx) * fy


def parts(a):
    """Solid shape, dark line work, and the eyes (dark islands that never touch the outside), from one frame."""
    on = a[..., 3] > 127; L = a[..., :3] @ [.3, .59, .11]; dark = on & (L < 74)
    edge = grow(~on) & on; seen = np.zeros((N, N), bool); eyes = np.zeros((N, N), bool)
    for y, x in zip(*np.nonzero(dark)):
        if seen[y, x]: continue
        st, comp = [(y, x)], []; seen[y, x] = True
        while st:
            v, u = st.pop(); comp.append((v, u))
            for q, p in ((v + 1, u), (v - 1, u), (v, u + 1), (v, u - 1)):
                if 0 <= q < N and 0 <= p < N and dark[q, p] and not seen[q, p]: seen[q, p] = True; st.append((q, p))
        c = np.array(comp); y0, x0 = c.min(0); y1, x1 = c.max(0)
        if len(c) >= 10 and y1 - y0 < 20 and x1 - x0 < 20 and not edge[c[:, 0], c[:, 1]].any():
            m = np.zeros((N, N), bool); m[c[:, 0], c[:, 1]] = True; acc = np.logical_or.accumulate
            eyes |= m | (acc(m, 0) & acc(m[::-1], 0)[::-1] & acc(m, 1) & acc(m[:, ::-1], 1)[:, ::-1] & (L > 200))   # the eye and the highlight inside it
    return on, L, dark, eyes & on


def hue_of(a):
    c = a[..., :3] / 255; hi, lo = c.max(-1), c.min(-1); d = hi - lo + 1e-6; r, g, b = c[..., 0], c[..., 1], c[..., 2]
    h = np.where(hi == r, ((g - b) / d) % 6, np.where(hi == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    return h, (hi - lo) / (hi + 1e-6)


def recolour(a, look, key):
    """Main colour for the body's own hue, second colour for everything else, keeping light and shade."""
    on, L, dark, eyes = parts(a); h, s = hue_of(a)
    body = on & (s > .2) & (np.abs((h - key + .5) % 1 - .5) < .105)
    out = a[..., :3].astype(float).copy()
    for m, c in ((body, rgb(look[0])), (~body, rgb(look[1]))):
        sel = m & on & ~eyes
        if not sel.any(): continue
        mid = np.median(L[sel & ~dark]) if (sel & ~dark).any() else 150
        t = L / mid; shade = mix(PLUM * .9, c, clamp((t - .18) / .82)); lite = mix(c, np.full(3, 255.), clamp((L - mid) / (262 - mid)) * .75)
        out[sel] = np.where((t <= 1)[..., None], shade, lite)[sel]
    return out, on, L, dark, eyes


def star(img, al, x, y, c, r, power=1.):
    for d in range(-r, r + 1):
        for px, py in ((x + d, y), (x, y + d)):
            if 0 <= px < N and 0 <= py < N:
                k = power * (1 - abs(d) / (r + 1)); img[py, px] = img[py, px] * (1 - k) + c * k; al[py, px] = max(al[py, px], 255 * min(1, k * 1.3))


def paint_cell(a, p, look, tier, seed, key, face, zone):
    c, on, L, dark, eyes = recolour(a, look, key); al = np.where(on, 255., 0.)
    A, B, C = (rgb(x) for x in (look + look[:1])[:3]) if len(look) == 2 else (rgb(x) for x in look[:3])
    skin = on & ~dark & ~eyes; ring = grow(on) & ~on; rng = np.random.default_rng(seed)
    soft = 1 - .72 * face; w = TAU * p; white = np.full(3, 255.)
    put = lambda m, col, k: c.__setitem__(m, (c * (1 - (k * np.ones((N, N)))[..., None]) + col * (k * np.ones((N, N)))[..., None])[m])
    ys, xs = np.nonzero(on); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    shade = clamp(L / (np.median(L[skin]) if skin.any() else 150), .25, 1.35)[..., None]
    dither = ((X + Y) % 2) * .5 - .25
    rim = [(int((x0 + x1) / 2 + math.cos(q) * (x1 - x0) * .56), int((y0 + y1) / 2 + math.sin(q) * (y1 - y0) * .54)) for q in rng.random(14) * TAU]
    def twinkles(n, col, r=2):
        for i, (x, y) in enumerate(rim[:n]):
            k = max(0., math.sin(TAU * (p + i / n)));
            if k > .25: star(c, al, x, y, col, r if k > .7 else max(1, r - 1), k)
    def sweep(width, power, col=white, at=p):
        d = (X + Y * .55 - (x0 + y0 * .55)) / ((x1 - x0) + (y1 - y0) * .55); g = np.exp(-((d - (at * 1.7 - .35)) / width) ** 2)
        put(skin, col, g * power * soft)
    def glow(col, n, power):
        m = on
        for i in range(n):
            g = grow(m) & ~m; c[g & ~on] = col; al[g & ~on] = np.maximum(al[g & ~on], 255 * power * (1 - i / (n + .5))); m = grow(m)

    if tier == 1:      # Uncommon: two-colour dip that laps gently up the body
        t = (Y - y0) / (y1 - y0) + .05 * np.sin(X / 9 + w) + dither * .12; put(skin, C * shade, clamp((t - .5) * 3) * .8 * soft)
    elif tier == 2:    # Rare: pearly shine sweeping across
        sweep(.10, .75); twinkles(2, white)
    elif tier == 3:    # Epic: blossoms drifting over the coat
        gx, gy = (X + Y * .0 + 22 * 1 * p) % 22 - 11, (Y + 22 * p) % 22 - 11; row = ((Y + 22 * p) // 22) % 2
        gx = np.where(row > 0, (X + 11 + 22 * p) % 22 - 11, gx); r = np.hypot(gx, gy); q = np.arctan2(gy, gx)
        put(skin & (r < 4.2 + 2 * np.cos(5 * q)), mix(C, white, .25), .85 * soft); put(skin & (r < 1.8), rgb('#ffe9a0'), soft); twinkles(3, mix(C, white, .5))
    elif tier == 4:    # Legendary: polished metal with two travelling gleams
        band = .5 + .5 * np.sin((Y * .16 + X * .05) + w); put(skin, mix(C * .72, mix(C, white, .55), band), .42 * soft)
        sweep(.055, .95); sweep(.03, .8, at=(p + .16) % 1); twinkles(5, rgb('#fff3b8'), 3)
    elif tier == 5:    # Glitched: slipping slices and colour ghosts
        put(skin, C, .30 * (noise(seed, 16, 128 * p) > .58) * soft); put(skin & (Y % 4 < 1), PLUM, .22)
        src, sa = c.copy(), al.copy(); beat = int(round(p * LOOP))
        if beat % 6 in (2, 3):
            for k in range(3):
                q = np.random.default_rng(seed + beat * 7 + k); t = int(q.integers(y0, y1 - 8)); hh = int(q.integers(5, 13)); dx = int(q.integers(4, 10)) * (1 if k % 2 else -1)
                c[t:t + hh] = np.roll(src[t:t + hh], dx, 1); al[t:t + hh] = np.roll(sa[t:t + hh], dx, 1)
        s = al > 0; g = 3 if beat % 6 in (2, 3) else 2
        for dx, col in ((-g, rgb('#38f0ff')), (g, rgb('#ff4fd0'))): e = shift(s, dx, 0) & ~s; c[e] = col; al[e] = 215
    elif tier == 6:    # Forged: cooled rock with molten cracks
        hot = np.clip(C * .45 + np.array([150, 130, 80.]), 0, 255); put(skin, mix(rgb('#4a3540'), A, .3) * shade, .55 * soft); v = np.abs(noise(seed, 16) + .5 * noise(seed + 1, 8) - .75); heat = .6 + .4 * np.sin(noise(seed + 2, 32) * TAU * 2 - w)
        put(skin & (v < .085), mix(C, hot, heat), .95 * soft); put(skin & (v >= .085) & (v < .14), mix(C, PLUM, .25), .55 * soft * heat)
        glow(mix(C, hot, .3), 2, .55 + .2 * math.sin(w))
        for i in range(9):
            q = (p + i / 9) % 1; x = int(x0 + rng.random() * (x1 - x0) + 4 * math.sin(TAU * q + i)); star(c, al, x, int(y1 - 12 - q * (y1 - y0 + 8)), mix(hot, C, q), 1, 1 - q * .6)
    elif tier == 7:    # Voltaic: charge racing round the edge, bolts over the body
        glow(mix(C, white, .35), 2, .65 + .3 * math.sin(2 * w)); ang = np.arctan2(Y - (y0 + y1) / 2, X - (x0 + x1) / 2); run = clamp(np.cos(ang - w) * 3 - 1.7) + clamp(np.cos(ang - w + math.pi) * 3 - 1.7)
        e = grow(grow(ring) & on) & skin; put(e, white, clamp(run))
        for k in range(3):
            q = np.random.default_rng(seed + k * 31 + int(round(p * LOOP)) // 2); x, y = float(q.integers(x0 + 8, x1 - 8)), float(y0 + 6)
            while y < y1 - 6:
                nx, ny = x + q.uniform(-11, 11), y + q.uniform(6, 11)
                for t in np.linspace(0, 1, 14):
                    u, v = int(x + (nx - x) * t), int(y + (ny - y) * t)
                    if 0 <= u < N and 0 <= v < N and on[v, u] and not eyes[v, u]:
                        z = .95 * soft[v, u]; c[v, u] = c[v, u] * (1 - z) + 255 * z
                        for uu in (u - 1, u + 1):
                            if 0 <= uu < N and skin[v, uu]: c[v, uu] = c[v, uu] * (1 - .6 * z) + C * .6 * z
                x, y = nx, ny
        twinkles(4, mix(C, white, .6), 3)
    elif tier == 8:    # Celestial: drifting nebula, twinkling stars, orbiting moon
        n = noise(seed, 32, 128 * p) * .65 + noise(seed + 1, 16, -128 * p) * .35; neb = mix(rgb('#1d1c4a'), A, clamp((n - .32) * 2.6)); neb = mix(neb, C, clamp((n - .58) * 4))
        put(skin, neb * (shade * .55 + .5), .82 * soft)
        for i in range(34):
            x, y = int(rng.integers(x0, x1)), int(rng.integers(y0, y1)); k = .35 + .65 * max(0, math.sin(w + i * 2.4))
            if skin[y, x]: star(c, al, x, y, rgb('#fff6d0') if i % 3 else white, 2 if i % 8 == 0 else 0, k * soft[y, x])
        glow(mix(A, white, .3), 2, .5); ox, oy = int((x0 + x1) / 2 + math.cos(w) * (x1 - x0) * .56), int((y0 + y1) / 2 + math.sin(w) * 16)
        if math.sin(w) > -.2 or not on[np.clip(oy, 0, 127), np.clip(ox, 0, 127)]:
            m = np.hypot(X - ox, Y - oy) < 4.2; c[m] = rgb('#ffe9a0'); al[m] = 255; m = np.hypot(X - ox - 1.4, Y - oy - 1.4) < 2.2; c[m] = rgb('#e0a94a')
    elif tier == 9:    # Abyssal: near-black coat, breathing inner light, rising shadow
        pulse = .55 + .45 * math.sin(w); put(skin, rgb('#1b1530') * shade, .74 * soft); spots = noise(seed, 8) * noise(seed + 3, 16)
        put(skin & (spots > .46), mix(C, white, .25), (.35 + .6 * (0.5 + .5 * np.sin(w + noise(seed + 4, 32) * 9))) * soft)
        put(grow(grow(ring, 2)) & skin, C, .45 + .4 * pulse); glow(C, 3, .35 + .4 * pulse)
        sm = noise(seed + 5, 16, 0, 128 * p) * .6 + noise(seed + 6, 8, 0, 128 * p) * .4; m = grow(on, 9) & ~grow(on, 3) & (Y < y0 + (y1 - y0) * .75) & (sm > .56); c[m] = mix(rgb('#2a1c48'), C, .25); al[m] = np.clip((sm[m] - .56) * 1500, 60, 190)
        twinkles(4, mix(C, white, .4))
    elif tier == 10:   # Encrypted: hologram with falling code
        tone = mix(rgb('#07303a'), A, clamp(L / 255)[...]); put(skin, tone, .8 * soft); put(skin & (Y.astype(int) % 3 == 0), rgb('#04181f'), .34)
        col, row = (X // 6).astype(int), (Y // 8).astype(int); bits = np.random.default_rng(seed).random((16, 22, 8, 6)) < .52; spd = 1 + np.random.default_rng(seed + 1).integers(0, 2, 22); off = np.random.default_rng(seed + 2).random(22)
        g = bits[row % 16, col % 22, (Y % 8).astype(int), (X % 6).astype(int)] & (Y % 8 < 7) & (X % 6 < 5); head = (Y / 128 - p * spd[col % 22] - off[col % 22]) % 1; trail = clamp((head - .45) / .55) ** 1.6
        put(skin & g, mix(C, white, .35), trail * .95 * soft); d = np.abs((Y - (y0 + (p * 1.2 % 1.2) * (y1 - y0)))); put(skin, white, np.exp(-(d / 3) ** 2) * .6)
        glow(C, 2, .6 + .25 * math.sin(w))
        for i in range(8):
            x, y = rim[i]; y = int((y - 26 * p * 1.0 - i * 5) % 110) + 8
            if 2 < x < 124 and not on[y, x] and (int(p * LOOP) + i) % 3: c[y:y + 3, x:x + 2] = mix(C, white, .3); al[y:y + 3, x:x + 2] = 220
    elif tier == 11:   # Glitched Encrypted: living prism, stars, halo and slips
        h = ((X * .55 + Y * .8) / 128 + noise(seed, 32, 128 * p) * .45 - p) % 1; k = h[..., None] * 6 + np.array([0, 4, 2]); hue = clamp(np.abs(k % 6 - 3) - 1) * 255
        hue = mix(mix(hue, white, .34), A, .22); put(skin, hue * clamp(shade, .45, 1.15), .80 * soft); sweep(.05, .9); sweep(.03, .7, at=(p + .5) % 1)
        for i in range(22):
            x, y = int(rng.integers(x0, x1)), int(rng.integers(y0, y1)); z = max(0, math.sin(w + i * 2.4))
            if skin[y, x]: star(c, al, x, y, white, 2 if i % 4 == 0 else 1, z * soft[y, x])
        m = on
        for i in range(4):
            g = grow(m) & ~m; c[g] = mix(hue, white, .15)[g]; al[g] = 255 * (.95 - .2 * i); m = grow(m)
        beat = int(round(p * LOOP))
        if beat in (4, 5, 10):
            src, sa = c.copy(), al.copy()
            for j in range(2): q = np.random.default_rng(seed + beat + j); t = int(q.integers(y0, y1 - 8)); dx = (6, -6)[j]; c[t:t + 7] = np.roll(src[t:t + 7], dx, 1); al[t:t + 7] = np.roll(sa[t:t + 7], dx, 1)
        twinkles(8, white, 4)
    keep = eyes & on if tier != 11 and tier != 5 else eyes & (al > 0) & (np.abs(c - a[..., :3]).sum(-1) >= 0) & (tier == 11)
    if tier in (5, 11) and int(round(p * LOOP)) in (2, 3, 8, 9, 4, 5, 10): keep = np.zeros_like(on)   # let the eyes slip with the slices
    c[keep] = a[..., :3][keep]
    if tier == 9: m = dark & zone; c[m] = mix(C, white, .72); m = eyes & (L > 200); c[m] = white   # eyes that glow in the dark
    return np.dstack([np.clip(c, 0, 255), np.clip(al, 0, 255)]).astype('uint8')


def paint(frames, blink, look, tier, seed):
    """frames: the drawn idle (arrays, already without skipped ones); blink: the eyes-closed frame, or None."""
    f0 = frames[0].astype(float); on, L, dark, eyes = parts(f0); h, s = hue_of(f0)
    sel = on & ~dark & (s > .2); key = (np.histogram(h[sel], 24, (0, 1), weights=s[sel])[0].argmax() + .5) / 24 if sel.any() else .1
    ys, xs = np.nonzero(eyes) if eyes.any() else np.nonzero(on)   # keep effects gentle over the face
    cy, cx = ys.mean() + 4, xs.mean(); face = np.exp(-(((X - cx) / 25) ** 2 + ((Y - cy) / 14) ** 2) ** 2)
    zone = grow(eyes, 2) & (np.abs(Y - ys.mean()) < 12)
    cell = lambda f, p: paint_cell(f.astype(float), p, list(look), tier, seed, key, face, zone)
    return [cell(frames[i * len(frames) // LOOP], i / LOOP) for i in range(LOOP)] + [cell(blink if blink is not None else frames[0], i / NAPS) for i in range(NAPS)]
