// Reads the live game data and prints it as JSON for make.py. Every number in the game guide comes from here, so the guide cannot drift from the game.
import { ADV, TASKS, VILLAGES, VISITORS } from '../../src/data/adventures.ts';
import { ISLE, PLACES, FISH, COCO } from '../../src/data/isle.ts';
import { AREAS, LAND, LANDS, LAND_TIERS } from '../../src/data/lands.ts';
import { eggGoals } from '../../src/game/lands.ts';
import { newGame } from '../../src/game/economy.ts';
import { PUSHER } from '../../src/data/pusher.ts';
import { readdirSync, readFileSync } from 'node:fs';
import { BIOMES, BIOME_BLURB } from '../../src/data/biomes.ts';
import { biomeScale } from '../../src/data/biome_scale.ts';
import { WORKSTATIONS, STAGE_MILESTONES, PIXEL_STATION_ART, workstationDef } from '../../src/data/workstations.ts';
import { JOB_WORDS } from '../../src/data/tasks.ts';
import { RARITIES } from '../../src/data/rarity.ts';
import { LAND_SPECIES, SPECIES, WINTER_SPECIES } from '../../src/data/species.ts';
import { ADS, BIOME_LEVEL, BUILD, CRYSTAL, EGGS, HATCHERY, MOCHI_ATTRS, OFFLINE, PITY, REPEAT_CHANCE, START } from '../../src/data/economy.ts';
import { AWARDS, AWARD_DECOR, STAR_EGG_CARD, type Award, DECOR, DECOR_PER_LAND, GIFTS, GOALS, PACK_DECOR, TUTORIAL, TUTORIAL_REWARD } from '../../src/data/goals.ts';
import { CART, FRUIT, GATHER, INGREDIENTS, itemName, JOURNEY, recipesOf } from '../../src/data/kitchen.ts';
import { GOLD } from '../../src/data/cooking.ts';
import { EGG_SHOP } from '../../src/data/eggShop.ts';
import { MACHINES } from '../../src/data/machines.ts';
import { CAPSULES } from '../../src/data/capsules.ts';
import { VENDING } from '../../src/data/vending.ts';
import { CLAW } from '../../src/data/claw.ts';
import { vendGives } from '../../src/game/vending.ts';
import { COIN_PACKS, EGG_PACK } from '../../src/data/packs.ts';
import { PRODUCTS } from '../../src/data/products.ts';
import { MUSIC } from '../../src/data/music.ts';
import { TOWN } from '../../src/game/town.ts';
import { DISPLAY, SMALL, LARGE } from '../../src/data/venues.ts';
import { CARDS, CARD_COUNT, PACK as CARD_PACK, PRIZE_CARDS, STAR_NAME, cardOf, packName } from '../../src/data/cards.ts';
import { eggName } from '../../src/game/eggShop.ts';
import { STAR_SPECIES } from '../../src/data/species.ts';
import { BAND_NAME, MEMBERS, CONCERT_EVERY, SONGS } from '../../src/data/concert.ts';
import { NIGHT } from '../../src/game/daytime.ts';
import { TIPS } from '../../src/data/tips.ts';
import { WINTER } from '../../src/data/winter.ts';
import { eggOdds, eggSlots, hatcheryUpgradeCost, hatcheryUpgradeSec, housingOf, incubationTime, jobIncome, scoreForLevel, SAVE_VERSION, stationUpgradeCost, stationUpgradeSec, stationWorkers } from '../../src/game/economy.ts';
import { decorCost, decorSlots } from '../../src/game/goals.ts';
import { duration, num } from '../../src/ui/format.ts';
import { DECOR_SHOP } from '../../src/game/decorShop.ts';
import { SHOP_DECOR } from '../../src/data/decorShop.ts';
import { TAPS } from '../../src/core/sfx.ts';

