// What ReaderGecko's share of the Glitched Encrypted Mochi means in eggs: node tools/gecko_odds.ts
// The share is READER_GECKO_SHARE in src/data/economy.ts (a stand-in until the owner decides). The hatches below are drawn by the game's own code.
import { eggOdds, kindsOf, newGame, pickIndex } from '../src/game/economy.ts';
import { HATCHERY, READER_GECKO_SHARE, REPEAT_CHANCE } from '../src/data/economy.ts';
import { RARITIES } from '../src/data/rarity.ts';
import { isReader } from '../src/data/roster.ts';
import { BIOMES } from '../src/data/biomes.ts';
const top = RARITIES.length - 1;
console.log(`share of Glitched Encrypted hatches: ${READER_GECKO_SHARE} (1 in ${Math.round(1 / READER_GECKO_SHARE)}); once one lives in the town: ${READER_GECKO_SHARE * REPEAT_CHANCE} (1 in ${Math.round(1 / READER_GECKO_SHARE / REPEAT_CHANCE)})`);
console.log('Glitched Encrypted Mochi per town, ReaderGecko among them:', BIOMES.map(b => `${b.name} ${kindsOf(b.id, top).length}`).join(', '));
for (const lv of [22, 25, HATCHERY.maxLevel]) {
  const ge = eggOdds(lv)[top];
  console.log(`hatchery ${lv}: Glitched Encrypted 1 egg in ${Math.round(1 / ge)}; ReaderGecko 1 egg in ${Math.round(1 / ge / READER_GECKO_SHARE)}`);
}
const N = 200000;
for (const b of BIOMES) {
  const s = newGame(0, 77); let got = 0;
  for (let i = 0; i < N; i++) if (isReader(pickIndex(s, b.id, top))) got++;
  console.log(`${b.name}: ${N} Glitched Encrypted hatches drawn, ${got} ReaderGecko = 1 in ${(N / got).toFixed(2)}`);
}
