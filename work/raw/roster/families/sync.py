"""Families (angel, fairy, elemental) and land Mochi: reads the ids of my drawing and animation jobs from this session's log, downloads what is new and shows it.
py sync.py fronts [prefix]   |   py sync.py pack <upload url> [prefix]   |   py sync.py idles [prefix]"""
import glob,json,os,pathlib,re,sys,io,subprocess,urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageDraw
H=pathlib.Path(__file__).resolve().parent
def load(n): p=H/n; return json.loads(p.read_text()) if p.exists() else {}
REN=load('renames.json')
sheets,ups,anims=load('sheets.json'),load('uploads.json'),load('anims.json');back={v:k for k,v in ups.items()};use={}
for l in open(glob.glob(os.path.expanduser('~/.claude/projects/*/356c014f-0e70-48d1-b900-9514c6021ab7.jsonl'))[0],encoding='utf-8'):
    if 'animate_image' not in l and '1_direction' not in l and 'job_id' not in l and 'frame review' not in l: continue
    try:c=json.loads(l).get('message',{}).get('content')
    except Exception:continue
    for x in c if isinstance(c,list) else []:
        if x.get('type')=='tool_use':
            i=x.get('input',{})
            if x['name'].endswith('1_direction_object') and re.match(r'(an|fa|el|lm) ',i.get('name') or ''): use[x['id']]=('s',i['name'])
            elif x['name'].endswith('animate_image') and i.get('first_frame_url') in back: use[x['id']]=('a',back[i['first_frame_url']])
        elif x.get('type')=='tool_result' and x.get('tool_use_id') in use:
            t=json.dumps(x['content']);k,n=use[x['tool_use_id']];m=re.search(r'\bid: ([0-9a-f-]{36})',t)
            if m and k=='s': g,names=n.split(' | ');sheets[g]={'id':m[1],'names':[REN.get(g+'|'+x,REN.get(x,x)) for x in names.split()]}
            elif m: anims[n]=m[1]
def save(): (H/'sheets.json').write_text(json.dumps(dict(sorted(sheets.items())),indent=0));(H/'uploads.json').write_text(json.dumps(ups,indent=0));(H/'anims.json').write_text(json.dumps(anims,indent=0))
save();mode=sys.argv[1];args=sys.argv[2:];url=args.pop(0) if mode=='pack' else '';pick=tuple(args) or ('',);G=[g for g in sorted(sheets) if g.startswith(pick)]
dl=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read()
if mode=='fronts':
    def f(a):
        g,i=a;p=H/f"front/{sheets[g]['names'][i].lower()}.png"
        if not p.exists():
            try: p.write_bytes(dl(f"https://backblaze.pixellab.ai/file/pixellab-characters/objects/a6978ee3-1083-4343-ade4-3bd117bc6223/{sheets[g]['id']}/rotations/frame_{i}.png"))
            except Exception as e: return f'{g} {i} {e}'
    with ThreadPoolExecutor(12) as ex: bad=[r for r in ex.map(f,[(g,i) for g in G for i in range(4)]) if r]
    C=118;W=16;o=Image.new('RGB',(W*C,(len(G)*4+W-1)//W*(C+12)),(165,195,150));d=ImageDraw.Draw(o);k=0
    for g in G:
        for n in sheets[g]['names']:
            p=H/f'front/{n.lower()}.png'
            if p.exists(): im=Image.open(p).convert('RGBA').resize((C,C),Image.LANCZOS);o.paste(im,(k%W*C,k//W*(C+12)),im)
            d.text((k%W*C+2,k//W*(C+12)+C),n,fill=(30,20,40));k+=1
    o.save(H/'review.png');print(len(G),'sheets',o.size,'missing',len(bad),bad[:2])
if mode=='pack':
    for g in G:
        if g in ups or g in anims: continue
        S=Image.new('RGBA',(256,256))
        for i,n in enumerate(sheets[g]['names']): S.alpha_composite(Image.open(H/f'front/{n.lower()}.png').convert('RGBA'),(i%2*128,i//2*128))
        S.save(H/'pack.png');r=subprocess.run(['curl','-sS','-F',f'file=@{H}/pack.png',url],capture_output=True,text=True).stdout;ups[g]=json.loads(r)['ref'];print(g,ups[g][7:])
    save()
if mode=='idles':
    G=[g for g in G if g in anims]
    def f(a):
        g,n=a
        if (H/f"idle/{sheets[g]['names'][3].lower()}_{n}.png").exists(): return
        try: q=Image.open(io.BytesIO(dl(f'https://api.pixellab.ai/mcp/images/{anims[g]}/download?index={n}'))).convert('RGBA');assert q.size==(256,256)
        except Exception as e: return f'{g} {n} {e}'
        for i,s in enumerate(sheets[g]['names']): q.crop((i%2*128,i//2*128,i%2*128+128,i//2*128+128)).save(H/f'idle/{s.lower()}_{n}.png')
    with ThreadPoolExecutor(12) as ex: bad=[r for r in ex.map(f,[(g,n) for g in G for n in range(1,8)]) if r]
    names=[s.lower() for g in G for s in sheets[g]['names']];C=72;per=4;o=Image.new('RGB',(per*5*C,(len(names)+per-1)//per*C),(160,190,130))
    for k,s in enumerate(names):
        for c,n in enumerate((0,2,4,5,6)):
            p=H/(f'front/{s}.png' if n==0 else f'idle/{s}_{n}.png')
            if p.exists(): im=Image.open(p).convert('RGBA').resize((C,C),Image.BOX);o.paste(im,((k%per*5+c)*C,k//per*C),im)
    o.save(H/'strips.png');print(len(G),'clips',o.size,'missing',len(bad),bad[:3])
