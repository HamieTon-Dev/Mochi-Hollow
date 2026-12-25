# Finishes a still for the App Store: exact size, no transparency (Apple refuses an alpha channel), saved as PNG. Also makes a small look with Apple's safe area drawn in.
# usage: py -I finish.py <in.png> <out.png> <width> <height> <safe x> <safe y> <safe w> <safe h> [look.jpg]
import sys
from PIL import Image, ImageDraw
src, out, w, h, sx, sy, sw, sh = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:9])
im = Image.open(src); mode0 = im.mode
if im.size != (w, h): raise SystemExit('size is %s, wanted %s' % (im.size, (w, h)))
if im.mode != 'RGB':
    if 'A' in im.getbands() and im.getchannel('A').getextrema()[0] < 255: raise SystemExit('the picture has see-through places')
    im = im.convert('RGB')
im.save(out, 'PNG', optimize=True)
chk = Image.open(out); print(out.replace('\\', '/').split('/')[-1], chk.size, chk.mode, 'was', mode0, '%.1f MB' % (__import__('os').path.getsize(out) / 1048576))
if len(sys.argv) > 9:
    k = 1280 / w; look = im.resize((1280, round(h * k)), Image.LANCZOS); d = ImageDraw.Draw(look)
    d.rectangle((sx * k, sy * k, (sx + sw) * k, (sy + sh) * k), outline=(255, 255, 255), width=2); look.save(sys.argv[9], quality=88)
