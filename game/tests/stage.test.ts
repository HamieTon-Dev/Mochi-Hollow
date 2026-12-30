// Phase 7: a release contains everything the game loads and nothing from the development library.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { plan } from '../tools/stage.ts';
import { shippedKeys } from '../src/data/shipped.ts';
import { SPECIES } from '../src/data/species.ts';

const src = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? src(`${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []);
test('release assets: nothing is missing and every drawn Mochi ships both pictures', () => {
  const p = plan(); assert.deepEqual(p.missing, []);
  for (const [b, list] of Object.entries(SPECIES)) for (const x of list) if (x.front && !x.paint)
    for (const f of ['front_128px', x.front.cells ? 'idle_4x4_128px' : 'idle_4x2_128px']) assert.ok(p.files.includes(`assets/mochi_hollow/pets/${b}/${x.id}/${f}.png`), x.id);
});
test('release assets: every pack key written in the source is on the shipped list', () => {
  const pack = JSON.parse(readFileSync('public/assets/mochi_expansion/data/assets.json', 'utf8')), all = new Set(((pack.assets ?? pack) as { key: string }[]).map(a => a.key));
  const ship = new Set(shippedKeys()), lost = new Set<string>();
  for (const f of src('src')) for (const m of readFileSync(f, 'utf8').matchAll(/'(mh_[a-z0-9_]+)'/g)) if (all.has(m[1]) && !ship.has(m[1])) lost.add(`${f}: ${m[1]}`);
  assert.deepEqual([...lost], []);
});
test('release assets: the development library stays out and the total stays small', () => {
  const p = plan(), size = p.files.reduce((n, f) => n + statSync(`public/${f}`).size, 0);
  // 80 MB until 1.9.2; the 720 newly drawn Mochi and the adventure lands need about 13 MB more, 2,880 special ones are painted by the game and need none
  // 96 MB until 1.9.3; the owner's eight any-time songs add 11.5 MB (2026-12-21). Google Play allows 200 MB
  // 104 MB until the concert; the band's four songs, its pictures and sounds add 8.5 MB (2026-12-21)
  // 120 MB until the new interface; the owner's six new songs (one for every town, one calm one for any town) add 10.9 MB (2026-12-22)
  // 132 MB until 1.9.12; the 21 songs of the PC game's track list add 26.6 MB (owner, 2026-12-25)
  // 160 MB until Fractal Meadow; the owner's four songs for it add 7.7 MB, its pictures 0.8 MB (2026-12-26)
  assert.ok(size < 170e6, `${(size / 1e6).toFixed(1)} MB`);
  assert.ok(!p.files.some(f => /concept|preview|review|manifests|third_party|master|256px|\.jsonl$/.test(f)));
});
test('coin prices: no build, upgrade, egg, land or decoration cost is shown as a bare number', () => {
  for (const f of src('src')) for (const line of readFileSync(f, 'utf8').split('\n'))
    assert.ok(!/fmt\((cost|price|t\.cost|stationUpgradeCost|decorCost|hatcheryUpgradeCost)\b(?!\)\} (Crystal|◆|\$\{cost === 1))/.test(line), `${f}: ${line.trim().slice(0, 120)}`);
});
test('release assets: every picture and sound of the mini games, the kitchen, the water and the adventures ships', () => {
  // a new folder was forgotten once (Mochi Push, 2026-12-20): development builds load straight from public/, so only a release showed it
  const ship = new Set(plan().files), unused = new Set(['adventure/visitor.png']), root = 'assets/mochi_hollow/world', other = new Set(['sprout_meadow', 'stations']);
  const lost = readdirSync(`public/${root}`, { withFileTypes: true }).filter(d => d.isDirectory() && !other.has(d.name)).flatMap(d => readdirSync(`public/${root}/${d.name}`).map(f => `${d.name}/${f}`)).filter(f => !unused.has(f) && !ship.has(`${root}/${f}`));
  assert.deepEqual(lost, []);
});

test('the Angel, Fairy and Elemental eggs ship with the game', async () => {
  const { FAMILIES } = await import('../src/data/families.ts'), files = new Set(plan().files);
  for (const f of FAMILIES) assert.ok(files.has(`assets/mochi_hollow/eggs/family/${f}_8x4_128px.png`), f);
});
