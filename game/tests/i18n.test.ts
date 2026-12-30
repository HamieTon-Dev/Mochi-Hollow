// The languages (docs/TRANSLATION.md): the catalogue is current, and every language has every line with its places kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LANGUAGES, crc32, englishOf, keyOf, matchLanguage, parseLines, pieces, setLanguage, tr } from '../src/core/i18n.ts';
import { catalogue, kept, scan } from '../tools/i18n/scan.ts';
import { spainOnly, toLatinAmerican } from '../tools/i18n/es419.ts';

const CATALOGUE = 'i18n/en.properties', DIR = 'src/i18n';
const found = scan('src');

test('tr() fills places, reads tagged lines, and falls back to English', () => {
  assert.equal(crc32('123456789'), 0xcbf43926); assert.equal(keyOf('PAUSED'), 't_' + crc32('PAUSED').toString(16).padStart(8, '0'));
  const n = 3, who = 'Sproutbun';
  setLanguage('de', `# test\n${keyOf('Town level {0}')}=Stadtstufe {0}\n${keyOf('{0} came back with {1} eggs')}={1} Eier von {0}\n${keyOf(' and ')}= und \n${keyOf('two\nlines')}=zwei\\nZeilen\n`);
  try {
    assert.equal(tr('Town level {0}', n), 'Stadtstufe 3'); assert.equal(tr`Town level ${n}`, 'Stadtstufe 3');
    assert.equal(tr`${who} came back with ${n} eggs`, '3 Eier von Sproutbun', 'places may change their order');
    assert.equal(tr(' and '), ' und ', 'spaces at the ends stay'); assert.equal(tr('two\nlines'), 'zwei\nZeilen');
    assert.equal(tr('Not translated {0}', 5), 'Not translated 5', 'a missing line shows in English');
    assert.equal(tr('100% {0}'), '100% {0}', 'a line without values is shown as written');
  } finally { setLanguage('en'); }
  assert.equal(tr`Town level ${n}`, 'Town level 3'); assert.equal(englishOf(['a ', ' b ', '']), 'a {0} b {1}');
  assert.deepEqual([...parseLines('\uFEFF# c\r\nt_1=a=b\r\n\r\nt_2= x \n')], [['t_1', 'a=b'], ['t_2', ' x ']]);
});

test('a device language finds its language of the game', () => {
  const m = (d: string | string[]) => matchLanguage(d);
  assert.equal(m('de-AT'), 'de'); assert.equal(m('zh'), 'zh-CN'); assert.equal(m('zh-Hans-CN'), 'zh-CN'); assert.equal(m('zh-SG'), 'zh-CN');
  assert.equal(m('zh-TW'), 'en', 'Traditional Chinese is not in the game yet'); assert.equal(m('zh-Hant-HK'), 'en'); assert.equal(m('zh_MO'), 'en'); assert.equal(m('zh-Hant'), 'en'); assert.equal(m(['zh-Hant-TW', 'ja-JP']), 'ja');
  assert.equal(m('es'), 'es'); assert.equal(m('es-ES'), 'es'); assert.equal(m('es-MX'), 'es-419'); assert.equal(m('es-419'), 'es-419'); assert.equal(m('es-US'), 'es-419');
  assert.equal(m('pt-PT'), 'pt'); assert.equal(m('pt-BR'), 'pt'); assert.equal(m('in-ID'), 'id'); assert.equal(m('id'), 'id');
  assert.equal(m('no'), 'nb'); assert.equal(m('nn-NO'), 'nb'); assert.equal(m('nb-NO'), 'nb'); assert.equal(m('en-GB'), 'en');
  assert.equal(m('he-IL'), 'en', 'a language that is not on the list is English'); assert.equal(m([]), 'en'); assert.equal(m(['ca-ES', 'fr-FR', 'en-US']), 'fr');
  assert.equal(LANGUAGES.length, 26); assert.equal(new Set(LANGUAGES.map(l => l.tag)).size, 26); assert.equal(LANGUAGES[0].tag, 'en');
  for (const l of LANGUAGES) assert.equal(matchLanguage(l.tag), l.tag, l.tag);
});

