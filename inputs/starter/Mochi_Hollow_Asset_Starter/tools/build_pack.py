import os, math, json, csv, random, colorsys, sys, wave, subprocess, hashlib
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from io import BytesIO, StringIO
from PIL import Image, ImageDraw, ImageFont
import numpy as np

ROOT=Path(__file__).resolve().parent
if len(sys.argv)!=3: raise SystemExit('Usage: python build_pack.py <CyberOperative_Eggs.zip> <new_output_directory>')
SOURCE=Path(sys.argv[1]).resolve()
OUT=Path(sys.argv[2]).resolve()
if OUT.exists() and any(OUT.iterdir()): raise SystemExit('Output folder must be empty or new; do not overwrite approved assets.')
OUT.mkdir(exist_ok=True)
N=128; S=2
TIERS=[
 ('COMMON','Sprout','#BFDDA5','#F7E5A0','Sproutbun','bunny'),
 ('UNCOMMON','Clover','#86D2A7','#F7D0A0','Cloverpuff','leaf'),
 ('RARE','Tide','#83C8E9','#E1F5EA','Bubblefin','axolotl'),
 ('EPIC','Petal','#C6A7E8','#FFCCD6','Petalpeek','cat'),
 ('LEGENDARY','Honey','#F2C865','#FFF0B5','Honeybop','bear'),
 ('GLITCHED','Enchanted','#DF9AD8','#D3F3E6','Glintsprig','moth'),
 ('FORGED','Ember','#F1A487','#FFE0A2','Emberkip','dragon'),
 ('VOLTAIC','Sunburst','#F6D76F','#FFB5A5','Sunpip','chick'),
 ('CELESTIAL','Starlight','#9CA9E8','#FFF2C3','Starwhisp','star'),
 ('ABYSSAL','Moonshade','#A79ACB','#EFC0D9','Moonmuff','bat'),
 ('ENCRYPTED','Dreambound','#A5D4D0','#DCC7FA','Cloudlet','cloud'),
 ('GLITCHED_ENCRYPTED','Mythic','#F0ADCB','#A7DCDD','Prismuff','unicorn'),
]
def rgb(x):
 return tuple(int(x[i:i+2],16) for i in (1,3,5)) if isinstance(x,str) else tuple(x)
def mix(a,b,t):
 a,b=rgb(a),rgb(b); return tuple(round(x+(y-x)*t) for x,y in zip(a,b))
def adjust(c,h=0,s=0,l=0):
 h0,l0,s0=colorsys.rgb_to_hls(*(x/255 for x in rgb(c)));return tuple(round(x*255) for x in colorsys.hls_to_rgb((h0+h)%1,max(.15,min(.89,l0+l)),max(.17,min(.9,s0+s))))
def scale(p):return tuple(round(v*S) for v in p)
def oval(d,b,fill,outline=None,w=1):
 d.ellipse(scale(b),fill=fill,outline=outline,width=max(1,round(w*S)))
def poly(d,p,fill):d.polygon([scale(q) for q in p],fill=fill)
def line(d,p,fill,w=2):d.line([scale(q) for q in p],fill=fill,width=max(1,round(w*S)),joint='curve')
def star(d,x,y,r,c,points=5):
 poly(d,[(x+math.cos(-math.pi/2+i*math.pi/points)*r*(1 if i%2==0 else .45),y+math.sin(-math.pi/2+i*math.pi/points)*r*(1 if i%2==0 else .45)) for i in range(points*2)],c)
