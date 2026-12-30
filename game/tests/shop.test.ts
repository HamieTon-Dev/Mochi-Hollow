// Crystal shop packs, the building list, and where the button groups may lie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { claim, incubate, incomePerHour, newGame, upgradeStation } from '../src/game/economy.ts';
import { validate } from '../src/game/save.ts';
import { credit } from '../src/game/ledger.ts';
import { buyCoinPack, buyEggPack, buyWinterPack, coinPackAmount, eggPackState } from '../src/game/packs.ts';
import { buildList, canPay, startBuild } from '../src/game/builds.ts';
import { COIN_PACKS, EGG_PACK } from '../src/data/packs.ts';
import { PRODUCTS } from '../src/data/products.ts';
import { RARITIES } from '../src/data/rarity.ts';
import { arrange, middle, nearest, touch, type Edge, type Group, type Screen } from '../src/ui/dock.ts';

const B = 'sprout_meadow', summer = new Date(2026, 6, 1).getTime() / 1000, winter = new Date(2026, 11, 20).getTime() / 1000;
const rich = (at = summer) => { const s = newGame(at, 7); credit(s.ledger, 'crystals', 1e6); return s; };

test('the six Crystal packs the owner chose; Crystals are never discounted', () => {
  const on = PRODUCTS.filter(p => p.kind === 'pack' && !p.hidden);
  assert.deepEqual(on.map(p => [p.crystals, p.guide]), [[150, '$0.99'], [500, '$2.99'], [1000, '$4.99'], [2500, '$9.99'], [6000, '$19.99'], [18000, '$49.99']]);
  assert.deepEqual(PRODUCTS.filter(p => !p.hidden).map(p => p.id), ['starter_pack', 'crystals_150', 'crystals_500', 'crystals_1000', 'crystals_2500', 'crystals_6000', 'crystals_18000', 'supporter_pack']);   // the eight products the stores get
  assert.ok(PRODUCTS.filter(p => p.id.startsWith('winter_')).every(p => p.hidden && p.crystals > 0));   // the old Winter packs: not sold, but one bought before still arrives
  for (let i = 1; i < on.length; i++) assert.ok(on[i].crystals / +on[i].guide.slice(1) > on[i - 1].crystals / +on[i - 1].guide.slice(1));
  for (const a of [...'abcdef'].map(c => `shop_crystals_${c}`).concat(COIN_PACKS.map(p => p.art), 'side_build', 'shop_eggs_gold', 'shop_eggs_winter')) assert.ok(existsSync(`public/assets/mochi_hollow/world/kitchen/${a}.png`), a);
});
test('coin packs: pay once, get what was shown, and never without enough Crystals', () => {
  const s = newGame(summer, 7);
  for (const p of COIN_PACKS) { assert.equal(buyCoinPack(s, p.id).ok, false); assert.equal(coinPackAmount(s, p.id), Math.round(Math.max(p.least, incomePerHour(s) * p.hours))); }
  credit(s.ledger, 'crystals', 100); const had = { ...s.ledger.wallet }, n = coinPackAmount(s, 'coins_small');
  assert.ok(buyCoinPack(s, 'coins_small').ok); assert.equal(s.ledger.wallet.coins, had.coins + n); assert.equal(s.ledger.wallet.crystals, had.crystals - 25);
});
test('egg packs hold exactly the rarity shown and always hatch', () => {
  const s = rich(); assert.equal(EGG_PACK.crystals.length, RARITIES.length);
  assert.equal(eggPackState(s, B, 4), 'locked'); assert.equal(buyEggPack(s, B, 4).ok, false);
  s.biomes[B].hatchery.level = 30; const c = s.ledger.wallet.crystals; s.eggs = [];
  for (let t = 0; t < 12; t++) if (eggPackState(s, B, t) === 'open') assert.ok(buyEggPack(s, B, t).ok, `tier ${t}`);
  assert.ok(s.ledger.wallet.crystals < c); assert.equal(s.eggs.length, 36); assert.deepEqual(validate(s), []);
  for (let t = 0; t < 12; t++) assert.equal(s.eggs.filter(e => e.prize?.tier === t).length, 3);
  const top = s.eggs.find(e => e.prize?.tier === 11)!; assert.ok(incubate(s, B, 0, top.id).ok);
  s.biomes[B].hatchery.slots[0]!.readyAt = s.clock.simNow; assert.equal(claim(s, B, 0)!.tier, 11);
});
test('packs hold eggs of the biome the player is in, at the prices the owner approved', () => {
  const s = rich(winter); s.biomes.petal_creek.unlocked = true; s.eggs = [];
  assert.ok(buyEggPack(s, 'petal_creek', 0).ok); assert.ok(buyWinterPack(s, 'petal_creek').ok); assert.equal(s.eggs.length, 6); assert.ok(s.eggs.every(e => e.biome === 'petal_creek'));
  assert.deepEqual(EGG_PACK.crystals, [30, 60, 120, 240, 450, 800, 1400, 2400, 4000, 6500, 10000, 16000]); assert.equal(EGG_PACK.winter.crystals, 300); assert.deepEqual(COIN_PACKS.map(p => [p.hours, p.crystals]), [[2, 25], [8, 90], [24, 240]]);
});
test('the holiday pack is sold only during the fest: three Winter eggs, Rare or better', () => {
  assert.equal(buyWinterPack(rich(), B).ok, false);
  const s = rich(winter); s.eggs = []; assert.ok(buyWinterPack(s, B).ok); assert.equal(s.eggs.length, 3); assert.deepEqual(validate(s), []);
  for (const e of [...s.eggs]) { assert.ok(incubate(s, B, 0, e.id).ok); assert.ok(s.biomes[B].hatchery.slots[0]!.tier >= 2); s.biomes[B].hatchery.slots[0] = null; }
});
test('the building list shows what can grow, starts it, and puts running work first', () => {
  const s = newGame(summer, 7); s.ledger.wallet.coins = 1e9;
  const list = buildList(s, B); assert.ok(list.some(x => x.plot === null)); assert.ok(list.length >= 2);
  for (const x of list) assert.ok(canPay(s, x));
  const x = list.find(q => q.plot !== null && q.sec > 0)!, coins = s.ledger.wallet.coins;
  assert.ok(startBuild(s, B, x.plot).ok); assert.equal(s.ledger.wallet.coins, coins - x.cost);
  assert.equal(buildList(s, B)[0].plot, x.plot); assert.ok(buildList(s, B)[0].timer); assert.equal(upgradeStation(s, B, x.plot!).ok, false);
  s.ledger.wallet.coins = 0; assert.ok(!buildList(s, B).some(q => canPay(s, q)));
});

