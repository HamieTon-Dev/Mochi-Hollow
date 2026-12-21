# Takes the sign off the vending drawings and puts big light-up MOCHI MART letters on the roof (0 generations).
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
S='../work/raw/machines/hd/'; O='public/assets/mochi_hollow/world/vending/'
FONTFILE=sys.argv[1]
src=Image.open(S+'vend_cabinet.png').convert('RGBA'); a=np.array(src)
cream=a[14,125].copy(); shade=a[56,120].copy()
box=(57,19,193,54)
for y in range(box[1],box[3]+1):
    for x in range(box[0],box[2]): a[y,x]=cream
for x in range(box[0],box[2]): a[54,x]=shade; a[55,x]=shade
cab=Image.fromarray(a)
def glyph(ch,h,sx):
    f=ImageFont.truetype(FONTFILE,h*8)
    try: f.set_variation_by_axes([900 if ax['name'] in (b'Weight','Weight') else ax['default'] for ax in f.get_variation_axes()])
    except Exception: pass
    b=f.getbbox(ch); m=Image.new('L',(b[2]-b[0],b[3]-b[1]),0); ImageDraw.Draw(m).text((-b[0],-b[1]),ch,font=f,fill=255)
    k=h/m.height; m=m.resize((max(3,round(m.width*k*sx)),h),Image.LANCZOS); return m.point(lambda v:255 if v>120 else 0)
H=27; word='MOCHI MART'; sx=1.0; pad=3; gap=1; space=8
def total(sx): return sum((glyph(c,H,sx).width+2*pad+gap) if c!=' ' else space for c in word)-gap
while total(sx)>196: sx-=0.02
print('squeeze',round(sx,2),'width',total(sx))
on=Image.new('RGBA',cab.size,(0,0,0,0)); x=125.5-total(sx)/2; spans=[]
def ring(m,n):
    for _ in range(n): m=m.filter(ImageFilter.MaxFilter(3))
    return m
for c in word:
    if c==' ': x+=space; continue
    g=glyph(c,H,sx); w=g.width+2*pad; mid=x+w/2-125.5
    y=11+round(19*(mid/98)**2)            # the letters follow the curve of the roof
    full=Image.new('L',cab.size,0); full.paste(g,(round(x)+pad,y+pad))
    for img,fill,edge in ((cab,(214,150,150,255),(150,84,104,255)),(on,(255,244,196,255),(240,110,136,255))):
        dark=ring(full,3); pink=ring(full,2)
        if img is on:
            halo=ring(full,3)
        img.paste((74,48,72,255),(0,0),dark); img.paste(edge,(0,0),pink); img.paste(fill,(0,0),full)
        d=ImageDraw.Draw(img); arr=np.array(full); hi=(255,255,255,255) if img is on else (232,186,178,255)
        core=np.array(full.filter(ImageFilter.MinFilter(3)))
        for yy in range(y+pad+2,y+pad+H-1,5):
            row=np.where(core[yy]>0)[0]
            if len(row)==0: continue
            for run in np.split(row,np.where(np.diff(row)>1)[0]+1):
                n=max(1,round(len(run)/6))
                for j in range(n):
                    xx=int(run[0]+(j+0.5)*len(run)/n); d.point([(xx,yy),(xx+1,yy),(xx,yy+1),(xx+1,yy+1)] if False else [(xx,yy),(xx,yy+1)],fill=(255,196,70,255) if img is on else hi)
    spans.append([round(x),w,y,H+2*pad]); x+=w+gap
cab.save(O+'cabinet.png',optimize=True); on.crop((0,0,256,72)).save(O+'letters.png',optimize=True)
print(spans)
v=cab.copy(); v.alpha_composite(on); s=Image.new('RGBA',(512,90),(255,243,222,255)); s.alpha_composite(cab.crop((0,0,256,90)),(0,0)); s.alpha_composite(v.crop((0,0,256,90)),(256,0))
s.resize((2048,360),Image.NEAREST).save(sys.argv[2])
