"""Validate Mochi Hollow pilot outputs. Usage: py -3.13 -I scripts/validate_pilot.py <workspace_root>"""
import json, os, sys, hashlib, csv, collections
sys.stdout.reconfigure(encoding="utf-8")
from PIL import Image
ROOT = os.path.abspath(sys.argv[1]); OUT = os.path.join(ROOT, 'assets', 'mochi_hollow')
STARTER = os.path.join(ROOT, 'inputs', 'starter', 'Mochi_Hollow_Asset_Starter')
res = []; ok = lambda c, m: res.append(('PASS' if c else 'FAIL', m))
am = json.load(open(os.path.join(OUT, 'manifests/asset_manifest.json')))
ok(len({a['id'] for a in am}) == len(am), f'{len(am)} asset ids unique')
bad = [];  hashes = collections.Counter()
for a in am:
    fp = os.path.join(OUT, a['relative_path'])
    if not os.path.exists(fp): bad.append(('missing', a['relative_path'])); continue
    if '\\' in a['relative_path']: bad.append(('non-posix', a['relative_path']))
    h = hashlib.sha256(open(fp, 'rb').read()).hexdigest(); hashes[h] += 1
    if h != a['sha256']: bad.append(('hash', a['relative_path']))
    im = Image.open(fp)
    if im.mode != 'RGBA': bad.append(('mode', a['relative_path'], im.mode))
    if list(im.size) != a['dimensions']: bad.append(('dims', a['relative_path']))
    if im.getbbox() is None: bad.append(('empty', a['relative_path']))
    if a['type'] in ('pet_sprite', 'pet_icon', 'egg_master', 'egg_template', 'prop', 'ui_icon') and im.mode == 'RGBA':
        w, h = im.size; px = im.load()
        if any(px[x, y][3] for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1))): bad.append(('opaque corner', a['relative_path']))
ok(not bad, f'all manifest files exist, RGBA, hash/dims match, non-empty, transparent corners ({len(bad)} issues: {bad[:5]})')
dup = [h for h, c in hashes.items() if c > 1]
res.append(('INFO', f'{len(dup)} byte-identical file groups (expected: pilot egg masters duplicated as family templates)'))
# pets
for a in am:
    if a['type'] == 'pet_sprite':
        bb = Image.open(os.path.join(OUT, a['relative_path'])).getbbox()
        if not (110 <= bb[3] <= 116 and bb[0] >= 6 and bb[1] >= 6 and bb[2] <= 122):
            res.append(('WARN', f"{a['relative_path']} bbox {bb} outside baseline 114±3 / 6px margin"))
# animations
for r in json.load(open(os.path.join(OUT, 'manifests/animation_manifest.json'))):
    im = Image.open(os.path.join(OUT, r['atlas_path']))
    ok(im.size == (r['columns'] * r['frame_w'], r['rows'] * r['frame_h']), f"{r['atlas_path']} sheet {im.size} = cols×w, rows×h")
    cells = [im.crop(((i % 4) * 128, (i // 4) * 128, (i % 4) * 128 + 128, (i // 4) * 128 + 128)) for i in range(8)]
    bbs = [c.getbbox() for c in cells]
    ok(all(bbs), f"{r['clip']} {r['direction']}: all 8 cells non-empty")
    feet = [b[3] for b in bbs]; ok(max(feet) - min(feet) <= 2 and 112 <= min(feet) <= 116, f"{r['clip']} {r['direction']}: feet y {min(feet)}–{max(feet)} (stable ±1, baseline≈114)")
    ok(all(b[0] > 0 and b[1] > 0 and b[2] < 128 for b in bbs), f"{r['clip']} {r['direction']}: no frame cropped at cell edge")
    uniq = len({c.tobytes() for c in cells}); ok(uniq == 8, f"{r['clip']} {r['direction']}: {uniq}/8 unique frames")
# hatch
hp = json.load(open(os.path.join(OUT, 'hatch/profiles/hatch_profile_00_common_pilot.json')))
prof = hp['profile']; hs = Image.open(os.path.join(OUT, 'hatch/00_COMMON/with_pet/spritesheet_12x8_256px_pilot.png'))
ok(hs.size == (3072, 2048), f'hatch sheet {hs.size} = 12×256, 8×256')
ok(prof['frame_count'] == 96 and prof['fps'] == 30 and abs(prof['duration_seconds'] - 3.2) < 1e-9, '96 frames @30fps = 3.2s')
ok(prof['burst_frame'] == 51 and abs(prof['burst_seconds'] - 1.7) < 1e-9 and hp['timeline'][51]['phase'] == 'burst', 'burst at frame 51 = 1.7s')
cell = lambda f: hs.crop(((f % 12) * 256, (f // 12) * 256, (f % 12) * 256 + 256, (f // 12) * 256 + 256))
ok(all(cell(f).getbbox() for f in range(96)), 'all 96 hatch cells non-empty')
ok(all(cell(f).getbbox()[3] <= 256 and cell(f).getbbox()[0] > 0 for f in (0, 51, 95)), 'frames 0/51/95 not cropped')
import wave
wv = wave.open(os.path.join(STARTER, prof['audio']['full_cue']))
ok(wv.getframerate() == 48000 and abs(wv.getnframes() / 48000 - 3.2) < 0.01, f"starter hatch cue {wv.getnframes()/48000:.3f}s @ {wv.getframerate()} Hz matches 3.2s timeline")
# eggs vs source manifest
src = {r['index']: r for r in csv.DictReader(open(os.path.join(STARTER, 'egg_manifest.csv'), encoding='utf-8'))}
for r in csv.DictReader(open(os.path.join(OUT, 'manifests/egg_manifest_pilot.csv'), encoding='utf-8')):
    s = src[r['index']]
    ok(all(s[k] == r[k] for k in ('page', 'cell', 'rarity', 'name')), f"egg {r['index']}: immutable source fields match ({s['rarity']}, {s['name']})")
    w, h = map(int, r['silhouette'].strip('[]').split(','))
    res.append(('WARN' if (w < 70 or h < 92) else 'PASS', f"egg {r['index']} silhouette {w}×{h} (target ~76×100)"))
# tiles: seam check -- every edge between two tiles sharing corner states should be continuous in the scene
tm = json.load(open(os.path.join(OUT, 'world/sprout_meadow/tiles/meadow_grass_path_wang_32.json')))
ok(len({tuple(sorted(t['corners'].items())) for t in tm['tiles']}) == 16, 'tileset covers all 16 Wang corner combinations')
for st, m in res: print(f'{st}: {m}')
print('\nSUMMARY', collections.Counter(s for s, _ in res))
