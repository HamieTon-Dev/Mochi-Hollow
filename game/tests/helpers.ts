import { incubate, newId, type GameState, type Result } from '../src/game/economy.ts';
/** Warm an egg as if the player had one: puts a normal egg in the bag first when there is none. */
export function warm(s: GameState, biome: string, slot: number): Result {
  if (!s.eggs.some(e => e.biome === biome)) s.eggs.push({ id: newId(s, 'egg'), biome, source: 'gift', at: s.clock.simNow });
  return incubate(s, biome, slot);
}
