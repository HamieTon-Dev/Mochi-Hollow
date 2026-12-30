"""Makes the game guide as a Word file from the live game data.

  py tools/game_guide/make.py <version> [output folder]      e.g.  py tools/game_guide/make.py 0.1.0-test.7

Needs: Node (set NODE if it is not on the path), Python with Pillow and pypdf, and LibreOffice (only to learn the page numbers for the contents list).
Pictures come from docs/guide_pictures (pictures.mjs), words from chapters.py, numbers from data.ts, the Word file itself from word.py.
"""
import json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import chapters, word
from chapters import pct, song
from word import BROWN, GREEN, SOFT, bullet, grid, head, icon, para, picture, run, table

HERE, GAME = Path(__file__).resolve().parent, Path(__file__).resolve().parents[2]
PICS, NAME = GAME / 'docs/guide_pictures', 'Mochi Hollow Game Guide.docx'
NODE = os.environ.get('NODE') or shutil.which('node') or 'D:/node.exe'
OFFICE = os.environ.get('SOFFICE') or shutil.which('soffice') or 'C:/Program Files/LibreOffice/program/soffice.com'
D = json.loads(subprocess.run([NODE, str(HERE / 'data.ts')], capture_output=True, check=True).stdout.decode('utf8'))
R, B = D['rarities'], D['biomes']
soft = lambda t, size=9: run(t, color=SOFT, size=size)
bold = lambda t, size=None: run(t, b=True, size=size)

def shot(name, wide, words=''):
    """A picture of the game in the middle of its cell, with a line under it."""
    return para(picture(PICS / f'{name}.jpg', wide, f'The game: {name.replace("_", " ")}'), 'Cell', 'center') + (para(soft(words, 9.5), 'Cell', 'center') if words else '')
def shots(names, wide, words=None): return table([1] * len(names), [[shot(n, wide, w) for n, w in zip(names, words or [''] * len(names))]], header=False, lines=False)
def an(t): return 'an' + t[1:] if re.match(r'a [AEIOU]', t) else t
def gives(a):
    """What an award gives, Crystals first."""
    l = ([f'{a["crystals"]} Crystal{"s" if a["crystals"] > 1 else ""}'] if a['crystals'] else []) + [an(g) for g in a['gives']]; t = ', '.join(l); return t[0].upper() + t[1:]
def award_table(l): return table([24, 38, 38], [['Award', 'How to get it', 'Gives'], *[[bold(a['name']), a['text'], gives(a)] for a in l]])
def star_mochi():
    """By name, not in the order of the awards: who is in which Star egg stays a surprise."""
    return grid([(x['pic'], x['name'], False, R[x['tier']]['name']) for x in sorted(D['stars'], key=lambda x: x['name'])])
def award_decor(keep=False): return table([11, 30, 59], [['', 'Decoration', 'Comes with the award'], *[[icon(x, 0.42, x['name']), bold(x['name']), next(f'{a["name"]}: {a["text"][0].lower() + a["text"][1:]}' for a in D['awards'] if a['decor'] == x['id'])] for x in D['awardDecor']]], keep=keep)
def test_number(v): return [int(x) for x in re.findall(r'\d+', v.split(' ')[0])]
def feature(f):
    text, pics = ''.join(bullet(t) for t in f.text), [shot(p, 1.72 if len(f.pics) < 3 else 1.6) for p in f.pics]
    if f.added: pics[0] += para(f'{"Coming in" if test_number(f.added) > test_number(sys.argv[1]) else "Added in"} version {f.added}', 'Caption', 'center')
    if len(pics) > 2: return head(f.title, 2) + table([1] * len(pics), [pics], header=False, lines=False) + text
    return head(f.title, 2) + table([27] * len(pics) + [100 - 27 * len(pics)], [[*pics, text]], header=False, lines=False)

