// Latin American Spanish (es-419) is not written by hand: it is Spain's Spanish (src/i18n/es.properties) with the words below changed.
// To change a line of es-419, change es.properties or a rule here, then run: node tools/i18n/derive.ts   (docs/TRANSLATION.md)
// What a word list cannot do: Spain's "he comido" past stays, where Latin America would more often say "comí".

type Pair = readonly [from: string, to: string];

/** Whole phrases first, written exactly as in es.properties: where the new word has another gender, the words around it change with it. */
export const PHRASES: readonly Pair[] = [
  ['La caseta está abierta', 'El puesto está abierto'], ['la primera caseta', 'el primer puesto'],
  ['mi caseta está llena de pompas', 'mi puesto está lleno de burbujas'], ['Mi caseta está limpia', 'Mi puesto está limpio'],
  ['cuatro manoplas. Perdidas.', 'cuatro mitones. Perdidos.'], ['las manoplas', 'los mitones'],
  ['las setas brillantes. ¿Puedes encontrar cinco pequeñitas?', 'los hongos brillantes. ¿Puedes encontrar cinco pequeñitos?'],
  ['setas pequeñas', 'hongos pequeños'], ['las setas brillantes', 'los hongos brillantes'], ['las setas dormidas', 'los hongos dormidos'], ['las setas', 'los hongos'],
  ['la tarta', 'el pastel'], ['¿La pajarita?', '¿El moño?'], ['prestadas las gafas', 'prestados los lentes'], ['mis gafas de repuesto, colega. Con ellas', 'mis lentes de repuesto, colega. Con ellos'],
  ['jugaban al escondite', 'jugaban a las escondidas'], ['Se me da muy bien el escondite', 'Se me dan muy bien las escondidas'],
  ['¡Menudo puñado!', '¡Vaya puñado!'], ['Mereció la pena', 'Valió la pena'], ['lo que le apetece', 'lo que se le antoja'], ['del revés', 'al revés'],
  ['Pásate', 'Pasa'], ['¡Hala, hola!', '¡Uy, hola!'], ['Vale, una vez.', 'Bueno, una vez.'], ['rueda del ratón', 'rueda del mouse'],
];

/** Then whole words. A capital first letter is kept, and so is a word in capitals. A plural or singular that the Spanish file does not have yet is not listed:
 * the tool names such a word as "left", and then it gets its line here. */
export const WORDS: readonly Pair[] = [
  ['móvil', 'celular'], ['pulsado', 'presionado'], ['pulsa', 'presiona'],
  ['melocotón', 'durazno'], ['melocotones', 'duraznos'], ['batido', 'licuado'], ['batidos', 'licuados'], ['pajita', 'popote'],
  ['bollo', 'panecillo'], ['empanadilla', 'empanadita'], ['tentempié', 'bocadito'],
  ['gofre', 'waffle'], ['gofres', 'waffles'], ['gominola', 'gomita'], ['piruletas', 'paletas'],
  ['viruta', 'chispa'], ['virutas', 'chispas'], ['tarro', 'frasco'], ['tarros', 'frascos'], ['cesta', 'canasta'], ['cestas', 'canastas'],
  ['pompa', 'burbuja'], ['pompas', 'burbujas'], ['farolillos', 'farolitos'], ['mofletes', 'cachetes'], ['tripa', 'panza'],
  ['cotilleos', 'chismes'], ['fontanería', 'plomería'], ['cabezadita', 'siestecita'], ['pajarita', 'moño'], ['gafas', 'lentes'],
  ['caseta', 'puesto'], ['chiringuito', 'puesto'], ['manoplas', 'mitones'], ['setas', 'hongos'],
  ['enfadado', 'enojado'], ['cojo', 'tomo'], ['tumbarme', 'acostarme'], ['tumbarse', 'acostarse'], ['apuntado', 'anotado'],
];

/** Whole words that count only as written here, so that the name "Nana Pearl" stays. */
export const EXACT: readonly Pair[] = [['nana', 'canción de cuna'], ['nanas', 'canciones de cuna']];

/** Spain-only words that must be gone afterwards. A new Spanish line that has one of them needs a rule above (a new gender needs a phrase). */
export const GONE = new RegExp('(?<!\\p{L})(?:caseta|manopla|setas?(?!\\p{L})|tartas?(?!\\p{L})|pajarita|gafas|pajita|rat[oó]n(?!\\p{L})|escondite|cojo(?!\\p{L})|tumbar|apetec|pulsad|pulsa(?!\\p{L})'
  + '|tripa|enfad|móvil|chiringuit|bollos?(?!\\p{L})|pompas?(?!\\p{L})|cestas?(?!\\p{L})|viruta|melocot|batidos?(?!\\p{L})|pásate|vídeo|empanadilla|tentempié|gofre|gominola|moflete|piruleta'
  + '|cotilleo|fontaner|cabezad|farolillo|tarros?(?!\\p{L})|apuntad|hala(?!\\p{L}))', 'iu');
const NANA = /(?<!\p{L})nanas?(?!\p{L})/u;
export const spainOnly = (line: string): boolean => GONE.test(line) || NANA.test(line);

const whole = (word: string, flags: string) => new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, flags);
const cased = (found: string, put: string): string =>
  found.length > 1 && found === found.toUpperCase() ? put.toUpperCase() : found[0] !== found[0].toLowerCase() ? put[0].toUpperCase() + put.slice(1) : put;

/** Every rule in the order it is applied: `find` for the tool that reports a rule that finds nothing. */
export const RULES: readonly { from: string; find: RegExp | string; put: (found: string) => string }[] = [
  ...PHRASES.map(([from, to]) => ({ from, find: from, put: () => to })),
  ...WORDS.map(([from, to]) => ({ from, find: whole(from, 'giu'), put: (found: string) => cased(found, to) })),
  ...EXACT.map(([from, to]) => ({ from, find: whole(from, 'gu'), put: () => to })),
];

export function toLatinAmerican(line: string): string {
  for (const r of RULES) line = typeof r.find === 'string' ? line.split(r.find).join(r.put(r.find)) : line.replace(r.find, r.put);
  return line;
}
