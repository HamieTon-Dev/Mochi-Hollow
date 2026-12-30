"""Downloads the 2 x 2 idle clips and cuts them.  py idles.py [biome]  Job ids come from this session's log and stay in jobs.json."""
import glob, json, os, pathlib, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
H = pathlib.Path(__file__).resolve().parent; S = json.loads((H / 'sheets.json').read_text()); U = {v: k for k, v in json.loads((H / 'uploads.json').read_text()).items()}
J = H / 'jobs.json'; jobs = json.loads(J.read_text()) if J.exists() else {}; use = {}
log = glob.glob(os.path.expanduser('~/.claude/projects/*/356c014f-0e70-48d1-b900-9514c6021ab7.jsonl'))
for l in open(log[0], encoding='utf-8') if log else []:
    if 'animate_image' not in l and 'job_id' not in l: continue
    try: c = json.loads(l).get('message', {}).get('content')
    except Exception: continue
    for x in c if isinstance(c, list) else []:
        if x.get('type') == 'tool_use' and x['name'].endswith('animate_image') and x['input'].get('first_frame_url') in U: use[x['id']] = U[x['input']['first_frame_url']]
        elif x.get('type') == 'tool_result' and x.get('tool_use_id') in use:
            m = re.search(r'job_id: ([0-9a-f-]{36})', json.dumps(x['content']))
            if m: jobs[use[x['tool_use_id']]] = m[1]
J.write_text(json.dumps(dict(sorted(jobs.items())), indent=1)); (H / 'idle').mkdir(exist_ok=True); (H / 'clip').mkdir(exist_ok=True)
pick = sys.argv[1] if len(sys.argv) > 1 else ''
def get(a):
    k, n = a; p = H / f"clip/{k.replace(' ', '_')}_{jobs[k][:8]}_{n}.png"
    try:
        if not p.exists(): p.write_bytes(urllib.request.urlopen(urllib.request.Request(f'https://api.pixellab.ai/mcp/images/{jobs[k]}/download?index={n}', headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read())
        q = Image.open(p).convert('RGBA'); assert q.size == (256, 256)
        for i, s in enumerate(S[k]['names']): q.crop((i % 2 * 128, i // 2 * 128, i % 2 * 128 + 128, i // 2 * 128 + 128)).save(H / f'idle/{s.lower()}_{n}.png')
    except Exception as e: return f'{k} {n} {e}'
mine = [k for k in jobs if k.startswith(pick)]
with ThreadPoolExecutor(8) as ex: print(len(mine), 'sheets; problems', [m for m in ex.map(get, [(k, n) for k in mine for n in range(1, 8)]) if m][:5])
names = [s.lower() for k in sorted(mine) for s in S[k]['names']]; C = 76; per = 3; o = Image.new('RGB', (per * 8 * C, (len(names) + per - 1) // per * (C + 10)), (160, 190, 130)); d = ImageDraw.Draw(o)
for k, s in enumerate(names):
    for n in range(8):
        p = H / (f'front/{s}.png' if n == 0 else f'idle/{s}_{n}.png')
        if p.exists(): im = Image.open(p).convert('RGBA').resize((C, C), Image.BOX); o.paste(im, ((k % per * 8 + n) * C, k // per * (C + 10) + 10), im)
    d.text((k % per * 8 * C + 2, k // per * (C + 10)), s, fill=(30, 20, 40))
o.save(H / 'strips.png')
