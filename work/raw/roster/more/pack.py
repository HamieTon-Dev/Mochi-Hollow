"""Puts each sheet's four fronts on one 256 px picture (2 x 2) and uploads it.  py pack.py <biome> <upload url>  -> uploads.json"""
import json, pathlib, subprocess, sys
from PIL import Image
H = pathlib.Path(__file__).resolve().parent; S = json.loads((H / 'sheets.json').read_text()); U = H / 'uploads.json'; up = json.loads(U.read_text()) if U.exists() else {}
(H / 'quad').mkdir(exist_ok=True)
for k, v in S.items():
    if not k.startswith(sys.argv[1]) or k in up: continue
    q = Image.new('RGBA', (256, 256)); [q.paste(Image.open(H / f'front/{n.lower()}.png').convert('RGBA'), (i % 2 * 128, i // 2 * 128)) for i, n in enumerate(v['names'])]
    p = H / f"quad/{k.replace(' ', '_')}.png"; q.save(p)
    r = json.loads(subprocess.run(['curl', '-sS', '-F', f'file=@{p.as_posix()}', sys.argv[2]], capture_output=True, text=True).stdout); up[k] = r['ref']; print(k, r['ref'], *v['names'])
U.write_text(json.dumps(up, indent=1))