test('lines without spaces break between characters, never before a closing mark', () => {
  assert.deepEqual(pieces('Open the Hatchery', 'de'), ['Open', 'the', 'Hatchery']);
  assert.deepEqual(pieces('卵を温めよう。Mochi 3匹！', 'ja'), ['卵', 'を', '温', 'め', 'よ', 'う。', 'Mochi ', '3', '匹！']);
  assert.equal(pieces('打开「孵化所」吧', 'zh-CN').join(''), '打开「孵化所」吧'); assert.ok(pieces('打开「孵化所」吧', 'zh-CN').includes('「孵'), 'an opening mark stays with what it opens');
  assert.equal(pieces('ไข่ของคุณ พร้อมแล้ว', 'th').join(''), 'ไข่ของคุณ พร้อมแล้ว');
});

test('every line for the player is a plain literal in tr()', () => { assert.deepEqual(found.bad, []); });

test('the catalogue i18n/en.properties is current', () => {
  const keys = new Map<string, string>();
  for (const l of found.lines) { assert.equal(keys.get(l.key) ?? l.english, l.english, `two lines share the key ${l.key}`); keys.set(l.key, l.english); }
  const text = catalogue(found.lines);
  if (process.env.I18N_WRITE === '1') fs.writeFileSync(CATALOGUE, text);
  assert.equal(fs.readFileSync(CATALOGUE, 'utf8').replace(/\r\n/g, '\n'), text, 'the lines of the game changed: run the tests once with I18N_WRITE=1, then translate the new lines (docs/TRANSLATION.md)');
});

test('every language has every line, no other line, and keeps the places', () => {
  const tags = LANGUAGES.map(l => l.tag).filter(t => t !== 'en');
  assert.deepEqual(fs.readdirSync(DIR).filter(f => f.endsWith('.properties')).sort(), tags.map(t => `${t}.properties`).sort(), 'one file for every language, and no other');
  for (const tag of tags) {
    const has = parseLines(fs.readFileSync(`${DIR}/${tag}.properties`, 'utf8')), wrong: string[] = [];
    for (const l of found.lines) { const t = has.get(l.key); const why = t === undefined ? 'missing' : kept(l.english, t); if (why) wrong.push(`${l.key} (${l.at[0]}) ${why}: ${JSON.stringify(l.english.slice(0, 60))}`); }
    const known = new Set(found.lines.map(l => l.key));
    for (const k of has.keys()) if (!known.has(k)) wrong.push(`${k} is a line the game no longer has`);
    assert.deepEqual(wrong.slice(0, 12), [], `${tag}: ${wrong.length} lines are wrong`);
  }
});

test('Latin American Spanish is the Spanish file with the word list of tools/i18n/es419.ts', () => {
  assert.equal(toLatinAmerican('Mantén pulsado. ¿La pajarita? Nana Pearl canta una nana. PULSA. Cestas de setas.'), 'Mantén presionado. ¿El moño? Nana Pearl canta una canción de cuna. PRESIONA. Canastas de hongos.');
  assert.equal(toLatinAmerican('Hoy me impulsé demasiado.'), 'Hoy me impulsé demasiado.', 'only whole words change');
  const es = parseLines(fs.readFileSync(`${DIR}/es.properties`, 'utf8')), latin = parseLines(fs.readFileSync(`${DIR}/es-419.properties`, 'utf8')), wrong: string[] = [];
  for (const [key, line] of es) { if (latin.get(key) !== toLatinAmerican(line)) wrong.push(`${key} is not current`); else if (spainOnly(latin.get(key)!)) wrong.push(`${key} keeps a Spain-only word: ${latin.get(key)}`); }
  assert.deepEqual(wrong.slice(0, 12), [], 'es-419 is made from es: run node tools/i18n/derive.ts (and give a new Spain-only word its rule in tools/i18n/es419.ts)');
});