def biome(b, first):
    o = [head(b['name'], 2, new_page=True)]; add = o.append; u = b['unlock']
    add(para(f'{b["blurb"]} {f"Opens when {u["biome"]} reaches level {u["level"]}." if u else "The first town, open from the start."} Home of {len(b["mochi"])} Mochi and {len(b["winter"])} Winter Mochi.'))
    add(table([1, 1], [[shot('map_' + b['id'], 2.75, 'The whole map'), shot('near_' + b['id'], 2.26, 'Around the hatchery')]], header=False, lines=False))
    add(head('Lands', 3))
    add(table([18, 13, 13, 13, 43], [['Land', 'Price', 'Town level', 'Homes', 'Buildings'], *[[bold(l['name']), l['cost'], str(l['level']), str(b['people']) if i == 0 else f'+{l["people"]}', ', '.join(l['buildings'])] for i, l in enumerate(b['lands'])]]))
    add(head('Buildings', 3)); rows = [['', 'Building', 'Land', 'Opens at level', 'Price and time', 'Pay per job', 'Workers']]
    for s in b['stations']:
        rows.append([icon(s['looks'][-1], 0.54, s['name']), [bold(s['name']), soft('Homes for your Mochi' if s['home'] else s['job'])] + ([run(f'Gives {s["gives"].lower()}', color=GREEN, size=9)] if s['gives'] else []), s['land'], str(s['opens']),
            'Ready from the start' if s['cost'] == '0' else [s['cost'], soft(s['time'])], ['None', soft('4 homes, +4 a level, more above level 10')] if s['home'] else [s['pay'], soft(f'every {s["jobSec"]}')], 'None' if s['home'] else f'{s["crew"][0]} to {s["crew"][3]}'])
    add(table([11, 28, 16, 10, 13, 13, 9], rows))
    add(para(f'The {next(s["name"] for s in b["stations"] if s["home"])} can stand in {b["cottages"]} places. Every other building stands once. Upgrade prices are in the chapter Buildings and upgrades.'))
    add(head('Trees, plants and places to rest', 3))
    add(grid([(a, a['name'].capitalize(), False, '') for a in b['scenery']] + [(a, a['name'].capitalize(), False, {'play': 'to play', 'rest': 'to bathe', 'sleep': 'to nap'}[a['kind']]) for a in b['spots']]))
    add(head('Music', 3)); day, night = [[song(m['id']) for m in D['music'] if m.get('when') == w] for w in ('day', 'night')]; own = [song(x) for x in b['songs']]; free = [song(m['id']) for m in D['music'] if not m.get('when') and not m.get('biome')]
    any_hour = 'None. The song of this town plays by day and by night.'
    add(table([30, 70], [['Music', 'Songs'], [bold('Own song of this town'), ', '.join(own) or f'None yet. {b["name"]} has only the shared songs.'], [bold('Own day music'), any_hour if own else 'None. The shared day songs play.'], [bold('Own night music'), any_hour if own else 'None. The shared night songs play.'],
        [bold('Plays by day'), ', '.join(own + day + free)], [bold('Plays at night'), ', '.join(own + night + free)]]))
    return ''.join(o)

