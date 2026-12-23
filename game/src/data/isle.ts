// Paradise Island, the first place of Adventure Mode (owner's design, 2026-12-21). Island Hearts open one place after another, for good.
// The Beach is written here, the other places in data/lands.ts. PROVISIONAL (the owner has not fixed them yet): Hearts per place, coins, fruit and friendship points.
// Saved as numbers: the steps of a story and the order of the fish kinds' ids. Never reorder or remove a step; append only.
export type IslandPlace = { id: string; name: string; hearts: number; built: boolean };
export const PLACES: IslandPlace[] = [
  { id: 'beach', name: 'Beach', hearts: 0, built: true }, { id: 'village', name: 'Palm Village', hearts: 10, built: true }, { id: 'lagoon', name: 'Lagoon', hearts: 25, built: true },
  { id: 'jungle', name: 'Jungle', hearts: 45, built: true }, { id: 'volcano', name: 'Volcano Hot Spring', hearts: 70, built: true },
];
export const ISLE = {
  /** Visitors helped before Adventure Mode opens. */ needHelped: 1,
  /** Coins of a finished chapter and of a daily favor, in minutes of income. */ chapterMinutes: 10, askMinutes: 5, minCoins: 300,
  /** Friendship: points of a chapter and of a daily favor, points of one heart, hearts in all. */ chapterPoints: 10, askPoints: 4, perHeart: 10, friendHearts: 5,
  /** Island Hearts of a daily favor and of a kind of fish never caught before. */ askHearts: 1, newFishHearts: 1,
} as const;

export type Spot = { x: number; y: number };
/** The Beach. The sea is at the top. */
export const BEACH = {
  w: 2400, h: 2160, start: { x: 1180, y: 1560 } as Spot, coco: { x: 1455, y: 1120 } as Spot, hut: { x: 1880, y: 1290 } as Spot,
  /** The pier stands on this point; `end` is where the fishing is done. */ pier: { x: 1180, y: 1010, scale: 2.1 }, end: { x: 1160, y: 440 } as Spot, sign: { x: 1180, y: 1990 } as Spot,
  planks: [{ x: 380, y: 1290 }, { x: 760, y: 1680 }, { x: 1560, y: 1720 }, { x: 2140, y: 1500 }, { x: 500, y: 1960 }] as Spot[],
  logs: [{ x: 250, y: 1010 }, { x: 760, y: 1030 }, { x: 1660, y: 1010 }, { x: 2120, y: 990 }] as Spot[],
  cargo: [{ x: 200, y: 1700 }, { x: 1010, y: 1880 }, { x: 2180, y: 1880 }, { x: 2200, y: 1140 }] as Spot[],
  shells: [{ x: 330, y: 1120 }, { x: 560, y: 1230 }, { x: 900, y: 1290 }, { x: 640, y: 1500 }, { x: 260, y: 1520 }, { x: 960, y: 1600 }, { x: 1400, y: 1430 }, { x: 1680, y: 1540 }, { x: 1980, y: 1660 }, { x: 1860, y: 1040 }, { x: 1420, y: 1880 }, { x: 1800, y: 1900 }, { x: 740, y: 1900 }, { x: 300, y: 1860 }] as Spot[],
  palms: [{ x: 110, y: 1230, s: 1.45 }, { x: 640, y: 1360, s: 1.3 }, { x: 2310, y: 1330, s: 1.5 }, { x: 90, y: 1880, s: 1.4 }, { x: 860, y: 2060, s: 1.35 }, { x: 1590, y: 2040, s: 1.45 }, { x: 2300, y: 1720, s: 1.4 }, { x: 1660, y: 1500, s: 1.25 }, { x: 420, y: 1640, s: 1.4 }, { x: 2040, y: 2080, s: 1.3 }],
  folk: [{ x: 700, y: 1200 }, { x: 1300, y: 1700 }, { x: 1980, y: 1450 }, { x: 540, y: 1780 }] as Spot[],
} as const;
/** The water's edge. */
export const shoreY = (x: number): number => 870 + Math.sin(x / 260) * 44 + Math.sin(x / 107 + 1) * 17;

export type Step = { /** Chapter, from 1. */ ch: number; /** What the card says. */ list: string; do: 'talk' | 'planks' | 'mend' | 'logs' | 'fish' | 'cargo'; n?: number;
  /** Talks: what is said, the answer that goes on, and a second page of news. */ say?: string; yes?: string; more?: string;
  /** Ends a chapter: Island Hearts, and fruit. */ hearts?: number; fruit?: number };
