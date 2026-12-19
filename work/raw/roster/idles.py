"""Download idle clips (parallel), report drift, and build a review strip. idles.py <jobs.txt> <strip.png>"""
import sys,os,io,urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageDraw,ImageChops
jobs=[l.split() for l in open(sys.argv[1]) if l.strip()]
def get(a):
    i,j,n=a; p=f'idle/{i}_{n}.png'
    if not os.path.exists(p):
        r=urllib.request.Request(f'https://api.pixellab.ai/mcp/images/{j}/download?index={n}',headers={'User-Agent':'asset-fetch'})
        b=urllib.request.urlopen(r,timeout=60).read(); Image.open(io.BytesIO(b)).verify(); open(p,'wb').write(b)
os.makedirs('idle',exist_ok=True)
with ThreadPoolExecutor(8) as ex: list(ex.map(get,[(i,j,n) for i,j in jobs for n in range(9)]))
S=Image.new('RGB',(8*170+60,len(jobs)*172),(196,216,160)); d=ImageDraw.Draw(S)
for r,(i,_) in enumerate(jobs):
    F=[Image.open(f'idle/{i}_{n}.png').convert('RGBA') for n in range(9)]; b=[f.getbbox() for f in F]
    mad=lambda a,c: sum(sum(k*v for k,v in enumerate(ch.histogram())) for ch in ImageChops.difference(a,c).split())/(128*128*4)
    print(i,F[0].size,'feet',[x[3] for x in b],'minL',min(x[0] for x in b),'maxR',max(x[2] for x in b),'minT',min(x[1] for x in b),'step',[round(mad(F[k],F[k+1]),1) for k in range(8)],'7->0',round(mad(F[7],F[0]),1))
    d.text((4,r*172+70),i,fill=(0,0,0))
    for n in range(8):
        a=F[n].resize((168,168),0); S.paste(a,(60+n*170,r*172),a)
S.save(sys.argv[2])
