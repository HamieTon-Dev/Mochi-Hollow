"""The Angel, Fairy and Elemental egg (owner's design, 2026-12-21), 32 moving frames each: wings flap, sparkles twinkle, the ring of the four elements turns.
  py tools/make_family_eggs.py [--preview file.png]     Reads work/raw/eggs_family, writes eggs/family/<name>_8x4_128px.png."""
import math, pathlib, sys
from PIL import Image,ImageDraw,ImageFilter
GAME = pathlib.Path(__file__).resolve().parent.parent; D = str(GAME.parent / 'work/raw/eggs_family') + '/'; N = 32
op=lambda n:Image.open(D+n+'.png').convert('RGBA')
elem=op('elem')
def eggmask(box):
    m=elem.split()[3].point(lambda a:255 if a>100 else 0).crop(elem.getbbox()).resize((box[2]-box[0],box[3]-box[1]),0);o=Image.new('L',(128,128));o.paste(m,box[:2]);return o
def split(im,box,top):
    """body, left wing, right wing, and what floats above y=top"""
    m=eggmask(box).load();a=im.load();P=[Image.new('RGBA',im.size) for _ in range(4)]
    for y in range(128):
        for x in range(128):
            if a[x,y][3]<20:continue
            k=3 if y<top(x) else 0 if m[x,y] else (1 if x<63 else 2)
            P[k].putpixel((x,y),a[x,y])
    return P
def squeeze(wing,left,edge,s,dy):
    """wing folded to s of its width, hinged at x=edge"""
    b=wing.getbbox()
    if left:c=wing.crop((b[0],0,edge,128));w=max(2,round(c.width*s));c=c.resize((w,128),0);x=edge-w
    else:c=wing.crop((edge,0,b[2],128));c=c.resize((max(2,round(c.width*s)),128),0);x=edge
    o=Image.new('RGBA',(128,128));o.paste(c,(x,dy),c);return o
def spark(d,x,y,k,c=(255,204,84)):
    if k<=.12:return
    r=1 if k<.3 else 2 if k<.55 else 3 if k<.85 else 4;x=round(x);y=round(y)
    w=(255,255,250,255);c=(*c,255)
    for i in range(1,r+1):
        for dx,dy in((i,0),(-i,0),(0,i),(0,-i)):d.point((x+dx,y+dy),fill=c)
    d.point((x,y),fill=w)
    if r>1:
        for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):d.point((x+dx,y+dy),fill=w)
def angel(f):
    im=op('angel');B,L,R,H=AP;p=f/N*math.tau;o=Image.new('RGBA',(128,128));s=.86+.14*math.cos(p*2);dy=round(1.2*math.sin(p*2))
    o.alpha_composite(squeeze(L,True,40,s,dy));o.alpha_composite(squeeze(R,False,86,s,dy));o.alpha_composite(B)
    h=Image.new('RGBA',(128,128));h.paste(H,(0,round(1.4*math.sin(p))));o.alpha_composite(h);d=ImageDraw.Draw(o)
    for i,(x,y) in enumerate([(14,24),(112,20),(8,92),(118,98)]):spark(d,x,y,max(0,math.sin(p*2+i*1.9)),(255,214,120))
    return o
def fairy(f):
    B,L,R,H=FP;p=f/N*math.tau;o=Image.new('RGBA',(128,128));s=.86+.14*math.cos(p*4)
    o.alpha_composite(squeeze(L,True,44,s,0));o.alpha_composite(squeeze(R,False,84,s,0));o.alpha_composite(B);o.alpha_composite(H);d=ImageDraw.Draw(o)
    for i,(x,y) in enumerate([(12,10),(64,6),(116,8),(6,66),(122,68),(16,106),(112,108),(38,8),(92,10)]):spark(d,x+1.5*math.sin(p+i),y-2*((f/N*2+i*.37)%1),max(0,math.sin(p*2+i*2.3)))
    return o
