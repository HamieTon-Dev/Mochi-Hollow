"""Mochi Hollow pilot builder (deterministic; spends no PixelLab credits).

Usage: py -3.13 -I scripts/build_pilot.py <workspace_root>
Reads raw PixelLab downloads from work/raw, writes assets/mochi_hollow/.
All resampling of generated pixels is integer nearest-neighbour except where
noted as a *scale test* (box filter, preview only).
"""
import hashlib, json, math, os, random, sys, csv, shutil
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(sys.argv[1])
RAW = os.path.join(ROOT, 'work', 'raw')
OUT = os.path.join(ROOT, 'assets', 'mochi_hollow')
STARTER = os.path.join(ROOT, 'inputs', 'starter', 'Mochi_Hollow_Asset_Starter')

PAL = dict(cream='#FFF5DF', outline='#534456', outline_d='#3E3242', sprout='#BFDDA5', mint='#86D2A7',
           sky='#83C8E9', lavender='#C6A7E8', honey='#F2C865', coral='#F1A487', rose='#F0ADCB', white='#FFFFFF')
def rgb(h, a=255):
    h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

ANCHOR = (64, 114)
FONT_B = 'C:/Windows/Fonts/segoeuib.ttf'
FONT_R = 'C:/Windows/Fonts/segoeui.ttf'
def font(sz, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT_R, sz)

assets = []  # asset manifest records
def p(*a): return os.path.join(OUT, *a)
def save(im, rel, usage, typ, source, pivot=None, job=None, approval='pilot_pending'):
    path = p(rel); os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, optimize=True)
    h = hashlib.sha256(open(path, 'rb').read()).hexdigest()
    assets.append(dict(id=rel.replace('/', '__').rsplit('.', 1)[0], usage=usage, relative_path=rel, type=typ,
                       dimensions=list(im.size), alpha=im.mode == 'RGBA', pivot=pivot, sha256=h, version='pilot-0.1',
                       source=source, license='Generated with PixelLab under the user\'s subscription (see PixelLab ToS); deterministic edits original' if source.startswith('pixellab') else 'Original deterministic script output',
                       source_job=job, approval_status=approval))
    return path

def load(rel): return Image.open(os.path.join(RAW, rel)).convert('RGBA')

