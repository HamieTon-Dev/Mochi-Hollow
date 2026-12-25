// The iPhone and iPad app icon is right: one PNG of 1024 x 1024, no transparency, square corners (Apple rounds them itself), marked as sRGB,
// named in the asset catalog and asked for by the Xcode project. Run in game/:  node tools/check_ios_icon.ts
// With the folder of a built app it also looks inside that app (on a Mac, with Xcode's tools):  node tools/check_ios_icon.ts path/to/App.app
// The picture is written by tools/ios_icon.py. The Android icons are another matter (tools/store_art/phone_icon.py).
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export const ICON_SET = 'ios/App/App/Assets.xcassets/AppIcon.appiconset';
const PROJECT = 'ios/App/App.xcodeproj/project.pbxproj';

/** What is wrong with these PNG bytes as an App Store icon. Empty: nothing. */
export function pngProblems(file: Uint8Array): string[] {
  const d = Buffer.from(file.buffer, file.byteOffset, file.byteLength), bad: string[] = [];
  if (d.length < 33 || d.readUInt32BE(0) !== 0x89504e47 || d.readUInt32BE(4) !== 0x0d0a1a0a) return ['it is not a PNG file'];
  const width = d.readUInt32BE(16), height = d.readUInt32BE(20), depth = d[24], color = d[25], interlace = d[28];
  const names: string[] = [], data: Buffer[] = []; let profile = '';
  for (let at = 8; at + 12 <= d.length;) {
    const n = d.readUInt32BE(at), name = d.toString('latin1', at + 4, at + 8), body = d.subarray(at + 8, at + 8 + n);
    names.push(name);
    if (name === 'IDAT') data.push(body);
    if (name === 'iCCP') profile = body.toString('latin1', 0, Math.max(0, body.indexOf(0)));
    at += 12 + n;
  }
  if (width !== 1024 || height !== 1024) bad.push(`it is ${width} x ${height}, not 1024 x 1024`);
  if (color === 4 || color === 6) bad.push('it has an alpha channel: the icon must have no transparency at all');
  else if (names.includes('tRNS')) bad.push('it names a see-through color: the icon must have no transparency at all');
  else if (color !== 2 || depth !== 8) bad.push('it is not a plain picture of red, green and blue with 8 bits each');
  if (!names.includes('sRGB') && !/srgb/i.test(profile)) bad.push('it is not marked as sRGB');
  if (interlace) bad.push('it is saved interlaced');
  if (bad.length) return bad;
  // the pixels: Apple rounds the corners itself, so the picture has to fill them
  const raw = inflateSync(Buffer.concat(data)), line = width * 3, px = Buffer.alloc(line * height);
  for (let y = 0; y < height; y++) {
    const kind = raw[y * (line + 1)], from = y * (line + 1) + 1, to = y * line;
    for (let i = 0; i < line; i++) {
      const a = i >= 3 ? px[to + i - 3] : 0, b = y ? px[to - line + i] : 0, c = y && i >= 3 ? px[to - line + i - 3] : 0;
      let add = 0;
      if (kind === 1) add = a; else if (kind === 2) add = b; else if (kind === 3) add = (a + b) >> 1;
      else if (kind === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[to + i] = (raw[from + i] + add) & 255;
    }
  }
  const flat = (x0: number, y0: number) => {   // a corner of 8 x 8 that is nothing but white or nothing but black: a cut corner
    const first = px[(y0 * width + x0) * 3];
    if (first !== 0 && first !== 255) return false;
    for (let y = y0; y < y0 + 8; y++) for (let i = (y * width + x0) * 3; i < (y * width + x0 + 8) * 3; i++) if (px[i] !== first) return false;
    return true;
  };
  if ([[0, 0], [width - 8, 0], [0, height - 8], [width - 8, height - 8]].some(([x, y]) => flat(x, y))) bad.push('a corner is plain white or black: the picture must fill the whole square, Apple rounds the corners itself');
  return bad;
}

/** What is wrong with the icon in the iPhone project. Empty: nothing. */
export function iconProblems(root = '.'): string[] {
  const bad: string[] = [], set = `${root}/${ICON_SET}`;
  if (!existsSync(`${set}/Contents.json`)) return [`${ICON_SET}/Contents.json is missing`];
  const list = (JSON.parse(readFileSync(`${set}/Contents.json`, 'utf8')).images ?? []) as { filename?: string; idiom?: string; platform?: string; size?: string }[];
  const main = list.filter(i => i.idiom === 'universal' && i.platform === 'ios' && i.size === '1024x1024');
  if (main.length !== 1 || list.length !== 1) bad.push('Contents.json should name exactly one picture: universal, ios, 1024x1024');
  for (const i of list) if (!i.filename || !existsSync(`${set}/${i.filename}`)) bad.push(`Contents.json names ${i.filename ?? 'no file'}, which is not in the folder`);
  for (const f of readdirSync(set)) if (f !== 'Contents.json' && !list.some(i => i.filename === f)) bad.push(`${f} lies in the icon folder but Contents.json does not name it`);
  for (const i of main) if (i.filename && existsSync(`${set}/${i.filename}`)) bad.push(...pngProblems(readFileSync(`${set}/${i.filename}`)).map(p => `${i.filename}: ${p}`));
  const project = readFileSync(`${root}/${PROJECT}`, 'utf8');
  if ((project.match(/ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;/g) ?? []).length < 2) bad.push('the Xcode project does not ask for the icon named AppIcon in both of its build settings');
  if (!project.includes('Assets.xcassets in Resources')) bad.push('the Xcode project does not pack Assets.xcassets into the app');
  return bad;
}

/** Looks inside a built app (a Mac with Xcode only). `notes` are for the reader; `warnings` do not fail the build. */
export function appProblems(app: string): { bad: string[]; warnings: string[]; notes: string[] } {
  const bad: string[] = [], warnings: string[] = [], notes: string[] = [];
  const plist = (key: string) => { try { return execFileSync('/usr/libexec/PlistBuddy', ['-c', `Print ${key}`, `${app}/Info.plist`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
  // App Store Connect and TestFlight find the icon through this name (Apple refuses an upload without it)
  for (const key of [':CFBundleIcons:CFBundlePrimaryIcon:CFBundleIconName', ':CFBundleIcons~ipad:CFBundlePrimaryIcon:CFBundleIconName']) {
    const name = plist(key);
    if (name !== 'AppIcon') bad.push(`Info.plist of the app has ${name ? `"${name}"` : 'nothing'} at ${key.slice(1)}, not AppIcon`);
  }
  if (!existsSync(`${app}/Assets.car`)) { bad.push('the app has no Assets.car: the icon was not compiled into it'); return { bad, warnings, notes }; }
  let found: { Name?: string; PixelWidth?: number; PixelHeight?: number; Opaque?: boolean }[] | null = null;
  try { found = JSON.parse(execFileSync('xcrun', ['assetutil', '--info', `${app}/Assets.car`], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] })); }
  catch { warnings.push('Assets.car could not be read with assetutil, so the icon sizes inside the app were not counted'); }
  if (found) {
    const icons = found.filter(e => e.Name === 'AppIcon'), sizes = [...new Set(icons.filter(e => e.PixelWidth).map(e => e.PixelWidth as number))].sort((a, b) => a - b);
    if (!icons.length) bad.push('Assets.car of the app holds no picture named AppIcon');
    else {
      notes.push(`The app icon is inside the app${sizes.length ? ` in ${sizes.length} sizes: ${sizes.join(', ')} pixels` : ''}.`);
      if (sizes.length && !sizes.includes(1024)) warnings.push('no 1024 pixel picture of the icon was listed in the app: Apple checks for it at upload');
      if (icons.some(e => e.Opaque === false)) warnings.push('a picture of the icon inside the app is not fully opaque');
    }
  }
  const loose = readdirSync(app).filter(f => /^AppIcon.*\.png$/.test(f));
  if (loose.length) notes.push(`Home screen pictures beside it: ${loose.join(', ')}.`);
  return { bad, warnings, notes };
}

if (import.meta.main) {
  const app = process.argv[2], onGitHub = !!process.env.GITHUB_ACTIONS;
  const look = app ? appProblems(app) : { bad: [], warnings: [], notes: [] };
  const bad = [...iconProblems(), ...look.bad];
  for (const w of look.warnings) console.log(onGitHub ? `::warning title=App icon::${w}` : `Warning: ${w}`);
  if (bad.length) {
    for (const b of bad) console.error(onGitHub ? `::error title=App icon::${b}` : `App icon: ${b}`);
    process.exit(1);
  }
  const said = ['The app icon in the project is right: 1024 x 1024, no transparency, square corners, sRGB.', ...look.notes];
  console.log(said.join('\n'));
  if (app && process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${said.join('\n\n')}\n\n`);
}
