// Runs by itself after every `cap sync ios` / `cap copy ios`: swaps the .ogg sounds of the app for the .m4a copies in ios/audio.
import { cpSync, existsSync, readdirSync, rmSync } from 'node:fs';
const app = 'ios/App/App/public', from = 'ios/audio';
if ((process.env.CAPACITOR_PLATFORM_NAME ?? 'ios') === 'ios' && existsSync(app)) {
  cpSync(from, app, { recursive: true });
  const missing: string[] = [];
  for (const f of readdirSync(`${app}/assets`, { recursive: true, encoding: 'utf8' })) if (f.endsWith('.ogg')) {
    if (existsSync(`${from}/assets/${f.replace(/\.ogg$/, '.m4a')}`)) rmSync(`${app}/assets/${f}`); else missing.push(f);
  }
  if (missing.length) throw new Error(`No .m4a copy in ${from} for: ${missing.join(', ')}`);
  console.log('iOS sounds in place.');
}
