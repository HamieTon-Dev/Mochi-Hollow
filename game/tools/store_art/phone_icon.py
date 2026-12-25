"""Home screen icon from the same painting as the Play Store icon. Run in game/ after cut.py: py tools/store_art/phone_icon.py DIR
Android cuts its own shape (circle, rounded square...) out of two layers of 108 units: only the middle 72 show and the middle 66 are always safe."""
import sys, math, os
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import numpy as np
S = sys.argv[1]; L3 = Image.LANCZOS; RES = 'android/app/src/main/res'
N = 1728; U = N / 108; V = 72 * U; OFF = 18 * U          # V: visible square, OFF: its corner
paint = Image.open('art/mochi_hollow_intro.png').convert('RGB')

def background():
    y, x = np.mgrid[0:N, 0:N].astype(np.float32); cx, cy = N / 2, OFF + V * .55
    r = np.hypot(x - cx, y - cy) / (V * .78); t = np.clip(r, 0, 1)[..., None]
    a = np.array((255, 236, 214)) * (1 - t) + np.array((243, 134, 150)) * t; ang = np.arctan2(y - cy, x - cx)
    w = np.clip(np.sin(ang * 9 + .35) * V / 60 * np.maximum(r, .02) * 6, -1, 1) * .5 + .5; k = (.32 * w * np.clip(r * 1.6, 0, 1))[..., None]
    W = Image.fromarray(np.clip(a * (1 - k) + np.array((255, 240, 226)) * k, 0, 255).astype(np.uint8)).convert('RGBA')
    top = round(OFF + V * .785); h = N - top
    lawn = paint.crop((200, 1478, 741, 1672)).resize((N, round(N * 194 / 541)), L3).convert('RGBA').resize((N, h), L3)
    m = Image.new('L', (N, h), 0); ImageDraw.Draw(m).ellipse((-N * .25, 0, N * 1.25, N), fill=255); lawn.putalpha(m.filter(ImageFilter.GaussianBlur(2)))
    W.alpha_composite(lawn, (0, top))
    sh = Image.new('RGBA', (N, N)); ImageDraw.Draw(sh).ellipse((N * .37, OFF + V * .865, N * .66, OFF + V * .925), fill=(64, 92, 40, 120))
    W.alpha_composite(sh.filter(ImageFilter.GaussianBlur(18)))
    return W

def circle(m):
    """Smallest circle around the drawing (Ritter's method, polished by small steps)."""
    a = np.argwhere(np.array(m.getchannel('A')) > 40)[::7].astype(float); c = a.mean(0); step = 60.
    R = lambda c: np.hypot(*(a - c).T).max()
    while step > .5:
        best = min((c + step * np.array(d) for d in ((1, 0), (-1, 0), (0, 1), (0, -1))), key=R)
        if R(best) < R(c): c = best
        else: step /= 2
    return c[1], c[0], R(c)

def foreground():
    hero = Image.open(f'{S}/cut/hero.png').convert('RGBA'); hero = ImageEnhance.Color(hero.crop(hero.getchannel('A').getbbox())).enhance(1.12)
    x, y, r = circle(hero); k = 32.4 * U / r            # just inside the 66-unit safe circle, glow included
    hero = hero.resize((round(hero.width * k), round(hero.height * k)), L3); p = (round(N / 2 - x * k), round(N / 2 - y * k))
    W = Image.new('RGBA', (N, N)); a = Image.new('L', (N, N), 0); a.paste(hero.getchannel('A'), p)
    a = a.filter(ImageFilter.GaussianBlur(8)).point(lambda v: min(255, v * 5)).filter(ImageFilter.GaussianBlur(7))
    g = Image.new('RGBA', (N, N), (255, 250, 232, 0)); g.putalpha(a); W.alpha_composite(g); W.alpha_composite(hero, p)
    return W

bg, fg = background(), foreground(); full = bg.copy(); full.alpha_composite(fg)
seen = full.crop((round(OFF), round(OFF), round(OFF + V), round(OFF + V)))
def shaped(radius):
    m = Image.new('L', seen.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, seen.width - 1, seen.height - 1), seen.width * radius, fill=255)
    o = seen.copy(); o.putalpha(m); return o
square, round_ = shaped(.22), shaped(.5)
for d, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
    for name, im, size in (('ic_launcher_background', bg.convert('RGB'), 108), ('ic_launcher_foreground', fg, 108), ('ic_launcher', square, 48), ('ic_launcher_round', round_, 48)):
        z = round(size * k); im.resize((z, z), L3).save(f'{RES}/mipmap-{d}/{name}.png', optimize=True)
# preview: how phones show it, large and at real size
P = Image.new('RGB', (1500, 520), (58, 72, 96))
squircle = shaped(.32)
for i, o in enumerate((round_, squircle, square)):
    b = o.resize((400, 400), L3); P.paste(b, (40 + i * 490, 20), b)
    for j, z in enumerate((72, 48)): b = o.resize((z, z), L3); P.paste(b, (40 + i * 490 + j * 100, 435), b)
P.save(f'{S}/phone_icon_preview.png')
