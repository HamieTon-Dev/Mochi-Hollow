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
ball=cut(167,368,14,14); dome=cut(247,381,24,19)
a=np.array(c); a[352:386,150:186]=a[352:386,190:191]; mint=a[400,150].copy(); a[386:398,161:175]=(183,228,208,255); a[384:387,150:186]=np.where(np.array(c)[384:387,150:186].sum(-1,keepdims=True)>0,np.array(c)[384:387,150:186],0); a[384:387,160:175]=(74,47,85,255)
a[166:343,113:383]=np.where((np.add.outer(np.arange(177),np.minimum(np.arange(270),np.arange(270)[::-1]))>7)[...,None],0,a[166:343,113:383])   # the window
a[343:352,206:270]=a[343:352,200:201]   # painted coins on the rail
c=Image.fromarray(a); d=ImageDraw.Draw(c); d.ellipse((224,366,272,399),fill=(196,96,120,255))
add('cabinet',c); add('ball',ball); add('dome',dome); add('sign',Image.open('sign_lit.png'))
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
