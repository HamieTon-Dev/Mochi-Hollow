# Builds coin-pusher-playable.html (one file, nothing to install) from page.html, sim.mjs, the drawings and the sounds. Run from this folder.
import base64, io, json, numpy as np, soundfile as sf
from PIL import Image, ImageDraw, ImageOps
G='../../../../game/public/assets/mochi_hollow/eggs/128px/'
IMG={}
def add(n,im): b=io.BytesIO(); im.save(b,'PNG',optimize=True); IMG[n]='data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()
trim=lambda im:im.crop(im.getbbox())
c=Image.open('cabinet_unlit.png').convert('RGBA')
# joystick ball and button dome come off so they can move
def cut(cx,cy,rx,ry):
    b=c.crop((cx-rx-1,cy-ry-1,cx+rx+1,cy+ry+1)); m=Image.new('L',(b.width*8,b.height*8),0); ImageDraw.Draw(m).ellipse((8,8,m.width-8,m.height-8),fill=255); b.putalpha(m.resize(b.size,Image.BOX).point(lambda v:255 if v>127 else 0)); return b
ball=cut(167,368,14,14)
# the pink dome, row by row (left, right), picture origin 214,354; under it the empty button well, so nothing of it stays behind while it is pressed
SPAN=[(27,40),(26,43),(21,46),(19,47),(18,48),(18,48),(17,50),(17,51),(16,51),(16,52),(15,53),(14,53),(13,53),(12,54),(11,55)]+[(11,56)]*12+[(12,55),(12,54),(12,53),(13,53),(15,51),(15,51),(16,49),(18,49),(19,47),(22,46),(24,43),(27,40),(27,40)]
mask=np.zeros((512,512),bool)
for r,(x0,x1) in enumerate(SPAN): mask[362+r,214+x0:214+x1+1]=True
q=np.array(c); q[~mask]=0; dome=Image.fromarray(q).crop((224,360,272,402))
well=Image.new('RGBA',c.size,(235,221,236,255)); w=ImageDraw.Draw(well); w.ellipse((221,366,275,398),fill=(62,48,78,255)); w.ellipse((222,367,274,398),fill=(183,228,208,255)); w.ellipse((226,369,270,400),fill=(120,172,160,255)); well=np.array(well)
a=np.array(c); a[352:386,150:186]=a[352:386,190:191]; mint=a[400,150].copy(); a[386:398,161:175]=(183,228,208,255); a[384:387,150:186]=np.where(np.array(c)[384:387,150:186].sum(-1,keepdims=True)>0,np.array(c)[384:387,150:186],0); a[384:387,160:175]=(74,47,85,255)
a[166:343,113:383]=np.where((np.add.outer(np.arange(177),np.minimum(np.arange(270),np.arange(270)[::-1]))>7)[...,None],0,a[166:343,113:383])   # the window
a[343:352,138:357]=a[343:352,137:138]; a[475:496,138:357]=a[475:496,137:138]   # no painted coins on the rail, no colour steps
wall=a[430,200].copy(); a[431:448,140:356]=wall; a[446:448,140:356]=(wall*.8).astype('uint8'); a[446:448,140:356,3]=255; a[448:462,136:358]=(wall*.88).astype('uint8'); a[448:462,136:358,3]=255; a[462:463,136:358]=(62,40,66,255); gap=a[356:372,100:395]; gap[gap[...,3]<200]=(250,242,223,255)   # an empty tray: only what is won lies in it
ring=mask.copy(); ring[360:368,226:272]=True; yy,xx=np.mgrid[0:512,0:512]; ring&=mask|(((xx-248)/27)**2+((yy-382)/16)**2>1); a[ring]=well[ring]; a=np.concatenate([a[:270],a[182:270],a[270:]]); a=np.concatenate([a[:229],a[195:229],a[229:]]); c=Image.fromarray(a)   # taller (owner, 2026-12-20): 88 and then 34 rows of the posts and window repeat, M.tall in sim.mjs is twice that
add('cabinet',c); add('ball',ball); add('dome',dome); 
# the sign's coin turns now and then: out of both pictures, into a strip of its own (centre 258,132 of the 512 picture)
from spin import spin
sg=np.array(Image.open('sign_lit.png').convert('RGBA')); yy,xx=np.mgrid[0:512,0:512]; disc=((xx-258)/19.2)**2+((yy-131.7)/18.8)**2<=1
face=sg.copy(); face[~disc]=0; dark=face[...,3]<250; face[dark]=0; face=Image.fromarray(face); bx=face.getbbox(); face=face.crop(bx); SC=spin(face); st=Image.new('RGBA',(SC[0].width*8,SC[0].height)); [st.paste(f,(i*SC[0].width,0)) for i,f in enumerate(SC)]; add('signcoin',st); print('sign coin',bx,SC[0].size)
sg[disc]=(255,196,96,70); add('sign',Image.fromarray(sg)); cb=np.array(c); cb[:512][disc]=(38,27,44,255); add('cabinet',Image.fromarray(cb))
g=Image.open('part_garden.png').convert('RGB'); add('garden',g)
s=Image.open('part_shelf.png').convert('RGBA'); s=trim(s); add('rim',s.crop((6,24,s.width-6,s.height-2)))
q=Image.open('part_coins.png').convert('RGBA'); k=[trim(q.crop(b)) for b in ((0,0,64,64),(64,0,128,64),(0,64,64,128),(64,64,128,128))]
for i,im in enumerate(k): add(f'coin{i}',im)
add('coin0m',ImageOps.mirror(k[0]))
q=Image.open('part_prizes.png').convert('RGBA')
for n,b in dict(bag=(0,0,58,62),basket=(58,0,128,62),fruit=(0,62,64,128),gold=(64,62,128,128)).items(): add(n,trim(q.crop(b)))
import glob,os
for i,p in enumerate(sorted(glob.glob(G+'*/*.png'))[:7]): e=trim(Image.open(p).convert('RGBA')); add(f'egg{i}',e.resize((round(e.width*46/e.height),46),Image.LANCZOS))
SFX={os.path.basename(p)[:-4]:'data:audio/wav;base64,'+base64.b64encode(open(p,'rb').read()).decode() for p in glob.glob('sfx/*.wav') if 'raw_' not in p}
h=open('page.html',encoding='utf8').read().replace('/*SIM*/',open('sim.mjs',encoding='utf8').read().replace('export ','')).replace('/*IMG*/{}',json.dumps(IMG)).replace('/*SFX*/{}',json.dumps(SFX))
open('../../../../../coin-pusher-playable.html','w',encoding='utf8',newline='\n').write(h); print(len(h)//1024,'KB')
# ---- the same pieces for the game
import sys
from scipy.signal import resample_poly
O='../../../../game/public/assets/mochi_hollow/world/pusher/'; os.makedirs(O,exist_ok=True)
for n,v in IMG.items():
    if n.startswith('egg'): continue
    im=Image.open(io.BytesIO(base64.b64decode(v.split(',')[1]))); (im.crop((0,18,256,104)) if n=='garden' else im).save(O+n+'.png',optimize=True)
for p in glob.glob('sfx/*.wav'):
    n=os.path.basename(p)
    if n.startswith('raw_'): continue
    x,r=sf.read(p); 
    if n.startswith('tune'): x=resample_poly(x,1,2); r//=2
    sf.write(O+n,x,r,subtype='PCM_16')
