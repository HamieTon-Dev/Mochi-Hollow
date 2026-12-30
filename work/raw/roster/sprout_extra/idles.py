"""Match idle jobs to Mochi from this session's log (by first-frame address), download them, and build review strips."""
import glob, io, json, os, pathlib, re, sys, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
from fronts import SHEETS
who = {f'{o}/rotations/frame_{i}.png': s[1] for o, l in SHEETS for i, s in enumerate(l)}
LOG = glob.glob(os.path.expanduser('~/.claude/projects/*/356c014f-0e70-48d1-b900-9514c6021ab7.jsonl'))[0]
use, job, task = {}, {}, {}
for l in open(LOG, encoding='utf-8'):
    if 'animate_image' not in l and 'job_id' not in l: continue
    for k, j in re.findall(r'task-id>(k\w+)</task-id>.*?job_id: ([0-9a-f-]{36})', l.replace('\\n', ' ')):   # calls that finished in the background
        if k in task: job[task[k]] = j
    try: c = json.loads(l).get('message', {}).get('content')
    except Exception: continue
    for x in c if isinstance(c, list) else []:
        if x.get('type') == 'tool_use' and x['name'].endswith('__animate_image'):
            u = x['input'].get('first_frame_url', ''); k = '/'.join(u.split('/')[-3:])
            if k in who: use[x['id']] = who[k]
        elif x.get('type') == 'tool_result' and x.get('tool_use_id') in use:
            m = re.search(r'job_id: ([0-9a-f-]{36})', json.dumps(x['content']))
            if m: job[use[x['tool_use_id']]] = m[1]
            m = re.search(r'background as task (k\w+)', json.dumps(x['content']))
            if m: task[m[1]] = use[x['tool_use_id']]
pathlib.Path('idle').mkdir(exist_ok=True)
def get(a):
    sid, j, n = a; p = pathlib.Path(f'idle/{sid}_{n}.png')
    if p.exists(): return
    try: v = urllib.request.urlopen(urllib.request.Request(f'https://api.pixellab.ai/mcp/images/{j}/download?index={n}', headers={'User-Agent': 'asset-fetch'}), timeout=60).read()
    except urllib.error.HTTPError as e: return sid
    assert Image.open(io.BytesIO(v)).size == (128, 128); p.write_bytes(v)
with ThreadPoolExecutor(8) as ex: wait = {m for m in ex.map(get, [(s, j, n) for s, j in job.items() for n in range(8)]) if m}
json.dump(dict(sorted(job.items())), open('jobs_idles.json', 'w'), indent=1)
ids = [s[1] for _, l in SHEETS for s in l]
print('jobs', len(job), 'not ready', sorted(wait), 'no job', len([i for i in ids if i not in job]))
done = [i for i in ids if i in job and i not in wait]
for part in range(0, len(done), 20):
    L = done[part:part + 20]; S = Image.new('RGB', (1620, (len(L) + 1) // 2 * 100), (180, 208, 140)); d = ImageDraw.Draw(S)
    for r, s in enumerate(L):
        x0, y = r % 2 * 810, r // 2 * 100; d.text((x0 + 2, y), s, fill=(30, 20, 40))
        for n in range(8):
            f = Image.open(f'idle/{s}_{n}.png').convert('RGBA').resize((98, 98), 0); S.paste(f, (x0 + 2 + n * 100, y + 4), f)
    S.save(f'strip_{part // 20}.png')
