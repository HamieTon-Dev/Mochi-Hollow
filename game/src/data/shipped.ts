// Every pack asset the game can load, in one engine-free list. Scenes take their keys from here, and
// release builds copy only these files (tools/stage.ts), so a key missing here fails the tests.
import { BIOMES, type BiomeDef } from './biomes.ts';
import { workstationDef } from './workstations.ts';
import { DECOR, PACK_DECOR } from './goals.ts';

/** Pack art of the title screen (its painted scene loads by path: src/ui/meadow.ts). Loaded behind the studio card. */
export const TITLE_KEYS = [
  'mh_fx_petal', 'mh_fx_heart', 'mh_fx_sparkle',
  'mh_sfx_ui_tap', 'mh_sfx_pet_affection', 'mh_sfx_ui_close',
] as const;
/** Small extras that appear on stations as they level up. */
export const ADDON_KEYS = ['mh_prop_daisy_cluster', 'mh_prop_garden_lantern', 'mh_prop_picket_fence', 'mh_b2_prop_firefly_lantern',
  'mh_b2_prop_supply_crate', 'mh_b2_prop_flower_arch', 'mh_prop_blank_signpost', 'mh_prop_tulip_cluster'];
/** The villages of the adventures (scenes/AdventureScene.ts); their trees and plants come from the biomes. */
export const ADV_KEYS = ['mh_prop_leaf_cottage', 'mh_b2_prop_mushroom_cottage', 'mh_prop_wooden_bridge', 'mh_b2_prop_wishing_well', 'mh_prop_garden_lantern', 'mh_prop_lily_pad_cluster', 'mh_prop_cattail_reeds', 'mh_prop_picnic_basket', 'mh_prop_tulip_cluster'];
/** Paradise Island and the Adventure map (scenes/IsleScene.ts, AdvMapScene.ts). */
export const ISLE_KEYS = ['mh_prop_coastal_palm', 'mh_prop_coral_shell_cluster', 'mh_prop_pebble_cluster', 'mh_b2_prop_mint_succulents', 'mh_prop_blank_signpost', 'mh_prop_mossy_log', 'mh_b2_prop_supply_crate', 'mh_b2_prop_firefly_lantern', 'mh_prop_willow_tree'];
/** The other places of Adventure Mode (scenes/LandScene.ts). */
export const LAND_KEYS = [...ISLE_KEYS, 'mh_prop_tulip_cluster', 'mh_prop_daisy_cluster'];
export const FX = ['mh_fx_sparkle', 'mh_fx_heart', 'mh_fx_bubble', 'mh_fx_petal', 'mh_fx_nectar', 'mh_fx_leaf', 'mh_fx_sleep', 'mh_fx_glow', 'mh_fx_hatch_ring'];
export const WORLD_SFX = ['mh_sfx_ui_tap', 'mh_sfx_pet_affection', 'mh_sfx_ui_close', 'mh_sfx_discover', 'mh_sfx_place_decor'];

/** Pack art one biome needs: scenery, play spots and stations (PixelLab station art `px_` is loaded by path). */
export const biomeKeys = (b: BiomeDef): string[] => [...new Set([
  ...b.theme.trees, ...b.theme.plants, ...b.theme.logs, ...b.territories.flatMap(t => t.spots.map(s => s.prop)),
  ...b.territories.flatMap(t => t.plots.map(p => p.station)).map(workstationDef).flatMap(w => w.stages.map(s => s.texture)).filter(k => !k.startsWith('px_')),
])];
export const shippedKeys = (): string[] => [...new Set([...TITLE_KEYS, ...ADDON_KEYS, ...ADV_KEYS, ...LAND_KEYS, ...FX, ...WORLD_SFX, ...DECOR.map(d => d.prop), ...PACK_DECOR.map(d => d.prop), ...BIOMES.flatMap(biomeKeys)])].sort();
