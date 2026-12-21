// Fails if a build for players or testers still holds development tools. Run after `vite build`.
import { readdirSync, readFileSync } from 'node:fs';

const BANNED = ['Dev tools', 'DEV: ', 'Skip 10 min', 'test Mochi', 'FPS ', 'Mochi views', 'devSkip', 'devHour', 'ui-overlap', 'ghost_', 'Test ad', '[::1]', 'localhost:5173', 'mh_test_cloud'];
const dir = `${process.argv[2] ?? 'dist'}/assets`, all = readdirSync(dir), code = all.filter(f => f.endsWith('.js'));
if (!code.length) throw new Error(`No code found in ${dir}`);
const bad = [...all.filter(f => f.endsWith('.map')).map(f => `source map ${f}`),
  ...code.flatMap(f => { const t = readFileSync(`${dir}/${f}`, 'utf8'); return BANNED.filter(w => t.includes(w)).map(w => `"${w}" in ${f}`); })];
if (bad.length) { console.error(`Development tools found:\n  ${bad.join('\n  ')}`); process.exit(1); }
console.log(`No development tools in ${code.length} code files.`);
