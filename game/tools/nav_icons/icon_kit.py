# A tiny line-icon kit: icons are drawn on a 24-unit grid with round 2-unit strokes, like the icons in the owner's pack, plus colour fills.
import math
from PIL import Image, ImageDraw

U = 32      # pixels per unit while drawing
N = 24      # units

def bez(p0, p1, p2, p3, n=30):
    out = []
    for i in range(n + 1):
        t = i / n; a = (1 - t) ** 3; b = 3 * (1 - t) ** 2 * t; c = 3 * (1 - t) * t * t; d = t ** 3
        out.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))
    return out

def arc(cx, cy, rx, ry, a0, a1, n=48):
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]

def rot(pts, deg, c=(0, 0)):
    r = math.radians(deg); co, si = math.cos(r), math.sin(r)
    return [(c[0] + (x - c[0]) * co - (y - c[1]) * si, c[1] + (x - c[0]) * si + (y - c[1]) * co) for x, y in pts]

def move(pts, dx, dy): return [(x + dx, y + dy) for x, y in pts]
def grow(pts, k, c=(0, 0)): return [(c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k) for x, y in pts]
def flip(pts): return [(-x, y) for x, y in pts]

class Icon:
    def __init__(self): self.items = []
    def fill(self, pts, layer='accent'): self.items.append(['fill', list(pts), layer]); return self
    def erase(self, pts): self.items.append(['fill', list(pts), None]); return self
    def line(self, pts, w=2.0, layer='ink', closed=False):
        pts = list(pts)
        if closed: pts = pts + [pts[0]]
        self.items.append(['line', pts, layer, w]); return self
    def dot(self, p, r, layer='ink'): self.items.append(['fill', arc(p[0], p[1], r, r, 0, 360, 32), layer]); return self
    def add(self, other): self.items += [list(i) for i in other.items]; return self
    def tf(self, f):
        for it in self.items: it[1] = f(it[1])
        return self
    def place(self, deg=0, at=(12, 12), k=1.0):
        return self.tf(lambda p: move(rot(grow(p, k), deg), at[0], at[1]))
    def render(self, size, colors, only=None):
        im = Image.new('RGBA', (N * U, N * U), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        px = lambda pts: [(x * U, y * U) for x, y in pts]
        for it in self.items:
            kind, pts, layer = it[0], it[1], it[2]
            if layer is not None and only is not None and layer not in only: continue
            col = (0, 0, 0, 0) if layer is None else colors[layer]
            if kind == 'fill': d.polygon(px(pts), fill=col)
            else:
                w = it[3] * U; q = px(pts)
                d.line(q, fill=col, width=round(w), joint='curve')
                for x, y in q: d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=col)
        return im.resize((size, size), Image.LANCZOS)

def rgba(h, a=255): return ((h >> 16) & 255, (h >> 8) & 255, h & 255, a)