const SCREENS: [string, number, number, number][] = [['phone', 720, 1558, 60], ['short phone', 720, 1280, 24], ['sideways', 1558, 720, 40], ['short sideways', 1280, 720, 0], ['tablet', 960, 1280, 24], ['tablet sideways', 1707, 1280, 24]];
const setup = (w: number, h: number, inset: number, ui: number, n: number, coach: boolean) => {
  const side = h < 1000 && w > h * 1.3, k = Math.min(ui, side ? (w - 48) / 1380 : (w - 24) / 690), tall = Math.max(1, ui / k), bar = side ? 16 + 345 * k : w / 2;
  const s: Screen = { w, h, inset: { top: side ? 0 : inset, bottom: inset / 2, left: side ? inset : 0, right: side ? inset : 0 }, taken: [{ x0: bar - 345 * k, x1: bar + 345 * k, y0: 0, y1: (side ? 0 : inset) + 12 + 48 * k + (coach ? 224 : 112) * k }] };
  const menu = (edge: Edge, along: number, gap: number): Group => ({ n: 4, w: edge === 'top' || edge === 'bottom' ? 196 : 154, h: 66 * tall, slim: 112, scale: k, dock: { edge, along, gap } }), buttons = (edge: Edge, along: number, gap: number): Group => ({ n, w: 84, h: 82, scale: k * tall, dock: { edge, along, gap } });
  return { s, side, menu, buttons };
};
test('button groups never overlap anything, on any screen, in any allowed place', () => {
  const E: Edge[] = ['left', 'right', 'top', 'bottom']; let good = 0, all = 0; const open = new Map<string, number>();
  for (const [name, w, h, inset] of SCREENS) for (const ui of [0.8, 1, 1.4]) for (const n of [4, 6, 8, 10]) for (const coach of [false, true]) {
    const { s, side, menu, buttons } = setup(w, h, inset, ui, n, coach);
    const usual = arrange(s, menu('bottom', side ? 0 : 0.5, 0.1), buttons('right', 1, 0.1)); assert.ok(usual.ok, `${name} ${ui} ${n} ${coach}: usual place, side scale ${usual.side.scale}`);
    for (const a of E) for (const b of E) for (const u of [0, 0.5, 1]) for (const v of [0, 0.5, 1]) for (const gap of [0, 1]) {
      const p = arrange(s, menu(a, u, gap), buttons(b, v, gap)); all++; if (!p.ok) continue; good++;
      if (!coach && ui === 1 && n === 8) open.set(`${name} ${a}/${b}`, 1);
      for (const x of [p.menu, p.side]) {
        assert.ok(x.rect.x0 >= s.inset.left && x.rect.y0 >= s.inset.top && x.rect.x1 <= w - s.inset.right && x.rect.y1 <= h - s.inset.bottom, 'on the screen');
        assert.ok(!touch(x.rect, s.taken[0]), 'clear of the top bar'); assert.ok(!touch(x.rect, middle(s)), 'out of the middle');
        assert.ok(x.step * x.scale >= (x.row ? x.w : x === p.menu ? menu(a, 0, 0).h : 82) * x.scale + 2, 'buttons apart');
      }
      assert.ok(!touch(p.menu.rect, p.side.rect), 'groups apart');
    }
  }
  console.log(`# ${good} of ${all} places allowed`); for (const [name] of SCREENS) console.log(`# ${name}: ${[...open.keys()].filter(x => x.startsWith(name + ' ') && !x.startsWith(`${name} sideways`)).map(x => x.slice(name.length + 1)).join(' ')}`);
});
test('a drag snaps to the nearest edge without flickering', () => {
  const { s } = setup(720, 1558, 60, 1, 8, false);
  assert.equal(nearest(s, 30, 800, 'right'), 'left'); assert.equal(nearest(s, 360, 1500, 'right'), 'bottom'); assert.equal(nearest(s, 350, 800, 'right'), 'right'); assert.equal(nearest(s, 370, 800, 'left'), 'left');
});