def curve(p0,p1,p2,p3,n=24):
 return [tuple((1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d for a,b,c,d in zip(p0,p1,p2,p3)) for t in np.linspace(0,1,n)]
def egg_outline(w=0,h=0):
 return curve((64,14+h),(45-w,14+h),(25-w,48),(25-w,76))+curve((25-w,76),(25-w,103),(41,114),(64,114))+curve((64,114),(87,114),(103+w,103),(103+w,76))+curve((103+w,76),(103+w,48),(83+w,14+h),(64,14+h))
def flower(d,x,y,r,c,center):
 for k in range(5):
  a=k*2*math.pi/5
  xx=x+math.cos(a)*r*.58;yy=y+math.sin(a)*r*.58
  oval(d,(xx-r*.42,yy-r*.42,xx+r*.42,yy+r*.42),c)
 oval(d,(x-r*.27,y-r*.27,x+r*.27,y+r*.27),center)
def leaf(d,x,y,r,c,outline):
 poly(d,curve((x-r,y+r*.5),(x-r,y-r),(x+r,y-r),(x+r,y-r*.4))+curve((x+r,y-r*.4),(x+r,y+r),(x,y+r),(x-r,y+r*.5)),c)
 line(d,[(x-r*.68,y+r*.35),(x+r*.68,y-r*.4)],outline,1.2)
def egg(index,tier,base,accent):
 r=random.Random(index*31687+99);base=adjust(base,r.uniform(-.033,.033),r.uniform(-.09,.1),r.uniform(-.045,.055));accent=adjust(accent,r.uniform(-.035,.035),r.uniform(-.05,.06),r.uniform(-.035,.035))
 ink=mix(base,'#45384A',.72); shade=mix(base,'#5D486D',.30);light=mix(base,'#FFF9E9',.62);pts=egg_outline(r.uniform(-3,3),r.uniform(-2,2));mask=Image.new('L',(N*S,N*S));md=ImageDraw.Draw(mask);poly(md,pts,255)
 im=Image.new('RGBA',(N*S,N*S));d=ImageDraw.Draw(im);poly(d,pts,base)
 decoration=Image.new('RGBA',im.size);e=ImageDraw.Draw(decoration)
 # soft pastel underside, highlight surface and motif band, clipped to the shell
 oval(e,(24,62,112,123),shade)
 oval(e,(28,15,99,98),base)
 oval(e,(36,20,87,71),mix(base,'#FFF7E6',.16))
 oval(e,(38,28,49,47),light)
 oval(e,(48,20,57,28),light)
 motif=index%10
 # Curved decorative bands kept readable at icon sizes
 if motif in (0,4,7):
  p=curve((22,64),(44,84),(83,82),(106,63));line(e,p,accent,10);line(e,curve((23,68),(44,89),(83,87),(105,67)),mix(accent,shade,.27),2)
 if motif in (1,6):
  for j in range(5):
   x=37+j*13;y=70+math.sin(j/4*math.pi)*8
   leaf(e,x,y,6,accent,mix(shade,accent,.2))
 if motif in (2,5,8):
  for x,y in [(47,60),(80,70),(62,86)]:
   flower(e,x+r.uniform(-3,3),y+r.uniform(-3,3),r.uniform(8,11),accent,light)
 if motif in (3,9):
  for x,y in [(48,59),(76,62),(62,90)]:
   star(e,x,y,8,accent)
 if motif==0:
  flower(e,64,57,10,accent,light)
 if motif==4:
  star(e,64,55,12,accent)
 if motif==7:
  leaf(e,64,55,12,accent,shade)
 for _ in range(5+tier//3):
  x=r.uniform(36,91);y=r.uniform(42,101);rad=r.uniform(1.4,3.1)
  oval(e,(x-rad,y-rad,x+rad,y+rad),mix(accent,light,.45))
 if tier>=4:
  star(e,82,37,4+min(tier,9)/2,light,4)
 if tier>=8:
  for p in [(45,93),(90,88)]:star(e,*p,5,mix(accent,'#FFF9E9',.45),4)
 decoration.putalpha(Image.fromarray((np.asarray(decoration.getchannel('A')).astype(np.uint16)*np.asarray(mask).astype(np.uint16)//255).astype(np.uint8)))
 im.alpha_composite(decoration);d=ImageDraw.Draw(im);line(d,pts+[pts[0]],ink,2.6)
 return im.resize((N,N),Image.Resampling.LANCZOS)
def save(im,path):
 path.parent.mkdir(parents=True,exist_ok=True);im.save(path,optimize=False)
def pet(tier,base,accent,kind,phase=0):
 ink=mix(base,'#473847',.80); shade=mix(base,'#674F69',.24);light=mix(base,'#FFF7E8',.40);belly=mix(accent,'#FFF9E8',.35)
 im=Image.new('RGBA',(N*S,N*S));d=ImageDraw.Draw(im); breath=math.sin(phase)*2; top=44+breath
 # ears/wings silhouette behind body
 if kind in ('bunny','cat','bear','bat','unicorn'):
  for a in (-1,1):
   x=64+23*a
   if kind=='bunny':
    oval(d,(x-9,16+breath,x+9,67),base,ink,2.5);oval(d,(x-4,23+breath,x+4,53),accent)
   elif kind=='cat':poly(d,[(x-12,54),(x,22+breath),(x+14,54)],ink);poly(d,[(x-8,53),(x,29+breath),(x+10,53)],base)
   elif kind=='bear':oval(d,(x-13,30+breath,x+13,59),base,ink,2.5);oval(d,(x-7,36+breath,x+7,51),accent)
   elif kind=='bat':poly(d,[(x,56),(x+a*32,36),(x+a*25,76),(x+a*12,71),(x,89)],ink);poly(d,[(x,60),(x+a*28,43),(x+a*20,72),(x+a*11,67),(x,83)],accent)
   elif kind=='unicorn':oval(d,(x-8,29+breath,x+8,59),base,ink,2.3)
 if kind=='axolotl':
  for side in (-1,1):
   for j in range(3):
    x=64+side*(30+j*3);y=55+j*7+breath
    oval(d,(x-12,y-5,x+12,y+5),accent,ink,2)
 if kind=='dragon':
  for x in (42,86):poly(d,[(x-8,56),(x-1,27+breath),(x+11,56)],ink);poly(d,[(x-4,55),(x,34+breath),(x+7,55)],accent)
 if kind=='moth':
  for side in (-1,1):
   x=64+side*37;oval(d,(x-16,43+breath,x+16,84),accent,ink,2.4)
   oval(d,(x-10,52+breath,x+10,68),light)
 if kind=='cloud':
  for x,y,r in [(38,58,19),(56,42,22),(80,47,21),(94,66,16)]:oval(d,(x-r,y-r+breath,x+r,y+r),base,ink,2.2)
 if kind=='star':
  star(d,64,54+breath,45,ink);star(d,64,54+breath,40,base)
 # body & feet
 oval(d,(31,95,56,114),shade,ink,2);oval(d,(72,95,97,114),shade,ink,2)
 oval(d,(28,top,100,109),base,ink,2.5)
 oval(d,(41,73,88,104),belly)
 oval(d,(33,66,46,87),base,ink,1.6);oval(d,(83,66,96,87),base,ink,1.6)
 # top accents
 if kind=='leaf':
  leaf(d,58,37+breath,14,accent,ink);leaf(d,74,32+breath,12,light,ink)
 if kind=='unicorn':
  poly(d,[(57,47),(64,19+breath),(72,47)],ink);poly(d,[(60,45),(64,26+breath),(69,45)],accent);line(d,[(61,35+breath),(67,39+breath)],shade,1.5)
 if kind=='chick': 
  leaf(d,64,40+breath,11,accent,ink)
 if kind=='moth':
  line(d,[(52,47),(46,30+breath),(40,28+breath)],ink,2);line(d,[(76,47),(82,30+breath),(88,28+breath)],ink,2)
 if kind=='dragon':
  star(d,64,53+breath,6,accent,4)
 if kind=='bat':
  oval(d,(57,46+breath,71,53+breath),accent)
 # eyes, highlights, cheeks
 eyes= [48,80]
 blink=abs(phase-math.pi)<.24
 for x in eyes:
  if blink:line(d,[(x-4,65),(x,67),(x+4,65)],ink,2)
  else:oval(d,(x-4,61+breath,x+4,70+breath),ink);oval(d,(x-2,62+breath,x,64+breath),'#FFFCF1')
  oval(d,(x-6,73,x+5,78),mix('#EB8F9C',base,.30))
 if kind=='chick':poly(d,[(58,69),(70,69),(64,77)],ink);poly(d,[(60,70),(68,70),(64,74)],'#F89E53')
 else:line(d,[(59,71),(62,74),(64,72),(66,74),(69,71)],ink,1.65)
 return im.resize((N,N),Image.Resampling.LANCZOS)

def rarity_folder(i,t):return f'{i:02d}_{t[0]}'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
# load legacy metadata only; no old artwork reused.
with ZipFile(SOURCE) as z:
 rows=list(csv.DictReader(StringIO(z.read('eggpack/manifest.csv').decode())))
byrar={t[0]:(i,t) for i,t in enumerate(TIERS)}
motifs=['Ribbonbloom','Leaflace','Petal Pop','Starbud','Starlace','Flowerdrop','Fernbell','Meadowband','Blossom Dot','Wishstar']
mapping=[]; reps={}
for row in rows:
 index=int(row['index']);i,t=byrar[row['rarity']]
 folder=rarity_folder(i,t)
 name=f'{t[1]} {motifs[index%len(motifs)]} {index:04d}'
 file=f'egg_{index:04d}.png';p128=Path('eggs/128px')/folder/file;p48=Path('eggs/48px')/folder/file
 im=egg(index,i,t[2],t[3])
 save(im,OUT/p128);save(im.resize((48,48),Image.Resampling.LANCZOS),OUT/p48)
 reps.setdefault(i,(index,im))
 mapping.append({**row,'display_rarity':t[1],'new_name':name,'master_png':p128.as_posix(),'legacy_png':p48.as_posix(),'motif':motifs[index%len(motifs)],'anchor_x':64,'anchor_y':114,'hatch_profile':folder})
with (OUT/'egg_manifest.csv').open('w',newline='') as f:
 writer=csv.DictWriter(f,fieldnames=mapping[0]);writer.writeheader();writer.writerows(mapping)
print('Eggs done',len(mapping),flush=True)
# pet prototype, neutral PNG + 8 frame idle, show anchor at bottom center.
pets=[]
for i,t in enumerate(TIERS):
 folder=rarity_folder(i,t);slug=t[4].lower();p=OUT/'pets'/'prototype'/slug
 base=pet(i,t[2],t[3],t[5]);save(base,p/'portrait_128.png')
 frames=[pet(i,t[2],t[3],t[5],2*math.pi*j/8) for j in range(8)]
 sheet=Image.new('RGBA',(128*4,128*2))
 for j,im in enumerate(frames):sheet.alpha_composite(im,((j%4)*128,(j//4)*128))
 save(sheet,p/'idle_4x2_128px.png')
 frames[0].save(p/'idle_preview.webp',save_all=True,append_images=frames[1:],duration=125,loop=0,lossless=True)
 pets.append({'species_id':f'pet_{i:02d}_{slug}','name':t[4],'tier':t[0],'display_tier':t[1],'archetype':t[5],'sprite':str((p/'portrait_128.png').relative_to(OUT)),'idle_sheet':str((p/'idle_4x2_128px.png').relative_to(OUT)),'frame_size':[128,128],'anchor':[64,114],'idle_fps':8,'status':'PROTOTYPE — replace/refine with approved PixelLab sprites'})
(OUT/'pet_manifest.json').write_text(json.dumps(pets,indent=2))
print('Pets done',flush=True)
def alpha_layer(im,opacity):
 if opacity>=1:return im
 copy=im.copy();copy.putalpha(copy.getchannel('A').point(lambda x:int(x*max(0,opacity))));return copy
def paste_center(dst,im,center,scale=1,angle=0,opacity=1):
 w=max(1,round(im.width*scale));h=max(1,round(im.height*scale));im=im.resize((w,h),Image.Resampling.LANCZOS)
 if angle:im=im.rotate(angle,Image.Resampling.BICUBIC,expand=True)
 dst.alpha_composite(alpha_layer(im,opacity),(round(center[0]-im.width/2),round(center[1]-im.height/2)))
def hatch_frame(i,t,eggim,petim,frame,withpet=False):
 tm=frame/30;out=Image.new('RGBA',(256,256));d=ImageDraw.Draw(out)
 base,accent=rgb(t[2]),rgb(t[3]);ink=mix(base,'#45384A',.72);r=random.Random(42+i)
 # backgroundless sparkle particles, deliberately light and airy
 if tm<1.7:
  shake=(max(0,tm-.3)/1.4)**2
  a=math.sin(tm*35)*shake*9;dx=math.sin(tm*27)*shake*7
  paste_center(out,eggim,(128+dx,140),1.15+math.sin(tm*19)*shake*.04,a)
  if tm>.80:
   # crack path uses same visual anchor; dark outline and inner shell highlight
   length=min(1,(tm-.80)/.65);pts=[(128+dx,87),(123+dx,102),(132+dx,112),(123+dx,125),(135+dx,138)]
   for k in range(int(4*length)):
    d.line([pts[k],pts[k+1]],fill=ink,width=2)
  if tm>1.25:
   for j in range(5+i//3):
    a0=j*2*math.pi/(5+i//3)+tm*.3;rho=70+4*math.sin(tm*14+j)
    x=128+math.cos(a0)*rho;y=140+math.sin(a0)*rho
    d.polygon([(x,y-3),(x+1,y-1),(x+4,y),(x+1,y+1),(x,y+3),(x-1,y+1),(x-4,y),(x-1,y-1)],fill=(*accent,180))
 else:
  dt=tm-1.7
  flash=max(0,1-dt/.23)
  if flash:
   d.ellipse((62+dt*65,74+dt*65,194-dt*65,206-dt*65),fill=(*mix(accent,'#FFF9EA',.65),int(flash*135)))
  # shell pieces from original flat primitives; reusable color profile
  for k in range(8+i//3):
   angle=(math.pi*2*k/(8+i//3)+r.uniform(-.2,.2))
   radius=22+dt*(50+r.uniform(22,58));x=128+math.cos(angle)*radius;y=140+math.sin(angle)*radius+dt*dt*24
   size=(8+r.uniform(3,7))*max(0,1-dt/1.25)
   if size>0:
    d.polygon([(x+math.cos(angle+j*2.1)*size,y+math.sin(angle+j*2.1)*size) for j in range(3)],fill=(*base,int(255*max(0,1-dt/1.25))),outline=(*ink,int(225*max(0,1-dt/1.25))))
  for k in range(10+i):
   a=2*math.pi*k/(10+i)+r.random()*.3;radius=36+dt*70+r.random()*16;x=128+math.cos(a)*radius;y=140+math.sin(a)*radius
   size=(4+r.random()*4)*max(0,1-dt/1.4)
   if size>0:
    c=(*accent,int(255*max(0,1-dt/1.4)));d.polygon([(x,y-size),(x+size*.22,y-size*.22),(x+size,y),(x+size*.22,y+size*.22),(x,y+size),(x-size*.22,y+size*.22),(x-size,y),(x-size*.22,y-size*.22)],fill=c)
  if withpet:
   # actual selectable pet layer; fixed baseline with one reveal bounce
   p=min(1,dt/.28);sc=.55+.60*p+.12*math.sin(p*math.pi)
   bounce=math.sin(min(dt/.5,1)*math.pi)*17
   paste_center(out,petim,(128,140-bounce),sc,0,min(1,dt/.12))
 return out
# Compatibility sheets using one representative egg/profile plus optional prototype pet preview.
for i,t in enumerate(TIERS):
 folder=rarity_folder(i,t);repindex,im=reps[i];pim=pet(i,t[2],t[3],t[5])
 for tag,wp in [('egg_only',False),('with_pet',True)]:
  dest=OUT/'hatch'/folder/tag;dest.mkdir(parents=True,exist_ok=True)
  sheet=Image.new('RGBA',(3072,2048));frames=[]
  for j in range(96):
   frame=hatch_frame(i,t,im,pim,j,wp)
   sheet.alpha_composite(frame,((j%12)*256,(j//12)*256))
   if j%2==0:frames.append(frame)
  save(sheet,dest/'spritesheet_12x8_256px.png')
  frames[0].save(dest/'preview_transparent.webp',save_all=True,append_images=frames[1:],duration=67,loop=0,lossless=True)
 print('Hatch',folder,flush=True)
profiles={'fps':30,'duration_seconds':3.2,'frame_count':96,'cell':[256,256],'columns':12,'rows':8,'order':'row-major','burst_frame':51,'burst_seconds':1.7,'egg_anchor':[64,114],'pet_anchor':[64,114],'stage_center':[128,140],'source_legacy_raw_frame_size':[768,768],'note':'Sheets use one representative egg per profile and prototype pet. For arbitrary eggs/pets recreate timed crack/shake/particle overlays in engine; never substitute a different-looking egg with the representative sheet on reveal. 768 frames intentionally not duplicated. Previews are 15fps, intended for review not runtime.','profiles':[{ 'legacy_tier':t[0],'display_tier':t[1],'directory':rarity_folder(i,t),'representative_egg_id':reps[i][0],'example_pet_id':pets[i]['species_id'],'egg_only_sheet':f'hatch/{rarity_folder(i,t)}/egg_only/spritesheet_12x8_256px.png','with_pet_sheet':f'hatch/{rarity_folder(i,t)}/with_pet/spritesheet_12x8_256px.png'} for i,t in enumerate(TIERS)]}
(OUT/'hatch_profiles.json').write_text(json.dumps(profiles,indent=2))
# original synthetic audio, no existing recordings. soft taps, eggshell crackle, harp-like glass chimes
SR=48000
def tone(f,dur,volume=.2,decay=9,shape=0):
 t=np.arange(int(SR*dur))/SR;a=np.minimum(1,t/.007)*np.exp(-decay*t);a*=np.minimum(1,(dur-t)/.025)
 return volume*a*(np.sin(2*np.pi*f*t)+.22*np.sin(2*np.pi*2*f*t+.1)+shape*.13*np.sin(2*np.pi*3.01*f*t))
def noise(dur,vol=.1,seed=0,decay=30):
 r=np.random.default_rng(seed);t=np.arange(int(SR*dur))/SR;v=r.normal(0,1,len(t));v=np.convolve(v,np.ones(7)/7,'same');return vol*v*np.exp(-decay*t)*np.minimum(1,t/.003)
def add(a,b,t):
 start=int(t*SR);end=min(len(a),start+len(b))
 if end>start:a[start:end]+=b[:end-start]
def write_audio(fname,a):
 fade=int(.01*SR);a[:fade]*=np.linspace(0,1,fade);a[-fade:]*=np.linspace(1,0,fade)
 peak=max(1e-9,np.max(np.abs(a)));a=a/max(1,peak/.75)
 p=OUT/'audio';p.mkdir(exist_ok=True)
 path=p/(fname+'.wav')
 with wave.open(str(path),'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes(np.int16(np.clip(a,-1,1)*32767).tobytes())
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(path),'-c:a','libvorbis','-q:a','5',str(p/(fname+'.ogg'))],check=True)
 return path
def cue(n,duration):return np.zeros(round(duration*SR))
a=cue('shake',.45);add(a,tone(160,.2,.15,16),0);add(a,tone(192,.2,.12,16),.18);write_audio('egg_wiggle',a)
a=cue('crack',.32);add(a,noise(.12,.4,4,36),.03);add(a,tone(280,.15,.11,23),.03);add(a,noise(.08,.31,11,45),.13);write_audio('shell_crack',a)
a=cue('pop',.65);add(a,tone(240,.32,.24,16),0);add(a,tone(610,.4,.15,8),.026);add(a,noise(.13,.22,7,24),.025);write_audio('shell_pop',a)
a=cue('reveal',.95)
for j,f in enumerate([523.25,659.25,783.99,1046.5]):add(a,tone(f,.55,.13,7,1),j*.08)
write_audio('pet_reveal',a)
for i,t in enumerate(TIERS):
 a=cue('hatch',3.2)
 for j,start in enumerate([.30,.68,1.02,1.28,1.49]):
  add(a,tone(170+j*13,.15,.08+j*.012,19),start);add(a,noise(.11,.16+j*.032,i*11+j,35),start)
 add(a,tone(250,.23,.23,16),1.7);add(a,noise(.22,.31,i+84,25),1.7)
 root=[392,440,466.16,493.88,523.25,440,349.23,587.33,659.25,329.63,523.25,587.33][i]
 steps=[0,4,7,12] if i%3 else [0,5,7,12]
 if i>=8:steps+=[16,19]
 for j,step in enumerate(steps):
  add(a,tone(root*2**(step/12),.67,.115 if j<4 else .065,5.8,1),1.78+j*.105)
 if i>=4:add(a,tone(root/2,.75,.095,4),1.78)
 write_audio(f'hatch_{rarity_folder(i,t).lower()}',a)
print('Audio done',flush=True)
# contact sheet preview from true assets
preview=Image.new('RGB',(1440,1080),'#FFF5DF');d=ImageDraw.Draw(preview)
try: title=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',35);label=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',18);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
except:title=label=small=None
d.text((35,24),'MOCHI HOLLOW  |  EGGS + PET ART PROTOTYPES',fill='#544659',font=title)
d.text((35,76),'Original soft-outline palette • 12 legacy rarity profiles • 2,222 remapped egg variants',fill='#675B6F',font=label)
for i,t in enumerate(TIERS):
 col=i%4;row=i//4;x=col*350+25;y=row*315+115
 d.rounded_rectangle((x,y,x+340,y+299),radius=18,fill='#FFFCF0',outline='#E4D6C8',width=2)
 for j,r0 in enumerate([v for v in mapping if v['rarity']==t[0]][:3]):
  im=Image.open(OUT/r0['master_png']).resize((93,93),Image.Resampling.LANCZOS);preview.paste(im,(x+10+j*105,y+13),im)
 im=Image.open(OUT/pets[i]['sprite']).resize((150,150),Image.Resampling.LANCZOS);preview.paste(im,(x+95,y+95),im)
 d.text((x+16,y+245),f'{t[1]} / {t[4]}',fill='#534456',font=label)
 d.text((x+16,y+272),t[0]+' • prototype',fill='#837384',font=small)
preview.save(OUT/'style_preview.png')
print('Preview done',flush=True)