orb=op('orbs');OB=[]
def cutorbs():
    a=orb.split()[3];cols=[any(a.getpixel((x,y))>60 for y in range(32)) for x in range(128)];x=0
    while x<128:
        if cols[x]:
            s=x
            while x<128 and cols[x]:x+=1
            c=orb.crop((s,0,x,32));c=c.crop(c.getbbox());OB.append(c)
        x+=1
cutorbs()
def elemental(f):
    p=f/N*math.tau;back=Image.new('RGBA',(128,128));front=back.copy();cx,cy,rx,ry,t=64,72,53,14,-.16
    at=lambda a:(cx+rx*math.cos(a)*math.cos(t)-ry*math.sin(a)*math.sin(t),cy+rx*math.cos(a)*math.sin(t)+ry*math.sin(a)*math.cos(t))
    db,df=ImageDraw.Draw(back),ImageDraw.Draw(front)
    for i in range(720):
        a=i/720*math.tau;x,y=at(a);d=df if math.sin(a)>0 else db;g=((a-p)*4/math.tau)%1;c=(255,232,150) if g>.55 else (226,178,92)
        d.point((round(x),round(y)),fill=(*c,255));d.point((round(x),round(y)+1),fill=(150,100,74,255) if math.sin(a)>0 else (170,130,110,255))
    items=sorted(((math.sin(p+k*math.pi/2),k) for k in range(4)))
    for z,k in items:
        x,y=at(p+k*math.pi/2);o=OB[k];s=1 if z>-.35 else .8;o=o if s==1 else o.resize((round(o.width*s),round(o.height*s)),0)
        (front if z>0 else back).alpha_composite(o,(max(0,min(128-o.width,round(x-o.width/2))),round(y-o.height/2)))
    e=elem.copy();gl=Image.new('RGBA',(128,128));k=.5+.5*math.sin(p*2);gd=ImageDraw.Draw(gl)
    for r,al in((16,28),(10,40),(5,60)):gd.ellipse((64-r,62-r,64+r,62+r),fill=(255,250,255,round(al*k)))
    e.alpha_composite(gl);back.alpha_composite(e);back.alpha_composite(front);d=ImageDraw.Draw(back)
    for i,(x,y) in enumerate([(14,28),(114,30),(20,112),(110,112)]):spark(d,x,y,max(0,math.sin(p*2+i*1.7)),(176,140,240))
    return back
AP=split(op('angel'),(28,25,98,117),lambda x:24)
FP=split(op('fairy'),(29,32,100,118),lambda x:0)
# the flower crown belongs to the body, not to the wings
im=op('fairy').load()
for y in range(14,50):
    for x in range(30,98):
        c=im[x,y]
        if c[3]>20 and 28<x<98 and ((x-64)/33)**2+((y-34)/17)**2<1:
            FP[0].putpixel((x,y),c);FP[1].putpixel((x,y),(0,0,0,0));FP[2].putpixel((x,y),(0,0,0,0))
def bake():
    out = GAME / 'public/assets/mochi_hollow/eggs/family'; out.mkdir(exist_ok=True); W = Image.new('RGB', (8 * 160, 3 * 160), (170, 200, 140))
    for r, (name, fn, up) in enumerate((('angel', angel, 3), ('fairy', fairy, 3), ('elemental', elemental, 0))):
        s = Image.new('RGBA', (1024, 512))
        for f in range(N):
            c = Image.new('RGBA', (128, 128)); c.paste(fn(f), (0, -up)); s.paste(c, (f % 8 * 128, f // 8 * 128))
            if f % 4 == 0: t = c.resize((160, 160), 0); W.paste(t, (f // 4 * 160, r * 160), t)
        s.quantize(224, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(out / f'{name}_8x4_128px.png', optimize=True); print(name, s.getbbox(), (out / f'{name}_8x4_128px.png').stat().st_size)
    if '--preview' in sys.argv: W.save(sys.argv[-1])
if __name__ == '__main__': bake()
