// What a Mochi is doing, in words, for its panel. Every workplace needs a line here (tests/tasks.test.ts).
import { tr } from '../core/i18n.ts';
import type { Activity } from '../game/economy.ts';
import type { Desire } from '../game/daytime.ts';

export const JOB_WORDS: Record<string, string> = {
  berry_patch: tr('Picking berries'), flower_bed: tr('Tending the flowers'), seed_mill: tr('Grinding seeds'), honey_hive: tr('Collecting honey'), orange_orchard: tr('Picking oranges'),
  mushroom_grove: tr('Gathering mushrooms'), wishing_well: tr('Making wishes'), wheat_field: tr('Harvesting wheat'), sugar_patch: tr('Harvesting sugar beets'), bubble_laundry: tr('Washing laundry'),
  toy_workshop: tr('Building toys'), kite_stand: tr('Flying kites'),
  lily_pond: tr('Picking lilies'), reed_weavers: tr('Weaving reeds'), lotus_garden: tr('Tending the lotus'), bridge_fishery: tr('Fishing from the bridge'), petal_perfumery: tr('Mixing perfume'), rainbow_fountain: tr('Catching rainbows'),
  rice_paddy: tr('Harvesting rice'), peach_trees: tr('Picking peaches'), fan_painters: tr('Painting fans'), paper_boat_dock: tr('Folding paper boats'), lantern_float: tr('Floating lanterns'),
  sunflower_row: tr('Picking sunflowers'), honeycomb_hives: tr('Collecting honeycomb'), jam_kitchen: tr('Cooking jam'), hay_barn: tr('Stacking hay'), pumpkin_field: tr('Harvesting pumpkins'), golden_windmill: tr('Running the windmill'),
  corn_field: tr('Harvesting corn'), apple_trees: tr('Picking apples'), candle_makers: tr('Making candles'), barrel_makers: tr('Building barrels'), balloon_rides: tr('Flying balloons'),
  shell_beach: tr('Collecting shells'), tide_pool: tr('Fishing in the tide pool'), palm_grove: tr('Picking coconuts'), treasure_dig: tr('Digging for treasure'), pearl_nursery: tr('Caring for pearls'), lantern_reef: tr('Lighting the reef'),
  pineapple_patch: tr('Harvesting pineapples'), mango_trees: tr('Picking mangoes'), surfboard_shack: tr('Shaping surfboards'), shell_jewelers: tr('Making shell jewelry'), sail_loft: tr('Sewing sails'),
  glowcap_tree: tr('Gathering glowcaps'), crystal_vein: tr('Mining crystals'), mushroom_workshop: tr('Crafting with mushrooms'), moonstone_quarry: tr('Mining moonstone'), moonbeam_swing: tr('Catching moonbeams'), star_observatory: tr('Watching the stars'),
  starberry_bushes: tr('Picking starberries'), moonmelon_vines: tr('Harvesting moonmelons'), potion_stand: tr('Brewing potions'), gem_cutters: tr('Cutting gems'), comet_catchers: tr('Catching comets'),
};
const PASTIME = { play: tr('Playing'), rest: tr('Soaking in the hot spring'), sleep: tr('Napping') } as const;
const GOING = { play: tr('Off to play'), rest: tr('Walking to the hot spring'), sleep: tr('Looking for a nap spot') } as const;

export type Doing = { act: Activity; /** Type of the station it works at. */ station: string | null; stationName?: string; building: boolean; away: boolean; walking: boolean; /** Out exploring the town: only seen, its work is paid as always. */ strolling?: boolean; /** What it feels like on its stroll. */ mood?: Desire | null; /** ReaderGecko: he reads when he is not building. */ reader?: boolean };
/** A stroll in words: on the way there, and once it is there. */
const STROLL: Record<Desire, [string, string]> = {
  decor: [tr('Off to see a decoration'), tr('Admiring a decoration')], eggs: [tr('Off to see the eggs'), tr('Watching the eggs')], friend: [tr('Off to see a friend'), tr('Visiting a friend')],
  spot: [tr('Off to its favourite spot'), tr('Relaxing at its favourite spot')], roam: [tr('Exploring the town'), tr('Looking around')],
};
export function taskWords(d: Doing): string {
  if (d.away) return tr('Away on a journey');
  if (d.reader) return d.building ? d.walking ? tr('Walking to the building site') : tr('Helping build') : d.walking ? tr('Out for a stroll') : tr('Reading a book');
  if (d.strolling) return d.mood ? STROLL[d.mood][d.walking ? 0 : 1] : tr('Out for a stroll');
  if (d.act !== 'work') return d.walking ? GOING[d.act] : PASTIME[d.act];
  if (d.station) return d.walking ? tr`Walking to the ${d.stationName}` : JOB_WORDS[d.station];
  return d.building ? d.walking ? tr('Walking to the building site') : tr('Helping build') : tr('Waiting for a free job');
}
