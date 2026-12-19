// Phase 7: a release contains everything the game loads and nothing from the development library.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { plan } from '../tools/stage.ts';
import { shippedKeys } from '../src/data/shipped.ts';
import { SPECIES } from '../src/data/species.ts';

// mh_intro_art is also a pack key, but the game loads its own copy from assets/startup.
const src = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? src(`${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []);
test('release assets: nothing is missing and every drawn Mochi ships both pictures', () => {
  const p = plan(); assert.deepEqual(p.missing, []);
  for (const [b, list] of Object.entries(SPECIES)) for (const x of list) if (x.front)
    for (const f of ['front_128px', x.front.cells ? 'idle_4x4_128px' : 'idle_4x2_128px']) assert.ok(p.files.includes(`assets/mochi_hollow/pets/${b}/${x.id}/${f}.png`), x.id);
});
test('release assets: every pack key written in the source is on the shipped list', () => {
  const pack = JSON.parse(readFileSync('public/assets/mochi_expansion/data/assets.json', 'utf8')), all = new Set(((pack.assets ?? pack) as { key: string }[]).map(a => a.key));
  const ship = new Set(shippedKeys()), lost = new Set<string>();
  for (const f of src('src')) for (const m of readFileSync(f, 'utf8').matchAll(/'(mh_[a-z0-9_]+)'/g)) if (m[1] !== 'mh_intro_art' && all.has(m[1]) && !ship.has(m[1])) lost.add(`${f}: ${m[1]}`);
  assert.deepEqual([...lost], []);
});
test('release assets: the development library stays out and the total stays small', () => {
  const p = plan(), size = p.files.reduce((n, f) => n + statSync(`public/${f}`).size, 0);
  assert.ok(size < 40e6, `${(size / 1e6).toFixed(1)} MB`);
  assert.ok(!p.files.some(f => /concept|preview|review|manifests|third_party|master|256px|\.jsonl$/.test(f)));
});
test('coin prices: no build, upgrade, egg, land or decoration cost is shown as a bare number', () => {
  for (const f of src('src')) for (const line of readFileSync(f, 'utf8').split('\n'))
    assert.ok(!/fmt\((cost|price|t\.cost|stationUpgradeCost|decorCost|hatcheryUpgradeCost)\b(?!\)\} (Crystal|◆|\$\{cost === 1))/.test(line), `${f}: ${line.trim().slice(0, 120)}`);
});
