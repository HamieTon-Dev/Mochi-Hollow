// Rarity definitions: the 12 legacy tiers. Stable IDs (legacy keys) must never change.
// Every number here is a PROPOSED DEFAULT, tunable from the dev balance panel later.

export type RarityDef = {
  /** Stable legacy ID, used in saves and the egg index. Never rename. */
  id: string;
  name: string;
  /** Display color for badges, outlines and Mochipedia tabs. */
  color: string;
  /** Relative hatch weight at hatchery level 1 (normalised at runtime). */
  weight: number;
  /** Production multiplier applied to a working Mochi's job income. */
  production: number;
  /** Construction contribution (Phase 3 construction workers). */
  construction: number;
  /** Base incubation seconds. */
  incubationSec: number;
  /** Minimum hatchery level before this tier can be rolled. */
  unlockHatcheryLevel: number;
  /** Visual treatment key: none | glow | sparkle | aura | glitch | cosmic. */
  fx: 'none' | 'glow' | 'sparkle' | 'aura' | 'glitch' | 'cosmic';
  /** Egg art family from the asset pack (matches tier 1:1). */
  egg: string;
  /** Optional special attributes for future use. */
  special?: Record<string, number>;
};

const PROD_BASE = 2.0;          // 2x per tier -> top tier 2,048x (simulation example, not final)
const INCUBATION_BASE = 60;     // seconds for Common
const INCUBATION_GROWTH = 2.2;  // exponential per tier

const row = (i: number, id: string, name: string, color: string, weight: number, unlock: number,
  fx: RarityDef['fx'], egg: string): RarityDef => ({
  id, name, color, weight,
  production: Math.pow(PROD_BASE, i),
  construction: 1 + i * 0.25,
  incubationSec: Math.round(INCUBATION_BASE * Math.pow(INCUBATION_GROWTH, i)),
  unlockHatcheryLevel: unlock, fx, egg,
});

export const RARITIES: RarityDef[] = [
  row(0, 'COMMON', 'Common', '#9fbf8f', 600, 1, 'none', 'sprout'),
  row(1, 'UNCOMMON', 'Uncommon', '#6fbf73', 250, 1, 'none', 'clover'),
  row(2, 'RARE', 'Rare', '#5aa7e0', 100, 1, 'glow', 'tide'),
  row(3, 'EPIC', 'Epic', '#e07fb5', 40, 2, 'glow', 'petal'),
  row(4, 'LEGENDARY', 'Legendary', '#f2b33d', 15, 3, 'sparkle', 'honey'),
  row(5, 'GLITCHED', 'Glitched', '#a07be8', 6, 5, 'glitch', 'enchanted'),
  row(6, 'FORGED', 'Forged', '#e8743b', 2.5, 7, 'aura', 'ember'),
  row(7, 'VOLTAIC', 'Voltaic', '#f5d23a', 1, 9, 'aura', 'sunburst'),
  row(8, 'CELESTIAL', 'Celestial', '#8fd3f5', 0.4, 12, 'sparkle', 'starlight'),
  row(9, 'ABYSSAL', 'Abyssal', '#4a5fbf', 0.15, 15, 'aura', 'moonshade'),
  row(10, 'ENCRYPTED', 'Encrypted', '#3fd9a8', 0.06, 18, 'glitch', 'dreambound'),
  row(11, 'GLITCHED_ENCRYPTED', 'Glitched Encrypted', '#ff6fd8', 0.02, 22, 'cosmic', 'mythic'),
];
export const TIER_COUNT = RARITIES.length;
export const rarityIndex = (id: string) => RARITIES.findIndex(r => r.id === id);
