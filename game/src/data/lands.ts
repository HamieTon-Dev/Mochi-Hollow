// The places of Adventure Mode after the Beach: the rest of Paradise Island and five more lands (owner, 2026-12-21: "add as many other areas", decided without asking).
// Everything about a place is written here; scenes/LandScene.ts draws it, game/lands.ts keeps the rules. PROVISIONAL numbers.
// Saved: ids of places, lands and people, and steps as numbers. Never reorder or remove a step; append only.
import type { Spot } from './isle.ts';

export type LandId = 'isle' | 'forest' | 'frost' | 'candy' | 'sky' | 'deep';
export type GameId = 'serve' | 'dive' | 'echo' | 'pipes' | 'glow' | 'sled' | 'pairs' | 'catch' | 'pop' | 'mail' | 'garden' | 'drum';
export type LandDef = { id: LandId; name: string; /** Hearts that open it on the Adventure map. */ hearts: number; egg: string; /** The four Mochi that hatch only from its egg, in this order. */ mochi: string[]; /** The biome its eggs are taken home to (owner, 2026-12-21): they hatch only there, and wait in the bag until that biome is open. */ home: string; map: Spot };
/** Places of the lands on the Adventure map, and the Hearts that open them. */
export const LANDS: LandDef[] = [
  { id: 'isle', name: 'Paradise Island', hearts: 0, egg: 'Seashell Egg', mochi: ['cocopup', 'pinehog', 'tidemingo', 'pearlwyrm'], home: 'sprout_meadow', map: { x: 1040, y: 1500 } },
  { id: 'forest', name: 'Mystical Forest', hearts: 20, egg: 'Moonleaf Egg', mochi: ['mosskit', 'glowcap', 'spiritowl', 'moonstag'], home: 'honey_orchard', map: { x: 2400, y: 1400 } },
  { id: 'frost', name: 'Snowglobe Valley', hearts: 45, egg: 'Frosted Egg', mochi: ['icewal', 'domebun', 'diamondpard', 'aurorawoof'], home: 'starlight_grotto', map: { x: 1560, y: 520 } },
  { id: 'candy', name: 'Sugarplum Fair', hearts: 65, egg: 'Sugar Swirl Egg', mochi: ['macamouse', 'gumfrog', 'licorikit', 'lollicorn'], home: 'petal_creek', map: { x: 1800, y: 2480 } },
  { id: 'sky', name: 'Cloudsong Heights', hearts: 90, egg: 'Skylark Egg', mochi: ['cloudbun', 'thunderpup', 'dawnix', 'constellabear'], home: 'tide_lagoon', map: { x: 2960, y: 560 } },
  { id: 'deep', name: 'Coral Deep', hearts: 115, egg: 'Deep Pearl Egg', mochi: ['coralcrab', 'glimmerjelly', 'lanternfin', 'treasurewyrm'], home: 'starlight_grotto', map: { x: 3080, y: 2380 } },
];
/** Rarity of the four Mochi of every land: Legendary, Glitched, Forged, Voltaic. */
export const LAND_TIERS = [4, 5, 6, 7];

export const LAND = {
  /** Coins of a finished chapter, a daily wish and a new game level, in minutes of income. */ chapterMinutes: 10, askMinutes: 3, levelMinutes: 2,
  /** Hearts of a chapter, a wish and a new game level. */ chapterHearts: 5, askHearts: 1, levelHearts: 1,
  /** Friendship points of a chapter and a wish. */ chapterPoints: 10, askPoints: 5,
  /** Levels every little game has. */ levels: 10,
  /** Daily wishes in a land that earn its last egg. */ wishes: 20,
  /** Others who live in a place (Area.sides): coins in minutes of income, Hearts and friendship of their little story, friendship of every game played with them. PROVISIONAL. */ sideMinutes: 5, sideHearts: 3, sidePoints: 10, sidePlayPoints: 5,
  /** Helping again once every story of the land is told (owner, 2026-12-21: the "!" turns blue and the errands can be done again for prizes and maybe eggs). PROVISIONAL, the owner has not set it: coins in minutes of income and friendship of an errand done again (no Hearts: they open the lands);
   * the chance that an egg of the land comes with it, how many such eggs a day, and how often each of the land's four Mochi is inside, the rarest last. The first can always come, the other three once their own egg was earned. */
  againMinutes: 4, againPoints: 2, againEgg: 0.08, againEggsPerDay: 1, againKinds: [70, 20, 8, 2],
  /** Eggs warmed for Palm Village: seconds an egg takes, the most neighbors, eggs that lie about at once. */ nestMin: 3, nestMax: 7, neighbors: 24, eggs: 4,
} as const;

export type Person = { id: string; name: string; at: Spot; hello: string[]; /** Colour behind the face. */ tone: number; gift: string; giftSay: string };
export type Big = { key: string; x: number; y: number; s: number; /** Half the width that is solid; 0 = walk through. */ r: number; /** Light at night. */ lamp?: number; /** Appears when this many steps are done. */ from?: number };
export type StepKind = 'talk' | 'find' | 'tend' | 'play' | 'mend' | 'nest';
export type LandStep = { ch: number; do: StepKind; list: string; who?: number; say?: string; yes?: string; more?: string; n?: number; item?: string; /** Stays there for good afterwards. */ leaves?: string; label?: string; ends?: boolean; fruit?: number };
/** Somebody else who lives in a place (owner, 2026-12-21: "at least 3 more NPCs per adventure area that offer quests and minigames"): a short story of their own and a little game that is played with them, begun by talking to them.
 * Not part of the story of the place, of its wishes or of the goals of the land's eggs. Saved by the id of the person and steps as numbers: append only. */
export type Side = { person: Person; game: GameId; gameName: string; gameLabel: string; steps: LandStep[] };
export type Wish = { who: number; do: 'find' | 'play'; item?: string; n: number; list: string; say: string; thanks: string };
export type Area = {
  id: string; land: LandId; name: string; /** Hearts that open it, inside Paradise Island. */ hearts?: number; w: number; h: number; start: Spot; sign: Spot;
  /** Ground: base, light patches, paths. */ ground: [string, string, string]; sky?: 'snow' | 'spores' | 'bubbles' | 'stars' | 'petals' | 'steam';
  /** Water, sugar milk, open sky: x, y, half width, half height, colour. */ pools: [number, number, number, number, string][];
  bigs: Big[]; /** Trees round the edge, plants everywhere: key, size. */ trees: [string, number][]; plants: [string, number][]; folk: string[];
  people: Person[]; sides?: Side[]; game: GameId; gameName: string; gameAt: Spot; gameLabel: string; steps: LandStep[]; wishes: Wish[]; nest?: Spot;
};
const T = (ch: number, who: number, list: string, say: string, yes: string, x: Partial<LandStep> = {}): LandStep => ({ ch, do: 'talk', who, list, say, yes, ...x });
const END = (ch: number, who: number, list: string, say: string, yes: string, x: Partial<LandStep> = {}): LandStep => T(ch, who, list, say, yes, { ends: true, ...x });
const F = (ch: number, list: string, item: string, n: number): LandStep => ({ ch, do: 'find', list, item, n });
const H = (ch: number, list: string, item: string, n: number, leaves: string): LandStep => ({ ch, do: 'tend', list, item, n, leaves });
const G = (ch: number, list: string, n: number): LandStep => ({ ch, do: 'play', list, n });
/** A game step of somebody's own story: what they say before it begins. */
const GS = (list: string, say: string): LandStep => ({ ch: 1, do: 'play', list, n: 1, say });
const W = (who: number, item: string, n: number, list: string, say: string, thanks: string): Wish => ({ who, do: 'find', item, n, list, say, thanks });
const P = (who: number, n: number, list: string, say: string, thanks: string): Wish => ({ who, do: 'play', n, list, say, thanks });
const PALM = 'mh_prop_coastal_palm', SHELLS = 'mh_prop_coral_shell_cluster', STONES = 'mh_prop_pebble_cluster', SUCC = 'mh_b2_prop_mint_succulents', LAMP = 'mh_b2_prop_firefly_lantern', TULIP = 'mh_prop_tulip_cluster', LOG = 'mh_prop_mossy_log', WILLOW = 'mh_prop_willow_tree', DAISY = 'mh_prop_daisy_cluster';

