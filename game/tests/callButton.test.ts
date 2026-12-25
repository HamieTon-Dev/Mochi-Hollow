// The Goals button and its two tabs glow and shake while a reward waits, and only then.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newGame } from '../src/game/economy.ts';
import { awards, claimable, claimAward, claimGift } from '../src/game/goals.ts';

test('a reward that waits is counted until it is collected', () => {
  const s = newGame(Date.UTC(2026, 6, 1) / 1000, 3); while (claimable(s).goals) assert.ok(claimGift(s)); assert.equal(claimable(s).goals, 0);
  const a = awards(s).find(x => x.done && !x.claimed); if (a) { const n = claimable(s).awards; assert.ok(claimAward(s, a.id)); assert.equal(claimable(s).awards, n - 1); }
});
test('the tabs of the Goals menu call only for their own rewards', () => {
  const src = readFileSync('src/ui/goalPanels.ts', 'utf8'); assert.match(src, /call: ready\.goals > 0/); assert.match(src, /call: ready\.awards > 0/);
});
