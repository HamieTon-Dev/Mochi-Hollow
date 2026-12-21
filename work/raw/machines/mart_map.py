# Puts the MOCHI MART letters on the map drawing of the vending machine and on its 8 frames (0 generations).
import sys, numpy as np
from PIL import Image
R='../work/raw/machines/'; V='public/assets/mochi_hollow/world/vending/'
lit=np.array(Image.open(V+'letters.png').convert('RGBA')); dim=np.array(Image.open(V+'cabinet.png').convert('RGBA'))[:72]; mask=lit[...,3]>0
spans=[(28,23),(52,20),(73,20),(94,21),(116,13),(138,23),(162,20),(183,20),(204,19)]
base=np.array(Image.open(R+'v2_vending.png').convert('RGBA'))
def redo(path,k=None):
    a=np.array(Image.open(path).convert('RGBA')); src0=a.copy(); L,T,Rr,B=74,20,184,66
    for y in range(T,B+1):
        side=[src0[y,x] for x in list(range(L-6,L-1))+list(range(Rr+2,Rr+7)) if src0[y,x,3]>0 and src0[y,x,:3].min()>195 and int(src0[y,x,0])>=int(src0[y,x,1])]
        a[y,L:Rr]=(*np.median([c[:3] for c in side],axis=0).astype('uint8'),255) if len(side)>2 else a[y-1,128]
    for i,(x,w) in enumerate(spans):
        s=lit if k is None or i<=k*1.6 else dim
        m=np.zeros_like(mask); m[:,x:x+w]=mask[:,x:x+w]; ys,xs=np.where(m); a[ys+4,xs+2]=s[ys,xs]
    return Image.fromarray(a)
still=redo(R+'v2_vending.png'); still.save(R+'v3_mochi_mart.png'); fr=[redo(R+f'anim/vending_{i}.png',i) for i in range(1,9)]
for i,f in enumerate(fr,1): f.save(R+f'anim/mart_{i}.png')
o=Image.new('RGBA',(768,256),(200,225,190,255))
for i,f in enumerate((still,fr[2],fr[7])): o.alpha_composite(f,(i*256,0))
o.resize((1536,512),Image.NEAREST).save(sys.argv[1])
