# Pictures for the shop and the building button, drawn here in code. Run from game/: py -3.13 tools/make_shop_art.py
from PIL import Image, ImageDraw
import random
O='public/assets/mochi_hollow/world/kitchen/'; A='public/assets/mochi_hollow/'; PLUM=(83,68,86,255); S=2   # every pixel doubled: chunky like the rest
W,H=48,40
def new(): im=Image.new('RGBA',(W,H)); return im,ImageDraw.Draw(im)
TONES=[((214,243,255),(150,212,248),(98,166,226)),((236,222,255),(196,170,242),(146,120,206)),((255,226,243),(246,178,216),(206,124,172))]
def crystal(d,x,base,w,h,t,lean=0):
    l,m,k=[(*c,255) for c in TONES[t]]; top=base-h; s=max(2,h//3); X=x+lean
    d.polygon([(X,top),(X+w//2,top+s),(x+w//2,base-2),(x,base),(x-w//2,base-2),(X-w//2,top+s)],fill=m,outline=PLUM)
    d.polygon([(X,top+1),(X-w//2+1,top+s),(x-w//2+1,base-3),(x-1,base-2),(X-1,top+s+1)],fill=l)
    d.polygon([(X+w//2-1,top+s),(x+w//2-1,base-3),(x+1,base-2),(X+1,top+s+1)],fill=k)
    d.line([(X-1,top+s+1),(x-1,base-2)],fill=m); d.point((X-w//4,top+s+1),fill=(255,255,255,255))
def sparkle(d,x,y):
    for dx,dy in ((0,0),(1,0),(-1,0),(0,1),(0,-1)): d.point((x+dx,y+dy),fill=(255,255,255,255) if dx==dy==0 else (255,244,190,255))
PILES=[[(24,37,11,20,0,0)],
 [(17,37,9,15,1,-1),(28,38,11,21,0,1)],
 [(14,36,9,14,1,-2),(34,36,9,15,2,2),(24,38,12,23,0,0)],
 [(11,35,9,14,2,-3),(37,35,9,15,1,3),(18,36,10,22,0,-1),(30,36,10,20,1,1),(24,39,10,14,2,0)],
 [(9,35,9,15,1,-3),(39,35,9,16,0,3),(16,35,10,23,2,-2),(32,35,10,24,1,2),(24,36,12,30,0,0),(17,39,9,12,0,-1),(31,39,9,12,2,1)],
 [(8,35,8,15,0,-3),(40,35,8,16,2,3),(12,35,10,23,1,-3),(36,35,10,24,0,3),(18,35,11,29,2,-1),(30,35,11,30,1,1),(24,36,13,35,0,0),(11,39,9,12,2,-1),(37,39,9,12,1,1),(24,39,11,15,2,0)]]
def save(im,n): im.resize((W*S,H*S),Image.NEAREST).save(O+n+'.png')
for n,p in zip('abcdef',PILES):
    im,d=new()
    for c in p: crystal(d,*c)
    if len(p)>3: sparkle(d,5,8); sparkle(d,43,6)
    if len(p)>8: sparkle(d,38,2); sparkle(d,10,3)
    save(im,'shop_crystals_'+n)
def stack(d,x,base,n):
    for i in range(n):
        y=base-i*3; d.ellipse((x-7,y-6,x+7,y),fill=(196,140,54,255),outline=PLUM); d.ellipse((x-7,y-8,x+7,y-2),fill=(244,204,130,255),outline=PLUM); d.line((x-3,y-6,x+2,y-6),fill=(255,240,196,255))
for n,p in zip('abc',[[(24,37,4)],[(15,36,4),(32,36,7),(24,39,2)],[(10,35,5),(38,35,6),(18,35,9),(30,35,10),(14,39,3),(34,39,3),(24,39,6)]]):
    im,d=new(); [stack(d,*c) for c in p]; save(im,'shop_coins_'+n)
# hammer over a small plank
im,d=new()
d.polygon([(10,34),(29,15),(33,19),(14,38)],fill=(188,123,80,255),outline=PLUM); d.line([(13,34),(29,18)],fill=(226,170,120,255))
d.polygon([(18,10),(27,2),(43,18),(36,26),(31,21),(26,20),(24,16)],fill=(168,184,204,255),outline=PLUM); d.polygon([(21,10),(27,4),(33,10),(27,15)],fill=(214,226,238,255)); d.line([(34,20),(40,17)],fill=(122,138,162,255))
for x,y in ((8,8),(40,34)): sparkle(d,x,y)
im.resize((72,60),Image.NEAREST).save(O+'side_build.png')
# three eggs together, for the button's little show
def trio(src,name,k=44):
    e=Image.open(src).convert('RGBA'); e=e.crop(e.getbbox()); w=round(e.width*k/e.height); b=e.resize((w,k),Image.NEAREST); s=e.resize((round(w*.8),round(k*.8)),Image.NEAREST); o=Image.new('RGBA',(72,60))
    o.alpha_composite(s,(max(0,20-s.width//2),52-s.height)); o.alpha_composite(s,(min(72-s.width,52-s.width//2),52-s.height)); o.alpha_composite(b,(36-w//2,58-k)); o.save(O+name+'.png')
trio(A+'eggs/128px/04_LEGENDARY/egg_0010.png','shop_eggs_gold'); trio(A+'winter/egg.png','shop_eggs_winter')
