import sys,os,cv2,numpy as np
from PIL import Image,ImageDraw,ImageFilter,ImageEnhance
S,OUT=sys.argv[1:3]; os.makedirs(OUT,exist_ok=True); L3=Image.LANCZOS
P=Image.open('public/assets/startup/mochi_hollow_intro.png' if os.path.exists('public/assets/startup/mochi_hollow_intro.png') else 'art/mochi_hollow_intro.png').convert('RGB'); A=np.array(P); rng=np.random.default_rng(7)
def save(m,n,q=90): m.save(f'{OUT}/{n}.webp',quality=q,method=6,alpha_quality=95); print(n,m.size,os.path.getsize(f'{OUT}/{n}.webp')//1024,'KB')
def sat(m,k): 
    a=m.getchannel('A'); r=ImageEnhance.Color(m.convert('RGB')).enhance(k).convert('RGBA'); r.putalpha(a); return r
def trim(n,s,k=1.1):
    m=Image.open(f'{S}/cut/{n}.png').convert('RGBA'); m=m.crop(m.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox()); return sat(m.resize((round(m.width*s),round(m.height*s)),L3),k)
for n in('bubble','honey','mushroom','fox','bunny','star','turtle','flowersL','flowersR'): save(trim(n,1/3),n)
save(trim('hero',1/6),'sprout'); save(trim('branchL',1),'branchL'); save(trim('branchR',1),'branchR')
# hills: the clean band with house and blossom tree; its sky fades out at the top
h=sat(P.crop((0,292,941,656)).convert('RGBA'),1.12); a=np.ones((364,941),np.float32); a[:46]=np.linspace(0,1,46)[:,None]; h.putalpha(Image.fromarray((a*255).astype(np.uint8))); save(h,'hills',88)
# sky, top to horizon, sampled from the open middle of the painting, deeper at the top
c=A[0:600,400:560].astype(np.float32).mean(1); c=cv2.GaussianBlur(c[:,None],(1,0) if False else (0,0),12)[:,0]; t=np.linspace(0,1,600)[:,None]; deep=np.array([150,212,232]); sky=c*(1-.62*(1-t)**1.3)+deep*(.62*(1-t)**1.3)
save(Image.fromarray(np.repeat(np.clip(sky,0,255).astype(np.uint8)[:,None],16,1)),'sky',95)
# lawn: the painting's own grass, quilted taller, sunlit near the horizon
g=A[1488:1672].astype(np.float32); H=900; lawn=np.zeros((H,941,3),np.float32); w=np.zeros((H,941,1),np.float32); y=-30; k=0
while y<H:
    q=g[:, ::-1] if k%2 else g; s1=int(rng.integers(60,400)); s2=s1+430; d=np.abs((np.arange(941)-s1+470)%941-470)/110; u=np.clip(d-.1,0,1)[None,:,None]; p=np.roll(q,s1,1)*u+np.roll(q,s2,1)*(1-u)
    # hide the roll seam
    ph=p.shape[0]; e=np.minimum(np.arange(ph),np.arange(ph)[::-1])/60; e=np.clip(e,0.001,1)[:,None,None]
    y0,y1=max(y,0),min(y+ph,H); lawn[y0:y1]+=(p*e)[y0-y:y1-y]; w[y0:y1]+=np.broadcast_to(e,(ph,941,1))[y0-y:y1-y]; y+=124; k+=1
lawn/=w; low=cv2.GaussianBlur(lawn,(0,0),40); lawn=lawn-low+low.mean((0,1))*.75+low*.25
yy=np.linspace(0,1,H)[:,None,None]; xx=np.linspace(-1,1,941)[None,:,None]
warm=np.array([246,232,150]); shade=np.array([126,160,70]); n=cv2.resize(rng.random((14,7)).astype(np.float32),(941,H),interpolation=cv2.INTER_CUBIC)[...,None]-.5
glow=np.exp(-((xx/.62)**2+((yy-.30)/.26)**2)); lawn=lawn*(1-.70*glow)+np.array([252,240,176])*.72*glow
lawn=lawn*(1-.16*np.clip(1-yy*3,0,1))+warm*.16*np.clip(1-yy*3,0,1); d=np.clip((yy-.55)/.45,0,1)*.22+np.abs(xx)**3*.16; lawn=lawn*(1-d)+shade*d; lawn+=n*13
m=Image.new('L',(941*2,H*2),0); ImageDraw.Draw(m).ellipse((-2600,2,941*2+2600,3400),fill=255); m=m.resize((941,H),L3).filter(ImageFilter.GaussianBlur(1.2))
l=Image.fromarray(np.clip(lawn,0,255).astype(np.uint8)).convert('RGBA'); l=sat(l,1.1); l.putalpha(m); save(l,'lawn',86)
# clouds
def cloud(seed,W,HH):
    r=np.random.default_rng(seed); m=Image.new('L',(W*3,HH*3),0); d=ImageDraw.Draw(m); b=HH*3*.80
    for i in range(6):
        u=(i+.5)/6; rad=HH*3*(.10+.20*np.sin(np.pi*u)**1.2+.11*r.random()); cx=W*3*(.1+.8*u); d.ellipse((cx-rad,b-rad*1.55,cx+rad,b+rad*.35),fill=255)
    d.rounded_rectangle((W*3*.06,b-HH*3*.16,W*3*.94,b+HH*.12),HH*.4,fill=255); m=m.filter(ImageFilter.GaussianBlur(3)).resize((W,HH),L3); yy=np.linspace(0,1,HH)[:,None,None]
    col=np.array([255,254,250])*(1-np.clip(yy*1.5-.65,0,1)*.5)+np.array([214,232,240])*np.clip(yy*1.5-.65,0,1)*.5; o=Image.fromarray(np.broadcast_to(col,(HH,W,3)).astype(np.uint8)).convert('RGBA'); o.putalpha(m.point(lambda v:int(v*.88))); return o
save(cloud(3,300,120),'cloudA'); save(cloud(8,210,84),'cloudB')
# nest: back (eggs painted out), three loose eggs, front rim
E={'egg1':[(270,724),(267,695),(274,665),(287,640),(305,625),(326,618),(348,624),(372,640),(393,662),(406,685),(412,710),(411,729),(395,731),(376,738),(359,749),(350,752),(330,750),(310,746),(295,741),(284,734)],
'egg2':[(391,661),(395,640),(407,615),(425,596),(445,585),(460,584),(479,589),(498,604),(513,625),(521,652),(507,674),(499,700),(497,728),(485,730),(474,735),(462,727),(450,723),(437,726),(430,730),(412,728),(411,700),(404,682)],
'egg3':[(506,734),(497,715),(498,690),(506,670),(520,650),(540,630),(560,618),(582,615),(603,620),(619,635),(631,658),(637,685),(636,702),(634,722),(615,727),(600,736),(585,746),(570,754),(560,754),(545,751),(530,745),(520,738)]}
N=Image.open(f'{S}/cut/nest.png').convert('RGBA'); nx,ny=98,566; N=N.resize((N.width//3,N.height//3),L3); na=np.array(N.getchannel('A')); nh,nw=na.shape; src=A[ny+560:ny+560+nh,nx:nx+nw]
def poly(p,grow=0):
    m=Image.new('L',(nw*4,nh*4),0); ImageDraw.Draw(m).polygon([((x-nx)*4,(y-ny)*4) for x,y in p],fill=255); m=np.array(m.resize((nw,nh),L3)); return cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*grow+1,)*2)) if grow else m
