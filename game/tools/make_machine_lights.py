# The lit parts of the machines (letters, bulbs, lamps, windows), cut from their map drawings. The game lays them above the night shade. Run from game/.
import numpy as np
from PIL import Image
D='public/assets/mochi_hollow/world/machines/'
# x0,y0,x1,y1 in one 256px frame, strength; windows fade out downwards so a Mochi in front of the machine is not lit through
PARTS={'capsule':[(74,72,186,158,.8),(64,54,192,70,1),(140,158,192,182,.85),(84,2,174,54,.45)],
 'mart':[(60,72,184,170,.75),(192,84,226,170,.85),(20,20,236,66,.8)],
 'claw':[(64,64,182,172,.8),(54,52,200,70,.7),(54,70,66,170,.7),(178,70,200,170,.7),(90,2,166,60,.45)],
 'pusher':[(56,83,191,172,.75),(38,88,52,168,1),(195,88,209,168,1),(44,45,204,86,1),(80,2,166,45,.4)]}
for k,parts in PARTS.items():
    a=np.array(Image.open(D+k+'.png').convert('RGBA')).astype(float); out=np.zeros_like(a)
    for fy in range(a.shape[0]//256):
        for fx in range(8):
            f=a[fy*256:fy*256+256,fx*256:fx*256+256]; m=np.zeros((256,256))
            for x0,y0,x1,y1,s in parts:
                p=np.full((y1-y0,x1-x0),float(s))
                if y1>=158: p*=np.clip((y1-np.arange(y0,y1))/45,0,1)[:,None]
                m[y0:y1,x0:x1]=np.maximum(m[y0:y1,x0:x1],p)
            if k=='mart':   # the whole sign: letters at full strength on their dark board
                sign=np.zeros((256,256),bool); sign[20:66,20:236]=True
                m=np.where(sign,1,m)
            o=f.copy(); o[...,3]=f[...,3]*m; out[fy*256:fy*256+256,fx*256:fx*256+256]=o
    Image.fromarray(out.round().astype('uint8')).save(D+k+'_lit.png',optimize=True)
