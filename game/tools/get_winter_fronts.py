"""Downloads the finished Winter Mochi drawings and makes a contact sheet per biome.  py tools/get_winter_fronts.py OUT_DIR"""
import sys, pathlib, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
RAW = pathlib.Path(__file__).resolve().parents[2] / 'work/raw/roster/winter'; sys.path.insert(0, str(RAW))
from fronts import BIOMES
URL = 'https://backblaze.pixellab.ai/file/pixellab-characters/objects/a6978ee3-1083-4343-ade4-3bd117bc6223/{}/rotations/frame_{}.png'
def get(j):
    sheet, n, name = j; p = RAW / f'front/{name}.png'
    if not p.exists():
        try: p.write_bytes(urllib.request.urlopen(urllib.request.Request(URL.format(sheet, n), headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read())
        except Exception as e: return f'{name}: {e}'
jobs = [(ids[i // 4], i % 4, n.lower()) for _, ids, names in BIOMES for i, n in enumerate(names.split()) if len(ids[i // 4]) > 9]
with ThreadPoolExecutor(8) as ex: print([x for x in ex.map(get, jobs) if x])
for b, ids, names in BIOMES:
    o = Image.new('RGB', (12 * 132, 3 * 146), (150, 190, 130)); d = ImageDraw.Draw(o)
    for i, n in enumerate(names.split()):
        p = RAW / f'front/{n.lower()}.png'
        if p.exists(): im = Image.open(p).convert('RGBA'); o.paste(im, (i // 3 * 132, i % 3 * 146), im)
        d.text((i // 3 * 132 + 4, i % 3 * 146 + 130), n, fill=(30, 20, 40))
    o.save(pathlib.Path(sys.argv[1]) / f'w_{b}.png')
