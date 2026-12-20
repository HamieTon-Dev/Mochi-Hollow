"""300 more drawings, 60 per biome (5 per rarity, in order). Reads sheet ids and names from this session's log, keeps them in sheets.json, downloads the fronts.
  py fronts.py [biome]  -> review_<biome>.png"""
import glob, json, os, pathlib, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
HERE = pathlib.Path(__file__).resolve().parent; BASE = 'https://backblaze.pixellab.ai/file/pixellab-characters/objects/a6978ee3-1083-4343-ade4-3bd117bc6223/'
S = HERE / 'sheets.json'; sheets = json.loads(S.read_text()) if S.exists() else {}
log = glob.glob(os.path.expanduser('~/.claude/projects/*/356c014f-0e70-48d1-b900-9514c6021ab7.jsonl')); use = {}
for l in open(log[0], encoding='utf-8') if log else []:
    if 'create_1_direction_object' not in l and not any(u in l for u in list(use)[-40:]): continue
    try: c = json.loads(l).get('message', {}).get('content')
    except Exception: continue
    for x in c if isinstance(c, list) else []:
        if x.get('type') == 'tool_use' and x['name'].endswith('create_1_direction_object') and x['input'].get('name', '').startswith('mx '): use[x['id']] = x['input']['name']
        elif x.get('type') == 'tool_result' and x.get('tool_use_id') in use:
            m = re.search(r'id: ([0-9a-f-]{36})', json.dumps(x['content']))
            if m: _, b, n, _, *names = use[x['tool_use_id']].split(); sheets[f'{b} {n}'] = {'id': m[1], 'names': names}
S.write_text(json.dumps(dict(sorted(sheets.items())), indent=1))
def get(a):
    oid, i, sid = a; p = HERE / f'front/{sid}.png'
    if p.exists(): return
    try: p.write_bytes(urllib.request.urlopen(urllib.request.Request(f'{BASE}{oid}/rotations/frame_{i}.png', headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read())
    except Exception as e: return f'{sid} {e}'
want = [(v['id'], i, n.lower()) for k, v in sheets.items() if len(sys.argv) < 2 or k.startswith(sys.argv[1]) for i, n in enumerate(v['names'])]
with ThreadPoolExecutor(8) as ex: miss = [m for m in ex.map(get, want) if m]
print(len(want), 'wanted, missing', miss[:6], len(miss))
o = Image.new('RGB', (10 * 138, (len(want) + 9) // 10 * 146), (160, 190, 130)); d = ImageDraw.Draw(o)
for k, (_, _, n) in enumerate(want):
    p = HERE / f'front/{n}.png'; x, y = k % 10 * 138, k // 10 * 146; d.text((x + 3, y), f'{k // 5} {n}', fill=(30, 20, 40))
    if p.exists(): im = Image.open(p).convert('RGBA'); o.paste(im, (x + 5, y + 14), im)
o.save(HERE / f"review_{sys.argv[1] if len(sys.argv) > 1 else 'all'}.png")
