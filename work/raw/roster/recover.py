"""Recover idles already paid for: job ids from the stopped artists' call logs; frame 0 is the input front, so match by pixels."""
import json,re,glob,io,os,sys,time,urllib.request,urllib.error
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
T=sys.argv[1]; B=['petal_creek','honey_orchard','tide_lagoon','starlight_grotto']
jobs=set()
for f in glob.glob(T+'/*.jsonl'):
    use=set()
    for l in open(f,encoding='utf-8',errors='replace'):
        if 'animate_image' not in l and 'job_id' not in l: continue
        try: c=json.loads(l).get('message',{}).get('content')
        except Exception: continue
        for x in c if isinstance(c,list) else []:
            if x.get('type')=='tool_use' and x['name'].endswith('__animate_image'): use.add(x['id'])
            elif x.get('type')=='tool_result' and x.get('tool_use_id') in use:
                m=re.search(r'job_id"?:\s*"?([0-9a-f-]{36})',json.dumps(x['content']).replace('\\',''))
                if m: jobs.add(m[1])
print('idle jobs found',len(jobs))
px=lambda im:(lambda a:bytes(v for p in a.getdata() for v in (p if p[3] else (0,0,0,0))))(im.convert('RGBA'))
key={px(Image.open(p)):(b,os.path.basename(p)[:-4]) for b in B for p in glob.glob(f'{b}/front/T*.png')}
def get(j,n):
    for _ in range(12):
        try: return urllib.request.urlopen(urllib.request.Request(f'https://api.pixellab.ai/mcp/images/{j}/download?index={n}',headers={'User-Agent':'asset-fetch'}),timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code!=423: return None
            time.sleep(5)
def one(j):
    F=[get(j,n) for n in range(9)]
    if None in F: return j,None,'no frames'
    k=key.get(px(Image.open(io.BytesIO(F[0]))))
    if not k: return j,None,'no match'
    b,i=k; os.makedirs(f'{b}/idle',exist_ok=True); os.makedirs(f'{b}/jobs_idle',exist_ok=True)
    for n,v in enumerate(F): assert Image.open(io.BytesIO(v)).size==(128,128); open(f'{b}/idle/{i}_{n}.png','wb').write(v)
    open(f'{b}/jobs_idle/{i}.txt','w').write(f'{i} {j}\n'); return j,k,'ok'
with ThreadPoolExecutor(8) as ex: R=list(ex.map(one,sorted(jobs)))
ok=[k for _,k,_ in R if k]
print('recovered',len(ok),'unique',len(set(ok)),{b:sum(k[0]==b for k in set(ok)) for b in B}); print([r for r in R if not r[1]])
json.dump({f'{k[0]}/{k[1]}':j for j,k,_ in R if k},open('jobs_idles.json','w'),indent=1,sort_keys=True)