/** The text of a source file: for the few values that live in a file Node cannot load, because it draws with Phaser. */
const src = (p: string) => readFileSync(new URL('../../src/' + p, import.meta.url), 'utf8');
const ROOT = new URL('../../public/', import.meta.url), PACK = 'assets/mochi_expansion/', OWN = 'assets/mochi_hollow/';
const raw = JSON.parse(readFileSync(new URL(PACK + 'data/assets.json', ROOT), 'utf8')), files = new Map<string, string>((Array.isArray(raw) ? raw : raw.assets).map((a: { key: string; path: string }) => [a.key, PACK + a.path]));
/** Picture of a prop or station look: path, and how many frames the strip has. */
const art = (key: string) => { const p = PIXEL_STATION_ART[key]; return p ? { path: p.url, frames: p.frames ?? 1, size: p.size ?? null } : { path: files.get(key)!, frames: 1, size: null }; };
// where each Mochi's front picture lies
const pets = new Map<string, string>();
for (const d of readdirSync(new URL(OWN + 'pets', ROOT))) for (const e of readdirSync(new URL(`${OWN}pets/${d}`, ROOT), { withFileTypes: true })) if (e.isDirectory()) {
  const dir = `${OWN}pets/${d}/${e.name}`, list = readdirSync(new URL(dir, ROOT));
  if (list.includes('front_128px.png')) pets.set(e.name, `${dir}/front_128px.png`);
}
for (const l of LANDS) for (const e of readdirSync(new URL(`${OWN}pets/lands/${l.id}`, ROOT))) pets.set(e, `${OWN}pets/lands/${l.id}/${e}/front_128px.png`);
for (const d of readdirSync(new URL(OWN + 'pets', ROOT)).filter(x => x.startsWith('pet_'))) pets.set(d.replace(/^pet_\d+_/, ''), `${OWN}pets/${d}/south/rotation_128px.png`);
const mochi = (x: { id: string; name: string; tier: number; base?: string; front?: { cells?: 16 }; family?: string; paint?: object }) => { if (x.paint) return { name: x.name, tier: x.tier, pic: '', special: true, family: x.family }; const pic = pets.get(x.id); if (!pic) throw new Error(`No picture for ${x.id}`); return { name: x.name, tier: x.tier, pic, special: !!x.front?.cells, family: x.family }; };
const LV = [2, 5, 10, 20, 30, 40, 50], n = num;
/** What an award gives besides Crystals, in the words of the game's own award rows (ui/goalPanels.ts). */
const prizes = (r: Award): string[] => [r.star !== undefined ? 'a Star egg' : '', r.decor ? `the decoration ${AWARD_DECOR.find(d => d.id === r.decor)!.name}` : '', r.card ? `the card ${cardOf(r.card)!.name}` : '', r.pack !== undefined ? `a ${packName(r.pack)}` : '', r.egg !== undefined ? `a ${eggName(r.egg)}` : '', r.fruit ? `${r.fruit[1]} ${FRUIT[r.fruit[0]].name}` : ''].filter(Boolean);
/** The game's own time format; very long times in years, so nobody has to count days. */
const t = (sec: number) => sec >= 365 * 86400 ? `${Math.round(sec / 86400 / 365).toLocaleString('en-US')} years` : duration(sec).replace(/ 0[smh]$/, '');

