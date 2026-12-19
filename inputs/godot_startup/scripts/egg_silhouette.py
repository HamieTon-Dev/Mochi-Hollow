"""Deterministic master egg silhouette (76x100, base y=114) + inpaint mask. Usage: egg_silhouette.py <outdir>"""
import sys, os, math
from PIL import Image
out = sys.argv[1]; S = 128; TOP, BOT, HW = 14, 114, 38
H = BOT - TOP
def inside(x, y):
    t = (y + 0.5 - TOP) / H
    if t < 0 or t > 1: return False
    u = (t - 0.6) / (0.6 if t < 0.6 else 0.4)
    hw = HW * math.sqrt(max(0.0, 1 - u * u)) ** 0.9
    return abs(x + 0.5 - 64) <= hw
ins = [[inside(x, y) for x in range(S)] for y in range(S)]
src = Image.new('RGBA', (S, S), (0, 0, 0, 0)); mask = Image.new('RGB', (S, S), (0, 0, 0))
sp, mp = src.load(), mask.load()
def edge(x, y, d):
    return any(not (0 <= x + dx < S and 0 <= y + dy < S and ins[y + dy][x + dx]) for dx in range(-d, d + 1) for dy in range(-d, d + 1) if abs(dx) + abs(dy) <= d)
for y in range(S):
    for x in range(S):
        if ins[y][x]:
            mp[x, y] = (255, 255, 255)
            sp[x, y] = (0x53, 0x44, 0x56, 255) if edge(x, y, 2) else (0xFF, 0xF5, 0xDF, 255)
src.save(os.path.join(out, 'egg_master_silhouette_128.png')); mask.save(os.path.join(out, 'egg_master_mask_128.png'))
print('bbox', src.getbbox())