def body():
    o = []; add = o.append; bn = [b['name'] for b in B]
    total, snow = sum(len(b['mochi']) for b in B), sum(len(b['winter']) for b in B)

    add(head('The game in short'))
    add(para('Mochi Hollow is a cozy single-player idle game made by Melissa Hamilton. You hatch eggs, the Mochi inside find work by themselves, and the coins they earn pay for better buildings, new lands and new towns.'))
    add(table([32, 68], [['In the game now', 'Count'], *[[bold(a), c] for a, c in [('Towns', f'{len(B)}: {", ".join(bn)}'), ('Mochi', f'{total:,}, plus {snow} Winter Mochi'), ('Rarities', str(len(R))), ('Kinds of buildings', f'{sum(len(b["stations"]) for b in B)}: {len(B[0]["stations"])} in {bn[0]} and {len(B[1]["stations"])} in each other town'),
        ('Recipes', str(sum(len(b['recipes']) for b in B))), ('Ingredients', str(sum(len(b['ingredients']) for b in B))), ('Decorations', f'{len(D["decor"]) + len(D["awardDecor"])}, {len(D["awardDecor"])} of them only from awards'), ('Awards', str(len(D['awards']))), ('Star Mochi', f'{len(D["stars"])}, only from Star eggs'), ('Mochi Cards', f'{D["cards"]["all"]:,}'), ('Songs', str(len(D['music']))), ('Runs on', 'Android test builds. An iPhone and iPad version is prepared but not released.')]]]))
    add(head('How the numbers work', 2))
    for t in ['Coins are written in full up to 999, then with K, M, B and T. From 1,000T on the game writes them like 1.00e15, a 1 with 15 zeros.', 'Prices and pay in each town are 1,000 times as high as in the town before it.',
              f'Prices in this guide are the normal ones. During the Winter Mochi Fest everything bought with coins costs {pct(D["winter"]["coinsOff"])} less.', 'Building times are without helpers. Mochi without a job make them shorter.']: add(bullet(t))

    add(head('Global features')); add(para('These features work the same way in every town.'))
    for f in chapters.features(D): add(feature(f))

    add(head('Towns')); add(para('Each town has its own map, Mochi, buildings, ingredients and recipes. The hatchery, Egg Merchant, food cart, three machines and decorations are in all of them.'))
    add(table([22, 33, 13, 14, 18], [['Town', 'Opens when', 'Mochi', 'Most homes', 'Prices'], *[[bold(b['name']), f'{b["unlock"]["biome"]} reaches level {b["unlock"]["level"]}' if b['unlock'] else 'Open from the start', str(len(b['mochi'])), str(b['most']), '1x' if b['scale'] == 1 else word_scale(b['scale'])] for b in B]]))
    for n, b in enumerate(B): add(biome(b, n == 0))

    add(head('Music, day and night')); add(para('Music follows the real clock of the player. Day music plays from 6:00 in the morning to 20:00 (8 PM). Night music plays from 20:00 to 6:00.'))
    for t in ['Shared songs belong to the day or to the night. They can play in every town, on the opening and in the menu.', 'A town with its own song plays that song first when you arrive. After that it takes turns with the shared songs for the time of day.',
              'The song of a town has no day or night version. It plays at any hour.', 'The same song never plays twice in a row when there is another one to choose. Songs fade into each other.']: add(bullet(t))
    add(table([34, 22, 44], [['Song', 'When', 'Where'], *[[bold(song(m['id'])), {'day': 'Day', 'night': 'Night'}.get(m.get('when'), 'Day and night'), f'Only in {next(b["name"] for b in B if b["id"] == m["biome"])}' if m.get('biome') else 'Every town, the opening and the menu'] for m in D['music']]]))
    add(head('Which town has its own music', 2)); add(table([26, 34, 20, 20], [['Town', 'Own song', 'Own day music', 'Own night music'], *[[bold(b['name']), ', '.join(song(x) for x in b['songs']) or 'None', 'None', 'None'] for b in B]]))

    add(head('Decorations'))
    add(para(f'Decorations are only for looks. Each town has {B[0]["decorSpots"]} spots, {D["decorPerLand"]} in every land. You buy a decoration once per town and can then put it in any spot there, as often as you like. The same ones are sold in every town, at the prices of that town.', keep=True))
    add(table([11, 24, 13, 13, 13, 13, 13], [['', 'Decoration', *bn], *[[icon(x, 0.42, x['name']), bold(x['name']), *x['costs']] for x in D['decor'] if x['costs']]]))
    add(head('From shop packs', 2)); add(para('These come with a pack from the Crystal Shop and are free to place in every town.', keep=True))
    add(table([11, 45, 44], [['', 'Decoration', 'Comes with'], *[[icon(x, 0.42, x['name']), bold(x['name']), x['pack']] for x in D['decor'] if not x['costs']]], keep=True))

    add(head('From awards', 2)); add(para('These come with an award and are then free to place in every town.', keep=True)); add(award_decor(True))

    DS = D['decorShop']; add(head('From the Decoration shop', 2))
    add(para(f'Sold only by the Decorator, at his hut in the larger town. Each town has {len(DS["towns"][0]["names"])} decorations of its own, and its shop sells only those. {DS["slots"]} stand at the stand at a time. A bought place says Sold out, and {DS["restockSec"] // 3600} hours later something new stands there. Each one costs what all your Mochi earn in {DS["priceHours"]} hour{"" if DS["priceHours"] == 1 else "s"}, is bought once, and can then be placed in that town as often as you like.', keep=True))
    add(table([22, 78], [['Town', 'Only at its Decoration shop'], *[[bold(t['town']), ', '.join(t['names'])] for t in DS['towns']]]))

    first = B[0]['stations'][0]; add(head('Buildings and upgrades'))
    for t in ['A workplace goes up to level 50 and a cottage to level 30.', 'Each level raises the pay by 20%, or 22% for the last and most expensive building of a town. Ingredients are gathered 6% faster. More seats open along the way.', 'Each cottage level adds 4 homes. Above level 10 every level adds one home more than the level before: level 20 has 135 homes, level 30 has 330.',
              'The look changes at level ' + ', '.join(f'{s["level"]} ({s["label"]})' for s in D['stages'][1:]) + '. Between two drawings a building grows a little and gets small extras.']: add(bullet(t))
    add(para(bold('Please check: ') + run(f'upgrade times grow very fast. The step to level 30 of the {first["name"]} takes {first["levels"][4]["time"]}, level 40 takes {first["levels"][5]["time"]} and level 50 takes {first["levels"][6]["time"]}. The Master and Legendary looks cannot be reached in normal play.')))
    add(head('How buildings look', 2)); add(para('Only buildings with more than one drawing are shown. The others keep one drawing and grow a little.', keep=True))
    looks = [(s, b) for b in B for s in b['stations'] if len(s['looks']) > 1 and (not s['home'] or b is B[0])]
    add(table([28, 24, 24, 24], [['Building', 'First look', 'Second look', 'Third look'], *[[[bold(s['name']), soft('Cottages in every town' if s['home'] else b['name'])], *[icon(x, 0.95, f'{s["name"]}, {x["label"]}') + para(soft(f'from level {x["from"]}'), 'Cell', 'center') for x in s['looks']], *[''] * (3 - len(s['looks']))] for s, b in looks]]))
    for b in B:
        add(head(f'Upgrades in {b["name"]}', 2, new_page=True)); add(para('Each box shows the price and time of the step to that level, then the pay per job at that level.', keep=True))
        rows = [['Building', *[f'Level {l}' for l in D['LV']]]]
        for s in b['stations']:
            at = {x['level']: x for x in s['levels']}
            rows.append([bold(s['name'], 9), *[[run(at[l]['cost'], size=8.5), soft(at[l]['time'], 8.5), run(f'{at[l]["homes"]} homes' if s['home'] else f'+{at[l]["pay"]}', color=GREEN, size=8.5)] if l in at else '' for l in D['LV']]])
        add(table([19.5, *[11.5] * 7], rows))
    add(head('Hatchery levels', 2, new_page=True)); add(para(f'Prices and times for {bn[0]}. Each level also improves the odds.', keep=True))
    add(table([10, 12, 16, 18, 20, 24], [['Level', 'Egg slots', 'Price', 'Upgrade time', 'A Common egg takes', 'New rarity'], *[[str(h['level']), str(h['slots']), h['cost'], h['time'], h['common'], h['opens']] for h in D['hatchery']]]))
    add(head('Hatchery in the later towns', 2))
    add(table([24, 12, 16, 16, 16, 16], [['Town', 'Level', 'Price', 'Upgrade time', 'Common egg', f'{R[4]["name"]} egg'], *[[bold(b['name']), str(h['level']), h['cost'], h['time'], h['common'], h['legendary']] for b in B[1:] for h in b['hatchery'] if h['level'] in (5, 10, 20)]]))

    c = D['cart']; add(head('Cooking mini game'))
    add(para(f'The food cart opens at town level {c["level"]}. It costs {c["cost"]} coins in {bn[0]}, 1,000 times as much in each next town, and is built in {c["buildSec"]} seconds. A dish can never fail.'))
    add(shots(['cook_menu', 'cook_pot', 'cook_stir'], 2.0, ['1. Choose a cook and a recipe', '2. Drag or tap everything into the pot', '3. Draw circles to stir'])); add(shots(['cook_bake', 'cook_done'], 2.0, ['4. Take it out while the light is gold', '5. Sell it, or keep it for a bigger recipe']))
    for t in [f'Good timing adds up to {pct(c["skillBonus"])} to the price. Stirring quickly counts for 40% of the score, taking the dish out in the gold for 60%. One to three stars show the result.', f'The cook adds {pct(c["perTier"])} for each rarity step, and {pct(c["lovesBaking"])} more when it loves to bake.',
              f'Mochi gather the ingredients while they work, also while you are away: one per {D["gather"]["sec"]} seconds of work at level 1. Higher levels and rarer Mochi gather faster.', 'Some dishes are an ingredient of a bigger recipe.', f'The pantry holds up to {c["shelf"]} dishes of one kind.', 'Closing the game while cooking never loses the dish.']: add(bullet(t))
    for b in B:
        add(head(f'Recipes of {b["name"]}', 2, new_page=True)); add(table([13, 87], [[icon(b['cart']['pic'], 0.76, f'Food cart of {b["name"]}'), [bold('Ingredients: ') + run(', '.join(f'{i["name"]} ({i["from"]})' for i in b['ingredients']) + '.'), soft(f'The cart costs {b["cart"]["cost"]} coins here.', 10)]]], header=False))
        add(table([9, 25, 11, 12, 15, 28], [['', 'Dish', 'Town level', 'Sells for', 'Cooked perfectly', 'Needs'], *[[icon(r['pic'], 0.42, r['name']), bold(r['name']), str(r['level']), r['price'], r['best'], r['needs']] for r in b['recipes']]]))

    add(head('Eggs, odds and prices')); add(head('Rarities', 2))
    add(table([30, 14, 18, 18, 20], [['Rarity', 'Pay', 'Helping to build', 'Hatching time', 'Hatchery level'], *[[bold(r['name']), f'{r["coins"]}x', f'{r["build"]:g}x', r['hatch'], str(r['from'])] for r in R]])); add(para(f'Hatching times are for {bn[0]} at hatchery level 1.'))
    add(head('Hatching odds', 2)); add(para('Chance of each rarity in a normal egg, by hatchery level, while no rarity is complete.', keep=True))
    f = lambda x: 'Not yet' if not x else pct(x, 1) if x >= .01 else pct(x, 3)
    add(table([30, *[10] * 7], [['Rarity', *[f'Level {x["level"]}' for x in D['odds']]], *[[bold(r['name'], 9.5), *[run(f(x['odds'][i]), size=9.5) for x in D['odds']]] for i, r in enumerate(R)]]))
    e = D['eggs']; add(head('Price of a normal egg', 2))
    add(para(f'An egg costs {e["cost"]} coins in {bn[0]} when nobody lives there yet. The price rises with the number of Mochi at home: ' + ', '.join(f'{e["cost"] * (1 + n / e["priceStep"]) ** e["pricePow"]:,.0f} with {n} Mochi' for n in (10, 50, 100)) + f', and {e["cost"] * (1 + e["priceMaxCount"] / e["priceStep"]) ** e["pricePow"]:,.0f} from {e["priceMaxCount"]} Mochi on, where it stops rising. Each time you complete the lowest rarity left, the price goes up {e["pricePerTier"]} times, because every egg then starts at a better rarity.'))
    add(head('Egg Merchant', 2)); add(table([32, 22, 24, 22], [['Egg', 'Chance per spot', 'Price', 'New egg after'], *[[bold(x['name']), 'The rest' if i == 0 else pct(x['chance'], 3), f'{x["price"]:,}x a normal egg', x['again']] for i, x in enumerate(D['shop'])]]))
    add(para('The egg of the lowest rarity you still miss is always the normal egg: normal price, and a new one after 5 minutes. Complete rarities, and those the hatchery cannot hatch yet, are not sold.'))

    add(head('Goals and awards')); add(head('Daily gift', 2)); add(table([20, 45, 35], [['Day', 'Coins', 'Crystals'], *[[str(i + 1), f'{x["minutes"]} minutes of your income', str(x['crystals'])] for i, x in enumerate(D['gifts'])]]))
    aw = D['awards']; add(head('Awards', 2)); add(para(f'{len(aw)} awards, each given once. Together they pay {sum(a["crystals"] for a in aw)} Crystals. A Star egg does not tell who is inside.', keep=True)); add(award_table(aw))
    add(head('Star Mochi', 2, new_page=True)); add(para(f'These {len(D["stars"])} Mochi hatch only from Star eggs. Which egg holds which Mochi is a surprise. The card of a Star Mochi comes when it hatches.', keep=True)); add(star_mochi())

    add(head('Crystal Shop')); add(para('These are the prices planned for the app store. Players see the price in their own money.'))
    add(table([32, 18, 50], [['Pack', 'Price', 'Inside'], *[[bold(p['name']), p['price'], ', '.join(([f'{p["crystals"]:,} Crystals'] if p['crystals'] else []) + ([p['eggs']] if p['eggs'] else []) + p['decor'])] for p in D['products']]]))
    add(head('Coin packs', 2)); add(table([28, 16, 56], [['Pack', 'Crystals', 'Inside'], *[[bold(p['name']), str(p['crystals']), f'{p["hours"]} hours of your income, at least {p["least"]:,} coins (more in later towns)'] for p in D['coinPacks']]]))
    ep = D['eggPack']; add(head('Egg packs', 2)); add(para(f'{ep["eggs"]} eggs of exactly the rarity shown, for the town you are in. The hatchery must be able to hatch that rarity. During the Winter Mochi Fest there is also a pack of {ep["winter"]["eggs"]} Winter eggs, each {R[ep["winter"]["atLeast"]]["name"]} or better, for {ep["winter"]["crystals"]} Crystals.'))
    add(table([1, 1, 1, 1], [['Rarity', 'Crystals', 'Rarity', 'Crystals'], *[[bold(R[i]['name']), f'{ep["crystals"][i]:,}', bold(R[i + 6]['name']), f'{ep["crystals"][i + 6]:,}'] for i in range(6)]]))

    w = D['winter']; add(head('Winter Mochi Fest')); add(para('Every year from November 30 to January 31, by the clock of the player. All towns get snow, garlands with blinking lights, a Christmas tree, presents and a snowman.')); add(shots(['winter', 'fest', 'winter_mochi'], 2.0))
    for t in [f'Everything bought with coins costs {pct(w["coinsOff"])} less.', 'Crystal packs cost the same all year.',f'A visit gift: one Winter egg, {R[w["gift"]["atLeast"]]["name"]} or better, once every winter.',
              f'A Winter egg costs {w["egg"]["price"]} times a normal egg. In each town a new one is out {round(w["egg"]["restockSec"] / 60)} minutes after you buy one.', f'{snow} Winter Mochi, {len(B[0]["winter"])} in each town, hatch only from Winter eggs. They stay and work for good.', 'A Winter egg left in the bag sleeps until the next fest.']: add(bullet(t))
    for b in B: add(head(f'Winter Mochi of {b["name"]}', 2, new_page=True)); add(grid([(x['pic'], x['name'], False, R[x['tier']]['name']) for x in b['winter']]))

    add(head('All Mochi by rarity')); add(para(f'All {total:,} Mochi in the game now, from the most common to the rarest. Names in italics are special versions: a Mochi in new colors with a moving texture. The special versions of the Angel, Fairy and Elemental families are painted by the game itself, so they stand here by name only. Winter Mochi are in the chapter Winter Mochi Fest.'))
    add(table([28, *[12] * 6], [['Rarity', *bn, 'Total'], *[[bold(r['name']), *[str(sum(x['tier'] == i for x in b['mochi'])) for b in B], str(sum(x['tier'] == i for b in B for x in b['mochi']))] for i, r in enumerate(R)], [bold('All'), *[str(len(b['mochi'])) for b in B], f'{total:,}']]))
    for i, r in enumerate(R):
        add(head(f'{r["name"]} Mochi', 2, r['color'], new_page=True)); add(para(f'{sum(x["tier"] == i for b in B for x in b["mochi"])} Mochi. They earn {2 ** i:,} times the pay of a Common Mochi and hatch from hatchery level {r["from"]}.' if i else f'{sum(x["tier"] == i for b in B for x in b["mochi"])} Mochi. They hatch from hatchery level {r["from"]}.'))
        for b in B:
            l = [x for x in b['mochi'] if x['tier'] == i]; add(head(f'{b["name"]}: {len(l)}', 3)); add(grid([(x['pic'], x['name'], x['special'], '') for x in l if x['pic']], 7)); painted = [x['name'] for x in l if not x['pic']]
            if painted: add(para(bold('More special versions: ', 9.5) + run(', '.join(painted) + '.', i=True, size=9.5)))

    add(head('Waiting for your decision')); add(para('These numbers work in the game but are still provisional.'))
    for t in [*chapters.WAITING, 'Upgrade times from about level 25 on (see Buildings and upgrades)']: add(bullet(t))
    return ''.join(o)

