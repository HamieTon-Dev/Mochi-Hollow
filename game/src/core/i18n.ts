// The languages of the game and tr(), after the owner's Cyber Operative playbook (docs/TRANSLATION.md). Engine-free.
// Every line the player reads is written in English, inside tr():   tr('Lovely')   tr('Town level {0}', n)   tr`Town level ${n}`
// The key of a line is t_ + the CRC-32 of its English text, so a changed English line can never show a stale translation.
// A line the chosen language does not have shows in English: never a blank, never a crash.
// The lines of a language are read ONCE, before any other module of the game loads (src/boot.ts), because many tables
// call tr() while they load. Changing the language therefore restarts the game.

export type Language = { /** What phones call it, and the name of its file. */ tag: string; /** Its name in itself. */ own: string; english: string; /** "Choose language", in that language. */ choose: string; /** Written from right to left. */ rtl?: boolean };

/** English, then the 25 others in the order of their English names: the owner's list of 2026-12-22 without Traditional Chinese, which the owner left out
 *  on 2026-12-23. To add it: put its line back after zh-CN ({ tag: 'zh-TW', own: '繁體中文', english: 'Chinese (Traditional)', choose: '選擇語言' }),
 *  write src/i18n/zh-TW.properties, and let one() below answer 'zh-TW' again. */
export const LANGUAGES: readonly Language[] = [
  { tag: 'en', own: 'English', english: 'English', choose: 'Choose language' },
  { tag: 'ar', own: 'العربية', english: 'Arabic', choose: 'اختر اللغة', rtl: true },
  { tag: 'bg', own: 'Български', english: 'Bulgarian', choose: 'Избери език' },
  { tag: 'zh-CN', own: '简体中文', english: 'Chinese (Simplified)', choose: '选择语言' },
  { tag: 'cs', own: 'Čeština', english: 'Czech', choose: 'Vyber jazyk' },
  { tag: 'da', own: 'Dansk', english: 'Danish', choose: 'Vælg sprog' },
  { tag: 'nl', own: 'Nederlands', english: 'Dutch', choose: 'Kies een taal' },
  { tag: 'fi', own: 'Suomi', english: 'Finnish', choose: 'Valitse kieli' },
  { tag: 'fr', own: 'Français', english: 'French', choose: 'Choisis la langue' },
  { tag: 'de', own: 'Deutsch', english: 'German', choose: 'Sprache wählen' },
  { tag: 'hi', own: 'हिन्दी', english: 'Hindi', choose: 'भाषा चुनें' },
  { tag: 'id', own: 'Bahasa Indonesia', english: 'Indonesian', choose: 'Pilih bahasa' },
  { tag: 'it', own: 'Italiano', english: 'Italian', choose: 'Scegli la lingua' },
  { tag: 'ja', own: '日本語', english: 'Japanese', choose: '言語を選択' },
  { tag: 'ko', own: '한국어', english: 'Korean', choose: '언어 선택' },
  { tag: 'nb', own: 'Norsk bokmål', english: 'Norwegian', choose: 'Velg språk' },
  { tag: 'pl', own: 'Polski', english: 'Polish', choose: 'Wybierz język' },
  { tag: 'pt', own: 'Português (Brasil)', english: 'Portuguese (Brazil)', choose: 'Escolha o idioma' },
  { tag: 'ru', own: 'Русский', english: 'Russian', choose: 'Выбери язык' },
  { tag: 'es', own: 'Español (España)', english: 'Spanish (Spain)', choose: 'Elige el idioma' },
  { tag: 'es-419', own: 'Español (Latinoamérica)', english: 'Spanish (Latin America)', choose: 'Elige el idioma' },
  { tag: 'sv', own: 'Svenska', english: 'Swedish', choose: 'Välj språk' },
  { tag: 'th', own: 'ไทย', english: 'Thai', choose: 'เลือกภาษา' },
  { tag: 'tr', own: 'Türkçe', english: 'Turkish', choose: 'Dil seç' },
  { tag: 'uk', own: 'Українська', english: 'Ukrainian', choose: 'Обери мову' },
  { tag: 'vi', own: 'Tiếng Việt', english: 'Vietnamese', choose: 'Chọn ngôn ngữ' },
];
export const languageOf = (tag: string | undefined): Language | undefined => LANGUAGES.find(l => l.tag === tag);

/** The language of the game for what a device reports ("de-AT", "zh-Hant-HK", "in"...), or undefined when it is not on the list. */
function one(device: string): string | undefined {
  const parts = device.toLowerCase().replace(/_/g, '-').split('-'), lang = parts[0], rest = parts.slice(1);
  if (lang === 'zh') return rest.includes('hant') || (!rest.includes('hans') && rest.some(r => r === 'tw' || r === 'hk' || r === 'mo')) ? undefined : 'zh-CN';   // Traditional Chinese is not in the game yet: on to the device's next language, then English
  if (lang === 'es') return rest.length === 0 || rest.includes('es') ? 'es' : 'es-419';   // every Spanish-speaking region except Spain
  if (lang === 'in') return 'id';                                                           // old Android
  if (lang === 'no' || lang === 'nn' || lang === 'nb') return 'nb';
  return LANGUAGES.find(l => l.tag === lang)?.tag;                                          // Portugal reads the Brazilian lines too
}
/** The first language of the device that the game speaks; English when none is on the list. */
export function matchLanguage(device: string | readonly string[] | undefined): string {
  for (const d of typeof device === 'string' ? [device] : device ?? []) { const tag = d ? one(d) : undefined; if (tag) return tag; }
  return 'en';
}

