import sys,math,random
from PIL import Image,ImageDraw,ImageFilter,ImageFont,ImageEnhance,ImageChops
import numpy as np
S=sys.argv[1]; L3=Image.LANCZOS; paint=Image.open('public/assets/startup/mochi_hollow_intro.png').convert('RGB')
def cut(n): m=Image.open(f'{S}/cut/{n}.png').convert('RGBA'); return m.crop(m.getchannel('A').getbbox())
def glow(size,m,pos,grow,blur,color,op):
    a=Image.new('L',size,0); a.paste(m.getchannel('A'),pos); 
    if grow: a=a.filter(ImageFilter.GaussianBlur(grow)).point(lambda v:min(255,v*5))
    a=a.filter(ImageFilter.GaussianBlur(blur)).point(lambda v:int(v*op)); g=Image.new('RGBA',size,color+(0,)); g.putalpha(a); return g
def put(W,m,cx,bottom,h,g=None,flip=False,rot=0):
    if flip: m=m.transpose(Image.FLIP_LEFT_RIGHT)
    m=m.resize((round(m.width*h/m.height),round(h)),L3)
    if rot: m=m.rotate(rot,Image.BICUBIC,expand=True)
    p=(round(cx-m.width/2),round(bottom-m.height))
    if g: W.alpha_composite(glow(W.size,m,p,*g))
    W.alpha_composite(m,p)
def petal(W,x,y,s,r,c=(246,168,184),e=(196,104,128)):
    k=Image.new('RGBA',(400,400)); d=ImageDraw.Draw(k); pts=[(200+150*math.cos(t)*(1 if math.cos(t)>0 else .8),200+75*math.sin(t)*(1-.25*math.cos(t))) for t in np.linspace(0,2*math.pi,80)]
    d.polygon(pts,fill=c+(255,)); d.line(pts+pts[:2],fill=e+(255,),width=14,joint='curve'); d.arc((90,130,330,330),200,320,fill=(255,214,220,255),width=14)
    k=k.rotate(r,Image.BICUBIC).resize((s,s),L3); W.alpha_composite(k,(int(x-s/2),int(y-s/2)))
def spark(W,x,y,s):
    k=Image.new('RGBA',(400,400)); d=ImageDraw.Draw(k); pts=[]
    for i in range(8): r=180 if i%2==0 else 52; t=i*math.pi/4; pts.append((200+r*math.cos(t),200+r*math.sin(t)))
    d.polygon(pts,fill=(255,222,96,255)); d.line(pts+pts[:2],fill=(222,150,42,255),width=20,joint='curve'); k=k.resize((s,s),L3); W.alpha_composite(k,(int(x-s/2),int(y-s/2)))
def icon(name,top,bot,ray):
    N=1536; y,x=np.mgrid[0:N,0:N].astype(np.float32); r=np.hypot(x-N/2,y-N*.55)/(N*.78); t=np.clip(r,0,1)[...,None]
    a=np.array(top)*(1-t)+np.array(bot)*t; ang=np.arctan2(y-N*.55,x-N/2); w=np.clip(np.sin(ang*9+.35)*N/60*np.maximum(r,.02)*6,-1,1)*.5+.5
    a=a*(1-.32*(w*np.clip(r*1.6,0,1))[...,None])+np.array(ray)*(.32*(w*np.clip(r*1.6,0,1))[...,None])
    W=Image.fromarray(np.clip(a,0,255).astype(np.uint8)).convert('RGBA')
    lawn=paint.crop((200,1478,741,1672)).resize((N,551),L3).convert('RGBA'); m=Image.new('L',(N,551),0); ImageDraw.Draw(m).ellipse((-420,0,N+420,1400),fill=255); lawn.putalpha(m.filter(ImageFilter.GaussianBlur(2)))
    W.alpha_composite(lawn,(0,N-330))
    sh=Image.new('RGBA',(N,N)); ImageDraw.Draw(sh).ellipse((470,1352,1120,1450),fill=(64,92,40,120)); W.alpha_composite(sh.filter(ImageFilter.GaussianBlur(22)))
    for q in [(215,900,170,30),(1395,620,150,-35),(770,170,120,80),(1290,1240,130,20)]: petal(W,*q,*(((255,250,240),(214,120,136)) if 'pink' in name else ()))
    hero=ImageEnhance.Color(cut('hero')).enhance(1.12)
    put(W,hero,N/2+5,N-105,1320,(10,9,(255,250,232),1))
    W.convert('RGBA').resize((512,512),L3).save(f'{S}/{name}.png',optimize=True)