def news(version):
    """Only what came with this version, for the owner to look through."""
    if version != '1.9.2':
        since = sorted(chapters.NEWS, key=test_number)[-1]; o = [head('What is new, at a glance')]; add = o.append
        if since != version: add(para(f'Version {version} is the same game as {since}, numbered up for Google Play.'))
        fill = {'@AWARDS@': str(len(D['awards'])), '@STARS@': str(len(D['stars'])), '@STARCARDS@': str(D['cards']['star']), '@CARDS@': f'{D["cards"]["all"]:,}'}
        for t in chapters.NEWS[since]: add(bullet(re.sub('@[A-Z]+@', lambda m: fill[m.group()], t)))
        add(head('Numbers I chose, for you to check', 2))
        for t in chapters.CHECK[since]: add(bullet(t))
        add(head('The new features'))
        for f in chapters.features(D):
            if since in f.added: add(feature(f))
        if since == '1.9.7':
            add(head('The new awards')); add(para('Every award that gives more than Crystals. A Star egg does not tell who is inside.', keep=True)); add(award_table([a for a in D['awards'] if a['gives']]))
            add(head('Star Mochi')); add(para(f'These {len(D["stars"])} Mochi hatch only from Star eggs. Which egg holds which Mochi is a surprise.', keep=True)); add(star_mochi())
            add(head('Decorations from awards', 2)); add(award_decor(True))
        return ''.join(o)
    o = [head('What is new, at a glance')]; add = o.append; L = D['lands']['list']; fam = [x for b in B for x in b['mochi'] if x.get('family')]
    for t in [f'Paradise Island is complete: Palm Village, Lagoon, Jungle and Volcano Hot Spring join the Beach.', 'Five new lands on the Adventure map: Mystical Forest, Snowglobe Valley, Sugarplum Fair, Cloudsong Heights and Coral Deep.', 'Nine new mini games with 10 levels each, 18 new friends, 27 story chapters and daily wishes.',
              f'{len(L) * 4} Mochi that hatch only from the eggs of these lands.', f'{len(fam):,} new Angel, Fairy and Elemental Mochi, about 20 of each family in every rarity of every town. All of them move.', 'Snow no longer jumps when you drag against the edge of the map.', 'Mochi Push shows its own gold coin symbol wherever its coins are meant.', 'Cottages above level 10 give more homes, so the new Mochi have room.']: add(bullet(t))
    add(head('Numbers to check', 2)); add(para('I chose these myself while you were asleep. They work, and all of them are easy to change.'))
    add(table([30, 16, 54], [['Place', 'Opens at', 'Mini game'], *[[bold(a['name']), f'{a["hearts"] or l["hearts"]} Hearts', a['game']] for l in L for a in l['areas']]]))
    for t in [x for x in chapters.WAITING if 'lands' in x or 'Cottages' in x]: add(bullet(t))
    add(head('The Adventure map and its places'))
    fs = [f for f in chapters.features(D) if version in f.added]; old = [f for f in fs if f.title in ('Paradise Island', 'Fishing')]
    for f in fs:
        if f not in old and f.title != 'Angel, Fairy and Elemental Mochi': add(feature(f))
    add(head('Mochi of the adventure lands')); add(para('Four live in each land, from Legendary to Voltaic. You earn their eggs; they are never for sale.'))
    for l in L: add(head(f'{l["egg"]}: {l["name"]}', 2)); add(grid([(x['pic'], x['name'], False, R[x['tier']]['name']) for x in l['mochi']]))
    add(head('Angel, Fairy and Elemental Mochi')); add(feature(next(f for f in fs if f.title == 'Angel, Fairy and Elemental Mochi')))
    add(para('These pages show the 720 drawn ones, from Common to Glitched Encrypted. The game paints the special versions from them.'))
    for b in B:
        for k in ('angel', 'fairy', 'elemental'): add(head(f'{b["name"]}: {k.capitalize()} Mochi', 2, new_page=True)); add(grid([(x['pic'], x['name'], False, '') for x in b['mochi'] if x.get('family') == k and x['pic']], 7))
    return ''.join(o)

