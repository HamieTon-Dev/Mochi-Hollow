// Every pack asset the game can load, in one engine-free list. Scenes take their keys from here, and
// release builds copy only these files (tools/stage.ts), so a key missing here fails the tests.
import { BIOMES, type BiomeDef } from './biomes.ts';
import { workstationDef } from './workstations.ts';
import { DECOR } from './goals.ts';

export const TITLE_PIXEL_PETS = ['bubblefin', 'sproutbun', 'honeybop'] as const;
/** Everything the title screen shows. Loaded behind the studio splash. */
export const TITLE_KEYS = [
  'mh_bg_sprout_meadow',
  'mh_b2_prop_three_egg_basket_empty',
  'mh_prop_daisy_cluster', 'mh_fx_petal', 'mh_fx_heart', 'mh_fx_sparkle',
  'mh_sfx_ui_tap', 'mh_sfx_pet_affection', 'mh_sfx_ui_close',
] as const;
/** Small extras that appear on stations as they level up. */
export const ADDON_KEYS = ['mh_prop_daisy_cluster', 'mh_prop_garden_lantern', 'mh_prop_picket_fence', 'mh_b2_prop_firefly_lantern',
  'mh_b2_prop_supply_crate', 'mh_b2_prop_flower_arch', 'mh_prop_blank_signpost', 'mh_prop_tulip_cluster'];
export const FX = ['mh_fx_sparkle', 'mh_fx_heart', 'mh_fx_bubble', 'mh_fx_petal', 'mh_fx_nectar', 'mh_fx_leaf', 'mh_fx_sleep', 'mh_fx_glow', 'mh_fx_hatch_ring'];
export const WORLD_SFX = ['mh_sfx_ui_tap', 'mh_sfx_pet_affection', 'mh_sfx_ui_close', 'mh_sfx_discover', 'mh_sfx_place_decor'];

/** Pack art one biome needs: scenery, play spots and stations (PixelLab station art `px_` is loaded by path). */
export const biomeKeys = (b: BiomeDef): string[] => [...new Set([
  ...b.theme.trees, ...b.theme.plants, ...b.theme.logs, ...b.territories.flatMap(t => t.spots.map(s => s.prop)),
  ...b.territories.flatMap(t => t.plots.map(p => p.station)).map(workstationDef).flatMap(w => w.stages.map(s => s.texture)).filter(k => !k.startsWith('px_')),
])];
export const shippedKeys = (): string[] => [...new Set([...TITLE_KEYS, ...ADDON_KEYS, ...FX, ...WORLD_SFX, ...DECOR.map(d => d.prop), ...BIOMES.flatMap(biomeKeys)])].sort();
