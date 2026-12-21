"""Download finished drawings.   py get.py  reads jobs.json {group: [id, "name name name"]} and writes <name>.png; one sheet per run for a look."""
import json,sys,io,urllib.request,concurrent.futures as cf,zipfile
from PIL import Image
U='https://backblaze.pixellab.ai/file/pixellab-characters/objects/a6978ee3-1083-4343-ade4-3bd117bc6223/%s/rotations/%s.png'
jobs=json.load(open('jobs.json'));want=sys.argv[2:] or list(jobs)
def get(u):
    r=urllib.request.Request(u,headers={'User-Agent':'game-tools'});return urllib.request.urlopen(r,timeout=60).read()
def one(a):
    oid,n,i,many=a
    try: b=get(U%(oid,f'frame_{i}') if many else f'https://api.pixellab.ai/mcp/objects/{oid}/download')
    except Exception as e: return n,str(e)
    if b[:2]==b'PK': z=zipfile.ZipFile(io.BytesIO(b));b=z.read([x for x in z.namelist() if x.endswith('.png')][0])
    im=Image.open(io.BytesIO(b)).convert('RGBA');im.save(n+'.png');return n,im.size
L=[(jobs[g][0],n,i,len(jobs[g][1].split())>1) for g in want for i,n in enumerate(jobs[g][1].split())]
with cf.ThreadPoolExecutor(12) as ex:
    for n,s in ex.map(one,L):
        if isinstance(s,str): print(n,s[:80])
C=int(sys.argv[1]);ns=[a[1] for a in L];ims=[]
import pathlib
for n in ns:
    if pathlib.Path(n+'.png').exists(): ims.append((n,Image.open(n+'.png')))
from PIL import ImageDraw
W=min(10,len(ims));S=Image.new('RGB',(W*C,((len(ims)-1)//W+1)*(C+14)),'#b9d9b0');d=ImageDraw.Draw(S)
for i,(n,im) in enumerate(ims):
    im=im.resize((C,C),Image.LANCZOS if im.width>C else Image.NEAREST);S.paste(im,(i%W*C,i//W*(C+14)),im);d.text((i%W*C+4,i//W*(C+14)+C),n,fill='#222')
S.save('look.png');print(S.size)