COVER = {'1.9.2': 'adventure_map.jpg', '1.9.4': 'concert_lights.jpg', '1.9.5': 'concert_lights.jpg', '1.9.7': 'look_words.jpg'}
def word_scale(n):
    e = len(str(n)) - 1; return {3: '1 thousand', 6: '1 million', 9: '1 billion', 12: '1 trillion'}.get(e, f'{n:,}') + ' x'

def page_numbers(docx, folder):
    from pypdf import PdfReader
    subprocess.run([OFFICE, f'-env:UserInstallation={(Path(folder) / "office").as_uri()}', '--headless', '--convert-to', 'pdf:writer_pdf_Export:{"ExportBookmarks":{"type":"boolean","value":"true"}}', '--outdir', folder, str(docx)], check=True, capture_output=True)
    pdf, flat = PdfReader(Path(folder) / 'guide.pdf'), []
    def walk(l):
        for x in l:
            if isinstance(x, list): walk(x)
            else: flat.append((x.title.strip(), pdf.get_destination_page_number(x) + 1))
    walk(pdf.outline); want, got = [t for _, t in word.heads], [t for t, _ in flat]
    if got != want: raise SystemExit(f'The headings in the PDF differ from the document: {next((p for p in zip(want, got) if p[0] != p[1]), (len(want), len(got)))}')
    return {i + 1: p for i, (_, p) in enumerate(flat)}, len(pdf.pages)

