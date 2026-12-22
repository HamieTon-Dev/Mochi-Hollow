// What a Mochi is doing, in words, for its panel. Every workplace needs a line here (tests/tasks.test.ts).
import type { Activity } from '../game/economy.ts';
import type { Desire } from '../game/daytime.ts';

export const JOB_WORDS: Record<string, string> = {
  berry_patch: 'Picking berries', flower_bed: 'Tending the flowers', seed_mill: 'Grinding seeds', honey_hive: 'Collecting honey', orange_orchard: 'Picking oranges',
  mushroom_grove: 'Gathering mushrooms', wishing_well: 'Making wishes', wheat_field: 'Harvesting wheat', sugar_patch: 'Harvesting sugar beets', bubble_laundry: 'Washing laundry',
  toy_workshop: 'Building toys', kite_stand: 'Flying kites',
  lily_pond: 'Picking lilies', reed_weavers: 'Weaving reeds', lotus_garden: 'Tending the lotus', bridge_fishery: 'Fishing from the bridge', petal_perfumery: 'Mixing perfume', rainbow_fountain: 'Catching rainbows',
  rice_paddy: 'Harvesting rice', peach_trees: 'Picking peaches', fan_painters: 'Painting fans', paper_boat_dock: 'Folding paper boats', lantern_float: 'Floating lanterns',
  sunflower_row: 'Picking sunflowers', honeycomb_hives: 'Collecting honeycomb', jam_kitchen: 'Cooking jam', hay_barn: 'Stacking hay', pumpkin_field: 'Harvesting pumpkins', golden_windmill: 'Running the windmill',
  corn_field: 'Harvesting corn', apple_trees: 'Picking apples', candle_makers: 'Making candles', barrel_makers: 'Building barrels', balloon_rides: 'Flying balloons',
  shell_beach: 'Collecting shells', tide_pool: 'Fishing in the tide pool', palm_grove: 'Picking coconuts', treasure_dig: 'Digging for treasure', pearl_nursery: 'Caring for pearls', lantern_reef: 'Lighting the reef',
  pineapple_patch: 'Harvesting pineapples', mango_trees: 'Picking mangoes', surfboard_shack: 'Shaping surfboards', shell_jewelers: 'Making shell jewelry', sail_loft: 'Sewing sails',
  glowcap_tree: 'Gathering glowcaps', crystal_vein: 'Mining crystals', mushroom_workshop: 'Crafting with mushrooms', moonstone_quarry: 'Mining moonstone', moonbeam_swing: 'Catching moonbeams', star_observatory: 'Watching the stars',
  starberry_bushes: 'Picking starberries', moonmelon_vines: 'Harvesting moonmelons', potion_stand: 'Brewing potions', gem_cutters: 'Cutting gems', comet_catchers: 'Catching comets',
};
const PASTIME = { play: 'Playing', rest: 'Soaking in the hot spring', sleep: 'Napping' } as const;
const GOING = { play: 'Off to play', rest: 'Walking to the hot spring', sleep: 'Looking for a nap spot' } as const;

export type Doing = { act: Activity; /** Type of the station it works at. */ station: string | null; stationName?: string; building: boolean; away: boolean; walking: boolean; /** Out exploring the town: only seen, its work is paid as always. */ strolling?: boolean; /** What it feels like on its stroll. */ mood?: Desire | null };
/** A stroll in words: on the way there, and once it is there. */
const STROLL: Record<Desire, [string, string]> = {
  decor: ['Off to see a decoration', 'Admiring a decoration'], eggs: ['Off to see the eggs', 'Watching the eggs'], friend: ['Off to see a friend', 'Visiting a friend'],
  spot: ['Off to its favourite spot', 'Relaxing at its favourite spot'], roam: ['Exploring the town', 'Looking around'],
};
export function taskWords(d: Doing): string {
  if (d.away) return 'Away on a journey';
  if (d.strolling) return d.mood ? STROLL[d.mood][d.walking ? 0 : 1] : 'Out for a stroll';
  if (d.act !== 'work') return d.walking ? GOING[d.act] : PASTIME[d.act];
  if (d.station) return d.walking ? `Walking to the ${d.stationName}` : JOB_WORDS[d.station];
  return d.building ? d.walking ? 'Walking to the building site' : 'Helping build' : 'Waiting for a free job';
}
