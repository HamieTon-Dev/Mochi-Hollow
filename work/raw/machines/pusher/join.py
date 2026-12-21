# Joins the five detailed pieces of the coin pusher into one 512px drawing. The right edge is the left edge mirrored. Run from game/.
from PIL import Image, ImageOps
D='../work/raw/machines/pusher/'; P={n:Image.open(D+f'hd_{n}.png').convert('RGBA') for n in ('tl','bl','top','mid','bot')}
AXIS=247; o=Image.new('RGBA',(512,512))
def put(im,x,y,box):   # box: the part of the canvas this piece may paint
    t=Image.new('RGBA',o.size); t.paste(im,(x,y)); c=t.crop(box); base=o.crop(box); base.alpha_composite(c); o.paste(base,box[:2])
put(P['tl'],16,88,(0,88,150,300)); put(P['bl'],16,256,(0,300,150,512))
left=o.crop((0,0,150,512)); o.alpha_composite(ImageOps.mirror(left),(2*AXIS-150,0))
CREAM=P['bl'].getpixel((100,130))
o.paste(CREAM,(140,362,360,412))
put(P['mid'],128,136,(140,160,384,354)); put(P['top'],128,0,(128,0,384,172)); put(P['bot'],128,256,(140,354,384,512))
o.save(D+'cabinet_joined.png'); print(CREAM,o.getbbox())
v=Image.new('RGB',(1024,1024),(120,150,110)); b=o.resize((1024,1024),0); v.paste(b,(0,0),b); v.save(D+'preview.png')
# ---- repairs and the lit sign
import sys, numpy as np
from PIL import ImageDraw, ImageFont, ImageFilter
o=Image.new('RGBA',(512,512))
put(P['tl'],16,88,(0,88,150,300)); put(P['bl'],16,256,(0,300,150,512))
left=o.crop((0,0,150,512)); o.alpha_composite(ImageOps.mirror(left),(2*AXIS-150,0))
panel=P['bl'].crop((84,112,108,152)); cr=max(set(panel.getdata()),key=list(panel.getdata()).count)
under=ImageDraw.Draw(o); under.rectangle((140,364,354,412),fill=cr); under.rectangle((140,412,354,490),fill=(205,184,220,255))
put(P['mid'],128,136,(140,160,384,354)); put(P['bot'],128,256,(140,354,366,512))
top=P['top'].copy(); cloud=top.crop((194,40,256,92)); top.paste((0,0,0,0),(0,40,34,92)); put(top,128,0,(128,0,366,172))
o.paste((0,0,0,0),(110,20,164,92)); o.alpha_composite(cloud,(322,40)) if False else None
c2=Image.new('RGBA',o.size); c2.paste(cloud,(322,40)); c2.alpha_composite(ImageOps.mirror(cloud),(2*AXIS-384,40)); keep=o.copy(); o.alpha_composite(c2.crop((0,0,512,96)),(0,0)); o.alpha_composite(keep)
flower=P['tl'].crop((16,18,100,92)) 
small=o.crop((130,114,154,144)); 
BX0,BY0,BX1,BY1=116,101,2*AXIS-116,161; WORD='MOCHI PARADISE'; H=38; WIDE=238; TOP=112; FONT=sys.argv[1]
d=ImageDraw.Draw(o); K=(48,32,48,255)
d.rounded_rectangle((BX0,BY0,BX1,BY1),9,fill=K); d.rounded_rectangle((BX0+2,BY0+2,BX1-2,BY1-2),8,fill=(222,150,58,255)); d.rounded_rectangle((BX0+2,BY0+2,BX1-2,BY1-5),8,fill=(250,196,92,255)); d.line((BX0+10,BY0+3,BX1-10,BY0+3),fill=(255,232,164,255))
d.rounded_rectangle((BX0+7,BY0+7,BX1-7,BY1-7),5,fill=K); d.rounded_rectangle((BX0+9,BY0+9,BX1-9,BY1-9),4,fill=(38,27,44,255))
def glyph(ch,sx):
    f=ImageFont.truetype(FONT,H*10); b=f.getbbox(ch); m=Image.new('L',(b[2]-b[0],b[3]-b[1]),0); ImageDraw.Draw(m).text((-b[0],-b[1]),ch,font=f,fill=255)
    cap=f.getbbox('H'); k=H/(cap[3]-cap[1]); return m.resize((max(4,round(m.width*k*sx)),H),Image.LANCZOS).point(lambda v:255 if v>115 else 0)
GAP,SPACE=3,9; total=lambda sx:sum(glyph(c,sx).width+GAP if c!=' ' else SPACE for c in WORD)-GAP; sx=1.3
while total(sx)>WIDE: sx-=0.01
full=Image.new('L',o.size,0); x=round(AXIS-total(sx)/2)
for c in WORD:
    if c==' ': x+=SPACE; continue
    g=glyph(c,sx); full.paste(g,(x,TOP),g); x+=g.width+GAP
F=np.array(full)>0; side=np.zeros_like(F)
for i in range(1,4): side|=np.roll(F,(i,min(i,2)),(0,1))
side&=~F; size=lambda m,f:np.array(Image.fromarray((m*255).astype('uint8')).filter(f(3)))>0
edge=size(F|side,ImageFilter.MaxFilter)&~(F|side); inner=F&~size(F,ImageFilter.MinFilter)
A=np.array(o); A[edge]=(30,20,34,255); A[side]=(120,92,84,255); A[F]=(206,190,182,255); A[inner]=(176,156,152,255); off=Image.fromarray(A)
bl=lambda r:np.array(full.filter(ImageFilter.GaussianBlur(r))).astype(float)/255
glow=np.round(np.clip(bl(7)*1.0+bl(3)*.7,0,1)*7)/7; L=np.zeros(A.shape,'uint8'); L[...,0]=255; L[...,1]=(150+70*glow).astype('uint8'); L[...,2]=(60+70*glow).astype('uint8'); L[...,3]=(glow*200).astype('uint8')
L[side]=(255,168,62,255); L[F]=(255,253,240,255); L[inner]=(255,232,160,255); lit=off.copy(); lit.alpha_composite(Image.fromarray(L))
off.save(D+'cabinet_unlit.png'); lit.save(D+'cabinet_lit.png'); print('stretch',round(sx,2),lit.getbbox())
v=Image.new('RGB',(1024,1024),(255,243,222)); b=lit.resize((1024,1024),0); v.paste(b,(0,0),b); v.save(D+'preview.png')
