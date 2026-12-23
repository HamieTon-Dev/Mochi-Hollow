// Adventures: visitors walk in on the roads and ask for help with their village. Rules by the owner (2026-12-20): a new visitor 3 to 14 minutes after
// the last one left, gone after 4 minutes (longer roads on the wide maps, owner 2026-12-21; it was 3), 200 visitors with names, thousands of village names, the player chooses one Mochi to go, joystick, awards screen.
// Rewards are PROVISIONAL. Visitor order and the two word lists are saved as numbers: never reorder or remove, only append.
import { tr } from '../core/i18n.ts';
import list from './visitors.json' with { type: 'json' };

export type Visitor = { name: string; /** Mochi art (data/species.ts) */ art: string };
export const VISITORS = list as Visitor[];
export const ADV = {
  /** Seconds between two visits, and how long a visitor waits. */
  gap: [180, 840], stay: 240,
  /** Visits start once this many Mochi live anywhere. */
  needMochi: 3,
  tasks: 5,
  /** Provisional rewards: minutes of income, fruit and one egg of the biome (rarity odds of the capsules). */
  coinMinutes: 10, minCoins: 300, fruit: 1,
} as const;

const FIRST = `Acorn Amber Apple Apricot Aspen Autumn Barley Berry Birch Bloom Blossom Blue Breeze Briar Bright Butter Button Candle Caramel Cedar Cherry Chestnut Cinder Cinnamon Clear Cloud Clover Cocoa Copper Coral Cotton Cozy Crystal Daisy Dandelion Dawn Dew Dream Dusk Elder Ember Feather Fern Fire Flax Forest Frost Garnet Ginger Glow Golden Green Harvest Hazel Heather Holly Honey Hush Ivy Jasmine Lantern Lark Laurel Lavender Leaf Lemon Lilac Lily Linden Lotus Maple Marble Marigold Meadow Mellow Mint Mist Moon Moss Nectar Nutmeg Oak Olive Opal Orchid Peach Pearl Pebble Pepper Petal Pine Plum Poppy Primrose Pumpkin Quiet Rain Raspberry Reed River Robin Rose Ruby Saffron Sage Silver Sky Snow Song Sparrow Spring Star Stone Sugar Summer Sun Sweet Thistle Thyme Topaz Tulip Vanilla Velvet Violet Walnut Warm Whisper Wild Willow Wind Winter Wisteria Wren`.split(' ');
const LAST = `acre bank barrow bay bell bend berry bough bourne bridge brook burrow cairn cliff corner cove crest croft crossing dale dell den down falls fern field ford garden gate glade glen green grove harbor haven heath hill hollow home keep knoll lake landing lane lea ledge light mead meadow mill moor nest nook orchard pass patch path point pond pool reach rest ridge rise rock row run shade shore side spring stead stone stream thicket top vale view wade wall water way well wharf wick wood worth`.split(' ');
const double = (a: string, b: string) => a.toLowerCase() === b || a.toLowerCase().endsWith(b.slice(0, 3)) && b.length < 4 || a.toLowerCase().slice(-1) === b[0] && a.toLowerCase().slice(-2, -1) === b[0];
/** Every village there can be. */
export const VILLAGES: readonly string[] = FIRST.flatMap(a => LAST.filter(b => !double(a, b)).map(b => a + b));
export const villageName = (n: number): string => `${VILLAGES[n % VILLAGES.length]} Village`;

export type TaskKind = 'gems' | 'bridge' | 'soup' | 'kids' | 'garden' | 'lanterns' | 'parcels' | 'roof' | 'fireflies';
type TaskDef = {
  /** What the list says while things are being gathered; and, where the task ends with a job, that job. */
  find: string; make?: string;
  /** touch: walk over it. near: stand by it for a moment. moving: it flies about. follow: it comes along. */
  how: 'touch' | 'near' | 'moving' | 'follow'; count: [number, number];
  /** The little game of the final job. */ game?: 'hammer' | 'stir'; /** Said by the visitor. */ ask: string;
};
export const TASKS: Record<TaskKind, TaskDef> = {
  gems: { find: tr('Find the lost gems'), how: 'touch', count: [5, 8], ask: tr('Our lucky gems rolled away in the storm!') },
  bridge: { find: tr('Find planks'), make: tr('Fix the bridge'), how: 'touch', count: [4, 5], game: 'hammer', ask: tr('Our bridge broke and half the village is cut off!') },
  soup: { find: tr('Gather soup food'), make: tr('Cook the soup'), how: 'touch', count: [5, 5], game: 'stir', ask: tr('Everyone is hungry and our soup pot is empty!') },
  kids: { find: tr('Find the little ones'), make: tr('Bring them home'), how: 'follow', count: [3, 5], ask: tr('Our little ones played hide and seek and got lost!') },
  garden: { find: tr('Water the flowers'), how: 'near', count: [5, 7], ask: tr('Our flowers are thirsty before the garden party!') },
  lanterns: { find: tr('Light the lanterns'), how: 'near', count: [5, 7], ask: tr('All our lanterns went out last night!') },
  parcels: { find: tr('Deliver the parcels'), how: 'near', count: [4, 6], ask: tr('The mail cart is stuck and the parcels are late!') },
  roof: { find: tr('Find timber'), make: tr('Mend the roof'), how: 'touch', count: [4, 5], game: 'hammer', ask: tr('The wind took a piece of our roof!') },
  fireflies: { find: tr('Catch the fireflies'), how: 'moving', count: [4, 6], ask: tr('The fireflies for our festival flew away!') },
};
