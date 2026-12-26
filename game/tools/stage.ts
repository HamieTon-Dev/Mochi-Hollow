// Copies only the files a release needs from public/ into the build (used by vite.config.ts).
// public/ also holds the ~120 MB development library, which must never ship.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { shippedKeys } from '../src/data/shipped.ts';
import { MUSIC, MUSIC_DIR } from '../src/data/music.ts';
import { SONGS } from '../src/data/concert.ts';
import { BIOMES } from '../src/data/biomes.ts';
import { FAMILIES } from '../src/data/families.ts';

const PACK = 'assets/mochi_expansion/', OWN = 'assets/mochi_hollow/', LIST = `${PACK}data/assets.json`;
type Entry = { key: string; path: string };
const under = (root: string, dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? under(root, `${dir}/${e.name}`) : [`${dir}/${e.name}`]);

export function plan(root = 'public'): { files: string[]; list: Entry[]; missing: string[] } {
  const raw = JSON.parse(readFileSync(join(root, LIST), 'utf8')) as Entry[] | { assets: Entry[] };
  const all = Array.isArray(raw) ? raw : raw.assets, want = new Set(shippedKeys());
  const list = all.filter(a => want.has(a.key)), missing = [...want].filter(k => !list.some(a => a.key === k));
  const files = [
    ...list.map(a => PACK + a.path),
    ...BIOMES.flatMap(b => ['base', 'light', 'accent', 'path'].map(k => `${PACK}biomes/${b.tiles}/tile_${k}.png`)),
    // our own art: the exact sizes the game loads, not masters, review sheets or job logs
    ...under(root, OWN + 'pets').filter(f => /\/(front_128px|rotation_128px|(idle|walk|work|nap|bath)_4x[24]_128px|read_8x5_128px|icon_128)\.png$/.test(f)),
    ...under(root, OWN + 'world').filter(f => /\/stations\/[a-z_]+\.png$|\/egg_incubator\.png$|\/(arcade|machines|claw|vending|capsule|pusher|cards|stage|ui)\/[a-z0-9_]+\.(png|wav)$|\/water\/[a-z_]+\.png$|\/adventure\/(gate|kitchen|bridge_broken|gem|bang|bang_blue|planks|bindle)\.png$|\/(isle|lands|awards)\/[a-z_]+\.png$|\/kitchen\/[a-z_]+\.(png|wav)$|\/town\/[a-z_]+\.(webp|ogg)$|\/(decor_shop|decor_anim)\/[a-z0-9_]+\.png$|\/concert\/[a-z0-9_]+\.(png|webp|ogg|json)$/.test(f)),
    ...['00_COMMON/egg_0003', '02_RARE/egg_0006', '04_LEGENDARY/egg_0010', ...['01_UNCOMMON', '03_EPIC', '05_GLITCHED', '06_FORGED', '07_VOLTAIC', '08_CELESTIAL', '09_ABYSSAL', '10_ENCRYPTED', '11_GLITCHED_ENCRYPTED'].map(d => `${d}/egg_${d.slice(3).toLowerCase()}`)].map(e => `${OWN}eggs/128px/${e}.png`),
    ...FAMILIES.map(f => `${OWN}eggs/family/${f}_8x4_128px.png`),   // the Angel, Fairy and Elemental eggs (core/pixelMochi.ts loads them)
    ...under(root, OWN + 'world/fractal').filter(f => f.endsWith('.webp')),   // Fractal Meadow and its hidden egg
    ...under(root, OWN + 'winter').filter(f => f.endsWith('.png')),
    ...MUSIC.map(t => `${MUSIC_DIR}${t.id}.ogg`), ...SONGS.map(t => `${MUSIC_DIR}${t.id}.ogg`),   // the band's four songs are heard at the concert only
    ...under(root, 'assets/startup'),
    `${OWN}world/ui/TABLER_LICENSE.txt`,   // the line symbols of the navigation are Tabler icons (MIT): their licence travels with them
  ];
  return { files: [...new Set(files)].sort(), list, missing: [...missing, ...files.filter(f => !existsSync(join(root, f)))] };
}
export function stage(out: string, root = 'public'): { files: number; bytes: number } {
  const p = plan(root);
  if (p.missing.length) throw new Error(`Assets missing from ${root}: ${p.missing.join(', ')}`);
  let bytes = 0;
  for (const f of p.files) { mkdirSync(dirname(join(out, f)), { recursive: true }); copyFileSync(join(root, f), join(out, f)); bytes += statSync(join(root, f)).size; }
  mkdirSync(dirname(join(out, LIST)), { recursive: true });
  writeFileSync(join(out, LIST), JSON.stringify({ assets: p.list }));
  return { files: p.files.length + 1, bytes };
}