if __name__ == '__main__':
    version, out = sys.argv[1], Path(sys.argv[2]) if len(sys.argv) > 2 else GAME.parents[1] / 'game-guide'
    out.mkdir(parents=True, exist_ok=True); main = body(); cover = PICS / 'title.jpg'
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        draft = Path(tmp) / 'guide.docx'
        word.save(draft, main, {}, version, cover); pages, _ = page_numbers(draft, tmp)
        word.save(draft, main, pages, version, cover); again, count = page_numbers(draft, tmp)
        if again != pages: raise SystemExit('The page numbers of the contents list do not settle')
        shutil.copyfile(draft, out / NAME)
        if os.environ.get('GUIDE_PDF'): shutil.copyfile(Path(tmp) / 'guide.pdf', os.environ['GUIDE_PDF'])
    if os.environ.get('NEWS'):
        word.heads.clear(); word.media.clear(); word.rels.clear(); word.cache.clear(); main = news(version); opt = dict(sub="What's new: only the new things", top="What's new in Mochi Hollow™")
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            draft = Path(tmp) / 'guide.docx'; word.save(draft, main, {}, version, PICS / COVER.get(version, 'star_egg_card.jpg'), **opt); pages, _ = page_numbers(draft, tmp); word.save(draft, main, pages, version, PICS / COVER.get(version, 'star_egg_card.jpg'), **opt); again, n = page_numbers(draft, tmp)
            shutil.copyfile(Path(tmp) / 'guide.pdf', out / f"Mochi Hollow What's New {version}.pdf"); print(f"What's New: {n} pages, {(out / f"Mochi Hollow What's New {version}.pdf").stat().st_size / 1e6:.1f} MB")
    print(f'{NAME}: {count} pages, {(out / NAME).stat().st_size / 1e6:.1f} MB, {len(word.media)} pictures')
