# MOCHI MART shop sign: dark board with a gold edge, big raised letters lit from the front (0 generations).
# Writes the close-up cabinet (sign unlit) + letters.png (lit letters and their glow), and the map drawing with its 8 frames.
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R='../work/raw/machines/'; O='public/assets/mochi_hollow/world/vending/'; FONTFILE=sys.argv[1]
WORD='MOCHI MART'; H=30; WIDE=193; BX0,BX1,BY0,BY1=21,229,24,56; TOP=19
def glyph(ch,sx):
    f=ImageFont.truetype(FONTFILE,H*10); b=f.getbbox(ch); m=Image.new('L',(b[2]-b[0],b[3]-b[1]),0); ImageDraw.Draw(m).text((-b[0],-b[1]),ch,font=f,fill=255)
    cap=f.getbbox('H'); k=H/(cap[3]-cap[1]); return m.resize((max(4,round(m.width*k*sx)),H),Image.LANCZOS).point(lambda v:255 if v>115 else 0)
GAP=3; SPACE=9
total=lambda sx:sum(glyph(c,sx).width+GAP if c!=' ' else SPACE for c in WORD)-GAP
sx=1.3
while total(sx)>WIDE: sx-=0.01
print('stretch',round(sx,2),file=sys.stderr)
off=Image.new('RGBA',(256,72)); on=Image.new('RGBA',(256,72)); d=ImageDraw.Draw(off)
d.rectangle((BX0,BY0,BX1,BY1),fill=(48,32,48,255)); d.rectangle((BX0+1,BY0+1,BX1-1,BY1-1),fill=(232,170,74,255)); d.rectangle((BX0+1,BY0+1,BX1-1,BY0+1),fill=(255,220,140,255))
d.rectangle((BX0+4,BY0+4,BX1-4,BY1-4),fill=(48,32,48,255)); d.rectangle((BX0+5,BY0+5,BX1-5,BY1-5),fill=(38,27,44,255))
x=round(125.5-total(sx)/2); full=Image.new('L',(256,72),0); spans=[]
for c in WORD:
    if c==' ': x+=SPACE; continue
    g=glyph(c,sx); full.paste(g,(x,TOP),g); spans.append([x,g.width]); x+=g.width+GAP
F=np.array(full)>0
def shift(m,dx,dy): o=np.zeros_like(m); o[dy:,dx:]=m[:72-dy,:256-dx]; return o
side=np.zeros_like(F)
for i in range(1,4): side|=shift(F,min(i,2),i)
side&=~F
def grow(m): return np.array(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MaxFilter(3)))>0
edge=grow(F|side)&~(F|side); inner=F&~(np.array(Image.fromarray((F*255).astype('uint8')).filter(ImageFilter.MinFilter(3)))>0)
A=np.array(off); A[edge]=(30,20,34,255); A[side]=(120,92,84,255); A[F]=(206,190,182,255); A[inner]=(176,156,152,255); offsign=Image.fromarray(A)
# lit: soft warm glow over the dark board, white-hot faces, amber sides
blur=lambda r:np.array(full.filter(ImageFilter.GaussianBlur(r))).astype(float)/255
glow=np.clip(blur(5)*1.0+blur(2.2)*0.7,0,1); glow=np.round(glow*6)/6
L=np.zeros((72,256,4),'uint8'); L[...,0]=255; L[...,1]=(150+70*glow).astype('uint8'); L[...,2]=(60+70*glow).astype('uint8'); L[...,3]=(glow*205).astype('uint8')
L[63:]=0; L[side]=(255,168,62,255); L[F]=(255,253,240,255); L[inner]=(255,232,160,255)
onsign=Image.fromarray(L)
mids=[0]+[round((spans[i][0]+spans[i][1]+spans[i+1][0])/2) for i in range(8)]+[256]; crops=[[mids[i],mids[i+1]-mids[i]] for i in range(9)]
def clean(a,box,row):
    x0,y0,x1,y1=box; a[y0:y1,x0:x1]=a[row,128]; return a
cab=np.array(Image.open(R+'hd/vend_cabinet.png').convert('RGBA')); cab=Image.fromarray(clean(cab,(57,19,193,56),14)); cab.alpha_composite(offsign,(0,0)); cab.save(O+'cabinet.png',optimize=True); onsign.save(O+'letters.png',optimize=True)
def m(path,k=None):
    im=Image.fromarray(clean(np.array(Image.open(path).convert('RGBA')),(74,22,184,67),16)); im.alpha_composite(offsign,(2,7))
    for i,(cx,w) in enumerate(crops):
        if k is None or i<=k*1.6: im.alpha_composite(onsign.crop((cx,0,cx+w,72)),(min(cx+2,255),7)) if cx+2+w<=256 else im.alpha_composite(onsign.crop((cx,0,254,72)),(cx+2,7))
    return im
still=m(R+'v2_vending.png'); still.save(R+'v3_mochi_mart.png'); fr=[m(R+f'anim/vending_{i}.png',i) for i in range(1,9)]
for i,f in enumerate(fr,1): f.save(R+f'anim/mart_{i}.png')
print(crops)
lit=cab.copy(); lit.alpha_composite(onsign); o=Image.new('RGBA',(768,256),(255,243,222,255))
for i,f in enumerate((lit,cab,still)): o.alpha_composite(f,(i*256,0))
o.resize((1920,640),Image.NEAREST).save(sys.argv[2])
