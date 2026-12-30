# blue pony -> mint: keeps it clearly our own
import glob,shutil,os,numpy as np
from PIL import Image
for p in ['front/rainbowfall.png']+sorted(glob.glob('idle/rainbowfall_[1-7].png')):
    o=p[:-4]+'.old'
    if not os.path.exists(o): shutil.copy(p,o)
    im=Image.open(o).convert('RGBA');a=im.getchannel('A');h=np.array(im.convert('RGB').convert('HSV')).astype(int)
    m=(h[...,0]>138)&(h[...,0]<166)&(h[...,1]>70);h[...,0][m]-=46;h[...,1][m]=h[...,1][m]*.62;h[...,2][m]=np.minimum(255,h[...,2][m]*1.08+8)
    q=Image.fromarray(h.astype('uint8'),'HSV').convert('RGB');q.putalpha(a);q.save(p)