const station = (id: string, biome: string, land: string) => {
  const d = workstationDef(id), own = { ...d, biomes: [biome] };
  return { id, name: d.name, land, job: JOB_WORDS[id] ?? '', opens: d.unlock.biomeLevel, cost: n(stationUpgradeCost(own, 0)), time: t(stationUpgradeSec(own, 0)), maxLevel: d.maxLevel, pay: n(jobIncome(d, 1)), jobSec: t(d.jobSec),
    crew: [1, 5, 10, 50].map(l => stationWorkers(d, l)), specialty: d.action, bonus: d.specialtyBonus, gives: d.yields ? itemName(d.yields) : '', home: !!d.housing,
    looks: d.stages.filter((s, i) => d.stages.findIndex(x => x.texture === s.texture) === i).map(s => ({ label: s.label, from: s.minLevel, ...art(s.texture) })),
    levels: LV.filter(l => l <= d.maxLevel).map(l => ({ level: l, cost: n(stationUpgradeCost(own, l - 1)), time: t(stationUpgradeSec(own, l - 1)), pay: n(jobIncome(d, l)), crew: stationWorkers(d, l), homes: housingOf(id, l) })) };
};
const out = {
  app: JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version, save: SAVE_VERSION, LV,
  rarities: RARITIES.map(r => ({ name: r.name, color: r.color.slice(1), coins: n(r.production), build: r.construction, hatch: t(r.incubationSec), from: r.unlockHatcheryLevel })),
  biomes: BIOMES.map(b => {
    const homes = b.territories.flatMap(x => x.plots).filter(p => workstationDef(p.station).housing), seen = new Set<string>();
    return { id: b.id, name: b.name, blurb: BIOME_BLURB[b.id], unlock: b.unlock ? { biome: BIOMES.find(x => x.id === b.unlock!.biome)!.name, level: b.unlock.level } : null, people: b.population, scale: biomeScale(b.id),
      lands: b.territories.map(x => ({ name: x.name, cost: x.cost ? n(x.cost) : 'Free', level: x.biomeLevel, people: x.population, buildings: x.plots.map(p => workstationDef(p.station).name), spots: x.spots.map(s => s.kind) })),
      cottages: homes.length, most: b.population + b.territories.reduce((a, x) => a + x.population, 0) + homes.reduce((a, p) => a + housingOf(p.station, workstationDef(p.station).maxLevel), 0),
      stations: b.territories.flatMap(x => x.plots.filter(p => !seen.has(p.station) && seen.add(p.station)).map(p => station(p.station, b.id, x.name))),
      scenery: [...new Map([...b.theme.trees, ...b.theme.plants, ...b.theme.logs].map(k => [k, { name: k.replace(/^mh_(b2_)?prop_/, '').replace(/_/g, ' '), ...art(k) }])).values()],
      spots: [...new Map(b.territories.flatMap(x => x.spots).map(s => [s.prop, { kind: s.kind, name: s.prop.replace(/^mh_(b2_)?prop_/, '').replace(/_/g, ' '), ...art(s.prop) }])).values()],
      cart: { pic: `${OWN}world/kitchen/cart${b.id === 'sprout_meadow' ? '' : '_' + b.id}.png`, cost: n(CART.cost * biomeScale(b.id)) },
      ingredients: INGREDIENTS.filter(i => i.biome === b.id).map(i => ({ name: i.name, pic: `${OWN}world/kitchen/${i.id}.png`, from: WORKSTATIONS.filter(w => w.yields === i.id).map(w => w.name).join(', ') })),
      recipes: recipesOf(b.id).map(r => ({ name: r.name, pic: `${OWN}world/kitchen/${r.id}.png`, level: r.level, price: n(r.price), best: n(r.price * (1 + CART.skillBonus)), needs: Object.entries(r.needs).map(([id, k]) => `${k} ${itemName(id)}`).join(', ') })),
      mochi: (SPECIES[b.id] ?? []).map(mochi), winter: (WINTER_SPECIES[b.id] ?? []).map(mochi), decorSpots: decorSlots(b.id, true).length,
      songs: MUSIC.filter(m => m.biome === b.id).map(m => m.id),
      hatchery: [2, 5, 10, 20, 30].map(l => ({ level: l, cost: n(hatcheryUpgradeCost(l - 1, b.id)), time: t(hatcheryUpgradeSec(l - 1, b.id)), common: t(incubationTime(0, l, b.id)), legendary: t(incubationTime(4, l, b.id)), top: t(incubationTime(11, l, b.id)) })) };
  }),
  stages: STAGE_MILESTONES.map(s => ({ level: s.minLevel, label: s.label })),
  hatchery: Array.from({ length: HATCHERY.maxLevel }, (_, i) => i + 1).map(l => ({ level: l, slots: eggSlots(l), cost: l > 1 ? n(hatcheryUpgradeCost(l - 1, 'sprout_meadow')) : 'Start', time: l > 1 ? t(hatcheryUpgradeSec(l - 1, 'sprout_meadow')) : '', common: t(incubationTime(0, l, 'sprout_meadow')), opens: RARITIES.filter(r => r.unlockHatcheryLevel === l).map(r => r.name).join(', ') })),
  odds: [1, 5, 10, 15, 20, 25, 30].map(l => ({ level: l, odds: eggOdds(l) })),
  decor: [...DECOR.map(d => ({ name: d.name, ...art(d.prop), costs: BIOMES.map(b => n(decorCost(b.id, d.id))), pack: '' })), ...PACK_DECOR.map(d => ({ name: d.name, ...art(d.prop), costs: [], pack: PRODUCTS.find(p => p.decor.includes(d.id))?.name ?? '' }))],
  awards: AWARDS.map(a => ({ id: a.id, name: a.name, text: a.text, crystals: a.crystals, metric: a.metric, star: a.star !== undefined, decor: a.decor ?? '', gives: prizes(a) })),
  awardDecor: AWARD_DECOR.map(d => ({ id: d.id, name: d.name, path: `${OWN}world/awards/${d.prop.replace('mh_award_', '')}.png`, frames: 1, size: null })),
  stars: STAR_SPECIES.map(x => ({ name: x.name, tier: x.tier, pic: `${OWN}pets/lands/star/${x.id}/front_128px.png` })), starEgg: `${OWN}world/lands/egg_star.png`, gifts: GIFTS, goals: GOALS, tutorial: TUTORIAL.map(x => x.text), tutorialCrystals: TUTORIAL_REWARD.crystals, decorPerLand: DECOR_PER_LAND,
  shop: EGG_SHOP.tiers.map((x, i) => ({ name: RARITIES[i].name, chance: x.chance, price: x.price, again: t(x.restockSec) })), shopSpots: EGG_SHOP.spots, rotate: t(EGG_SHOP.rotateSec), adventures: { ...ADV, visitors: VISITORS.length, villages: VILLAGES, kinds: Object.values(TASKS).map(x => x.make ?? x.find) }, isle: { ...ISLE, places: PLACES, fish: FISH, storyHearts: COCO.reduce((a, s) => a + (s.hearts ?? 0), 0), chapters: Math.max(...COCO.map(s => s.ch)) }, machines: { needMochi: MACHINES.needMochi, names: MACHINES.names, capsules: CAPSULES, claw: CLAW, pusher: PUSHER, vending: VENDING.items.map(i => ({ name: i.name, gives: vendGives(i), minutes: i.minutes, crystals: i.crystals, stock: i.stock, again: t(i.restockSec) })) },
  lands: { ...LAND, tiers: LAND_TIERS, goals: eggGoals(newGame(0, 1), 'forest').map(g => g.text), list: LANDS.map(l => ({ id: l.id, name: l.name, hearts: l.hearts, egg: l.egg, home: BIOMES.find(b => b.id === l.home)?.name ?? '', mochi: LAND_SPECIES[l.id].map(mochi), areas: AREAS.filter(a => a.land === l.id).map(a => ({ id: a.id, name: a.name, hearts: a.hearts ?? 0, game: a.gameName, people: a.people.map(p => ({ name: p.name, gift: p.gift, say: p.giftSay })), sides: (a.sides ?? []).map(p => p.person.name), chapters: a.steps.filter(x => x.do === 'talk' && !x.ends).map(x => x.list) })) })) },
  coinPacks: COIN_PACKS, eggPack: EGG_PACK, products: PRODUCTS.filter(p => !p.hidden).map(p => ({ name: p.name, note: p.note, crystals: p.crystals, price: p.guide, eggs: p.eggs ? `${p.eggs.n} eggs (${RARITIES[p.eggs.atLeast].name} or better, for the town you are in)` : '', decor: p.decor.map(d => PACK_DECOR.find(x => x.id === d)!.name) })),
  fruit: Object.entries(FRUIT).map(([id, f]) => ({ ...f, pic: `${OWN}world/kitchen/fruit_${id}.png` })), journey: JOURNEY, gather: GATHER, cart: CART, gold: GOLD, winter: WINTER, pity: PITY, eggs: EGGS, repeat: REPEAT_CHANCE, build: BUILD, attrs: MOCHI_ATTRS, ads: ADS, crystal: CRYSTAL, offline: OFFLINE, start: START, levelMax: BIOME_LEVEL.maxLevel, score: BIOME_LEVEL.score, level20: scoreForLevel(20),
  music: MUSIC,
  ui: { tints: [...src('ui/theme.ts').match(/export const TINTS = \[([\s\S]*?)\] as const/)![1].matchAll(/name: '([^']+)'/g)].map(m => m[1]), taps: TAPS.map(x => x.name), wordsSec: Number(/export const WORDS_MS = (\d+)/.exec(src('ui/nav.ts'))![1]) / 1000 },
  decorShop: { ...DECOR_SHOP, towns: BIOMES.map(b => ({ town: b.name, names: (SHOP_DECOR[b.id]?.list ?? []).map(x => x.name) })) },
  town: { ...TOWN, small: SMALL.w, large: LARGE.w }, display: { level: DISPLAY.level, slots: DISPLAY.slots }, tips: Object.keys(TIPS).length,
  cards: { total: Object.values(CARDS).reduce((a, l) => a + l.length, 0), all: CARD_COUNT, star: PRIZE_CARDS.length, starName: STAR_NAME, starEgg: cardOf(STAR_EGG_CARD)!.name, starEggTier: cardOf(STAR_EGG_CARD)!.tier, pack: CARD_PACK.cards, below: CARD_PACK.below, pushEvery: PUSHER.packEvery },
  concert: { band: BAND_NAME, members: Object.values(MEMBERS), every: CONCERT_EVERY.map(x => x.label), night: [NIGHT.from, NIGHT.to], songs: SONGS.map(x => x.name) },
};
process.stdout.write(JSON.stringify(out));