icon('icon_pink',(255,236,214),(243,134,150),(255,240,226)); icon('icon_sky',(232,250,246),(84,178,214),(236,252,255)); icon('icon_sun',(255,246,204),(250,178,74),(255,240,190))
# feature graphic, drawn at 2x
F=2; W=paint.crop((0,188,941,648)).resize((2048,1001),L3).crop((0,0,2048,1000)).convert('RGBA')
W=ImageEnhance.Color(W).enhance(1.18)
# sky: deeper at the top so the name stands out and the edges do not melt into a white store page
y=np.linspace(0,1,1000)[:,None]; a=np.repeat(np.clip(.62-y*.95,0,1)*255,2048,1).astype(np.uint8); s=Image.new('RGB',W.size,(128,204,226)); base=W.convert('RGB'); tint=ImageChops.multiply(base,Image.new('RGB',W.size,(176,224,240))); W=Image.composite(tint,base,Image.fromarray(a)).convert('RGBA')
lawn=paint.crop((0,1440,941,1672)).resize((2048,505),L3); lawn=ImageEnhance.Color(lawn).enhance(1.12).convert('RGBA'); m=Image.new('L',(2048,505),0); ImageDraw.Draw(m).ellipse((-900,0,2948,1500),fill=255); lawn.putalpha(m.filter(ImageFilter.GaussianBlur(5)))
W.alpha_composite(lawn,(0,660))
def shade(x,y,w,h,o=95):
    k=Image.new('RGBA',W.size); ImageDraw.Draw(k).ellipse((x-w/2,y-h/2,x+w/2,y+h/2),fill=(70,98,42,o)); W.alpha_composite(k.filter(ImageFilter.GaussianBlur(10)))
G=(4,5,(255,251,232),.95)
shade(330,862,230,34); put(W,cut('mushroom'),330,866,212); shade(1735,872,290,36); put(W,cut('fox'),1735,878,232)
shade(1024,968,860,50); put(W,cut('hero'),1024,838,520,G)
put(W,cut('bubble'),640,842,372,G); put(W,cut('honey'),1408,850,384,G)
n=cut('nest'); put(W,n,1024,985,322)
for q in [(560,400,64),(1490,392,64)]: spark(W,*q)
for q in [(440,560,78,30),(1600,520,84,-30),(150,640,70,60),(1920,640,74,10)]: petal(W,*q)
f=ImageFont.truetype('public/assets/startup/fonts/Fraunces-Bold.ttf',186); t='Mochi Hollow'; bb=f.getbbox(t); x=1024-(bb[0]+bb[2])/2; yy=52-bb[1]+30
k=Image.new('RGBA',W.size); d=ImageDraw.Draw(k); d.text((x,yy+9),t,font=f,fill=(83,68,86,255),stroke_width=25,stroke_fill=(83,68,86,255)); d.text((x,yy),t,font=f,fill=(83,68,86,255),stroke_width=25,stroke_fill=(83,68,86,255)); d.text((x,yy),t,font=f,fill=(255,246,224,255),stroke_width=14,stroke_fill=(255,246,224,255))
g=Image.new('L',W.size,0); ImageDraw.Draw(g).text((x,yy),t,font=f,fill=255); c=Image.new('RGBA',W.size,(196,104,62,255)); W.alpha_composite(k); W.paste(c,(0,0),g)
W.convert('RGB').resize((1024,500),L3).save(S+'/feature.png',optimize=True)
R=Image.new('RGB',(1580,560),(255,255,255))
for i,n in enumerate(('icon_pink','icon_sky','icon_sun')):
    m=Image.open(f'{S}/{n}.png').convert('RGB'); mk=Image.new('L',(2048,2048),0); ImageDraw.Draw(mk).rounded_rectangle((0,0,2047,2047),614,fill=255); R.paste(m.resize((440,440),L3),(i*525+10,10),mk.resize((440,440),L3))
    for j,z in enumerate((96,64,48)): R.paste(m.resize((z,z),L3),(i*525+10+j*120,460),mk.resize((z,z),L3))
R.save(S+'/icons.png')
