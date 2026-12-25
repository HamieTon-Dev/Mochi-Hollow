import sys,os,colorsys
from collections import deque
from PIL import Image
RAMP=[(0,(72,40,24)),(.35,(132,82,48)),(.55,(176,118,70)),(.75,(210,154,102)),(.88,(230,188,140)),(1,(248,226,194))]
def ramp(l):
    for (a,c),(b,d) in zip(RAMP,RAMP[1:]):
        if l<=b:t=(l-a)/(b-a);return tuple(round(c[i]+(d[i]-c[i])*t) for i in range(3))
    return RAMP[-1][1]
def yellow(p,lo=18,hi=64,smin=.22):
    r,g,b,a=p
    if a<60:return False
    h,s,v=colorsys.rgb_to_hsv(r/255,g/255,b/255)
    return lo<h*360<hi and s>=smin and v>.42
def cell(im,keep,**k):
    """recolours the yellow parts of one 128 px frame; keep(cx,cy,x0,y0,x1,y1,n) True leaves a part alone"""
    w,h=im.size;px=im.load();seen=set();info=[]
    for y in range(h):
        for x in range(w):
            if (x,y) in seen or not yellow(px[x,y],**k):continue
            q=deque([(x,y)]);seen.add((x,y));c=[]
            while q:
                a,b=q.popleft();c.append((a,b))
                for m,n in((a+1,b),(a-1,b),(a,b+1),(a,b-1)):
                    if 0<=m<w and 0<=n<h and (m,n) not in seen and yellow(px[m,n],**k):seen.add((m,n));q.append((m,n))
            xs=[a for a,_ in c];ys=[b for _,b in c];i=(sum(xs)/len(c),sum(ys)/len(c),min(xs),min(ys),max(xs),max(ys),len(c));kept=bool(keep and keep(*i));info.append((*[round(v) for v in i],kept))
            if kept:continue
            for a,b in c:
                r,g,bb,al=px[a,b];l=(.299*r+.587*g+.114*bb)/255;px[a,b]=(*ramp(l),al)
    return info

# Owner, 2026-12-21: Sunnypup, Seraphpup and Sunnypix looked too much like a character of another company, so they are Labrador brown. Only these three; the other puppies stay as they are.
# Start from the pictures before that date (git show 0a7e7457:...). No new yellow puppies.
P = 'public/assets/mochi_hollow/pets/'
halo = lambda cx, cy, x0, y0, x1, y1, n: cy < 36 and y1 - y0 < 18 and n < 260
side = lambda tail: lambda cx, cy, x0, y0, x1, y1, n: n < 1100 and (cx < 44 or cx > 84) and cy < 80 and (cx < 60 or cy < tail)
JOBS = {'sprout_meadow/seraphpup': halo, 'sprout_meadow/sunnypix': side(74), 'tide_lagoon/sunnypup': side(74)}
def mend(old, new, name):
    """In some frames a wing touches the body or the tail: outside the round body the wing keeps its colour and the tail turns brown."""
    if 'seraph' in name: return
    a, b = old.load(), new.load()
    for y in range(128):
        for x in range(128):
            if not yellow(a[x, y]): continue
            r, g, bb, al = a[x, y]; h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, bb / 255); out = ((x - 63) / 41) ** 2 + ((y - 72) / 33) ** 2 > 1
            if 'sunnypix' in name and out and y < 64: b[x, y] = a[x, y]
            if 'sunnypup' in name and out and y > 44 and s < .5 and x < 40: b[x, y] = a[x, y]
            if 'sunnypup' in name and x > 90 and y > 62 and s >= .5: b[x, y] = (*ramp((.299 * r + .587 * g + .114 * bb) / 255), al)
if __name__ == '__main__':
    import glob
    for name, keep in JOBS.items():
        for f in glob.glob(P + name + '/*.png'):
            sheet = Image.open(f).convert('RGBA')
            for y in range(0, sheet.height, 128):
                for x in range(0, sheet.width, 128):
                    c = sheet.crop((x, y, x + 128, y + 128)); o = c.copy(); got = cell(c, keep); mend(o, c, name); sheet.paste(c, (x, y))
                    if '-v' in sys.argv: print(name, x // 128, y // 128, [t for t in got if t[6] > 25])
            sheet.save(f, optimize=True)
