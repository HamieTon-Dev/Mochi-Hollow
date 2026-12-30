"""Downloads finished Winter Mochi animations.  py tools/get_winter_idles.py CONTACT.png [id ...]
Job ids: work/raw/roster/winter/jobs.json (art id -> PixelLab job). Frame 0 is the drawing itself."""
import sys, json, pathlib, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
RAW = pathlib.Path(__file__).resolve().parents[2] / 'work/raw/roster/winter'; JOBS = json.loads((RAW / 'jobs.json').read_text())
def get(j):
    name, n = j; p = RAW / f'idle/{name}_{n}.png'
    if p.exists(): return
    try: p.write_bytes(urllib.request.urlopen(urllib.request.Request(f'https://api.pixellab.ai/mcp/images/{JOBS[name]}/download?index={n}', headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read())
    except Exception as e: return f'{name}_{n}: {e}'
names = sys.argv[2:] or list(JOBS)
with ThreadPoolExecutor(8) as ex: print([x for x in ex.map(get, [(n, i) for n in names for i in range(1, 8)]) if x][:8])
S = 88; per = 2; o = Image.new('RGB', (per * 8 * S, (len(names) + per - 1) // per * S), (150, 190, 130)); d = ImageDraw.Draw(o)
for k, n in enumerate(names):
    for i in range(8):
        p = RAW / (f'front/{n}.png' if i == 0 else f'idle/{n}_{i}.png')
        if p.exists(): im = Image.open(p).convert('RGBA').resize((S, S), Image.BOX); o.paste(im, ((k % per * 8 + i) * S, k // per * S), im)
    d.text((k % per * 8 * S + 2, k // per * S), n, fill=(30, 20, 40))
o.save(sys.argv[1])