export const AREAS: Area[] = [
  { id: 'village', land: 'isle', name: 'Palm Village', hearts: 10, w: 2400, h: 2100, start: { x: 1200, y: 1760 }, sign: { x: 1200, y: 1960 }, ground: ['#dfe7a0', '#f3dda6', '#efd3a0'],
    pools: [[330, 1500, 210, 120, '#7fd6d8']], sky: 'petals', nest: { x: 1780, y: 1330 },
    bigs: [{ key: 'cart', x: 640, y: 1010, s: 1.45, r: 150, lamp: 260 }, { key: 'hut', x: 1200, y: 640, s: 1.6, r: 135, lamp: 260 }, { key: 'hut', x: 1850, y: 760, s: 1.45, r: 125, lamp: 240 }, { key: 'nest', x: 1780, y: 1230, s: 1.5, r: 80 }, { key: 'hut', x: 700, y: 1560, s: 1.4, r: 120, lamp: 240, from: 12 }, { key: 'hut', x: 2060, y: 1640, s: 1.4, r: 120, lamp: 240, from: 12 }],
    trees: [[PALM, 1.45], ['jungletree', 1.2]], plants: [[SUCC, 0.5], [SHELLS, 0.42], [TULIP, 0.5]], folk: ['capybay', 'boilercrab', 'cherry_pufflet'],
    people: [
      { id: 'mango', name: 'Chef Mango', at: { x: 960, y: 1120 }, tone: 0xffe0a0, hello: ['Smell that? Lunch!', 'A pinch of sunshine goes into every pot.', 'No one leaves my cart hungry.', 'I dreamt of a noodle as long as the beach.'], gift: 'Golden Ladle', giftSay: 'Best friends share recipes. Take my Golden Ladle: guests at the cart wait for you much more patiently.' },
      { id: 'pearl', name: 'Nana Pearl', at: { x: 1540, y: 1400 }, tone: 0xe6d8ff, hello: ['Every little one gets a lullaby.', 'Warm hands, warm eggs.', 'The village is singing today.', 'Sit down a while, dear.'], gift: 'Lullaby Shell', giftSay: 'You are family now. This Lullaby Shell sings softly: eggs in our nest hatch as fast as they can.' }],
    sides: [
      { person: { id: 'pelly', name: 'Postmaster Pelly', at: { x: 1480, y: 560 }, tone: 0xcfe6ff, hello: ['Mail call! Well, soon.', 'A letter is a hug you can fold.', 'My pouch holds forty letters and one sandwich.', 'Neither rain nor wave stops the mail. A nap does, sometimes.'], gift: 'Shell Whistle', giftSay: 'Best friends write to each other! Take my Shell Whistle: at the mail table the letters drift down much more slowly.' },
        game: 'mail', gameName: "Pelly's mail table", gameLabel: 'Sort the mail', steps: [
          T(1, 0, 'Talk to Postmaster Pelly', 'Oh dear, oh dear! A gust of wind opened my satchel, and the letters flew all over the village. Could you gather five? Everyone is waiting for good news!', 'I will find them!', { more: 'When the families moved away, the letters stopped. Now the village wakes up, and everybody writes again: grandmas, cousins, pen pals from the other side of the sea!' }),
          F(1, 'Gather the letters', 'it_letter', 5), GS('Sort the mail', 'All five, and not one wet corner! Now they have to go into the right boxes. Every letter wears a sign, and so does every box. Shall we?'),
          END(1, 0, 'Tell Postmaster Pelly', 'Every letter in the right box! You have a gift for this. Come and sort the mail with me whenever you like, there is always more.', 'Happy to help!')] },
      { person: { id: 'papaya', name: 'Auntie Papaya', at: { x: 560, y: 520 }, tone: 0xd9f0b0, hello: ['No hurry. Flowers never hurry.', 'I talked to a seed for a week. It listened.', 'Slow hands grow the sweetest fruit.', 'Sit in the shade with me. Mmm.'], gift: 'Morning Dew Can', giftSay: 'Best friends grow together. Take my Morning Dew Can: in the garden it swings nice and slow, just like me.' },
        game: 'garden', gameName: "Auntie Papaya's garden", gameLabel: 'Water the garden', steps: [
          T(1, 0, 'Talk to Auntie Papaya', 'Hello… sweet… pea. The storm washed my flower beds bare. I planted new seedlings all around the village, but I am a little slow with the watering can. Would you water six of them?', 'Of course!', { more: 'A village without flowers is like soup without salt, says Chef Mango. I say it is like a nap without a pillow. Both are true.' }),
          H(1, 'Water the seedlings', DAISY, 6, DAISY), GS('Water the garden', 'Mmm. They are drinking. My pots at home are thirsty too, and the can swings a little… on its own. Pour when it hangs over a pot. Shall we?'),
          END(1, 0, 'Tell Auntie Papaya', 'Look at them stretch! Six little flower beds, and they bloom here for good. My garden always needs a kind hand. Come by whenever you like.', 'They are lovely!')] },
      { person: { id: 'kiwi', name: 'Drummer Kiwi', at: { x: 2160, y: 880 }, tone: 0xffcfdc, hello: ['Tok-a-tok! Hear that?', 'Even the waves keep time here.', 'My tail taps when I sleep.', 'Every heart is a little drum.'], gift: 'Lucky Drumsticks', giftSay: 'Best friends keep the same beat! Take my Lucky Drumsticks: with them a beat counts even when you tap a little early or late.' },
        game: 'drum', gameName: "Kiwi's drum circle", gameLabel: 'Play the drums', steps: [
          T(1, 0, 'Talk to Drummer Kiwi', 'Hey hey! Kiwi is the name, rhythm is the game. I want to build drums for the whole village, and the best drums are made of coconuts. Bring me five, and we jam!', "Let's go!", { more: 'In the old days there was music every evening. When the drums fell silent, the fireflies stopped dancing. Tok-a-tok, we bring it back!' }),
          F(1, 'Gather coconuts', 'it_coconut', 5), GS('Drum with Kiwi', 'Five coconuts, five drums! Notes come down to the two drums. Tap a drum when a note reaches its ring. Miss one? It comes round again. Ready?'),
          END(1, 0, 'Tell Drummer Kiwi', 'Did you feel that? The whole village was tapping its feet! The drums stay right here. Come and jam with me any time.', 'Tok-a-tok!')] }],
    game: 'serve', gameName: "Chef Mango's food cart", gameAt: { x: 640, y: 1090 }, gameLabel: 'Cook at the cart',
    steps: [
      T(1, 0, 'Talk to Chef Mango', 'You came just in time! My cart is ready, but the mangoes rolled away down the hill. Could you gather five? Then we open for lunch!', 'Leave it to me!', { more: 'Everyone in Palm Village eats together. But since the storm nobody cooked, and the tables stay empty. A good smell brings a village back, you will see.' }),
      F(1, 'Gather mangoes', 'it_mango', 5), G(1, 'Serve lunch at the cart', 1),
      END(1, 0, 'Tell Chef Mango', 'Did you see their faces? Bowls licked clean! The cart is open again, every single day, and you may cook here whenever you like.', 'Yum!'),
      T(2, 1, 'Meet Nana Pearl', 'Hello, dear. So quiet here… Do you see the eggs in the grass? They got cold and lonely. Bring them to my nest, and we will warm them. The little ones stay here and live with us.', 'I will find them!', { more: 'Once there was laughing behind every palm. The families moved away with the big waves. But where there are eggs, there is hope. They hatch quickly in our warm sun.' }),
      { ch: 2, do: 'nest', list: 'Hatch neighbors in the nest', n: 4 },
      END(2, 1, 'Tell Nana Pearl', 'Four new neighbors! Listen to them giggle. There will always be more eggs, dear, come and warm them whenever you like.', 'What a sweet sound!'),
      T(3, 0, 'Plan the feast', 'The village is waking up! That calls for a feast. We need lanterns, and flowers for the tables. Nana Pearl knows where everything belongs.', 'A feast!', { more: 'In the old days the whole island came: Captain Coco with his fish, even grandpa Basalt from the volcano. If it smells good enough, they will come again.' }),
      F(3, 'Pick hibiscus flowers', 'it_hibiscus', 5), H(3, 'Light the lanterns', LAMP, 6, LAMP), G(3, 'Cook for the feast', 2), { ch: 3, do: 'nest', list: 'Hatch neighbors in the nest', n: 8 },
      END(3, 1, 'Begin the feast', 'Look at that! Lanterns, laughter, and two new houses going up. You brought our village back, dear. The path to the Lagoon is yours to walk.', 'To Palm Village!', { fruit: 1 })],
    wishes: [W(0, 'it_mango', 5, 'Gather mangoes', 'Mango pudding is on the menu, and I am out of mangoes! Five would do it.', 'Sweet and ripe! Pudding for everyone.'), W(1, 'it_hibiscus', 5, 'Pick hibiscus flowers', 'I am weaving flower crowns for the little ones. Would you pick five flowers?', 'Oh, they will look so pretty.'), P(0, 1, 'Serve lunch at the cart', 'So many guests today, and I only have two paws. Would you take over the cart once?', 'Not one empty tummy! Thank you.')] },

  { id: 'lagoon', land: 'isle', name: 'Lagoon', hearts: 25, w: 2400, h: 2100, start: { x: 1200, y: 1780 }, sign: { x: 1200, y: 1960 }, ground: ['#f2dfae', '#fbeecb', '#e6cc94'], sky: 'petals',
    pools: [[1200, 830, 720, 360, '#5fd0d6'], [300, 1560, 180, 100, '#7fdcd8']],
    bigs: [{ key: 'shellhouse', x: 470, y: 620, s: 1.55, r: 145, lamp: 260 }, { key: 'clam', x: 1980, y: 1240, s: 1.5, r: 80 }, { key: 'clam', x: 720, y: 1480, s: 1.1, r: 60, from: 8 }, { key: 'boat', x: 1330, y: 800, s: 1.5, r: 0, from: 12 }, { key: 'boat', x: 960, y: 720, s: 1.2, r: 0, from: 12 }],
    trees: [[PALM, 1.45], [PALM, 1.25]], plants: [[SHELLS, 0.5], [STONES, 0.5], [SUCC, 0.45], ['coral', 0.8]], folk: ['beaniewhale', 'capybay', 'cherry_pufflet'],
    people: [
      { id: 'finn', name: 'Finn', at: { x: 1420, y: 1330 }, tone: 0xbfeeea, hello: ['Race you to the reef!', 'I can hold my breath for one whole song.', 'The water is perfect. It always is.', 'A crab borrowed my goggles. He looked great.'], gift: 'Spare Goggles', giftSay: 'Take my spare goggles, buddy. With them you can stay under water much longer.' },
      { id: 'shelly', name: 'Old Shelly', at: { x: 760, y: 1240 }, tone: 0xc8ecc0, hello: ['Slowly, slowly. The pearls will wait.', 'I am two hundred and six. Or seven.', 'This lagoon has a heartbeat. Listen.', 'My shell used to be bigger. Or I was smaller.'], gift: 'Tide Compass', giftSay: 'In two hundred years I had few friends like you. This compass always points to something kind.' }],
    game: 'dive', gameName: 'Pearl diving', gameAt: { x: 1200, y: 1250 }, gameLabel: 'Dive for pearls',
    steps: [
      T(1, 0, 'Talk to Finn', 'Hey, a new diver! The lagoon is full of pearls, but my air bubbles got out of the net. Catch five of them for me and we go down together!', 'Bubbles, here I come!', { more: 'Shelly says the Great Clam sleeps on the bottom. When she sings, the whole lagoon glows. I never heard it. Nobody did, for a hundred years.' }),
      F(1, 'Catch air bubbles', 'it_bubble', 5), G(1, 'Dive for pearls', 1),
      END(1, 0, 'Show Finn', 'First dive and a whole handful! You are half fish. Dive here whenever you want: the pearls grow back.', 'Again, again!'),
      T(2, 1, 'Ask Old Shelly about the clam', 'The Great Clam, hm? She closed her shell when the starfish lost their way. Bring them home, little one. They should lie by the water, not in the hot sand.', 'Poor starfish!', { more: 'When I was small, the clam sang every full moon and the starfish danced. Then came the big storm. She has been sad since. A sad clam is a closed clam.' }),
      F(2, 'Bring the starfish home', 'it_starfish', 6), H(2, 'Polish the old shells', 'it_spiral', 4, SHELLS),
      END(2, 1, 'Tell Old Shelly', 'Did you hear that? A hum, deep down. She is waking up! And look, a little clam came to see who is so kind.', 'I heard it!'),
      T(3, 0, 'Plan the lagoon parade', 'The clam is humming! If she sees a parade of boats, she will sing for sure. We need shell coins for the boat makers, and pearls for the sails. Ready?', 'Ready!', { more: 'Captain Coco lends us two boats! He says boats are happiest when they are not going anywhere important.' }),
      F(3, 'Find shell coins', 'it_shellcoin', 6), G(3, 'Dive for sail pearls', 2), H(3, 'Set up the parade lanterns', LAMP, 5, LAMP),
      END(3, 1, 'Listen to the Great Clam', 'Shh… there. That is her song. A hundred years I waited. Thank you, little one. The Jungle path is dry now: go and see what else is waiting.', 'So beautiful…', { fruit: 1 })],
    wishes: [W(1, 'it_starfish', 5, 'Bring starfish home', 'Five little starfish went for a walk and forgot the way back. Would you carry them?', 'All home. They wave, very slowly.'), P(0, 1, 'Dive for pearls', 'I bet you cannot finish a dive today. Just kidding, I know you can!', 'Splash-tastic!'), W(0, 'it_bubble', 5, 'Catch air bubbles', 'My bubbles got away again. Catch me five?', 'Pop! Oh. Well, four is plenty.')] },

  { id: 'jungle', land: 'isle', name: 'Jungle', hearts: 45, w: 2400, h: 2200, start: { x: 1200, y: 1860 }, sign: { x: 1200, y: 2050 }, ground: ['#8fc477', '#a9d68a', '#d8c792'], sky: 'spores',
    pools: [[1880, 1500, 230, 130, '#6fcfc8']],
    bigs: [{ key: 'temple', x: 1200, y: 640, s: 1.8, r: 170, lamp: 260 }, { key: 'stone', x: 860, y: 1010, s: 1.1, r: 62, lamp: 150 }, { key: 'stone', x: 1040, y: 1080, s: 0.9, r: 52, lamp: 130 }, { key: 'stone', x: 1360, y: 1080, s: 0.9, r: 52, lamp: 130 }, { key: 'stone', x: 1540, y: 1010, s: 1.1, r: 62, lamp: 150 }, { key: 'jungletree', x: 420, y: 900, s: 1.5, r: 110 }, { key: 'jungletree', x: 2010, y: 950, s: 1.5, r: 110 }],
    trees: [['jungletree', 1.3], ['jungletree', 1.1], [PALM, 1.4]], plants: [['shroom', 0.75], [SUCC, 0.5], [LOG, 0.45], [TULIP, 0.5]], folk: ['capybay', 'cherry_pufflet', 'boilercrab'],
    people: [
      { id: 'luma', name: 'Luma', at: { x: 1330, y: 1320 }, tone: 0xe8dcff, hello: ['My tail glows when I am happy. It is always on.', 'Shh, the leaves are whispering.', 'I know every star, and most of the snails.', 'Night in the jungle is not dark. It is dark blue.'], gift: 'Glow Drop', giftSay: 'A drop of my light, for you. The music stones shine a little longer when you carry it.' },
      { id: 'toto', name: 'Toto', at: { x: 700, y: 1420 }, tone: 0xffd9c0, hello: ['Drum first, think later!', 'I am not loud. The jungle is quiet.', 'Boom, chicka, boom!', 'I once played a coconut for three days.'], gift: 'Tiny Drum', giftSay: 'You have rhythm, my friend! Here, my first drum. It is tiny. So was I.' }],
    game: 'echo', gameName: 'The music stones', gameAt: { x: 1200, y: 1140 }, gameLabel: 'Play the stones',
    steps: [
      T(1, 0, 'Talk to Luma', 'Oh, a visitor! Do you see the smiling stones? They used to sing. Their notes blew away in the wind. Will you catch five notes with me?', 'Let us catch them!', { more: 'The stones sing one after the other, and you sing it back. That is how the jungle says hello. It has not said hello to anybody for so long.' }),
      F(1, 'Catch lost notes', 'it_note', 5), G(1, 'Play the music stones', 1),
      END(1, 0, 'Tell Luma', 'They sang! They really sang! My tail is glowing so much I can read by it. Come and play whenever you like.', 'Hello, jungle!'),
      T(2, 1, 'Join Toto\'s band', 'Stones, pah! A song needs DRUMS! Mine rolled all over the jungle. Bring me four and my band is back. Then we wake up the temple flowers!', 'Boom!', { more: 'We were nine in the band. Then came the rain, for forty days, and everybody went home to dry their feathers. A good beat will bring them back.' }),
      F(2, 'Find the drums', 'it_drum', 4), H(2, 'Wake the sleeping flowers', 'it_hibiscus', 6, TULIP),
      END(2, 1, 'Drum with Toto', 'BOOM! Did you feel that? The whole jungle jumped! Look, the flowers opened. They like it loud.', 'Boom, chicka, boom!'),
      T(3, 0, 'Follow the lantern path', 'The temple door only opens at the end of the lantern path. The jars are here somewhere, but their lights are lost. Light the path with me!', 'I will light it!', { more: 'Behind the door sleeps the oldest song of the island. My grandmother hummed the beginning. I have always wondered how it ends.' }),
      F(3, 'Find firefly jars', 'it_jar', 5), H(3, 'Light the lantern path', LAMP, 7, LAMP), G(3, 'Play the old song', 2),
      END(3, 0, 'Listen at the temple', 'So that is how it ends: with everybody singing. Thank you. The warm wind comes from the Volcano. Don\'t worry, it is a very friendly one.', 'La la la!', { fruit: 1 })],
    wishes: [W(0, 'it_jar', 4, 'Find firefly jars', 'I am making a night light for a snail who is afraid of the dark. Four jars, please?', 'He will sleep so well tonight.'), W(1, 'it_drum', 3, 'Find drums', 'The drums rolled off AGAIN. Three of them. Go go go!', 'Boom! Thank you!'), P(0, 1, 'Play the music stones', 'The stones have a new tune today. Will you learn it?', 'They will hum it all night.')] },

  { id: 'volcano', land: 'isle', name: 'Volcano Hot Spring', hearts: 70, w: 2400, h: 2200, start: { x: 1200, y: 1860 }, sign: { x: 1200, y: 2050 }, ground: ['#c9a58c', '#dcbca0', '#ead2b4'], sky: 'steam',
    pools: [[640, 1330, 260, 140, '#74d8d2'], [1800, 1420, 290, 150, '#74d8d2'], [1250, 980, 200, 100, '#8fe4da']],
    bigs: [{ key: 'volcano', x: 1200, y: 640, s: 2.3, r: 230, lamp: 420 }, { key: 'bathhouse', x: 1960, y: 960, s: 1.6, r: 150, lamp: 280 }, { key: 'spring', x: 420, y: 960, s: 1.6, r: 95 }, { key: 'spring', x: 1010, y: 1640, s: 1.3, r: 78, from: 8 }, { key: 'spring', x: 1470, y: 1690, s: 1.3, r: 78, from: 12 }],
    trees: [['jungletree', 1.2], [PALM, 1.4]], plants: [[STONES, 0.6], [SUCC, 0.5], [LOG, 0.42], [TULIP, 0.45]], folk: ['capybay', 'boilercrab', 'beaniewhale'],
    people: [
      { id: 'basalt', name: 'Grandpa Basalt', at: { x: 1560, y: 1180 }, tone: 0xffdcc0, hello: ['Aaah. Just five more minutes.', 'A towel on the head, a smile below it.', 'The volcano snores. That is all it does.', 'Old bones love warm water.'], gift: 'Warm Pebble', giftSay: 'This pebble was in my bath for ninety years. It never gets cold. Like a good friendship.' },
      { id: 'ember', name: 'Ember', at: { x: 860, y: 1130 }, tone: 0xffe2b0, hello: ['I am not hot, I am cozy!', 'I toasted a marshmallow by hugging it.', 'Grandpa says I am a spark plug. What is a plug?', 'Tag! You are warm now.'], gift: 'Forever Spark', giftSay: 'My very best spark! It does not burn, it just makes you feel brave.' }],
    game: 'pipes', gameName: 'Warm water ways', gameAt: { x: 420, y: 1060 }, gameLabel: 'Turn the pipes',
    steps: [
      T(1, 0, 'Talk to Grandpa Basalt', 'Brrr. Oh, hello. My springs went cold! The bamboo pipes fell apart. Bring me five pieces, and help the water find its way again.', 'Right away!', { more: 'Everyone on the island used to come here in the evening. We sat in the warm water and said nothing at all. It was the best talk I ever had.' }),
      F(1, 'Collect bamboo pipes', 'it_bamboo', 5), G(1, 'Lead the warm water', 1),
      END(1, 0, 'Tell Grandpa Basalt', 'Aaaah. Warm! Warm all the way to my toes. Every pipe you turn makes another little one happy.', 'Splash!'),
      T(2, 1, 'Talk to Ember', 'Psst! The volcano has a cold! That is why it snores. I need its lost ember stones to warm its tummy. But I am too small to carry them.', 'I will carry them!', { more: 'It is a really nice volcano. It has never been angry, not once. Sometimes it burps a pink cloud and says sorry.' }),
      F(2, 'Carry ember stones', 'it_ember', 6), H(2, 'Warm up the stones', 'it_ember', 4, 'spring'),
      END(2, 1, 'Tell Ember', 'It stopped sneezing! And look: a new little spring, just for us. You are the warmest friend ever.', 'Get well, volcano!'),
      T(3, 0, 'Prepare the island evening', 'Now, let us invite everybody. Captain Coco, Chef Mango, Nana Pearl, all of them! We need fresh towels, warm lights and warm water.', 'Everybody!', { more: 'You walked across our whole island, one kindness at a time. I have watched the smoke of my volcano carry the news. Everybody knows your name.' }),
      F(3, 'Collect fresh towels', 'it_towel', 6), H(3, 'Light the evening lanterns', LAMP, 6, LAMP), G(3, 'Fill the big spring', 2),
      END(3, 0, 'Open the hot spring', 'There they come, all of them! And nobody says a word. Best talk we ever had. The island wants to thank you: this Seashell Egg washed up at my feet this morning. It has been waiting for you.', 'Thank you, Paradise Island!', { fruit: 2 })],
    wishes: [W(0, 'it_towel', 4, 'Collect fresh towels', 'Four guests, no towels. A dripping turtle is a sad turtle.', 'Fluffy! You are a treasure.'), W(1, 'it_ember', 5, 'Carry ember stones', 'The volcano wants a bedtime snack. Five ember stones, please!', 'It burped! That means thank you.'), P(0, 1, 'Lead the warm water', 'One of the baths went cold again. Would you turn the pipes?', 'Aaah. Just right.')] },

  { id: 'forest', land: 'forest', name: 'Mystical Forest', w: 2600, h: 2300, start: { x: 1300, y: 1960 }, sign: { x: 1300, y: 2150 }, ground: ['#7ea88f', '#8fbba0', '#b7a6cf'], sky: 'spores',
    pools: [[1960, 1560, 260, 140, '#6fb4d8'], [470, 1690, 170, 90, '#6fb4d8']],
    bigs: [{ key: 'treehouse', x: 1300, y: 760, s: 2.5, r: 170, lamp: 420 }, { key: 'shroom', x: 760, y: 1000, s: 1.7, r: 60, lamp: 200 }, { key: 'shroom', x: 1880, y: 980, s: 1.8, r: 62, lamp: 200 }, { key: 'shroom', x: 420, y: 1300, s: 1.5, r: 54, lamp: 180 }, { key: 'shroom', x: 2240, y: 1290, s: 1.5, r: 54, lamp: 180 }, { key: 'treehouse', x: 520, y: 700, s: 1.5, r: 105, lamp: 300, from: 12 }, { key: 'treehouse', x: 2130, y: 680, s: 1.5, r: 105, lamp: 300, from: 12 }],
    trees: [[WILLOW, 1.15], [WILLOW, 1]], plants: [['shroom', 0.7], [LOG, 0.5], [DAISY, 0.5], [TULIP, 0.5]], folk: ['mosskit', 'spiritowl', 'glowcap'],
    people: [
      { id: 'hootle', name: 'Professor Hootle', at: { x: 1580, y: 1190 }, tone: 0xd8e8c8, hello: ['Hoo! I mean: good evening.', 'I have read every book twice, and once upside down.', 'Knowledge is a warm scarf.', 'The trees know the end of every story. They won\'t tell.'], gift: 'Leaf Bookmark', giftSay: 'For my favorite student: a bookmark that always knows where you stopped. The fireflies like it, too.' },
      { id: 'willow', name: 'Willow', at: { x: 940, y: 1330 }, tone: 0xffe4c4, hello: ['Follow my lantern. Or your nose.', 'The moss is softest over there.', 'I am not lost. I am exploring very slowly.', 'The fireflies sang your name.'], gift: 'Little Lantern', giftSay: 'I am not afraid of the dark any more, because of you. My little lantern is yours.' }],
    game: 'glow', gameName: 'Firefly dance', gameAt: { x: 760, y: 1090 }, gameLabel: 'Call the fireflies',
    steps: [
      T(1, 1, 'Talk to Willow', 'Oh! The purple clouds let you through! Please help: the fireflies stopped dancing, and without them the forest forgets the way. They love glowing mushrooms. Could you find five little ones?', 'I will help!', { more: 'This forest was asleep under the clouds for so long. I kept one lantern lit, so somebody would find us one day. And now you are here!' }),
      F(1, 'Find little mushrooms', 'it_shroomlet', 5), G(1, 'Call the fireflies', 1),
      END(1, 1, 'Tell Willow', 'They are dancing! Look, there is the path, and the pond, and… oh, I had forgotten how beautiful it is.', 'Dance, dance!'),
      T(2, 0, 'Visit Professor Hootle', 'Hoo-hoo! A reader! The wind blew the pages of the Forest Book all over. Without them nobody remembers the old names. Six books, if you please. Mind the snails.', 'I love books!', { more: 'Every tree here has a name and a favorite joke. It is all in the Forest Book. When a name is forgotten, the tree falls asleep. We lost quite a few that way.' }),
      F(2, 'Collect the lost books', 'it_book', 6), H(2, 'Wake the sleeping mushrooms', 'it_shroomlet', 6, 'shroom'),
      END(2, 0, 'Return the books', 'Marvellous! Old Rootbert, Mossy Meg, Tiny Tim, who is forty meters tall… They are all awake again, and quite chatty.', 'Hello, Tiny Tim!'),
      T(3, 0, 'Plan the Moonleaf Night', 'Once a year, when all lanterns burn, the Moonleaf falls. Whoever catches it is a friend of the forest for ever. We have not had a Moonleaf Night in ages. Shall we?', 'Yes, let us!', { more: 'Willow has kept her lantern for this very night. She would never say so. She only blushes and looks at her hooves.' }),
      F(3, 'Fill the firefly jars', 'it_jar', 6), H(3, 'Hang up the lanterns', LAMP, 8, LAMP), G(3, 'Dance with the fireflies', 2),
      END(3, 1, 'Catch the Moonleaf', 'It landed on your head! Of all the heads in the forest! That makes you one of us. The forest asks you to take care of this egg.', 'I promise!', { fruit: 2 })],
    wishes: [W(1, 'it_shroomlet', 5, 'Find little mushrooms', 'The fireflies are having a birthday. All of them, today! Five mushrooms for the cake?', 'Happy birthday, everybody!'), W(0, 'it_book', 4, 'Collect lost books', 'Hoo, somebody opened a window in the library. Four books flew away.', 'Splendid. Back on the shelf with them.'), P(1, 1, 'Call the fireflies', 'Can we dance once more? Please?', 'That was the best dance yet.')] },

  { id: 'frost', land: 'frost', name: 'Snowglobe Valley', w: 2600, h: 2300, start: { x: 1300, y: 1960 }, sign: { x: 1300, y: 2150 }, ground: ['#dbe9f6', '#f2f8ff', '#c3d6ea'], sky: 'snow',
    pools: [[1840, 1590, 290, 150, '#a8dcf4'], [420, 1000, 180, 95, '#a8dcf4']],
    bigs: [{ key: 'igloo', x: 1300, y: 720, s: 1.9, r: 185, lamp: 320 }, { key: 'igloo', x: 560, y: 1580, s: 1.3, r: 125, lamp: 240, from: 8 }, { key: 'sled', x: 2060, y: 930, s: 1.4, r: 70 }, { key: 'pine', x: 880, y: 920, s: 2, r: 46, lamp: 200 }, { key: 'pine', x: 1720, y: 900, s: 2, r: 46, lamp: 200 }, { key: 'pine', x: 1300, y: 1440, s: 3, r: 62, lamp: 340, from: 12 }],
    trees: [['pine', 1.9], ['pine', 1.6]], plants: [['pine', 0.8], [STONES, 0.5]], folk: ['icewal', 'domebun', 'diamondpard'],
    people: [
      { id: 'pip', name: 'Pip', at: { x: 1760, y: 1200 }, tone: 0xd4ecff, hello: ['Whee! Did you see me? I was so fast!', 'My scarf is longer than I am.', 'I caught a snowflake. It is my pet now. Oh.', 'Belly slides are the best slides.'], gift: 'Racing Scarf', giftSay: 'A racing scarf for my best racing friend! The sled steers much easier when you wear it.' },
      { id: 'nonna', name: 'Nonna Flake', at: { x: 940, y: 1230 }, tone: 0xe8dcf8, hello: ['Cocoa? Of course you want cocoa.', 'Did you put your scarf on?', 'Snow is only rain that took its time.', 'One marshmallow is never enough.'], gift: 'Cocoa Mug', giftSay: 'Every grandchild has a mug on my shelf. This one has your name on it, dear.' }],
    game: 'sled', gameName: 'Sled run', gameAt: { x: 2060, y: 1030 }, gameLabel: 'Ride the sled',
    steps: [
      T(1, 0, 'Talk to Pip', 'Hi! Hi! Want to go sledding? It is the best hill in the world! But I lost my mittens and Nonna says: no mittens, no sledding. There are five. Yes, five. I had bad luck.', 'Let us find them!', { more: 'Every winter there is a big lantern slide down the hill, with everybody. Last year only I came. I waved at myself.' }),
      F(1, 'Find Pip\'s mittens', 'it_mitten', 5), G(1, 'Ride the sled', 1),
      END(1, 0, 'Tell Pip', 'WHEEE! You were so fast! Faster than me, and I am the fastest! Let us do it every day!', 'One more time!'),
      T(2, 1, 'Warm up at Nonna Flake\'s', 'Come in, dear, you are all frosty. My little guests are cold, too, and I ran out of mugs. Would you bring me six cups of cocoa from the snow kitchen? The wind carried them off.', 'Cocoa for all!', { more: 'We live in a snow globe, dear, did you know? Sometimes somebody shakes it. Then everything is white, and everybody forgets where home is.' }),
      F(2, 'Collect cocoa mugs', 'it_cocoa', 6), H(2, 'Decorate the little pines', 'it_flake', 6, 'pine'),
      END(2, 1, 'Drink cocoa with Nonna', 'Mmh. With the sparkling trees the others finally find their way. Look, somebody is already building an igloo next door!', 'Welcome home!'),
      T(3, 0, 'Plan the Lantern Slide', 'Everybody is back! So we can do it: the big LANTERN SLIDE! We need a giant tree, and lights, and snowflakes for the top. And you have to be in front!', 'I am in!', { more: 'Nonna says the snow globe only shines when everybody inside is happy at the same time. I really want to see that.' }),
      F(3, 'Catch giant snowflakes', 'it_flake', 7), H(3, 'Put out the lanterns', LAMP, 7, LAMP), G(3, 'Lead the Lantern Slide', 2),
      END(3, 1, 'Look at the lights', 'Look up, dear. The whole globe is shining. I have not seen that since I was a cub. This egg was under the great tree, with a ribbon and your name.', 'It is wonderful!', { fruit: 2 })],
    wishes: [W(0, 'it_mitten', 4, 'Find mittens', 'Don\'t tell Nonna, but… four mittens. Gone. Help?', 'Phew! You are a hero.'), W(1, 'it_cocoa', 5, 'Collect cocoa mugs', 'The little ones left their mugs in the snow again. Would you gather five, dear?', 'Thank you. Here, one for you.'), P(0, 1, 'Ride the sled', 'Race! Race! One round on the sled!', 'So fast! My cheeks are still flapping!')] },

  { id: 'candy', land: 'candy', name: 'Sugarplum Fair', w: 2600, h: 2300, start: { x: 1300, y: 1960 }, sign: { x: 1300, y: 2150 }, ground: ['#f7cfe0', '#fde4ee', '#fff0d8'], sky: 'petals',
    pools: [[640, 1620, 280, 140, '#fff4e6'], [2060, 1500, 230, 120, '#f0a8c8']],
    bigs: [{ key: 'candyhouse', x: 1300, y: 720, s: 1.9, r: 175, lamp: 320 }, { key: 'candyhouse', x: 500, y: 920, s: 1.4, r: 130, lamp: 260 }, { key: 'candyhouse', x: 2130, y: 900, s: 1.4, r: 130, lamp: 260, from: 8 }, { key: 'lolly', x: 940, y: 880, s: 1.9, r: 34 }, { key: 'lolly', x: 1660, y: 880, s: 1.9, r: 34 }, { key: 'lolly', x: 1130, y: 1500, s: 2.4, r: 40, from: 12 }, { key: 'lolly', x: 1470, y: 1500, s: 2.4, r: 40, from: 12 }],
    trees: [['lolly', 1.9], ['lolly', 1.5]], plants: [['lolly', 0.7], [TULIP, 0.5], [DAISY, 0.5]], folk: ['macamouse', 'gumfrog', 'licorikit'],
    people: [
      { id: 'bonbon', name: 'Baron Bonbon', at: { x: 1580, y: 1160 }, tone: 0xffe0ec, hello: ['Step right up! Oh, it is you! Step right in!', 'The hat? Peppermint. The bow tie? Licorice.', 'Life is like a gumdrop: round.', 'Every day is fair day!'], gift: 'Golden Ticket', giftSay: 'For you, dear friend: the one and only Golden Ticket. The fair is yours, front row, for ever!' },
      { id: 'taffy', name: 'Taffy', at: { x: 960, y: 1270 }, tone: 0xffd4e4, hello: ['Do you like my hair? It is dessert!', 'I dream in pink.', 'Sharing makes candy sweeter. I tested it.', 'Purr… sugar.'], gift: 'Cotton Cloud', giftSay: 'A little puff of my cotton candy that never melts. Because you are super sweet!' }],
    game: 'pairs', gameName: 'Candy pairs', gameAt: { x: 500, y: 1000 }, gameLabel: 'Play candy pairs',
    steps: [
      T(1, 0, 'Talk to Baron Bonbon', 'Ladies and gentle-Mochi! The greatest fair under the clouds! Well… it would be. The candies fell off the prize wall. Five of them, and I can reopen the first booth!', 'Step right up!', { more: 'My grandfather built this fair with a single sugar cube and a dream. When the clouds came, the visitors stopped. I have polished my hat every morning since.' }),
      F(1, 'Collect prize candies', 'it_candy', 5), G(1, 'Win at candy pairs', 1),
      END(1, 0, 'Tell the Baron', 'We have a WINNER! Our first in years! The booth is open, my friend, and it never closes for you.', 'Hooray!'),
      T(2, 1, 'Help Taffy bake', 'Meow! I baked cupcakes for the opening, but they were so fluffy that they floated away! Can you catch six? And then we stick the lollipops back in.', 'Floating cupcakes?', { more: 'The Baron never says it, but he is sad when nobody laughs. So I tell him a joke every day. I only know two jokes.' }),
      F(2, 'Catch the cupcakes', 'it_cupcake', 6), H(2, 'Plant the lollipops', 'it_candy', 6, 'lolly'),
      END(2, 1, 'Taste a cupcake', 'Mrrow, delicious! And look, a new candy house! The visitors are coming back!', 'Yum yum!'),
      T(3, 0, 'Prepare the Grand Opening', 'The day has come! The Grand Opening! Ribbons, lights, a champion at every booth! And you, my friend, will cut the ribbon!', 'What an honor!', { more: 'Do you know the secret of a good fair? It is not the sugar. It is that somebody is happy to see you come in.' }),
      F(3, 'Find the ribbons', 'it_ribbon', 6), H(3, 'Switch on the fair lights', 'starlamp', 7, 'starlamp'), G(3, 'Be the candy champion', 2),
      END(3, 0, 'Cut the ribbon', 'I declare the Sugarplum Fair… OPEN! Hats in the air! And here is the grand prize, kept safe for our one hundredth visitor. That is you!', 'Hats off!', { fruit: 2 })],
    wishes: [W(0, 'it_candy', 5, 'Collect prize candies', 'The prize wall is empty again. A very good sign, but still! Five candies, please.', 'Magnifique! The show goes on.'), W(1, 'it_cupcake', 5, 'Catch cupcakes', 'I made them fluffy again. Oops. Catch five?', 'I will use less love next time. No, I won\'t.'), P(0, 1, 'Win at candy pairs', 'Who will be the champion of today? You, perhaps?', 'The crowd goes wild!')] },

  { id: 'sky', land: 'sky', name: 'Cloudsong Heights', w: 2600, h: 2300, start: { x: 1300, y: 1960 }, sign: { x: 1300, y: 2150 }, ground: ['#eef3ff', '#ffffff', '#ffe9d6'], sky: 'stars',
    pools: [[560, 1480, 270, 150, '#8fc6f4'], [2080, 1600, 260, 140, '#8fc6f4'], [1960, 980, 180, 95, '#8fc6f4']],
    bigs: [{ key: 'cloudhouse', x: 1300, y: 740, s: 2.2, r: 210, lamp: 380 }, { key: 'starlamp', x: 950, y: 1010, s: 1.5, r: 24, lamp: 260 }, { key: 'starlamp', x: 1650, y: 1010, s: 1.5, r: 24, lamp: 260 }, { key: 'cloudbush', x: 480, y: 860, s: 1.7, r: 80 }, { key: 'cloudhouse', x: 2200, y: 700, s: 1.2, r: 120, lamp: 260, from: 12 }],
    trees: [['cloudbush', 1.9], ['cloudbush', 1.5]], plants: [['cloudbush', 0.7], [DAISY, 0.45]], folk: ['cloudbun', 'thunderpup', 'dawnix'],
    people: [
      { id: 'nimbus', name: 'Nimbus', at: { x: 960, y: 1300 }, tone: 0xdcecff, hello: ['I counted sheep. It was just me.', 'Careful, the floor is fluffy.', 'I rained once. Very embarrassing.', 'From up here, all worries look tiny.'], gift: 'Star Button', giftSay: 'One star of my wool, sewn on a button. The falling stars will see you from far away.' },
      { id: 'aria', name: 'Aria', at: { x: 1620, y: 1320 }, tone: 0xffe8d0, hello: ['La la laaa! Oh, sorry. La!', 'Every cloud has its own note.', 'I tune my harp with a sunbeam.', 'Sing with me! You know the words. Everyone does.'], gift: 'Harp String', giftSay: 'A golden string from my harp. Whenever you hum, somewhere up here it hums with you.' }],
    game: 'catch', gameName: 'Falling stars', gameAt: { x: 1300, y: 1130 }, gameLabel: 'Catch falling stars',
    steps: [
      T(1, 0, 'Talk to Nimbus', 'Oh, hello up here! Did you see it? The stars are falling! Not badly, just… carelessly. Some already landed. Could you pick up five before somebody steps on one?', 'Poor little stars!', { more: 'It is my job to tuck the stars in every morning. But I fell asleep. I am a sheep, you know. I count myself and then I am gone.' }),
      F(1, 'Pick up fallen stars', 'it_star', 5), G(1, 'Catch falling stars', 1),
      END(1, 0, 'Tell Nimbus', 'You caught them so softly! They say you have kind paws. If you ever hear a tiny "whee", hold up the basket!', 'Whee!'),
      T(2, 1, 'Talk to Aria', 'La… la… oh, it is no use. My harp lost its voice when the feathers blew off. With six soft feathers I could play again. Would you?', 'Of course!', { more: 'In the evening I play the clouds to sleep. Without a song they drift about and bump into mountains. Somebody has to sing them home.' }),
      F(2, 'Find soft feathers', 'it_feather', 6), H(2, 'Fluff up the cloud bushes', 'it_star', 6, 'cloudbush'),
      END(2, 1, 'Listen to Aria', 'La la LAAA! There it is! Did you see how the clouds leaned over to listen? That was your doing.', 'Bravo!'),
      T(3, 1, 'Prepare the Cloudsong', 'Tonight is the Cloudsong! All clouds of the world sing one song together. We need the star lamps, and every last note. Shall we make it the brightest ever?', 'The brightest ever!', { more: 'Down below they will hear a little hum in the wind and wonder. Then they will smile and not know why. That is the Cloudsong.' }),
      F(3, 'Collect the notes', 'it_note', 7), H(3, 'Light the star lamps', 'starlamp', 7, 'starlamp'), G(3, 'Catch the song of the stars', 2),
      END(3, 1, 'Sing the Cloudsong', 'Listen… the whole sky! I will never forget this night. The morning star left an egg on my music stand. I think it is for you.', 'La la laaa!', { fruit: 3 })],
    wishes: [W(0, 'it_star', 5, 'Pick up fallen stars', 'Yawn… I dozed off again. Five stars down there somewhere…', 'Back to bed, little ones. Me too.'), W(1, 'it_feather', 5, 'Find soft feathers', 'I am sewing a pillow for a thundercloud. He is so grumpy. Five feathers?', 'He will sleep like a… cloud.'), P(0, 1, 'Catch falling stars', 'Quick, they are tumbling again! Get the basket!', 'Not one of them bumped its nose.')] },

  { id: 'deep', land: 'deep', name: 'Coral Deep', w: 2600, h: 2300, start: { x: 1300, y: 1960 }, sign: { x: 1300, y: 2150 }, ground: ['#6fa8c8', '#84bcd6', '#e4d6b0'], sky: 'bubbles',
    pools: [[520, 1560, 230, 125, '#3f6fa8'], [2090, 1620, 240, 130, '#3f6fa8']],
    bigs: [{ key: 'castle', x: 1300, y: 760, s: 2.3, r: 215, lamp: 400 }, { key: 'chest', x: 2060, y: 980, s: 1.5, r: 72, lamp: 200 }, { key: 'clam', x: 560, y: 1010, s: 1.5, r: 80, lamp: 180 }, { key: 'coral', x: 930, y: 960, s: 1.6, r: 60 }, { key: 'coral', x: 1690, y: 960, s: 1.6, r: 60 }, { key: 'castle', x: 480, y: 660, s: 1.2, r: 115, lamp: 260, from: 12 }],
    trees: [['coral', 1.8], ['coral', 1.5]], plants: [['coral', 0.75], [SHELLS, 0.5], [STONES, 0.55]], folk: ['coralcrab', 'glimmerjelly', 'lanternfin'],
    people: [
      { id: 'marina', name: 'Queen Marina', at: { x: 1610, y: 1230 }, tone: 0xdcd4ff, hello: ['A queen only needs a crown and good manners.', 'The currents bring me all the gossip.', 'You may curtsy. Or wiggle.', 'We are all made of the same water, dear.'], gift: 'Royal Pearl', giftSay: 'I name you Friend of the Deep. This Royal Pearl opens every door down here, and every heart.' },
      { id: 'bubbles', name: 'Bubbles', at: { x: 970, y: 1290 }, tone: 0xfff0c0, hello: ['Bloop!', 'If I laugh I get round. Rounder.', 'I am a very serious royal guard. Bloop.', 'Do NOT tickle me. Okay, once.'], gift: 'Guard Whistle', giftSay: 'Bloop! You are a royal guard now, just like me. Here is your whistle. It only makes bubbles.' }],
    game: 'pop', gameName: 'Bubble pop', gameAt: { x: 2060, y: 1070 }, gameLabel: 'Pop the bubbles',
    steps: [
      T(1, 1, 'Talk to Bubbles', 'Halt! Who swims there? Oh, a friend! Bloop! I am guarding the treasure, but its shell coins rolled away while I was… guarding with my eyes closed. Five coins! Quick, before the Queen looks!', 'Bloop!', { more: 'Down here it was dark for ages, because of the purple clouds up there. The Queen says light always finds a way. And then YOU came down. Are you light?' }),
      F(1, 'Find the shell coins', 'it_shellcoin', 5), G(1, 'Pop the bubble wall', 1),
      END(1, 1, 'Tell Bubbles', 'The treasure is complete, and the bubble wall is gone! I guarded very well. You helped a bit. Bloop!', 'At your service!'),
      T(2, 0, 'Bow to Queen Marina', 'Welcome to my castle, traveler. You see it at its saddest: the corals have lost their colors. They remember them when they hear the sea in a spiral shell. Will you gather six?', 'Yes, your Majesty!', { more: 'My coral gardens once glowed so brightly that sailors took them for the moon. Then we were forgotten, and forgetting is a grey thing.' }),
      F(2, 'Gather spiral shells', 'it_spiral', 6), H(2, 'Color the corals', 'it_bubble', 7, 'coral'),
      END(2, 0, 'Show the Queen', 'Pink… and orange… and that lilac! I had almost forgotten lilac. You painted my kingdom, dear friend.', 'What colors!'),
      T(3, 0, 'Prepare the Pearl Ball', 'It is time for the Pearl Ball. Everyone is invited: the fish, the crabs, even the shy ones from the very bottom. We need pearls, and we need light.', 'I will help!', { more: 'My guard Bubbles has practiced a dance for eleven years. He thinks I do not know. Please look surprised.' }),
      F(3, 'Collect pearls', 'it_pearl', 7), H(3, 'Light the ballroom', 'starlamp', 8, 'starlamp'), G(3, 'Open the ballroom', 2),
      END(3, 0, 'Open the Pearl Ball', 'See how they dance! The deep is shining again, all the way up to your clouds. This egg was laid in the first pearl of the sea. No one but you should have it.', 'Shall we dance?', { fruit: 3 })],
    wishes: [W(1, 'it_shellcoin', 5, 'Find shell coins', 'Bloop! I counted the treasure and sneezed. Five coins flew off!', 'All there! I did not sneeze. Nobody sneezed.'), W(0, 'it_spiral', 5, 'Gather spiral shells', 'The corals would like a bedtime story. Five spiral shells, please.', 'Listen how they sigh. Thank you.'), P(1, 1, 'Pop the bubbles', 'The bubble wall is back! To arms! To… fins!', 'Bloop! Victory!')] },
];
export const sidesOf = (a: Area): Side[] => a.sides ?? [];
/** Everybody who can be talked to: the people of the story first, then the others. */
export const everyone = (a: Area): Person[] => [...a.people, ...sidesOf(a).map(x => x.person)];
/** The story games and the games of the others. */
const gamesOf = (a: Area): GameId[] => [a.game, ...sidesOf(a).map(x => x.game)];
const sideArt = (a: Area): (string | undefined)[] => sidesOf(a).flatMap(x => [x.person.id, ...x.steps.flatMap(s => [s.item, s.leaves])]);
export const areaDef = (id: string): Area => AREAS.find(a => a.id === id)!;
export const areasOf = (land: LandId): Area[] => AREAS.filter(a => a.land === land);
export const landDef = (id: LandId): LandDef => LANDS.find(l => l.id === id)!;
/** Foods at the cart. */
export const DISHES = ['it_smoothie', 'it_grillfish', 'it_noodles', 'it_riceball', 'it_skewer', 'it_pancakes', 'it_shavedice', 'it_curry'];
/** Pictures in world/lands/. People are pictures by their id. */
export const LAND_ART = [...new Set([...AREAS.flatMap(a => [...sideArt(a), ...a.people.map(p => p.id), ...a.bigs.map(b => b.key), ...a.trees.map(t => t[0]), ...a.plants.map(t => t[0]), ...a.steps.flatMap(s => [s.item, s.leaves]), ...a.wishes.map(w => w.item)]), ...DISHES, 'it_coconut', ...LANDS.map(l => `egg_${l.id}`)])]
  .filter((k): k is string => !!k && !k.startsWith('mh_') && k !== 'hut' && k !== 'boat');
