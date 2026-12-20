"""The words of the game guide. Numbers come from the game (data.ts), never typed here.

NEW FEATURE? Add one line to FEATURES with added='<version>'. Its picture then gets the caption "Added in version <version>".
Features that were in the game before this guide existed (up to 0.1.0-test.7) have no `added`, so they get no caption (owner, 2026-12-20).
Take the picture with pictures.mjs first (docs/guide_pictures/<name>.jpg).
"""
from dataclasses import dataclass, field

@dataclass
class Feature:
    title: str
    pics: list
    text: list
    added: str = ''      # version that brought it, only for features newer than 0.1.0-test.7

SONGS = {'mochi_morning': 'Mochi Morning', 'link_cable': 'Link Cable', 'new_game_plus': 'New Game+', 'mochi_night_1': 'Mochi (night song 1)', 'mochi_night_2': 'Mochi (night song 2)', 'sprout_meadow': 'Mochi Hollow Sprout Meadow'}
song = lambda i: SONGS.get(i, i.replace('_', ' ').title())
pct = lambda x, d=1: f'{x * 100:.{d}f}'.rstrip('0').rstrip('.') + '%' if d else f'{round(x * 100)}%'
mins = lambda s: f'{round(s / 60)} minutes'

def features(d):
    R = [r['name'] for r in d['rarities']]; p, j, m, a, e = d['pity'], d['journey'], d['machine'], d['attrs'], d['eggs']
    total = sum(len(b['mochi']) for b in d['biomes'])
    return [
        Feature('Opening and main menu', ['title'], ['The pastel blue card "A game made by: Melissa Hamilton" melts away, the name drops in, the eggs shake and three Mochi leap out of the nest. A tap skips it.', 'Mochi and eggs on the menu react to taps.', 'Buttons: Play, Settings and Credits.', f'A new player starts with {d["start"]["coins"]} coins, {d["start"]["crystals"]} Crystal and {d["start"]["eggs"]} egg.', f'A {len(d["tutorial"])}-step tutorial explains the first minutes and ends with {d["tutorialCrystals"]} Crystals. It can be skipped.']),
        Feature('The living map', ['main'], ['Every biome is one big map. Drag to move and pinch to zoom.', 'Mochi choose what to do by themselves: work, play, soak in the hot spring or nap. They walk around props and buildings.', 'Tap a Mochi to cuddle it and see its panel.', 'Finished jobs show floating coins or ingredients over the Mochi.', 'The top bar shows coins, Crystals, biome level, income per minute, homes and eggs in the bag.', 'Moving water and steam, swaying crops, bees, bubbles and lanterns that slowly swell and fade.']),
        Feature('Jobs and teamwork', ['station', 'mochi'], ['Each building has seats. A finished job pays coins, and some buildings also give an ingredient for the food cart.', f'Every rarity earns twice as much as the one before it.', f'Each Mochi has its own traits. Working at its favourite kind of job pays 15% to 50% more, depending on the building.', f'Each co-worker adds {pct(a["teamworkPerCoworker"])} pay, up to {pct(a["teamworkCap"])}.', f'A finished job has a {pct(e["dropChancePerJob"])} chance to drop a free egg, at most {e["dropCapPerDay"]} a day.', f'Mochi keep earning for up to {d["offline"]["capHours"]} hours while the game is closed.']),
        Feature('Hatchery', ['hatchery'], ['Eggs warm up here. A better hatchery has more slots, better odds and faster eggs.', 'Every rarity has its own egg, from the green leaf Common egg to the pink galaxy Glitched Encrypted egg, so you can tell an egg apart at a glance.', 'Every slot has its own row with the egg that lies in it, its time, the fruit it ate, and the Finish and Feed buttons. An empty row shows the bare spot and leads to the bag or the Egg Merchant.', f'{R[p["rareTier"]]} or better is guaranteed within {p["rareAt"]} eggs, and {R[p["highTier"]]} or better within {p["highAt"]}.', f'Hatching within {mins(p["quickSec"])} of an egg being ready counts double towards both.', f'While a rarity still has a Mochi you miss, an egg repeats one you own only {pct(d["repeat"])} of the time.', 'A rarity that is complete no longer hatches. Its chance passes to the next rarer one.'], added='0.1.0-test.8 (the rows with egg pictures), 1.9.0 (an egg for every rarity)'),
        Feature('Mochi Egg Merchant', ['merchant'], [f'{d["shopSpots"]} eggs on sale in every biome. Unsold eggs are swapped for fresh ones every {d["rotate"]}.', 'Each egg shows a rarity and holds that one or a better one.', 'Most spots hold the lowest rarity you still miss, at the normal price.', 'When every Mochi of a biome is found, the merchant hangs up a Sold out sign and walks home. New Mochi in an update bring them back.', 'The full price list is in the chapter Eggs, odds and prices.']),
        Feature('Bag and hatching fruit', ['bag'], ['One bag for ingredients, cooked food and fruit. Eggs wait here too, until a hatchery slot is free.', *[f'{f["name"]}: {pct(f["cut"])} less waiting and {f["tries"]} extra {"try" if f["tries"] == 1 else "tries"} at a better rarity.' for f in d['fruit']], 'Each egg can eat one fruit. A fruit can never make an egg worse.']),
        Feature('Food cart', ['cook_menu'], ['Cook ingredients into food and sell it. Every biome has its own cart, ingredients and 14 recipes.', 'See the chapter Cooking mini game.']),
        Feature('Mochi journeys', ['journey'], [f'Send 1 to {j["maxMochi"]} rested Mochi exploring for {round(j["sec"] / 3600)} hours. A better hatchery makes it up to {pct(1 - j["minFactor"])} shorter.', 'They bring coins, Crystals and at least one hatching fruit.', f'Treasure chest: {pct(j["chest"]["base"] + j["chest"]["perMochi"])} chance with one Mochi, {pct(j["chest"]["base"] + j["chest"]["perMochi"] * j["maxMochi"])} with {j["maxMochi"]}. It holds extra coins, ingredients and fruit.', f'Every traveller then rests for {round(j["restSec"] / 3600)} hours. There is no daily limit.']),
        Feature('Lucky Mochi Machine', ['machine'], [f'Opens with {m["needMochi"]} Mochi. Costs {m["cost"]:,} coins and takes {m["buildSec"]} seconds to build.', f'{m["freePerDay"]} free spin a day. More spins cost {m["spinCrystals"]} earned Crystals each; bought Crystals cannot be used.', 'Every spin wins an egg with a Mochi you can see beforehand, one you miss whenever there is one.', 'Odds: ' + ', '.join(f'{R[i]} {pct(x, 2)}' for i, x in enumerate(m['odds']) if x) + '.']),
        Feature('New lands', ['land'], ['Each biome has four lands. Dark clouds cover a locked land and part when you buy it.', 'A new land brings building spots, more homes, play and rest spots, and two decoration spots.']),
        Feature('Building and upgrading', ['builds'], ['The hammer button lists everything you can build or upgrade in this biome.', f'Mochi without a job help to build: up to {d["build"]["maxBuilders"]} at once, up to {d["build"]["maxSpeed"]} times as fast.', f'Crystals can finish a timer at once: 1 Crystal for every {round(d["crystal"]["secondsPerCrystal"] / 60)} minutes left. The game always asks first.', 'The hammer glows and wiggles when something can be paid.']),
        Feature('Map and travel', ['travel'], ['Travel between open biomes through pastel clouds.', 'The Map shows level, Mochi found, income and what opens the next biome.', f'A biome grows to level {d["levelMax"]} through its Mochi, buildings, lands, discoveries and income.']),
        Feature('Mochipedia', ['pedia', 'friend'], [f'All {total:,} Mochi by biome and rarity, plus a page for Winter Mochi. Unknown ones show as a shadow.', 'Each Mochi has its own page: how often it hatched, how many live with you, what they earn and their favourite jobs.', 'A celebration appears when a rarity or a whole biome is complete.']),
        Feature('Daily gift and goals', ['goals'], [f'One gift a day in a {len(d["gifts"])}-day round. A missed day never resets it.', f'{d["goals"]["daily"]["pick"]} daily goals (each {d["goals"]["daily"]["minutes"]} minutes of income and {d["goals"]["daily"]["crystals"]} Crystal) and {d["goals"]["weekly"]["pick"]} weekly goals (each {d["goals"]["weekly"]["minutes"]} minutes of income and {d["goals"]["weekly"]["crystals"]} Crystals).']),
        Feature('Awards', ['awards'], [f'{len(d["awards"])} awards that pay Crystals once, {sum(x["crystals"] for x in d["awards"])} in total. All of them are listed in the chapter Goals and awards.']),
        Feature('Decorations', ['decor', 'decor_shed'], ['Pick a spot, then a decoration. Buy one once and use it all over that biome. See the chapter Decorations.']),
        Feature('Mochi Crystal Shop', ['shop', 'coin_packs', 'egg_packs'], ['Three tabs: Crystals, coin packs and egg packs. Prices are in the chapter Crystal Shop.', 'A pack shows Soon until its product exists in the app store.', f'An optional ad gives {d["ads"]["incomeMinutes"]} minutes of income and {d["ads"]["crystals"]} Crystal. After {d["ads"]["perRound"]} ads there is a {round(d["ads"]["waitSec"] / 60)}-minute wait. Ads are test ads in development builds only; released builds have none yet.']),
        Feature('Side buttons', ['arrange'], ['Shortcuts to the shop, building list, food cart, merchant, hatchery, Lucky Machine and bag show what is ready. They glow or wiggle when they need you.', 'In Settings both button groups can be moved to another place. Overlapping places are not allowed.']),
        Feature('Day and night', ['night'], ['The sky follows the real clock of the player: sunrise from about 5 to 9, sunset from about 17 to 20, moonlit night from 21 to 5.', 'Lamps light up the buildings at night, and Mochi take longer naps.']),
        Feature('Settings', ['settings'], ['Sliders for music, sounds, and gathering and coin sounds.', 'Button size, text size and six button colors.', 'Less motion, battery saver, and upright or sideways screen.']),
        Feature('Playing on a PC', ['pc'], ['Made for Google Play Games on Windows, always sideways.', 'Mouse: click, drag the map, turn the wheel to zoom.', 'Keys: arrows or W A S D move the map, + and - zoom, 1 to 5 press the menu buttons, Esc closes a window, Enter presses Play.', 'Settings shows the keys when a mouse is in use.'], added='0.1.0-test.8'),
        Feature('Cloud saves', ['cloud'], ['One save for the phone and the PC, kept in the Google Play Games account of the player.', 'Built in, but switched off until the Play Games project number of the game is filled in.', 'Saves every 5 minutes, and whenever the game is left. The device keeps its own copy, so the game also works offline.', 'Newer progress from the other device loads by itself. After playing on two devices apart, the player chooses which save to keep.', 'Two saves are never mixed. Crystals bought with money are kept from both.'], added='0.1.0-test.8'),
    ]

WAITING = [
    'Ad reward, and which ad provider to use',
    'Lucky Mochi Machine: price, odds and Crystals per spin',
    'Daily gift, goal and award rewards, and decoration prices',
    'Crystal price for finishing timers',
    'How much slower later biomes build and hatch',
    'Cooking, journey, fruit and treasure chest numbers that you did not name yourself',
    'Egg Merchant: chance, price and waiting time of all special eggs except Rare and Legendary',
]
