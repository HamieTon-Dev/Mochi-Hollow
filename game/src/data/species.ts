// Drawn Mochi species per biome, in the owner-approved roster order (3 per rarity).
// Files come from tools/install_species.py. ORDER IS STABLE: it decides which egg
// index hatches which species, so reordering needs a save migration.
import sproutMeadow from './species_sprout_meadow.json' with { type: 'json' };
// TO SWITCH ON A BIOME: install its JSON, then uncomment its import here and its entry in SPECIES below.
// import petalCreek from './species_petal_creek.json' with { type: 'json' };
// import honeyOrchard from './species_honey_orchard.json' with { type: 'json' };
// import tideLagoon from './species_tide_lagoon.json' with { type: 'json' };
// import starlightGrotto from './species_starlight_grotto.json' with { type: 'json' };

/** Art facts for front-view species: feet line and height in px, on-screen scale, eyes-closed frame, idle frames, facing. */
export type FrontArt = { feet: number; height: number; scale: number; blink: number; frames: number[]; left: boolean };
export type Species = { id: string; name: string; concept: string; tier: number; front?: FrontArt };

/** Installed rosters. A biome not listed here hatches pilot stand-ins (roster.ts). */
export const SPECIES: Record<string, Species[]> = {
  sprout_meadow: sproutMeadow as Species[],
  // petal_creek: petalCreek as Species[],
  // honey_orchard: honeyOrchard as Species[],
  // tide_lagoon: tideLagoon as Species[],
  // starlight_grotto: starlightGrotto as Species[],
};
