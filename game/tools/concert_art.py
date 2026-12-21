"""Packs the band's pictures for the concert and measures Snow Baby's mouth.
  py -3.13 -X utf8 tools/concert_art.py
Reads work/raw/concert_band/frames/<role>_<outfit>_<0-8>.png (0 = standing still, 1-8 = playing), writes one strip of nine
128 px pictures per outfit into public/assets/mochi_hollow/world/concert/, and the MOUTH table of src/data/concert.ts from
bandmeta.json: Snow Baby's nine pictures in order from mouth closed to mouth wide open (checked by eye), so the loudness of
the voice can pick one."""
import glob, json, os, re
from PIL import Image
RAW, OUT, SRC = '../work/raw/concert_band/frames', 'public/assets/mochi_hollow/world/concert', 'src/data/concert.ts'

names = sorted({re.sub(r'_\d\.png$', '', os.path.basename(p)) for p in glob.glob(f'{RAW}/*_0.png') if 'nobow' not in p})
table = {k[7:]: v['mouth'] for k, v in sorted(json.load(open('../work/raw/concert_band/bandmeta.json')).items()) if 'mouth' in v}
for n in names:
    frames = [Image.open(f'{RAW}/{n}_{i}.png').convert('RGBA') for i in range(9)]
    strip = Image.new('RGBA', (128 * 9, 128))
    for i, f in enumerate(frames): strip.paste(f.resize((128, 128), Image.NEAREST) if f.size != (128, 128) else f, (i * 128, 0))
    strip.save(f'{OUT}/band_{n}.png', optimize=True)
text = open(SRC, encoding='utf-8').read()
body = '\n'.join(f"  '{k}': {json.dumps(v)}," for k, v in table.items())
text, hits = re.subn(r"(export const MOUTH: Record<string, number\[\]> = \{\n)[\s\S]*?(\n\};)", lambda m: m.group(1) + body + m.group(2), text)
assert hits == 1; open(SRC, 'w', encoding='utf-8', newline='\n').write(text); print(len(names), 'outfits;', len(table), 'of the singer')
