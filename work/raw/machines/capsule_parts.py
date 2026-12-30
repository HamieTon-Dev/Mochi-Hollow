# Cuts v5_capsule.png into the parts of the mini game: empty cabinet, top Mochi, handle, glass shine; draws the capsule balls (0 generations).
import os, sys, math, numpy as np
from PIL import Image
O='public/assets/mochi_hollow/world/capsule/'; os.makedirs(O,exist_ok=True)
src=np.array(Image.open('../work/raw/machines/v5_capsule.png').convert('RGBA')); a=src.copy()
top=np.zeros_like(a); top[:54]=a[:54]; a[:54]=0
# roof rows that belong to the cabinet stay (they start where the wide roof does)
for y in range(48,54):
    row=np.where(src[y,:,3]>0)[0]
    if len(row) and row.min()<70: a[y]=src[y]; top[y]=0
ys=np.where(top[...,3].any(1))[0]; xs=np.where(top[...,3].any(0))[0]; print('mochi',xs.min(),xs.max(),ys.min(),ys.max())
Image.fromarray(top[ys.min():ys.max()+1,xs.min():xs.max()+1]).save(O+'mochi.png')
cx,cy,r=128,181.5,12.5
yy,xx=np.mgrid[0:256,0:256]; disc=(xx-cx)**2+(yy-cy)**2<=r*r
k=np.zeros_like(src); k[disc]=src[disc]; Image.fromarray(k[int(cy-15):int(cy+16),int(cx-15):int(cx+16)]).save(O+'knob.png')
# empty the glass: everything inside the green frame, found by flood from its middle over rows
inside=np.zeros((256,256),bool)
def dark(p): return int(p[0])+int(p[1])+int(p[2])<230
def green(p): return int(p[1])>int(p[0])+18 and int(p[1])>=int(p[2])
def isframe(p): return green(p) or dark(p)
for y in range(75,153):
    h=52.5 if y>=102 else 52.5*max(0,1-((102-y)/27.5)**2.6)**(1/2.6)
    l,e=round(129-h),round(129+h)
    while l<128 and isframe(src[y,l]) and l<round(129-h)+4: l+=1
    while e>128 and isframe(src[y,e]) and e>round(129+h)-4: e-=1
    inside[y,l:e+1]=True
t=(yy-76)/77.0
for c,(u,v) in enumerate(((255,246),(222,196),(222,204))): a[...,c]=np.where(inside,(u+(v-u)*t).astype('uint8'),a[...,c])
Image.fromarray(a).save(O+'cabinet.png',optimize=True)
g=np.zeros_like(src); s=(xx+yy)
for lo,hi,al in ((172,184,120),(188,192,90),(262,272,80)): m=inside&(s>=lo)&(s<hi)&(yy<128); g[m]=(255,255,255,al)
Image.fromarray(g).save(O+'shine.png',optimize=True)
COL=[((255,166,178),(226,120,146)),((255,230,140),(232,190,92)),((168,232,190),(112,190,150)),((160,216,246),(108,168,214)),((214,184,250),(168,134,216))]
def ball(d,col,part=None):
    im=np.zeros((d,d,4),'uint8'); R=d/2; o=max(1,round(d/22))
    for y in range(d):
        for x in range(d):
            dx,dy=x+.5-R,y+.5-R; q=math.hypot(dx,dy)
            if q>R: continue
            band=abs(dy-0.12*R)<max(.6,d*.045); up=dy<0.12*R; lit=(-dx-dy)/R
            if q>R-o: c=(74,52,76)
            elif band: c=(255,255,255) if up else (214,204,220)
            elif up: c=(250,252,255) if lit>.75 else (226,238,246) if lit>-.1 else (200,216,230)
            else: c=col[0] if lit>-.55 else col[1]
            if math.hypot(dx+R*.38,dy+R*.45)<R*.17: c=(255,255,255)
            if part=='top' and not (up or band) or part=='bottom' and (up and not band): continue
            im[y,x]=(*c,255)
    return Image.fromarray(im)
s=Image.new('RGBA',(18*5,18)); b=Image.new('RGBA',(48*5,96))
for i,c in enumerate(COL): s.paste(ball(17,c),(i*18,0)); b.paste(ball(48,c,'top'),(i*48,0)); b.paste(ball(48,c,'bottom'),(i*48,48))
s.save(O+'balls.png',optimize=True); b.save(O+'halves.png',optimize=True)
rows=np.where(inside.any(1))[0]; print('glass', rows.min(),rows.max(),[ (int(np.where(inside[y])[0].min()),int(np.where(inside[y])[0].max())) for y in (78,90,110,150)])
o=Image.new('RGBA',(1000,256),(255,243,222,255)); o.alpha_composite(Image.open(O+'cabinet.png'),(0,0)); o.alpha_composite(Image.open(O+'shine.png'),(0,0)); o.alpha_composite(Image.open(O+'mochi.png'),(260,10)); o.alpha_composite(Image.open(O+'knob.png'),(380,10)); o.alpha_composite(s,(430,10)); o.alpha_composite(b,(560,10)); o.alpha_composite(Image.open('public/assets/mochi_hollow/world/vending/cabinet.png').crop((0,0,180,256)),(810,0))
o.resize((2000,512),Image.NEAREST).save(sys.argv[1])