ms={k:poly(v) for k,v in E.items()}; allm=np.maximum.reduce(list(ms.values()))
bk=cv2.inpaint(src,cv2.dilate(allm,np.ones((9,9)))//255*255,5,cv2.INPAINT_TELEA); Y=np.arange(nh)[:,None]+ny
ba=np.where((cv2.dilate(allm,np.ones((7,7)))>30)&(Y<672),0,na); ba=np.where((allm>30)&(Y>=672),255,ba).astype(np.uint8); bk=np.where(((allm>30)&(Y>=672))[...,None],(bk*.0+np.array([112,84,66])).astype(np.uint8),bk)
save(sat(Image.fromarray(np.dstack([bk,ba])),1.1),'nest_back')
for k,m in ms.items():
    big=poly(E[k],9); other=np.maximum.reduce([v for q,v in ms.items() if q!=k]); inner=cv2.erode(m,np.ones((5,5)))
    ext=cv2.inpaint(src,((inner<200)&(big>0)).astype(np.uint8)*255,3,cv2.INPAINT_TELEA); cover=((Y>(706 if k!='egg2' else 655)))*1
    al=np.where(cover==1,big,m); im=np.where((m>200)[...,None],src,ext); o=Image.fromarray(np.dstack([im,al]).astype(np.uint8)); bb=o.getchannel('A').getbbox(); print(k,'box',bb); save(sat(o.crop(bb),1.1),k)
F=[(90,740),(262,716),(270,722),(284,732),(295,740),(310,745),(330,749),(350,751),(358,748),(376,737),(395,730),(411,728),(430,729),(437,725),(450,722),(462,726),(474,734),(485,729),(497,727),(506,733),(520,737),(530,744),(545,750),(560,753),(570,753),(585,745),(600,735),(615,726),(634,721),(645,700),(830,690),(830,900),(90,900)]
fm=np.minimum(poly(F),na); save(sat(Image.fromarray(np.dstack([src,fm])),1.1),'nest_front')