def place_on_anchor(im, size=128, anchor=ANCHOR):
    """Integer-translate art so its opaque bbox bottom-centre sits on anchor."""
    bb = im.getbbox(); art = im.crop(bb)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    x = anchor[0] - (art.width // 2); y = anchor[1] - art.height
    out.alpha_composite(art, (x, y)); return out

def feet_to_baseline(im, base=ANCHOR[1]):
    """Integer vertical shift only, so the lowest opaque row (feet) sits on y=base. x is kept as generated."""
    bb = im.getbbox(); dy = base - bb[3]
    out = Image.new('RGBA', im.size, (0, 0, 0, 0)); out.alpha_composite(im.crop(bb), (bb[0], bb[1] + dy)); return out

PAL_EXT = ['#3E3242', '#534456', '#FFFFFF', '#FFF5DF', '#F3E2C3', '#E0C9A6', '#BFDDA5', '#9CC788', '#78AD6B', '#5A8F55', '#86D2A7', '#5FB88A', '#B9E2F4', '#83C8E9', '#5CA8D4', '#C6A7E8', '#A585CF', '#FBE39C', '#F2C865', '#E0A94A', '#F1A487', '#D97E6A', '#F7CFE0', '#F0ADCB', '#A07554', '#7A5640']
def pixel_reduce(im, s):
    """Pixel-art reduction: box downsample, hard alpha, snap colours to the source sprite's own palette, redraw a 1px plum outline."""
    src_cols = sorted({c[:3] for c in im.getdata() if c[3] > 0})
    if len(src_cols) > 64: src_cols = [rgb(h)[:3] for h in PAL_EXT]
    sm = im.resize((s, s), Image.Resampling.BOX); out = Image.new('RGBA', (s, s), (0, 0, 0, 0)); sp, op = sm.load(), out.load()
    for y in range(s):
        for x in range(s):
            r, g, b, a = sp[x, y]
            if a >= 110:
                r, g, b = (int(round(v * 255 / a)) if a < 255 else v for v in (r, g, b))  # undo premultiply-ish darkening at edges
                op[x, y] = min(src_cols, key=lambda c: (c[0]-r)**2 + (c[1]-g)**2 + (c[2]-b)**2) + (255,)
    ol = rgb(PAL['outline']); px = out.load(); edge = []
    for y in range(s):
        for x in range(s):
            if px[x, y][3] and any(not (0 <= x+dx < s and 0 <= y+dy < s) or px[x+dx, y+dy][3] == 0 for dx, dy in ((1,0),(-1,0),(0,1),(0,-1))): edge.append((x, y))
    for x, y in edge: px[x, y] = ol
    return out

def box_down(im, s):  # scale-test only
    return im.resize((s, s), Image.Resampling.BOX)

# ---------------------------------------------------------------- jobs log
JOBS = [
 dict(asset='pet_sproutbun_south_src', tool='create_image_pro_flash', job_id='9a18e980-1a34-46eb-87ed-4b8bc963cdab', image_id='f3e8627d-4f39-549d-bc46-86fdd6a52f1e', seed=4101, size='128x128', charged=6),
 dict(asset='pet_bubblefin_south_src', tool='create_image_pro_flash', job_id='c32f7357-601d-4460-a93a-4087fcf9eb9c', image_id='1f7e3137-7252-519e-9a0c-20a0d0c72f14', seed=4102, size='128x128', style_anchor='f3e8627d', est=6),
 dict(asset='pet_honeybop_south_src', tool='create_image_pro_flash', job_id='ef09ed97-963b-427e-9b5e-2aa384428f2a', image_id='1e949040-d04f-5ac2-a594-d28453e004b8', seed=4103, size='128x128', style_anchor='f3e8627d', est=6),
 dict(asset='egg_sprout_src', tool='create_image_pro_flash', job_id='682dcb9f-6249-42f9-bc76-caa0d773d2c8', seed=5100, size='128x128', style_anchor='f3e8627d', est=6),
 dict(asset='egg_tide_src', tool='create_image_pro_flash', job_id='2523e877-fb73-466d-b1c6-9dd621f0a957', seed=5102, size='128x128', style_anchor='f3e8627d', est=6),
 dict(asset='egg_honey_src', tool='create_image_pro_flash', job_id='cde68015-1f42-4004-b564-d7273175d411', seed=5104, size='128x128', style_anchor='f3e8627d', est=6),
 dict(asset='tileset_meadow_grass_path', tool='create_topdown_tileset', mode='pro', tileset_id='8cf89edd-f59c-41ed-a1df-0a75385077c0', tile=32, view='low top-down', est=15),
 dict(asset='char_sproutbun', tool='create_character', mode='v3+reference', character_id='3db366b4-65e3-4e6e-bf5a-b7eee497af18', directions=4, est=2),
 dict(asset='char_bubblefin', tool='create_character', mode='v3+reference', character_id='3ab1a0d1-a748-4e7e-a358-b2fdfdb21aa8', directions=4, est=2),
 dict(asset='char_honeybop', tool='create_character', mode='v3+reference', character_id='b60b9271-cec9-41a5-8dc7-ba2d694a98e1', directions=4, est=2),
 dict(asset='anim_sproutbun_idle_south', tool='animate_character', mode='v3', group='f015e440-e86b-40d8-a7e0-c2c3d953a8aa', frames=8, canvas=140, est=3),
 dict(asset='anim_sproutbun_walk_south_east', tool='animate_character', mode='v3', group='27a9657b-adfd-4ea6-b0c7-5eaa3ee4da24', frames=8, canvas='140/144', est=6),
 dict(asset='props_meadow_128', tool='create_1_direction_object', object_id='4bc295f6-1c61-4fdc-80e0-7dcdbe9b5f4b', candidates=4, kept=4, est=10),
 dict(asset='decor_meadow_64', tool='create_1_direction_object', object_id='8ce27d7c-45f3-406b-a329-0b67a25ff5a4', candidates=16, kept=16, est=10),
 dict(asset='ui_icons_64', tool='create_1_direction_object', object_id='eb2215b7-a0ec-4cf3-97aa-133fb0f2bb8a', candidates=16, kept=16, est=10),
 dict(asset='ui_kit_pilot', tool='create_ui_asset', ui_asset_id='5add3bde-5013-4466-a11a-a654a475cddf', seed=6100, est=10),
 dict(asset='ui_kit_states', tool='create_ui_states', job_id='e68e81cc-bcc2-4032-a6ba-83339aa28427', states=['pressed', 'disabled'], est=10),

 dict(asset='egg_size_attempt_160', tool='create_image_pro_flash', jobs=['62d406b6','6a79456f','e3fe8079'], est=18, result='REJECTED: sizes 55x80 / 94x125 / 84x118'),
 dict(asset='egg_sprout_inpaint', tool='inpaint_image_pro_flash', job_id='5945a65a-bac5-4c80-a89d-91a49b2a962c', charged=6, result='REJECTED: correct size, motif lost'),
 dict(asset='egg_templates_v2', tool='edit_image_pro_flash method=reference on 76x100 master silhouette', jobs=['e8000428-e9fb-4042-a35d-217b4688c92b','1767b454-53a5-4523-a552-2a3d71fd91c3','61dbf030-acb6-4818-8a0f-38a8e987b1fa'], est=18, result='ACCEPTED 74-76 x 98-100'),
 dict(asset='side_views_v2', tool='create_image_pro_flash', jobs=['b88d8a12-0dfe-43b8-95ef-33259b6de4c0','ee5f8de4-7ba9-4493-b85d-4f7c2be25466'], est=12),
 dict(asset='char_bubblefin_v2', tool='create_character v3 + direction_images', character_id='5ecf2273-f28d-4cba-bdfb-2ae6ee41f9bf', est=2.5),
 dict(asset='char_honeybop_v2', tool='create_character v3 + direction_images', character_id='4af60ba9-84ba-46df-8b12-9c8484d6491d', est=2.5),
 dict(asset='icon_sleep_v2', tool='create_image_pro_flash', job_id='4038a5e9-befe-4c1a-a196-4b652658189e', est=5),
 dict(asset='mochi_concepts_12_tiers', tool='create_1_direction_object size 64 x12', objects=['69fe65ff','88eef662','13c3f4a5','3f69416d','e55a1da3','4ca568dc','b5891d34','795e3e7b','6e0125c9','c1cd848b','c6301473','6fd766ad'], est=120, result='192 options, awaiting owner picks'),
]

# ---------------------------------------------------------------- pets
SPECIES = [
 ('pet_00_sproutbun', 'Sproutbun', 'COMMON', 'Sprout', 'Leaf-eared bunny-like dumpling', 'chars/sproutbun', 'sproutbun_south_src.png'),
 ('pet_02_bubblefin', 'Bubblefin', 'RARE', 'Tide', 'Fin-frilled aquatic dumpling with curled crest', 'v2/bubblefin_v2', 'bubblefin_south_src.png'),
 ('pet_04_honeybop', 'Honeybop', 'LEGENDARY', 'Honey', 'Bear-like honey puff with drip cap', 'v2/honeybop_v2', 'honeybop_south_src.png'),
]
DIRS = ['south', 'east', 'north', 'west']
pet_rot = {}; anim_records = []; pet_records = []
for sid, name, legacy, disp, desc, cdir, src in SPECIES:
    pet_rot[sid] = {}
    for d in DIRS:
        im = feet_to_baseline(load(f'{cdir}/Idle/rotations/{d}.png'))
        pet_rot[sid][d] = im
        save(im, f'pets/{sid}/{d}/rotation_128px.png', f'{name} {d} rotation', 'pet_sprite', 'pixellab:create_character v3', pivot=list(ANCHOR))
    portrait = feet_to_baseline(load(src))
    save(portrait, f'pets/{sid}/icon_128.png', f'{name} 128 icon (front master)', 'pet_icon', 'pixellab:create_image_pro_flash', pivot=list(ANCHOR))
    # 256 portrait: exact 2x nearest of the same master (no reinterpretation)
    save(portrait.resize((256, 256), Image.Resampling.NEAREST), f'pets/{sid}/portrait_256.png', f'{name} collection portrait (2x nearest of master)', 'pet_portrait', 'pixellab:create_image_pro_flash + 2x nearest')
    pet_records.append(dict(species_id=sid, display_name=name, display_rarity=disp, legacy_rarity_key=legacy, description=desc,
        base_sprite=f'pets/{sid}/south/rotation_128px.png', directions={d: f'pets/{sid}/{d}/rotation_128px.png' for d in DIRS},
        portrait=f'pets/{sid}/portrait_256.png', icon=f'pets/{sid}/icon_128.png', animations=[], pivot=list(ANCHOR),
        frame_size=[128, 128], bounds_south=list(pet_rot[sid]['south'].getbbox()),
        accessory_anchors=dict(head=[64, 38], torso=[64, 74], feet=[64, 114]), palette_id='mochi_hollow_v0', version='pilot-0.1',
        generation_method='PixelLab create_image_pro_flash (front master) + create_character v3 reference rotation (4 dir)',
        provenance='Generated in this session; see manifests/pixellab_jobs.jsonl', status='PILOT — awaiting approval'))

shadow = Image.new('RGBA', (64, 32), (0, 0, 0, 0))
ImageDraw.Draw(shadow).ellipse((4, 8, 59, 23), fill=rgb('#534456', 70))
save(shadow, 'pets/_shared/ground_shadow_64x32.png', 'Neutral pet ground shadow', 'shadow', 'script', pivot=[32, 16])

def norm_frame(im):
    c = (im.width - 128) // 2  # PixelLab stores frames on a centred, larger canvas
    return im.crop((c, c, c + 128, c + 128))

def sheet(frames, cols=4, rows=2):
    s = Image.new('RGBA', (cols * 128, rows * 128), (0, 0, 0, 0))
    for i, f in enumerate(frames): s.alpha_composite(f, ((i % cols) * 128, (i // cols) * 128))
    return s

sprout_anim = {}
for clip, d, fps in (('idle', 'south', 8), ('walk', 'south', 10), ('walk', 'east', 10)):
    fr = [norm_frame(load(f'chars/sproutbun/Idle/animations/{clip}/{d}/frame_{i:03d}.png')) for i in range(8)]
    sprout_anim[(clip, d)] = fr
    rel = f'pets/pet_00_sproutbun/{d}/{clip}_4x2_128px.png'
    save(sheet(fr), rel, f'Sproutbun {clip} {d}', 'animation_sheet', 'pixellab:animate_character v3 + centre crop', pivot=list(ANCHOR))
    bbs = [f.getbbox() for f in fr]
    rec = dict(asset_id='pet_00_sproutbun', clip=clip, direction=d, frame_w=128, frame_h=128, rows=2, columns=4, frame_count=8,
               fps=fps, frame_order='row-major', loop=True, anchor_x=64, anchor_y=114, bounds=[min(b[0] for b in bbs), min(b[1] for b in bbs), max(b[2] for b in bbs), max(b[3] for b in bbs)],
               feet_y_per_frame=[b[3] for b in bbs], atlas_path=rel, source='PixelLab animate_character v3, 8 generated frames (keep_first_frame=false); stored 140/144px canvas centre-cropped to 128 without resampling',
               event_frames={}, version='pilot-0.1')
    anim_records.append(rec); pet_records[0]['animations'].append(rel)
    # preview GIF on cream
    gif = [Image.alpha_composite(Image.new('RGBA', (128, 128), rgb(PAL['cream'])), f).resize((256, 256), Image.Resampling.NEAREST).convert('P', palette=Image.Palette.ADAPTIVE) for f in fr]
    os.makedirs(p('previews'), exist_ok=True)
    gif[0].save(p('previews', f'sproutbun_{clip}_{d}.gif'), save_all=True, append_images=gif[1:], duration=int(1000 / fps), loop=0, disposal=2)

# ---------------------------------------------------------------- eggs
EGGS = [('sprout', '00_COMMON', 'COMMON', 'Sprout', 3, 'Sprout ring + clover dots'),
        ('tide', '02_RARE', 'RARE', 'Tide', None, 'Wave band + bubbles'),
        ('honey', '04_LEGENDARY', 'LEGENDARY', 'Honey', None, 'Honey-drip cap + honeycomb band + sparkles')]
src_rows = list(csv.DictReader(open(os.path.join(STARTER, 'egg_manifest.csv'), encoding='utf-8')))
egg_imgs = {}; egg_records = []
for key, tier_dir, legacy, disp, rep, motif in EGGS:
    raw = load(f'v2/egg_{key}_v2.png'); egg = place_on_anchor(raw); egg_imgs[key] = egg
    # representative legacy row: first row of that rarity (ID preserved, art is a *template* not a per-index design)
    row = next(r for r in src_rows if r['rarity'] == legacy) if rep is None else next(r for r in src_rows if r['index'] == str(rep))
    idx = int(row['index'])
    save(egg, f'eggs/templates/egg_template_{key}_128.png', f'{disp} egg family template master', 'egg_template', 'pixellab:create_image_pro_flash + integer anchor shift', pivot=list(ANCHOR))
    save(egg, f'eggs/128px/{tier_dir}/egg_{idx:04d}.png', f'Pilot egg for legacy index {idx}', 'egg_master', 'pixellab template', pivot=list(ANCHOR))
    e64 = pixel_reduce(egg, 64); e48 = pixel_reduce(egg, 48)
    save(e64, f'eggs/64px/{tier_dir}/egg_{idx:04d}.png', 'UI egg (palette-snapped reduction + redrawn outline)', 'egg_ui', 'script pixel_reduce', pivot=[32, 57])
    save(e48, f'eggs/48px/{tier_dir}/egg_{idx:04d}.png', 'Legacy 48 icon (palette-snapped reduction + redrawn outline)', 'egg_legacy', 'script pixel_reduce', pivot=[24, 43])
    bb = egg.getbbox()
    egg_records.append(dict(index=idx, page=row['page'], cell=row['cell'], rarity=row['rarity'], name=row['name'], new_name=f'{disp} {motif.split(" ")[0]} {idx:04d}',
        display_rarity=disp, master_png=f'eggs/128px/{tier_dir}/egg_{idx:04d}.png', legacy_png=f'eggs/48px/{tier_dir}/egg_{idx:04d}.png',
        motif=motif, palette_id=f'{key}_v0', anchor_x=64, anchor_y=114, silhouette=[bb[2] - bb[0], bb[3] - bb[1]], hatch_profile=tier_dir,
        version='pilot-0.1', provenance='PixelLab pro flash template; deterministic anchor shift'))

# ---------------------------------------------------------------- tiles
tmeta = json.load(open(os.path.join(RAW, 'tileset_meadow_meta.json')))
tsheet = load('tileset_meadow.png')
save(tsheet, 'world/sprout_meadow/tiles/meadow_grass_path_wang_32.png', 'Wang 16-tile grass/path set', 'tileset', 'pixellab:create_topdown_tileset pro')
tiles = {}
for t in tmeta['tileset_data']['tiles']:
    b = t['bounding_box']; c = t['corners']
    tiles[(c['NW'] == 'upper', c['NE'] == 'upper', c['SW'] == 'upper', c['SE'] == 'upper')] = tsheet.crop((b['x'], b['y'], b['x'] + b['width'], b['y'] + b['height']))
autotile = dict(tileset='meadow_grass_path_wang_32.png', tile_size=32, system='wang corner (NW,NE,SW,SE); upper=grass, lower=path; both walkable',
    tiles=[dict(id=t['id'], corners=t['corners'], bbox=t['bounding_box']) for t in tmeta['tileset_data']['tiles']])
os.makedirs(p('world/sprout_meadow/tiles'), exist_ok=True)
json.dump(autotile, open(p('world/sprout_meadow/tiles/meadow_grass_path_wang_32.json'), 'w'), indent=1)

# ---------------------------------------------------------------- props / decor / icons
props = {}
for f in sorted(os.listdir(os.path.join(RAW, 'props'))):
    im = load('props/' + f); props[f[:-4]] = im; bb = im.getbbox()
    save(im, f'world/sprout_meadow/props/{f}', f'Meadow prop {f[:-4]}', 'prop', 'pixellab:create_1_direction_object', pivot=[(bb[0] + bb[2]) // 2, bb[3] - 1])
decor = {}
for f in sorted(os.listdir(os.path.join(RAW, 'decor'))):
    im = load('decor/' + f); decor[f[:-4]] = im; bb = im.getbbox()
    save(im, f'world/sprout_meadow/props/decor_{f}', f'Meadow decor {f[:-4]}', 'prop', 'pixellab:create_1_direction_object', pivot=[(bb[0] + bb[2]) // 2, bb[3] - 1])
icons = {}
for f in sorted(os.listdir(os.path.join(RAW, 'icons'))):
    im = load('icons/' + f) if f != 'icon_sleep.png' else load('v2/icon_sleep_v2.png'); icons[f[5:-4]] = im
    save(im, f'ui/icons/{f}', f'UI icon {f[5:-4]}', 'ui_icon', 'pixellab:create_1_direction_object')
UIR = 'ui/mh_ui_kit_pilot/elements/'
ui = dict(panel=load(UIR + 'panel.png'), slot=load(UIR + 'slot.png'), button=load(UIR + 'button/button.png'),
          icon_button=load(UIR + 'icon_button/icon_button.png'))
def center_to(im, size):
    o = Image.new('RGBA', size, (0, 0, 0, 0)); o.alpha_composite(im, ((size[0] - im.width) // 2, (size[1] - im.height) // 2)); return o
for el in ('button', 'icon_button'):
    for st in ('pressed', 'disabled'):
        ui[f'{el}_{st}'] = center_to(load(f'{UIR}{el}/{st}.png'), ui[el].size)
NINE = dict(panel=(48, 48, 48, 48), slot=(20, 20, 20, 20), button=(18, 18, 14, 14))
for k, im in ui.items():
    folder = 'panels' if k in ('panel', 'slot') else 'buttons'
    save(im, f'ui/{folder}/{k}.png', f'UI {k}', 'ui_piece', 'pixellab:create_ui_asset/create_ui_states (+ centring of trimmed state)')
json.dump(dict(nine_slice={k: dict(left=v[0], right=v[1], top=v[2], bottom=v[3]) for k, v in NINE.items()},
               states=dict(button=['normal', 'pressed', 'disabled'], icon_button=['normal', 'pressed', 'disabled']),
               note='Labels are rendered by the engine font; nothing is baked. Selected state not generated in pilot.'),
          open(os.path.join(os.makedirs(p('ui/theme'), exist_ok=True) or p('ui/theme'), 'ui_theme.json'), 'w'), indent=1)

def nine(im, w, h, ins):
    l, r, t, b = ins; W, H = im.size; o = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    def part(x0, y0, x1, y1, tw, th):
        c = im.crop((x0, y0, x1, y1)); return c if c.size == (tw, th) else c.resize((max(tw, 1), max(th, 1)), Image.Resampling.NEAREST)
    xs = [(0, l, l), (l, W - r, w - l - r), (W - r, W, r)]; ys = [(0, t, t), (t, H - b, h - t - b), (H - b, H, b)]
    oy = 0
    for y0, y1, th in ys:
        ox = 0
        for x0, x1, tw in xs:
            o.alpha_composite(part(x0, y0, x1, y1, tw, th), (ox, oy)); ox += tw
        oy += th
    return o

# ---------------------------------------------------------------- hatch test (Sprout egg + Sproutbun)
FPS, N, BURST = 30, 96, 51
STAGE = (128, 200)
egg = egg_imgs['sprout']; ebb = egg.getbbox()
rnd = random.Random(51)
crack_pts = [(ebb[0] + 2, 70), (44, 66), (52, 74), (60, 64), (68, 73), (76, 65), (84, 72), (ebb[2] - 2, 68)]
def crack_layer(progress):
    lay = Image.new('RGBA', (128, 128), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    # crack grows from centre outwards
    n = len(crack_pts) - 1; mid = n / 2; segs = []
    for i in range(n):
        if abs(i + 0.5 - mid) <= progress * (mid + 0.5): segs.append((crack_pts[i], crack_pts[i + 1]))
    for a, b in segs: d.line([a, b], fill=rgb(PAL['outline']), width=2)
    if progress > 0.6: d.line([(60, 64), (58, 54), (62, 48)], fill=rgb(PAL['outline']), width=1)
    mask = egg.split()[3].point(lambda v: 255 if v > 0 else 0)
    out = Image.new('RGBA', (128, 128), (0, 0, 0, 0)); out.paste(lay, (0, 0), Image.composite(lay.split()[3], Image.new('L', (128, 128), 0), mask)); return out
# shell halves split along a horizontal-ish line y=70
top = egg.crop((0, 0, 128, 70)); bot = egg.crop((0, 70, 128, 128))
def zig(im, top_half):  # cut a zigzag edge so halves read as cracked shell
    im = im.copy(); px = im.load()
    for x in range(im.width):
        z = 4 if (x // 6) % 2 else 0
        rng = range(im.height - z, im.height) if top_half else range(0, z)
        for y in rng: px[x, y] = (0, 0, 0, 0)
    return im
top = zig(top, True); bot = zig(bot, False)
frags = [dict(x=64 + rnd.randint(-20, 20), y=70, vx=rnd.uniform(-3.2, 3.2), vy=rnd.uniform(-6, -2.5), c=rgb(rnd.choice([PAL['sprout'], PAL['cream'], '#9CC788']))) for _ in range(10)]
sparkles = [dict(a=rnd.uniform(0, 6.28), r=rnd.uniform(30, 90), t0=rnd.uniform(0, 0.5), c=rgb(rnd.choice([PAL['honey'], PAL['white'], PAL['mint']]))) for _ in range(14)]
def star(d, x, y, s, c):
    d.point((x, y), fill=c)
    for k in range(1, s + 1): d.point([(x + k, y), (x - k, y), (x, y + k), (x, y - k)], fill=c)
idle = sprout_anim[('idle', 'south')]
cells = []; timeline = []
for f in range(N):
    t = f / FPS; cell = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); d = ImageDraw.Draw(cell)
    ox = STAGE[0] - ANCHOR[0]; oy = STAGE[1] - ANCHOR[1]
    phase = 'static'
    if f < BURST:
        dx = 0
        if 0.30 <= t < 0.80: phase = 'shake'; dx = [0, -1, 0, 1][f % 4] if (f // 4) % 2 == 0 else 0
        elif t >= 0.80:
            phase = 'crack'; amp = 1 + int(2 * (t - 0.8) / 0.9); dx = [0, -amp, 0, amp][f % 4]
        e = egg.copy()
        if t >= 0.80: e.alpha_composite(crack_layer(min(1, (t - 0.8) / 0.75)))
        if t >= 1.55: d.ellipse((STAGE[0] - 46, STAGE[1] - 92, STAGE[0] + 46, STAGE[1] + 4), fill=rgb(PAL['honey'], int(40 + 60 * (t - 1.55) / 0.15)))
        cell.alpha_composite(e, (ox + dx, oy))
    else:
        phase = 'burst' if f == BURST else ('reveal' if t < 2.2 else 'settle')
        k = f - BURST
        # pet: spring up from inside the shell with overshoot (integer offsets; 1px squash via nearest only on 3 frames)
        if t < 2.2:
            u = (t - 1.7) / 0.5; rise = int(round(36 * (1 - u) * math.cos(u * 6.0) * math.exp(-1.2 * u)))
            pf = idle[0]
            if k in (0, 1): pf = pf.resize((128, 120), Image.Resampling.NEAREST); pf = place_on_anchor(pf)
            elif k in (3, 4): pf = pf.resize((124, 134), Image.Resampling.NEAREST).crop((0, 6, 124, 134)); pf = place_on_anchor(pf)
        else:
            rise = 0; pf = idle[int((t - 2.2) * 8) % 8]
        glow_a = max(0, int(120 * (1 - (t - 1.7) / 1.0)))
        if glow_a: d.ellipse((STAGE[0] - 60, STAGE[1] - 100, STAGE[0] + 60, STAGE[1] + 10), fill=rgb(PAL['honey'], glow_a // 2))
        sh = shadow.copy(); cell.alpha_composite(sh, (STAGE[0] - 32, STAGE[1] - 16))
        # bottom shell (behind pet's lower body is in front -> draw pet first then bottom shell while rising)
        pl = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); pl.alpha_composite(pf, (ox, oy + rise))
        if rise > 0:  # pet starts sunk inside the shell: clip everything below the stage floor
            ImageDraw.Draw(pl).rectangle((0, STAGE[1] + 1, 255, 255), fill=(0, 0, 0, 0))
        cell.alpha_composite(pl)
        if t < 2.6:
            a = 255 if t < 2.2 else int(255 * (1 - (t - 2.2) / 0.4))
            b2 = bot.copy(); b2.putalpha(b2.split()[3].point(lambda v: min(v, a)))
            cell.alpha_composite(b2, (ox, oy + 70 + int(min(k, 10) * 0.6)))
            # rotate the trimmed shell cap on an expanded canvas so it is never clipped, then keep its centre on the flight path
            tcap = top.crop(top.getbbox()); cx0 = top.getbbox()[0] + tcap.width / 2; cy0 = top.getbbox()[1] + tcap.height / 2
            tp = tcap.rotate(-min(k, 20) * 4, resample=Image.Resampling.NEAREST, expand=True)
            tp.putalpha(tp.split()[3].point(lambda v: min(v, a)))
            px_ = int(ox + cx0 - k * 3 - tp.width / 2); py_ = int(oy + cy0 - k * 4 + 0.25 * k * k - tp.height / 2)
            layer = Image.new('RGBA', (256 + 2 * tp.width, 256 + 2 * tp.height), (0, 0, 0, 0))
            layer.alpha_composite(tp, (px_ + tp.width, py_ + tp.height))
            cell.alpha_composite(layer.crop((tp.width, tp.height, tp.width + 256, tp.height + 256)))
        for fr in frags:
            x = int(ox + fr['x'] + fr['vx'] * k); y = int(oy + fr['y'] + fr['vy'] * k + 0.35 * k * k)
            if 0 <= y < 250 and k < 24: d.rectangle((x, y, x + 3, y + 3), fill=fr['c'], outline=rgb(PAL['outline']))
        for s in sparkles:
            tt = (t - 1.7) / 1.5 - s['t0']
            if 0 <= tt <= 1:
                r = s['r'] * (0.4 + 0.6 * tt); x = int(STAGE[0] + r * math.cos(s['a'])); y = int(STAGE[1] - 60 + r * math.sin(s['a']) * 0.8)
                star(d, x, y, 2 if tt < 0.7 else 1, s['c'])
    cells.append(cell); timeline.append(dict(frame=f, t=round(t, 4), phase=phase))
hs = Image.new('RGBA', (12 * 256, 8 * 256), (0, 0, 0, 0))
for i, c in enumerate(cells): hs.alpha_composite(c, ((i % 12) * 256, (i // 12) * 256))
save(hs, 'hatch/00_COMMON/with_pet/spritesheet_12x8_256px_pilot.png', 'Hatch test Sprout egg + Sproutbun (representative only)', 'hatch_sheet', 'script composite of PixelLab egg + pet')
hprof = dict(profile='00_COMMON', display='Sprout', fps=FPS, frame_count=N, duration_seconds=N / FPS, burst_frame=BURST, burst_seconds=BURST / FPS,
             cell=[256, 256], columns=12, rows=8, order='row-major', stage_anchor=list(STAGE), egg_anchor=list(ANCHOR),
             audio=dict(full_cue='audio/hatch_00_common.wav', alt_pop_cue='audio/shell_pop.wav', pop_at_seconds=1.7, rule='play full cue at t=0 OR pop cue at 1.7s, never both'),
             phases=dict(static=[0, 0.3], shake=[0.3, 0.8], crack=[0.8, 1.7], burst=1.7, reveal=[1.7, 2.2], settle=[2.2, 3.2]),
             sparkle_count=14, note='Representative pilot test. Runtime HatchPlayer must composite the player\'s actual egg + pet using these timings.')
os.makedirs(p('hatch/profiles'), exist_ok=True)
json.dump(dict(profile=hprof, timeline=timeline), open(p('hatch/profiles/hatch_profile_00_common_pilot.json'), 'w'), indent=1)
gif = [Image.alpha_composite(Image.new('RGBA', (256, 256), rgb(PAL['cream'])), c).convert('P', palette=Image.Palette.ADAPTIVE) for c in cells]
gif[0].save(p('previews', 'hatch_test_sprout.gif'), save_all=True, append_images=gif[1:], duration=33, loop=0, disposal=2)

# ---------------------------------------------------------------- garden scene 720x1280
W, H = 720, 1280; TS = 32; cols = W // TS + 1; rows = H // TS + 1
def is_path(vx, vy):
    x, y = vx * TS, vy * TS
    cx = 360 + 70 * math.sin(y / 170.0)  # winding path from bottom to plaza
    if y > 520 and abs(x - cx) < 52: return True
    if (x - 360) ** 2 / 150 ** 2 + (y - 520) ** 2 / 110 ** 2 < 1: return True  # plaza
    if 470 < y < 560 and 80 < x < 300: return True  # branch to bench
    return False
grid = [[not is_path(vx, vy) for vx in range(cols + 1)] for vy in range(rows + 1)]
ground = Image.new('RGBA', (cols * TS, rows * TS))
for vy in range(rows):
    for vx in range(cols):
        key = (grid[vy][vx], grid[vy][vx + 1], grid[vy + 1][vx], grid[vy + 1][vx + 1])
        ground.alpha_composite(tiles[key], (vx * TS, vy * TS))
ground = ground.crop((0, 0, W, H))
nav = Image.new('L', (W // TS + 1, H // TS + 1), 255)  # all walkable except prop footprints
scene_objs = []
def put(im, fx, fy, kind, name, block=True):
    bb = im.getbbox(); scene_objs.append((fy, im, fx - (bb[0] + bb[2]) // 2, fy - bb[3], kind, name))
    if block:
        w = (bb[2] - bb[0]) // 2
        for gx in range((fx - w // 2) // TS, (fx + w // 2) // TS + 1):
            if 0 <= gx < nav.width and 0 <= fy // TS < nav.height: nav.putpixel((gx, fy // TS), 0)
put(props['tree_round_blossom'], 110, 330, 'prop', 'tree'); put(props['tree_round_blossom'], 640, 760, 'prop', 'tree')
put(props['tree_round_blossom'], 600, 270, 'prop', 'tree')
put(props['bush_blossom'], 70, 820, 'prop', 'bush'); put(props['bench_curved'], 150, 520, 'prop', 'bench')
put(props['egg_incubator'], 360, 500, 'prop', 'incubator')
egg64 = pixel_reduce(egg_imgs['honey'], 64)
for nm, x, y in (('flower_daisy_cluster', 250, 330), ('flower_lavender_bells', 480, 360), ('flower_tulip_pair', 520, 640), ('mushroom_red', 60, 610),
                 ('flower_coral_patch', 210, 960), ('flower_forgetmenot', 560, 1010), ('grass_tuft_clover', 640, 520), ('pumpkin_honey', 470, 860),
                 ('lantern_lily', 260, 610), ('lantern_lily', 460, 610), ('pebble_cluster', 120, 1080), ('basket_straw', 210, 560), ('bush_sage_round', 640, 1120), ('fence_picket', 80, 420)):
    put(decor[nm], x, y, 'decor', nm, block=False)
pets_in_scene = [(sprout_anim[('walk', 'south')][2], 370, 760, 'Sproutbun'), (pet_rot['pet_02_bubblefin']['east'], 210, 700, 'Bubblefin'),
                 (pet_rot['pet_04_honeybop']['south'], 520, 560, 'Honeybop')]
scene = ground.copy()
for im, x, y, nm in pets_in_scene:
    scene_objs.append((y, im, x - 64, y - 114, 'pet', nm))
scene_objs.sort(key=lambda o: o[0])  # depth sort by feet y
for fy, im, x, y, kind, nm in scene_objs:
    if kind == 'pet': scene.alpha_composite(shadow, (x + 32, fy - 16))
    scene.alpha_composite(im, (x, y))
    if nm == 'incubator': scene.alpha_composite(egg64, (x + 32, y + 6))
world_only = scene.copy()
save(world_only, 'world/sprout_meadow/scenes/meadow_scene_world_720x1280.png', 'Composed world layer (no HUD)', 'scene_preview', 'script composition of PixelLab tiles/props/pets')
json.dump(dict(size=[W, H], tile=TS, vertex_grid_upper_is_grass=[[int(v) for v in r] for r in grid],
               objects=[dict(kind=k, name=n, foot=[x + (im.getbbox()[0] + im.getbbox()[2]) // 2, fy]) for fy, im, x, y, k, n in scene_objs],
               depth_sort='feet y ascending'), open(p('world/sprout_meadow/scenes/meadow_scene_layout.json'), 'w'))
save(nav.convert('RGBA'), 'world/sprout_meadow/scenes/meadow_scene_navmask_32px.png', 'Nav mask (white walkable, black blocked) per 32px cell', 'nav_mask', 'script')

def text(d, xy, s, sz, col=PAL['outline'], bold=True, anchor='la'):
    d.text(xy, s, font=font(sz, bold), fill=rgb(col), anchor=anchor)
hud = scene.copy(); d = ImageDraw.Draw(hud)
bar = nine(ui['panel'], 688, 104, NINE['panel']); hud.alpha_composite(bar, (16, 40))
hud.alpha_composite(icons['coin_nectar'], (40, 60)); text(d, (108, 92), '1,250', 30, anchor='lm')
hud.alpha_composite(icons['heart_mood'], (260, 60)); text(d, (328, 92), 'Cozy', 30, anchor='lm')
hud.alpha_composite(icons['egg'], (470, 60)); text(d, (538, 92), '3', 30, anchor='lm')
ib = ui['icon_button'].copy(); ib.alpha_composite(box_down(icons['gift'], 32), (13, 11)); hud.alpha_composite(ib, (630, 63))  # 32px box-down icon: mock only
nb = nine(ui['panel'], 688, 132, NINE['panel']); hud.alpha_composite(nb, (16, 1120))
for i, ic in enumerate(['home', 'egg', 'codex', 'map', 'settings']):
    x = 46 + i * 128; hud.alpha_composite(nine(ui['slot'], 96, 96, NINE['slot']), (x, 1138)); hud.alpha_composite(icons[ic], (x + 16, 1154))
save(hud, 'previews/mock_garden_hud_720x1280.png', 'Mock: garden + HUD (font = Segoe UI placeholder)', 'mockup', 'script')

# ---------------------------------------------------------------- egg reveal mock
rv = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(rv)
for y in range(H):
    u = y / H; c = [int(a + (b - a) * u) for a, b in zip(rgb('#FBE39C')[:3], rgb('#F7CFE0')[:3])]; d.line([(0, y), (W, y)], fill=tuple(c) + (255,))
r2 = random.Random(7)
for _ in range(60):
    x, y = r2.randrange(W), r2.randrange(H); star(d, x, y, r2.choice([1, 1, 2]), rgb(PAL['white'], 200))
pn = nine(ui['panel'], 600, 760, NINE['panel']); rv.alpha_composite(pn, (60, 220))
d = ImageDraw.Draw(rv)
for rr, a in ((210, 40), (170, 60), (130, 80)): d.ellipse((360 - rr, 590 - rr, 360 + rr, 590 + rr), fill=rgb(PAL['honey'], a))
rv.alpha_composite(shadow.resize((128, 64), Image.Resampling.NEAREST), (296, 708))
hb = pet_rot['pet_04_honeybop']['south'].resize((256, 256), Image.Resampling.NEAREST); rv.alpha_composite(hb, (232, 512))
# shell cup: only the lowest ~22px of the honey egg, so it hugs the feet
hb_bot = egg_imgs['honey'].crop((0, 92, 128, 115)).resize((256, 46), Image.Resampling.NEAREST)
rv.alpha_composite(zig(hb_bot, False), (232, 696))
for (fx, fy, ang) in ((150, 700, 25), (520, 690, -30)):
    frag = egg_imgs['honey'].crop((40, 30, 88, 62)).resize((96, 64), Image.Resampling.NEAREST).rotate(ang, resample=Image.Resampling.NEAREST, expand=True)
    rv.alpha_composite(zig(frag, True), (fx, fy - 40))
for i in range(10):
    a = i * 0.63; star(d, int(360 + 210 * math.cos(a)), int(560 + 170 * math.sin(a)), 3, rgb(PAL['honey'] if i % 2 else PAL['white']))
text(d, (360, 300), 'A Honeybop hatched!', 44, anchor='mm'); text(d, (360, 352), 'Honey egg  •  Honeybop', 26, bold=False, anchor='mm')
btn = nine(ui['button'], 340, 84, NINE['button']); rv.alpha_composite(btn, (190, 840)); text(d, (360, 882), 'Welcome home', 32, col=PAL['white'], anchor='mm')
save(rv, 'previews/mock_egg_reveal_720x1280.png', 'Mock: egg reveal screen (2x nearest hero zoom)', 'mockup', 'script')

# ---------------------------------------------------------------- scale + transparency tests
def checker(w, h, a='#EDE3D0', b='#FFFFFF', s=8):
    im = Image.new('RGBA', (w, h), rgb(a)); d = ImageDraw.Draw(im)
    for y in range(0, h, s):
        for x in range(0, w, s):
            if (x // s + y // s) % 2: d.rectangle((x, y, x + s - 1, y + s - 1), fill=rgb(b))
    return im
subjects = [('Sproutbun', pet_rot['pet_00_sproutbun']['south']), ('Bubblefin', pet_rot['pet_02_bubblefin']['south']), ('Honeybop', pet_rot['pet_04_honeybop']['south']),
            ('Sprout egg', egg_imgs['sprout']), ('Tide egg', egg_imgs['tide']), ('Honey egg', egg_imgs['honey'])]
bgs = [('cream', rgb(PAL['cream'])), ('dark', rgb('#2B2430')), ('grass', None), ('checker', None)]
ST = Image.new('RGBA', (60 + len(subjects) * 250, 80 + len(bgs) * 150), rgb('#FFFFFF')); d = ImageDraw.Draw(ST)
text(d, (20, 20), 'Scale test: native 128 | 64 | 48 (palette-snapped reduction) — on cream / dark / grass tile / checker', 22)
grass = Image.new('RGBA', (256, 140))
for yy in range(0, 140, 32):
    for xx in range(0, 256, 32): grass.alpha_composite(tiles[(True, True, True, True)], (xx, yy))
for j, (bn, bc) in enumerate(bgs):
    for i, (sn, im) in enumerate(subjects):
        x0, y0 = 30 + i * 250, 70 + j * 150
        tile = (Image.new('RGBA', (240, 140), bc) if bc else (grass.crop((0, 0, 240, 140)) if bn == 'grass' else checker(240, 140)))
        tile.alpha_composite(im, (0, 6)); tile.alpha_composite(pixel_reduce(im, 64), (128, 70)); tile.alpha_composite(pixel_reduce(im, 48), (192, 86))
        ST.alpha_composite(tile, (x0, y0))
        if j == 0: text(d, (x0, y0 - 2), sn, 14, anchor='lb')
save(ST, 'previews/scale_and_transparency_test.png', 'Scale + light/dark transparency test', 'preview', 'script')

# ---------------------------------------------------------------- contact sheet
CW = 1800; sheet_h = 3000
CS = Image.new('RGBA', (CW, sheet_h), rgb(PAL['cream'])); d = ImageDraw.Draw(CS)
def tag(x, y, gen):
    col = '#5FB88A' if gen == 'GEN' else '#A585CF'
    d.rounded_rectangle((x, y, x + 46, y + 20), 6, fill=rgb(col)); text(d, (x + 23, y + 10), gen, 12, col=PAL['white'], anchor='mm')
def hdr(y, s, sub=''):
    text(d, (40, y), s, 30);
    if sub: text(d, (40, y + 40), sub, 18, bold=False)
text(d, (40, 30), 'MOCHI HOLLOW — PixelLab pilot contact sheet (v pilot-0.1)', 40)
text(d, (40, 84), 'GEN = PixelLab output (native pixels)   DET = deterministic script (crop/shift/composite/box-downsample)   Style: high-density pixel-soft, 128px masters, palette-locked', 18, bold=False)
tag(40, 116, 'GEN'); tag(96, 116, 'DET')
y = 160; hdr(y, '1  Pets — 4-direction rotations (128px, 1x)', 'Sproutbun: all 4 generated by v3. Bubblefin/Honeybop v2: east drawn by pro flash, west = mirror of east (bilaterally symmetric), north by v3')
y += 80
for r, (sid, name, *_r) in enumerate(SPECIES):
    text(d, (40, y + 60), name, 22)
    for c, dname in enumerate(DIRS):
        x = 220 + c * 150; CS.alpha_composite(pet_rot[sid][dname], (x, y)); text(d, (x + 64, y + 132), dname, 14, bold=False, anchor='mm')
    CS.alpha_composite(Image.open(p(f'pets/{sid}/portrait_256.png')).resize((128, 128), Image.Resampling.NEAREST), (860, y))
    proto = os.path.join(STARTER, 'pets', 'prototype', name.lower(), 'portrait_128.png')
    if os.path.exists(proto): CS.alpha_composite(Image.open(proto).convert('RGBA'), (1040, y));
    tag(220, y - 4, 'GEN'); y += 160
text(d, (860, 238), 'front master', 14, bold=False); text(d, (1040, 238), 'starter prototype (target ref)', 14, bold=False)
y += 10; hdr(y, '2  Sproutbun animation tests (8 frames each, 128px cells)', 'idle S @8fps · walk S @10fps · walk E @10fps — 8 unique AI frames each; 140/144 canvas centre-cropped to 128 (no resample)'); y += 80
for clip, dn in (('idle', 'south'), ('walk', 'south'), ('walk', 'east')):
    text(d, (40, y + 60), f'{clip} {dn}', 20)
    for i, f in enumerate(sprout_anim[(clip, dn)]):
        x = 220 + i * 140; CS.alpha_composite(f, (x, y)); d.line([(x, y + 114), (x + 127, y + 114)], fill=rgb('#D97E6A', 120))
    tag(220, y - 4, 'GEN'); y += 140
text(d, (1360, y - 60), 'red line = baseline y=114', 14, bold=False)
y += 10; hdr(y, '3  Eggs — family templates (anchor 64,114) + hatch test', 'Proposed: these become 3 of 12 rarity templates; 2,222 variants = deterministic recolor/motif permutations by legacy index'); y += 80
for i, (key, *_e) in enumerate(EGGS):
    x = 220 + i * 150; CS.alpha_composite(egg_imgs[key], (x, y)); text(d, (x + 64, y + 134), key, 14, bold=False, anchor='mm')
tag(220, y - 4, 'GEN')
for i, (key, tdir, *_e) in enumerate(EGGS):
    rid = egg_records[i]['index']; sp = os.path.join(STARTER, f'eggs/128px/{tdir}/egg_{rid:04d}.png')
    if os.path.exists(sp): CS.alpha_composite(Image.open(sp).convert('RGBA'), (720 + i * 140, y))
text(d, (720, y + 134), 'starter procedural eggs, same legacy indices (target ref)', 14, bold=False)
y += 160
for i, f in enumerate([0, 15, 30, 45, 50, 51, 54, 58, 64, 72, 84, 95]):
    x = 40 + i * 145; c = cells[f].crop((40, 40, 216, 216)).resize((140, 140), Image.Resampling.NEAREST) if False else cells[f].crop((48, 48, 208, 208)).resize((140, 140), Image.Resampling.BOX)
    bgc = Image.new('RGBA', (140, 140), rgb('#FFFFFF')); bgc.alpha_composite(c); CS.alpha_composite(bgc, (x, y)); text(d, (x + 70, y + 152), f'f{f} {timeline[f]["phase"]}', 13, bold=False, anchor='mm')
tag(40, y - 4, 'DET'); y += 180
hdr(y, '4  Sprout Meadow — Wang tileset (32px, 16 tiles) + props + decor'); y += 50
CS.alpha_composite(tsheet.resize((256, 256), Image.Resampling.NEAREST), (40, y)); tag(40, y - 4, 'GEN')
for i, (k, im) in enumerate(props.items()): CS.alpha_composite(im, (330 + i * 140, y)); text(d, (330 + i * 140 + 64, y + 134), k, 12, bold=False, anchor='mm')
for i, (k, im) in enumerate(decor.items()): CS.alpha_composite(im, (900 + (i % 8) * 108, y + (i // 8) * 90))
CS.alpha_composite(shadow, (330, y + 160)); text(d, (400, y + 176), 'ground shadow 64x32', 12, bold=False, anchor='lm'); tag(330, y + 196, 'DET')
y += 290
hdr(y, '5  UI kit — panel / slot / button + icon button (normal · pressed · disabled) + 16 icons', 'No baked labels; 9-slice insets in ui/theme/ui_theme.json'); y += 80
CS.alpha_composite(ui['panel'], (40, y)); CS.alpha_composite(ui['slot'], (230, y))
for i, k in enumerate(['button', 'button_pressed', 'button_disabled']): CS.alpha_composite(ui[k], (320 + i * 100, y)); text(d, (320 + i * 100 + 42, y + 50), k.split('_')[-1], 12, bold=False, anchor='mm')
for i, k in enumerate(['icon_button', 'icon_button_pressed', 'icon_button_disabled']): CS.alpha_composite(ui[k], (330 + i * 100, y + 80))
tag(40, y - 4, 'GEN')
for i, (k, im) in enumerate(icons.items()): CS.alpha_composite(im, (680 + (i % 8) * 110, y + (i // 8) * 100)); text(d, (680 + (i % 8) * 110 + 32, y + (i // 8) * 100 + 72), k, 11, bold=False, anchor='mm')
y += 220
hdr(y, '6  Mockups (720x1280, shown at 50%) + scale test'); y += 50
for i, rel in enumerate(['previews/mock_garden_hud_720x1280.png', 'previews/mock_egg_reveal_720x1280.png']):
    CS.alpha_composite(Image.open(p(rel)).resize((360, 640), Image.Resampling.BOX), (40 + i * 390, y))
CS.alpha_composite(ST.resize((ST.width * 900 // ST.width, ST.height * 900 // ST.width), Image.Resampling.BOX), (840, y))
y += 660
CS = CS.crop((0, 0, CW, y + 20))
save(CS, 'previews/pilot_contact_sheet.png', 'Pilot contact sheet', 'preview', 'script')

# ---------------------------------------------------------------- manifests
os.makedirs(p('manifests'), exist_ok=True)
json.dump(pet_records, open(p('manifests/pet_manifest.json'), 'w'), indent=1)
json.dump(anim_records, open(p('manifests/animation_manifest.json'), 'w'), indent=1)
with open(p('manifests/egg_manifest_pilot.csv'), 'w', newline='', encoding='utf-8') as fh:
    w = csv.DictWriter(fh, fieldnames=list(egg_records[0].keys())); w.writeheader(); w.writerows(egg_records)
with open(p('manifests/pixellab_jobs.jsonl'), 'w') as fh:
    for j in JOBS: fh.write(json.dumps(j) + '\n')
json.dump(assets, open(p('manifests/asset_manifest.json'), 'w'), indent=1)
os.makedirs(p('style'), exist_ok=True)
json.dump(dict(palette_core=PAL, palette_extended=['#3E3242', '#534456', '#FFFFFF', '#FFF5DF', '#F3E2C3', '#E0C9A6', '#BFDDA5', '#9CC788', '#78AD6B', '#5A8F55', '#86D2A7', '#5FB88A', '#B9E2F4', '#83C8E9', '#5CA8D4', '#C6A7E8', '#A585CF', '#FBE39C', '#F2C865', '#E0A94A', '#F1A487', '#D97E6A', '#F7CFE0', '#F0ADCB', '#A07554', '#7A5640'],
               style_anchor_image_id='f3e8627d-4f39-549d-bc46-86fdd6a52f1e', direction='high-density pixel-soft, 128px masters, palette-locked, plum-brown outline'),
          open(p('style/palette_and_anchor.json'), 'w'), indent=1)
print('assets', len(assets))
