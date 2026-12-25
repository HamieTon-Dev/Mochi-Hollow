// The first file the page loads. It chooses the language and reads its lines BEFORE any other file of the game is loaded:
// the tables of the game (data/*.ts) translate their texts as they are read, so the language has to be known first (docs/TRANSLATION.md).
// The chosen language is the one saved in Settings; without one, the first language of the device that the game speaks; else English.
import { languageOf, matchLanguage, setLanguage } from './core/i18n.ts';
import { loadSettings } from './core/settings.ts';

const files = import.meta.glob<string>('./i18n/*.properties', { query: '?raw', import: 'default' });
const device = typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language];
const tag = languageOf(loadSettings().lang)?.tag ?? matchLanguage(device), read = files[`./i18n/${tag}.properties`];
try { setLanguage(tag, read ? await read() : ''); } catch { setLanguage('en'); }   // a file that cannot be read: the game starts in English
document.documentElement.lang = tag;
await import('./main.ts');
