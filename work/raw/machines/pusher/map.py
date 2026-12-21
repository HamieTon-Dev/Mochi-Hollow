# The machine on the map: 8 frames of 256 px from the first drawing, with the lit sign, running lamps, moving water, a falling coin and a Mochi that breathes. Run from this folder with the font file as argument.
import sys, numpy as np
from spin import spin
from PIL import Image, ImageDraw, ImageFont, ImageFilter
b=Image.open('look_b_garden.png').convert('RGBA'); H=19; TOP=56; AX=123.5; K=(48,32,48,255)
coin=Image.open('part_coins.png').convert('RGBA').crop((64,64,128,128)); coin=coin.crop(coin.getbbox()).resize((19,19),Image.LANCZOS)
def glyph(ch,sx):
    f=ImageFont.truetype(sys.argv[1],H*10); q=f.getbbox(ch); m=Image.new('L',(q[2]-q[0],q[3]-q[1]),0); ImageDraw.Draw(m).text((-q[0],-q[1]),ch,font=f,fill=255)
    cap=f.getbbox('H'); k=H/(cap[3]-cap[1]); return m.resize((max(4,round(m.width*k*sx)),H),Image.LANCZOS).point(lambda v:255 if v>115 else 0)
W='MOCHI*PUSH'; w=lambda sx:sum(24 if c=='*' else glyph(c,sx).width+2 for c in W)-2; sx=1.2
while w(sx)>118: sx-=.01
full=Image.new('L',b.size,0); x=round(AX-w(sx)/2); cx=0
for c in W:
    if c=='*': cx=x+1; x+=24; continue
    g=glyph(c,sx); full.paste(g,(x,TOP),g); x+=g.width+2
d=ImageDraw.Draw(b); d.rounded_rectangle((57,50,190,81),5,fill=K); d.rounded_rectangle((58,51,189,80),4,fill=(246,190,88,255)); d.line((62,80,185,80),fill=(205,130,48,255)); d.rounded_rectangle((60,53,187,78),3,fill=(38,27,44,255))
F=np.array(full)>0; A=np.array(b); side=np.roll(F,(1,1),(0,1))&~F; blur=np.array(full.filter(ImageFilter.GaussianBlur(3))).astype(float)/255
box=np.zeros(F.shape,bool); box[53:79,60:188]=True; g=(blur*box)[...,None]; A=A.astype(float); A[...,:3]=A[...,:3]*(1-.6*g)+np.array([255,170,70])*.6*g; A=A.astype('uint8'); A[side]=(255,150,50,255); A[F]=(255,250,226,255); bare=Image.fromarray(A); b=bare.copy(); b.alpha_composite(coin,(cx,TOP))
small=Image.open('part_coins.png').convert('RGBA').crop((64,64,128,128)); small=small.crop(small.getbbox()).resize((7,7),Image.LANCZOS)
sheet=Image.new('RGBA',(2048,512)); TURN=spin(coin); board=bare.crop((cx-3,TOP-1,cx+22,TOP+20))   # second row: the same, with the sign's coin turning
LAMPS=[(44,97),(44,114),(44,127),(44,141),(44,159),(202,97),(202,114),(202,127),(202,141),(202,159)]
rows=np.array(b); top=b.crop((0,0,256,43))
for f in range(8):
    o=b.copy()
    if f in (2,3,4,5): o.paste((0,0,0,0),(0,0,256,43)); o.paste(top.crop((0,0,256,42)),(0,1)); o.paste(b.crop((0,38,256,43)),(0,38))   # breathes in and out
    q=ImageDraw.Draw(o)
    for i in range(5): y=84+(i*11+f*5)%32; q.line((108+i*7,y,108+i*7,y+3),fill=(236,250,255,255))
    if f<5: o.alpha_composite(small,(84,[84,88,95,104,113][f]))
    for i,(x,y) in enumerate(LAMPS):
        if (i%5+f)%4==0: q.ellipse((x-3,y-3,x+3,y+3),fill=(255,250,214,255)); q.point([(x-4,y),(x+4,y),(x,y-4),(x,y+4)],fill=(255,236,150,255))
    sheet.paste(o,(256*f,0)); o.paste(board,(cx-3,TOP-1)); o.alpha_composite(TURN[f],(cx-4,TOP)); sheet.paste(o,(256*f,256))
sheet.save('../../../../game/public/assets/mochi_hollow/world/machines/pusher.png',optimize=True)
v=Image.new('RGB',(1536,768),(120,150,110)); [v.paste(sheet.crop((256*f,256,256*f+256,512)).resize((768,768),0),(768*i,0),sheet.crop((256*f,256,256*f+256,512)).resize((768,768),0)) for i,f in enumerate((1,3))]; v.save(sys.argv[2]); print(b.getbbox())