export const COCO: Step[] = [
  { ch: 1, list: 'Talk to Captain Coco', do: 'talk', say: 'Ahoy, little friend! The storm took half of my pier, and no boat can land here. Bring me five planks and we will fix it together. Then I will teach you to fish!', yes: 'I will help!', more: 'This beach was full of boats once. Every evening we lit the lanterns and shared what the sea gave us. I would love to see that again. The planks washed up all over the sand: just follow the little arrow.' },
  { ch: 1, list: 'Find planks', do: 'planks', n: 5 },
  { ch: 1, list: 'Mend the pier', do: 'mend' },
  { ch: 1, list: 'Show Captain Coco', do: 'talk', say: 'Shiver my whiskers, she stands again! You did that, and she will stay that way. Every Mochi on this island thanks you.', yes: 'Hooray!', hearts: 3 },
  { ch: 2, list: 'Ask about fishing', do: 'talk', say: 'Now for the fishing! But the driftwood by the water scares the fish away. Would you clear it? After that, take my spare rod to the end of the pier.', yes: 'Leave it to me!', more: 'Fishing is easy. Cast, wait for the splash, then hold to pull and let go to rest. Keep the marker in the green. If a fish swims off, just cast again: the sea is patient.' },
  { ch: 2, list: 'Clear the driftwood', do: 'logs', n: 4 },
  { ch: 2, list: 'Catch fish from the pier', do: 'fish', n: 3 },
  { ch: 2, list: 'Tell Captain Coco', do: 'talk', say: 'Three fish already? You have sea legs! We say hello to them and let them swim home again. Some kinds like the night best, and one shines like gold.', yes: 'I will find them all!', hearts: 3 },
  { ch: 3, list: 'Ask about the boats', do: 'talk', say: 'One thing still makes me sad. My ship lost her cargo in the storm: lanterns, ropes and sails. With those, boats could land here again. Will you look for the four crates?', yes: 'Of course!', more: 'The waves carried them far. Look at the edges of the beach, behind the palms. Big or small, any Mochi can carry one. It is all in the wiggle!' },
  { ch: 3, list: 'Find the lost cargo', do: 'cargo', n: 4 },
  { ch: 3, list: 'Bring Captain Coco the news', do: 'talk', say: 'Every crate, safe and sound! Look: the lanterns are up and the first boats are coming in. This is a harbor again, and it is yours as much as mine. Come by every day, there is always a little something to do.', yes: 'What a sight!', hearts: 4, fruit: 1 },
];
export type AskKind = 'shells' | 'fish';
export const ASKS: Record<AskKind, { n: number; list: string; say: string; thanks: string }> = {
  shells: { n: 5, list: 'Find seashells', say: 'I am making a necklace for a very small Mochi. Could you find me five seashells on the beach?', thanks: 'What pretty shells! That little one will be so happy.' },
  fish: { n: 3, list: 'Catch fish', say: 'I am counting the fish in our bay today. Catch three, tell me their names, and let them go again.', thanks: 'Wonderful, I wrote every one of them down!' },
};
/** Said when there is nothing to ask. */
export const HELLOS = ['What a fine breeze today!', 'A fish waved at me this morning. I waved back.', 'The lanterns look best after sunset.', 'Listen: the waves are telling stories.', 'You and I make a good crew.'];
export const FRIEND_GIFT = { name: 'Lucky Float', say: 'We are true friends now. Take my Lucky Float: with it, the fish come to you much sooner.' };

/** Kinds of fish. weight: how often it bites; pull: how strong it is, 1 to 3. Ids are saved.
 * night: it likes the night best. After dark it bites by its weight. By day it stays away, except from someone who has never met it (FISHING.shyEvery). */
export type Fish = { id: string; name: string; weight: number; pull: number; night?: boolean; line: string };
export const FISH: Fish[] = [
  { id: 'sardine', name: 'Sunny Sardine', weight: 26, pull: 1, line: 'Always the first to say hello.' }, { id: 'guppy', name: 'Peach Guppy', weight: 22, pull: 1, line: 'Blushes when you look at it.' },
  { id: 'mackerel', name: 'Minty Mackerel', weight: 18, pull: 2, line: 'Smells faintly of toothpaste.' }, { id: 'puff', name: 'Honey Puff', weight: 14, pull: 2, line: 'Rounder every time it giggles.' },
  { id: 'angel', name: 'Lilac Angel', weight: 9, pull: 2, line: 'Glides as if it heard music.' }, { id: 'golden', name: 'Golden Wishfish', weight: 3, pull: 3, line: 'They say it grants tiny wishes.' },
  { id: 'moonfish', name: 'Moonfish', weight: 16, pull: 2, night: true, line: 'Wears a piece of the moon.' }, { id: 'starry', name: 'Starry Drifter', weight: 12, pull: 3, night: true, line: 'Counts itself among the stars.' },
];
/** Fishing from the pier, in numbers. game/isle.ts decides with them what bites (castLine) and when a hooked fish is landed (reelStep); the screen only shows it.
 * shyEvery is new and PROVISIONAL (owner, 2026-12-22: "Players are unable to catch the last two fish", "make it easier"): the two kinds of the night bit only
 * while the phone's clock said 20:00 to 6:00, so whoever plays by day could never meet them. Everything else is what the screen always did, only written down here. */
export const FISHING = {
  /** Once Captain Coco's lesson is over, one cast in this many belongs to a kind of the night that was never met, at any hour: with 3, the third cast at the latest brings one. */ shyEvery: 3,
  /** Seconds to tap after the splash before the fish swims on, and the same with reduced motion. */ biteSeconds: 2.6, biteSecondsCalm: 4,
  /** The marker on the bar, 0 to 1: where it starts, how fast it rises while the finger is down and how fast it sinks when let go (a second). */ start: 0.3, rise: 0.62, sink: 0.55,
  /** The green part: its middle, and how far it reaches to each side, also for a Mochi of the water. */ mid: 0.6, wide: 0.155, wideSwimmer: 0.2,
  /** Seconds the marker must spend in the green until the fish is landed: landBase, and landPerPull more for each point of its strength. */ landBase: 2.4, landPerPull: 0.9,
  /** The fish tugs at the marker in two waves: how fast each swings, and how hard it pushes for each point of strength (a second). Not with reduced motion. */ tugSlow: [3.1, 0.1], tugFast: [7.3, 0.06],
  /** Pulled to the very top, the line goes slack: for so many seconds the marker sinks whatever the finger does, starting from here. */ slackSeconds: 0.45, slackFrom: 0.97,
} as const;
/** Pictures in world/isle/. */
export const ISLE_ART = ['coco', 'hut', 'boat', 'pier', 'pier_broken', ...FISH.map(f => `fish_${f.id}`)];
export const isleKey = (id: string) => `mh_isle_${id}`;
