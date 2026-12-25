"""Cooking art of biomes 2-5 and the moving crop patches: PixelLab pictures -> the files the game loads.
Run from game/: py -3.13 -X utf8 tools/make_biome_kitchen_art.py <Sprout downloads> <biome downloads>
<biome downloads>/loop holds one strip of 7 frames per patch look, already colour-corrected."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
first, src, out = Path(sys.argv[1]), Path(sys.argv[2]), Path('public/assets/mochi_hollow/world')
kitchen, stations = out / 'kitchen', out / 'stations'
stations.mkdir(parents=True, exist_ok=True)
# ---- icons: sheet -> names in picture order ('' = not used)
SHEETS = {
    'i1': 'lily reed_sugar lotus rice peach lily_tea reed_candy rice_dumplings lily_rice_cake peach_dango lotus_rice_bowl lotus_peach_jelly lily_rice_pudding candied_peaches lotus_peach_tart lily_peach_parfait',
    'i2': 'peach_cream_roll lotus_moon_cake blossom_festival_cake sunflower_seeds honeycomb fruit_syrup corn apple sunflower_brittle honeycomb_bites cornbread sunflower_corn_muffin apple_honey_cookies syrup_cornbread candied_apple harvest_waffles',
    'i3': 'honey_baked_apple apple_syrup_turnover sunflower_apple_crumble honey_apple_strudel amber_syrup_cake harvest_crown_cake sea_salt seaweed coconut pineapple mango sea_salt_taffy seaweed_crisps grilled_pineapple salted_pineapple_tart island_fruit_rolls',
    'i4': 'coconut_pineapple_boat coconut_mango_ice lagoon_smoothie mango_seaweed_wraps coconut_mango_pudding salted_mango_cheesecake wave_roll_cake coconut_island_cake treasure_chest_cake glowcap crystal_sugar moon_flour starberry moonmelon glowcap_soup crystal_lollipops',
    'i5': 'starberry_jam starberry_stew crystal_fruit_salad starberry_moon_bun moonmelon_bread comet_pancakes moonmelon_sorbet crescent_croissant glowberry_parfait nebula_roll_cake moonlight_cheesecake galaxy_celebration_cake'}
for sheet, names in SHEETS.items():
    for i, name in enumerate(names.split()):
        Image.open(src / f'{sheet}_{i}.png').convert('RGBA').save(kitchen / f'{name}.png', optimize=True)
# ---- crop patches (moving strips) and money stations
LOOKS = ('basic', 'improved', 'grand')
for c in 'wheat sugar rice peach corn apple pineapple mango starberry moonmelon'.split():
    for i, look in enumerate(LOOKS): Image.open(src / 'loop' / f'{c}{i}.png').convert('RGBA').save(stations / f'{c}_{look}.png', optimize=True)
for f, name in {'rice3': 'boats', 'peach3': 'fans', 'star0': 'lanterns', 'corn3': 'candles', 'apple3': 'barrels', 'star1': 'balloon', 'pineapple3': 'surfboards',
                'mango3': 'jewelry', 'star2': 'sails', 'starberry3': 'potions', 'moonmelon3': 'gems', 'star3': 'comets'}.items():
    a = np.array(Image.open(src / f'{f}.png').convert('RGBA')); a[a[..., 3] < 128] = 0; a[a[..., 3] > 0, 3] = 255
    Image.fromarray(a).save(stations / f'{name}.png', optimize=True)
# ---- food carts: same shape as the first one, so pot, lid, oven fire and smoke sit in the same places
cart0 = np.array(Image.open(first / 'cart.png').convert('RGBA')); fire = np.array(Image.open(first / 'cart_open.png').convert('RGBA'))
yy, xx = np.mgrid[0:256, 0:256]; solid = cart0[..., 3] > 0
pot = solid & (((yy >= 138) & (yy <= 153) & (xx >= 205) & (xx <= 227)) | ((yy >= 145) & (yy <= 153) & (xx >= 226) & (xx <= 241)))
for y, l, r in ((154, 207, 226), (155, 207, 225), (156, 208, 225), (157, 209, 224), (158, 211, 223)): pot |= solid & (yy == y) & (xx >= l) & (xx <= r)
m = Image.new('1', (256, 256)); d = ImageDraw.Draw(m)
d.polygon([(12, 138), (14, 133), (19, 128), (24, 127), (29, 131), (30, 154), (13, 162), (12, 160)], fill=1)          # the open door
d.ellipse([29, 123, 70, 166], fill=1); d.rectangle([30, 145, 70, 160], fill=1); d.rectangle([29, 160, 72, 170], fill=0)   # the mouth of the oven
d.polygon([(12, 150), (30, 150), (30, 154), (13, 162)], fill=1)
mouth = np.array(m) & (fire[..., 3] > 0)
for f, biome, dx in (('cart_petal', 'petal_creek', 1), ('cart_honey', 'honey_orchard', 0), ('cart_tide', 'tide_lagoon', 0), ('cart_star', 'starlight_grotto', 0)):
    a = np.array(Image.open(src / f'{f}.png').convert('RGBA')); a[a[..., 3] < 128] = 0; a[a[..., 3] > 0, 3] = 255; a[:23] = 0
    Image.fromarray(a).save(kitchen / f'cart_{biome}.png', optimize=True)
    own = np.zeros_like(pot)
    for ox in (dx - 1, dx, dx + 1):
        for oy in (-1, 0, 1): own |= np.roll(np.roll(pot, ox, 1), oy, 0)
    bare = a.copy(); bare[own & (yy <= 153) & (xx >= 203)] = 0
    low = np.roll(pot, dx, 1) & (yy >= 154); grate = a[(yy >= 157) & (yy <= 161) & (xx >= 206) & (xx <= 224) & ~low]
    bare[low] = grate[grate[:, :3].sum(1).argsort()[len(grate) // 5]]
    Image.fromarray(bare).save(kitchen / f'cart_bare_{biome}.png', optimize=True)
    lit = a.copy(); lit[mouth] = fire[mouth]
    Image.fromarray(lit).save(kitchen / f'cart_open_{biome}.png', optimize=True)
