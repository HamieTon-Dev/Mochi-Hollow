import sys,os
from PIL import Image,ImageDraw
D,O=sys.argv[1:3]; fs=sys.argv[3:] or sorted(f[:-4] for f in os.listdir(D) if f[0]=='T'); C=6; W=258
s=Image.new('RGB',(C*W,-(-len(fs)//C)*275),(196,216,160)); d=ImageDraw.Draw(s)
for n,i in enumerate(fs):
    x,y=n%C*W,n//C*275; a=Image.open(f'{D}/{i}.png').convert('RGBA'); bb=a.getbbox(); a=a.resize((256,256),0); s.paste(a,(x,y),a); d.text((x+60,y+258),f'{i} {bb}',fill=(0,0,0))
s.save(O)
