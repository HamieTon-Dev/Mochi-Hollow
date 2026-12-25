// Drawn Mochi species per biome, in the owner-approved roster order (3 per rarity).
// Files come from tools/install_species.py. ORDER IS STABLE: it decides which egg
// index hatches which species, so reordering needs a save migration.
import sproutMeadow from './species_sprout_meadow.json' with { type: 'json' };
// TO SWITCH ON A BIOME: install its JSON, then uncomment its import here and its entry in SPECIES below.
import petalCreek from './species_petal_creek.json' with { type: 'json' };
import honeyOrchard from './species_honey_orchard.json' with { type: 'json' };
import tideLagoon from './species_tide_lagoon.json' with { type: 'json' };
import starlightGrotto from './species_starlight_grotto.json' with { type: 'json' };
import sproutExtra from './species_sprout_meadow_extra.json' with { type: 'json' };
import sproutMore from './species_sprout_meadow_more.json' with { type: 'json' };
import petalMore from './species_petal_creek_more.json' with { type: 'json' };
import honeyMore from './species_honey_orchard_more.json' with { type: 'json' };
import tideMore from './species_tide_lagoon_more.json' with { type: 'json' };
import starMore from './species_starlight_grotto_more.json' with { type: 'json' };
import lands from './species_lands.json' with { type: 'json' };
import stars from './species_stars.json' with { type: 'json' };
import sproutLate from './species_sprout_meadow_late.json' with { type: 'json' };   // one by one, after the big batches
import special from './species_special.json' with { type: 'json' };   // tools/gecko/install.py
import { familiesOf, type Family } from './families.ts';
import winter from './species_winter.json' with { type: 'json' };

/** Art facts for front-view species: feet line and height in px, on-screen scale, eyes-closed frame, idle frames, facing.
 * cells 16 = a special version: 12 animated-texture frames plus 4 eyes-closed frames (tools/make_sprout_extra.py). */
export type FrontArt = { feet: number; height: number; scale: number; blink: number; frames: number[]; left: boolean; cells?: 16 };
/** base: the Mochi a special version is a recolour of. */
export type Species = { id: string; name: string; concept: string; tier: number; front?: FrontArt; base?: string; /** Angel, Fairy or Elemental (families.ts). */ family?: Family; /** Painted by the game from the base's drawing: colours, seed and the base's eyes-closed frame. */ paint?: { look: string[]; seed: number; blink: number } };

/** The first 3 Mochi per rarity of each biome, hatched by the 2222 original egg numbers.
 * A biome not listed here hatches pilot stand-ins (roster.ts). */
export const CORE_SPECIES: Record<string, Species[]> = {
  sprout_meadow: sproutMeadow as Species[],
  petal_creek: petalCreek as Species[],
  honey_orchard: honeyOrchard as Species[],
  tide_lagoon: tideLagoon as Species[],
  starlight_grotto: starlightGrotto as Species[],
};
/** Mochi added later. Each has its own egg number, taken from its rarity and concept number (roster.ts). */
export const EXTRA_SPECIES: Record<string, Species[]> = {
  sprout_meadow: [...sproutExtra, ...sproutLate, ...sproutMore, ...familiesOf('sprout_meadow')] as Species[],
  petal_creek: [...petalMore, ...familiesOf('petal_creek')] as Species[],
  honey_orchard: [...honeyMore, ...familiesOf('honey_orchard')] as Species[],
  tide_lagoon: [...tideMore, ...familiesOf('tide_lagoon')] as Species[],
  starlight_grotto: [...starMore, ...familiesOf('starlight_grotto')] as Species[],
};

/** Everything that can hatch in a biome, by rarity. */
export const SPECIES: Record<string, Species[]> = Object.fromEntries(Object.entries(CORE_SPECIES)
  .map(([b, list]) => [b, [...list, ...(EXTRA_SPECIES[b] ?? [])].sort((x, y) => x.tier - y.tier)]));
/** Winter Mochi Fest (data/winter.ts): hatch only from Winter eggs, never from normal ones, and never needed to finish a biome. */
export const WINTER_SPECIES = winter as Record<string, Species[]>;
/** The Mochi of the adventure lands, four each: hatch only from the land's own eggs (data/lands.ts), in any biome. Order is saved: append only. */
export const LAND_SPECIES = lands as Record<string, Species[]>;
/** Star Mochi (owner, 2026-12-22): they hatch only from star eggs, and star eggs come only from awards and special events. The n-th lives in the n-th biome. Order is saved: append only. */
export const STAR_SPECIES = stars as Species[];
/** Mochi with rules of their own. The first is ReaderGecko (owner, 2026-12-22): he can hatch in every town, reads, and earns no coins (data/roster.ts READER_GECKO). Order is saved: append only. */
export const SPECIAL_SPECIES = special as Species[];
