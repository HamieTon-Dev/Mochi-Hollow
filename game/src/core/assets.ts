import Phaser from 'phaser';
import {
  EXPANSION_ROOT, ExpansionAnimation, ExpansionAsset, queueExpansionAssets, registerExpansionAnimations,
} from '../expansion/mochiAssets';

// Thin wrapper over the expansion pack's manifest loader: load only the exact
// keys a screen needs (never the whole 120 MB development library).

const list = <T>(raw: unknown, field: string): T[] =>
  (Array.isArray(raw) ? raw : (raw as Record<string, unknown>)[field]) as T[];

export function manifestAssets(scene: Phaser.Scene): ExpansionAsset[] {
  return list<ExpansionAsset>(scene.cache.json.get('mh_manifest_assets'), 'assets');
}
export function manifestAnimations(scene: Phaser.Scene): ExpansionAnimation[] {
  return list<ExpansionAnimation>(scene.cache.json.get('mh_manifest_animations'), 'animations');
}

export function queueKeys(scene: Phaser.Scene, keys: readonly string[]): void {
  queueExpansionAssets(scene, manifestAssets(scene), [], EXPANSION_ROOT, keys);
}

export function registerAnimationsFor(scene: Phaser.Scene, textures: readonly string[]): void {
  const want = new Set(textures);
  registerExpansionAnimations(scene, manifestAnimations(scene).filter(a => want.has(a.texture)));
}

/** Everything the title screen shows. Loaded behind the studio splash. */
// Hybrid rule: painted world (expansion pack) + pixel Mochi and eggs (PixelLab pilot).
export const TITLE_PIXEL_PETS = ['bubblefin', 'sproutbun', 'honeybop'] as const;
export const TITLE_KEYS = [
  'mh_bg_sprout_meadow',
  'mh_b2_prop_three_egg_basket_empty',
  'mh_prop_daisy_cluster', 'mh_fx_petal', 'mh_fx_heart', 'mh_fx_sparkle',
  'mh_sfx_ui_tap', 'mh_sfx_pet_affection', 'mh_sfx_ui_close',
] as const;
