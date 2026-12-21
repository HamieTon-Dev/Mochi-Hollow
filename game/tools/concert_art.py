"""Packs the pictures of the guitar, drums, keys and DJ players for the concert.
  py -3.13 -I tools/concert_art.py
Reads work/raw/concert_band/frames/<role>_<outfit>_<0-8>.png (0 = standing still, 1-8 = playing) and writes one strip of nine
128 px pictures per outfit into public/assets/mochi_hollow/world/concert/. Snow Baby has her own tool: concert_singer_faces.py."""
import glob, os, re
from PIL import Image
RAW, OUT, SRC = '../work/raw/concert_band/frames', 'public/assets/mochi_hollow/world/concert', 'src/data/concert.ts'

names = sorted({re.sub(r'_\d\.png$', '', os.path.basename(p)) for p in glob.glob(f'{RAW}/*_0.png') if 'nobow' not in p and not os.path.basename(p).startswith('singer_')})
for n in names:
    frames = [Image.open(f'{RAW}/{n}_{i}.png').convert('RGBA') for i in range(9)]
    # a round of smooth playing with a calm face, drawn later for the keys and the guitar (ROUND in src/data/concert.ts): pictures 9 to 16
    if os.path.exists(f'{RAW}/{n}_r8.png'): frames += [Image.open(f'{RAW}/{n}_r{i}.png').convert('RGBA') for i in range(1, 9)]
    strip = Image.new('RGBA', (128 * len(frames), 128))
    for i, f in enumerate(frames): strip.paste(f.resize((128, 128), Image.NEAREST) if f.size != (128, 128) else f, (i * 128, 0))
    strip.save(f'{OUT}/band_{n}.png', optimize=True)
print(len(names), 'outfits of guitar, drums, keys and DJ; the singer is made by tools/concert_singer_faces.py')
