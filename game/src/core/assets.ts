import Phaser from 'phaser';
import { EXPANSION_ROOT, type ExpansionAsset, queueExpansionAssets } from '../expansion/mochiAssets';

// Thin wrapper over the expansion pack's manifest loader: load only the exact
// keys a screen needs (never the whole 120 MB development library).

const list = <T>(raw: unknown, field: string): T[] =>
  (Array.isArray(raw) ? raw : (raw as Record<string, unknown>)[field]) as T[];

export function manifestAssets(scene: Phaser.Scene): ExpansionAsset[] {
  return list<ExpansionAsset>(scene.cache.json.get('mh_manifest_assets'), 'assets');
}

export function queueKeys(scene: Phaser.Scene, keys: readonly string[]): void {
  queueExpansionAssets(scene, manifestAssets(scene), [], EXPANSION_ROOT, keys);
}

// Hybrid rule: painted world (expansion pack) + pixel Mochi and eggs (PixelLab pilot).
export { TITLE_KEYS, TITLE_PIXEL_PETS } from '../data/shipped.ts';
