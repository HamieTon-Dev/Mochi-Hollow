// How well a dish turns out, from 0 (still tasty) to 1 (perfect). Engine-free so it can be tested.
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
/** The gold part of the oven light, as a share of the baking time. */
export const GOLD = [0.62, 0.78] as const;
/** 1 in the gold part, fading out on both sides. */
export const bakeScore = (at: number) => at >= GOLD[0] && at <= GOLD[1] ? 1 : Math.max(0, 1 - Math.min(Math.abs(at - GOLD[0]), Math.abs(at - GOLD[1])) / 0.3);
/** Brisk stirring (6 s or less) scores full; slow stirring still gives half. */
export const stirScore = (sec: number) => clamp(1.25 - sec / 24, 0.5, 1);
export const dishSkill = (stir: number, bake: number) => 0.4 * stir + 0.6 * bake;