export const landKey = (id: string): string => id.startsWith('mh_') ? id : id === 'hut' || id === 'boat' ? `mh_isle_${id}` : `mh_land_${id}`;
/** What one place needs. */
export const artOf = (a: Area): string[] => [...new Set([...sideArt(a), ...(gamesOf(a).includes('garden') ? ['it_hibiscus'] : []), ...(gamesOf(a).includes('drum') ? ['it_note'] : []), ...a.people.map(p => p.id), ...a.bigs.map(b => b.key), ...a.trees.map(t => t[0]), ...a.plants.map(t => t[0]), ...a.steps.flatMap(s => [s.item, s.leaves]), ...a.wishes.map(w => w.item), ...(a.game === 'serve' ? DISHES : []), ...(a.game === 'dive' ? ['it_pearl', 'it_starfish'] : []), ...(a.game === 'pairs' ? ['it_candy', 'it_cupcake', 'it_ribbon', 'it_star', 'it_cocoa', 'it_hibiscus', 'it_shavedice', 'it_pancakes', 'it_note', 'it_flake'] : []), ...(a.game === 'sled' ? ['it_flake', 'sled', 'pine'] : []), ...(a.game === 'catch' ? ['it_star', 'it_note', 'it_feather'] : []), `egg_${a.land}`])].filter((k): k is string => !!k);