// ------------------------------------------------------------------ keys
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
/** CRC-32 of the text's UTF-8 bytes, the one of zip files. */
export function crc32(text: string): number {
  let c = 0xffffffff;
  for (const b of new TextEncoder().encode(text)) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export const keyOf = (english: string): string => 't_' + crc32(english).toString(16).padStart(8, '0');

// ------------------------------------------------------------------ files: one "key=line" per row, like Java's .properties but read as written
const open = (s: string) => s.replace(/\\(n|\\)/g, (_, c: string) => c === 'n' ? '\n' : '\\');
/** A line as it stands in a file: a line break is written \n, a backslash \\. Spaces at either end stay. */
export const closed = (s: string): string => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n');
export function parseLines(file: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const row of file.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!row || row[0] === '#') continue;
    const cut = row.indexOf('=');
    if (cut > 0) out.set(row.slice(0, cut), open(row.slice(cut + 1)));
  }
  return out;
}

// ------------------------------------------------------------------ the chosen language
let now: Language = LANGUAGES[0], lines = new Map<string, string>();
const made = new Map<string, string>(), tagged = new WeakMap<TemplateStringsArray, string>();
/** Called once at start-up, before the game's modules load. `file` is the text of the language's .properties file. */
export function setLanguage(tag: string, file = ''): void {
  now = languageOf(tag) ?? LANGUAGES[0]; lines = now.tag === 'en' ? new Map() : parseLines(file); made.clear();
}
export const language = (): Language => now;

/** The English of a tagged line: tr`Town level ${n}` is "Town level {0}". */
export function englishOf(parts: readonly string[]): string { let e = parts[0]; for (let i = 1; i < parts.length; i++) e += `{${i - 1}}` + parts[i]; return e; }

/** A line for the player, in the chosen language. {0}, {1}... are filled from `put`. */
export function tr(line: string | TemplateStringsArray, ...put: unknown[]): string {
  let english: string;
  if (typeof line === 'string') english = line;
  else { const known = tagged.get(line); if (known === undefined) tagged.set(line, english = englishOf(line)); else english = known; }
  let out = made.get(english);
  if (out === undefined) made.set(english, out = lines.get(keyOf(english)) ?? english);
  return put.length ? out.replace(/\{(\d+)\}/g, (all, i: string) => +i < put.length ? String(put[+i]) : all) : out;
}

// ------------------------------------------------------------------ where a line may break
const NO_SPACES = new Set(['zh-CN', 'zh-TW', 'ja', 'th']);
/** These may not begin a line (closing marks), and these may not end one (opening marks). */
const NOT_FIRST = /^[、。，．！？：；）」』】〉》〕］｝…‥・ー々ゝゞぁぃぅぇぉっゃゅょァィゥェォッャュョ,.!?:;)\]}%]/, NOT_LAST = /[（「『【〈《〔［｛([{]$/;
type Cutter = { segment(s: string): Iterable<{ segment: string }> };
let cutter: Cutter | null | undefined;
/**
 * The pieces a line may be broken between. Most languages break at spaces, so a piece is a word.
 * Chinese, Japanese and Thai write without spaces: there a piece is a character (or a Thai word, where the device knows them),
 * and a piece that ends with a space is followed by one. `tag` defaults to the chosen language.
 */
export function pieces(text: string, tag: string = now.tag): string[] {
  if (!NO_SPACES.has(tag)) return text.split(' ');
  if (cutter === undefined) {
    const I = (globalThis as { Intl?: { Segmenter?: new (l: string, o: { granularity: string }) => Cutter } }).Intl;
    try { cutter = I?.Segmenter ? new I.Segmenter(tag, { granularity: tag === 'th' ? 'word' : 'grapheme' }) : null; } catch { cutter = null; }
  }
  const out: string[] = [];
  for (const word of text.split(' ')) {
    const bits = /^[\x00-\u02ff]*$/.test(word) ? [word] : cutter ? Array.from(cutter.segment(word), s => s.segment) : Array.from(word);
    let first = true;
    for (const b of bits) {
      const last = out.length - 1;
      // Latin letters and digits stay together; a closing mark stays with what it closes, an opening mark with what it opens
      if (!first && (NOT_FIRST.test(b) || NOT_LAST.test(out[last]) || (/[\x21-\u02ff]$/.test(out[last]) && /^[\x21-\u02ff]/.test(b)))) out[last] += b; else out.push(b);
      first = false;
    }
    out[out.length - 1] += ' ';
  }
  out[out.length - 1] = out[out.length - 1].slice(0, -1);
  return out;
}
/** True when pieces() of this language carry their own spaces (see there). */
export const glued = (tag: string = now.tag): boolean => NO_SPACES.has(tag);
/** English says "an" before a vowel, so the game has such a line twice ("a {0} egg", "an {0} egg"); a language without that difference writes both the same. */
export const an = (name: string): boolean => /^[AEIOU]/i.test(name);
/** The language for dates and clock times: the chosen one, with Western digits. In English the device decides (12 or 24 hours, day before month or after). */
export const dateLocale = (): string | undefined => now.tag === 'en' ? undefined : `${now.tag}-u-nu-latn`;
