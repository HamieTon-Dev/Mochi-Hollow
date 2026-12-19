"""Match finished PixelLab jobs to concepts using this session's own call log, then download.
harvest.py fronts|idles [--only biome]   (latest job per concept wins; redo = just draw again)"""
import json,sys,re,os,io,glob,urllib.request,urllib.error,pathlib
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
mode=sys.argv[1]; H=pathlib.Path(__file__).parent; B=['petal_creek','honey_orchard','tide_lagoon','starlight_grotto']
LOG=glob.glob(os.path.expanduser('~/.claude/projects/*/356c014f-0e70-48d1-b900-9514c6021ab7.jsonl'))[0]
up={}
for b in B:
    for f in (['uploads.txt','uploads_fix.txt'] if mode=='fronts' else ['uploads_front.txt']):
        if (H/b/f).exists():
            for l in open(H/b/f):
                i,u=l.split(); up[u]=(b,i)
tool={'fronts':'mcp__pixellab__create_image_pro_flash','idles':'mcp__pixellab__animate_image'}[mode]
use={};job={}
for l in open(LOG,encoding='utf-8'):
    if 'pixellab' not in l and 'job_id' not in l: continue
    try: c=json.loads(l).get('message',{}).get('content')
    except Exception: continue
    for x in c if isinstance(c,list) else []:
        if x.get('type')=='tool_use' and x['name']==tool:
            i=x['input']; s=i.get('style_image'); s=json.loads(s) if isinstance(s,str) else s
            u=(s or {}).get('url') if mode=='fronts' else i.get('first_frame_url')
            if u in up: use[x['id']]=up[u]
        elif x.get('type')=='tool_result' and x.get('tool_use_id') in use:
            m=re.search(r'job_id"?:\s*"?([0-9a-f-]{36})',json.dumps(x['content']).replace('\\',''))
            if m: job[use[x['tool_use_id']]]=m[1]
def get(a):
    (b,i),j,n=a; d=H/b/('front' if mode=='fronts' else 'idle'); d.mkdir(exist_ok=True)
    p=d/(f'{i}.png' if n is None else f'{i}_{n}.png'); mark=d/f'.{p.stem}.{j}'
    if mark.exists(): return 0
    r=urllib.request.Request(f'https://api.pixellab.ai/mcp/images/{j}/download'+('' if n is None else f'?index={n}'),headers={'User-Agent':'asset-fetch'})
    try: v=urllib.request.urlopen(r,timeout=60).read()
    except urllib.error.HTTPError as e:
        if e.code==423: print("not ready",b,i); return 0
        raise
    assert Image.open(io.BytesIO(v)).size==(128,128),i; p.write_bytes(v); mark.touch(); return 1
with ThreadPoolExecutor(8) as ex: got=sum(ex.map(get,[(k,j,n) for k,j in job.items() for n in ([None] if mode=='fronts' else range(9))]))
json.dump({f'{b}/{i}':j for (b,i),j in sorted(job.items())},open(H/f'jobs_{mode}.json','w'),indent=1)
print('matched',len(job),'new files',got,{b:sum(k[0]==b for k in job) for b in B})
