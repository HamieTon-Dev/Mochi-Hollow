// First-time cards (owner, 2026-12-21: "need tutorials for first time players on all features of the game when those features are available").
// One card for every feature, shown once, the first time the feature is met or opens. ui/firstTip.ts draws them; the ids are saved (GoalsState.tutorial.seen, with "tip_" in front): never rename one.
// The wording is the owner's to change: every card is a title and one to four short pages. Numbers come from the game's own data, so a card can never say something else than the game does.
import { ADV } from './adventures.ts';
import { BIOMES } from './biomes.ts';
import { PACK } from './cards.ts';
import { OFFLINE, PITY } from './economy.ts';
import { ISLE } from './isle.ts';
import { JOURNEY } from './kitchen.ts';
import { MACHINES } from './machines.ts';

const NEXT = BIOMES.find(b => b.unlock)?.unlock?.level ?? 20, one = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
export const TIPS = {
  // ---- the first minutes
  welcome: { title: 'Welcome to Mochi Hollow!', pages: [
    'Warm an egg in the Hatchery and a Mochi hatches. Mochi find jobs at your buildings all by themselves.',
    'Every finished job pays coins. Spend them on new eggs, on upgrades and on new buildings. More Mochi and better buildings earn more.',
    `Your Mochi keep earning while you are away, for up to ${OFFLINE.capHours} hours. A little card like this one explains every new thing once, the first time you meet it.`] },
  buttons: { title: 'Your buttons', pages: [
    'The bar at the top: the Mochi face opens the Mochipedia, the signpost leads to Adventure Mode, and the three lines are the Menu with the Shop, Settings and "Mochi on map", the list of everyone who lives here.',
    'The bar at the bottom: "Mochi Cards" is your card book. "Goals" holds the daily gift, goals and awards. "Mochi Towns" leads to your other towns. "Decorate" is for your decorations. After a few seconds this bar hides its words and keeps its symbols.',
    'The round buttons are shortcuts: the Crystal Shop, the hammer with everything you can build, your bag, the food cart, and more as they open. They glow or wiggle when something waits for you. "Eggs" and "Machines" hold more than one place: tap one and a bar opens, tap again to fold it.',
    'In Settings you can change the size of the buttons and of the writing, and "Rearrange buttons on screen" lets you put the buttons where you like them. The line on top of the bottom bar tells your coins a minute, your Mochi and the eggs in your bag.'] },
  // ---- home
  hatchery: { title: 'The Hatchery', pages: [
    'Eggs warm up here, one in every slot. When the time is up, tap Hatch and watch the egg crack open. Eggs without a free slot wait in your bag.',
    `Luck builds up: a Rare Mochi or better is sure to come within ${PITY.rareAt} eggs, and a Legendary one or better within ${PITY.highAt}. A better Hatchery has more slots, better chances and faster eggs.`] },
  eggs: { title: 'The Egg Merchant', pages: [
    'More eggs are sold here, for coins. Each egg shows a rarity and holds a Mochi of that rarity or a better one.',
    'Eggs that are not sold are swapped for new ones after a while, so it is worth coming back.'] },
  station: { title: 'Buildings and jobs', pages: [
    'This is how you earn: every building has seats, and every Mochi that finishes a job here pays coins. Rarer Mochi earn more, and friends working side by side earn a little extra.',
    'Upgrade a building and every job in it pays more. That is the fastest way to raise your income.'] },
  builds: { title: 'Building', pages: [
    'The hammer lists everything you can build or upgrade in this town, and what it costs. It glows when you can pay for something.',
    'Building takes a while. Mochi without a job help, so it goes faster. Crystals can finish it at once; the game always asks first.'] },
  land: { title: 'New land', pages: [
    'Dark clouds cover the parts of the map that are not yours yet. Pay the coins shown here and the clouds part for good.',
    'A new land brings more homes for Mochi, new spots to build on, and places to play and rest. Some lands need a higher town level first.'] },
  map: { title: 'Mochi Towns', pages: [
    `There are ${BIOMES.length} towns, each with its own Mochi, buildings and eggs. A town opens when the one before it reaches level ${NEXT}. Tap an open town to travel there through the clouds.`,
    `Adventure Mode has its own button in the bar at the top of the screen: the signpost. It opens when you have helped ${one(ISLE.needHelped, 'visitor')}.`,
    'Inside a town, tap the dark clouds over a locked land to see its price. Paying makes the clouds go away and gives your Mochi more room.'] },
  roster: { title: 'Mochi on map', pages: [
    'Everyone who lives in this town, with what each one earns in an hour. Tap a Mochi to see which jobs it loves most.'] },
  twins: { title: 'Duplicate Mochis', pages: [
    'Choose two Mochi that you own more than once and combine them into an egg. The egg has a rarity you have not completed here yet.',
    'One Mochi of every kind always stays with you.'] },
  goals: { title: 'Goals and gifts', pages: [
    'A gift waits here every day. Daily and weekly goals pay coins and Crystals, and awards pay Crystals once.',
    'A red badge on Goals tells how many rewards wait for you.'] },
  bag: { title: 'Your bag', pages: [
    'Everything you carry: eggs that wait for a free Hatchery slot, packs of Mochi Cards, ingredients, cooked food and Mochi fruit.',
    'Feed a Mochi fruit to an egg that is warming: it hatches sooner and gets extra chances at a rarer Mochi. A fruit never makes an egg worse.'] },
  cart: { title: 'The food cart', pages: [
    'Some buildings also give ingredients. Cook them into food at the cart and sell it for coins. Every town has its own cart and its own recipes.'] },
  shop: { title: 'The Crystal Shop', pages: [
    'Crystals, coin packs and egg packs. Crystals finish timers and pay for extra turns at the machines. Nothing here is needed to play: everything can be earned.'] },
  decor: { title: 'Decorate', pages: [
    'Pick a spot, then a decoration. Buy a decoration once and use it all over that town. Decorations are only for looks.'] },
  pedia: { title: 'The Mochipedia', pages: [
    'A book with every Mochi there is. Each town is a chapter with its own bookmark. A Mochi you have not found yet shows as a shadow.',
    'Turn the pages like paper: tap Prev or Next, pull a page over with your finger, or tap a bookmark. Every Mochi you hatched has its own page.',
    'If you own the same Mochi more than once, the "Duplicate Mochis" button of this book turns two of them into a new egg.'] },
  journey: { title: 'Journeys are open!', pages: [
    `You have ${JOURNEY.needMochi} Mochi: now they can go on journeys. Open the Hatchery and tap "Send Mochi on a journey".`,
    'Choose rested Mochi and send them off. Hours later they come home with coins, Crystals and Mochi fruit, sometimes with a treasure chest. A team that is out always comes back.'] },
  // ---- cards
  cards: { title: 'Mochi Cards', pages: [
    'Your card book. Every Mochi has a card, and the cards come in packs. Packs you own lie on the first page: tap one to open it.',
    'The bookmarks on the side lead to the pages of each town. Empty pockets show which cards you still miss.'] },
  pack: { title: 'Your first card pack', pages: [
    `Tear the pack open and turn the cards over. A pack holds ${PACK.cards} cards. New cards go straight into your card book ("Mochi Cards" in the bar).`,
    'The symbol at the bottom left of a card shows its rarity, and the gem at the top left shows the town it belongs to. In the book, each town has its own pages, sorted by rarity.',
    'Cards from Rare up shine. Packs come from the Mochi Mart, from Mochi Push, from adventures and from visitors.'] },
  // ---- machines
  machines: { title: 'The machines are open!', pages: [
    `You have ${MACHINES.needMochi} Mochi, and four machines switched on: ${MACHINES.names.capsule}, ${MACHINES.names.mart}, ${MACHINES.names.claw} and ${MACHINES.names.pusher}.`,
    'Tap the round "Machines" button and a bar opens with all four. Each shows its free goes, or the time until the next one.'] },
  display: { title: 'Card displays', pages: [
    'Show off your favorite cards! Every larger town has two card displays: giant storybooks with eight frames each.',
    'Tap a frame, then tap a card in your card book. It appears on the map for everybody to admire. Your cards always stay in your book.',
  ] },
  // The four machines explain themselves the first time they are opened (MACHINES.tips).
  // ---- adventures
  visitor: { title: 'A visitor!', pages: [
    'Now and then a Mochi with a "!" walks into your town and asks for help for its village. It waits a few minutes, then moves on.',
    `Choose one of your Mochi to go along. You need ${ADV.needMochi} Mochi in this town. In the village you walk around, do little tasks and bring gifts home. Nothing can go wrong there.`] },
  advmode: { title: 'Adventure Mode is open!', pages: [
    'You helped a visitor, and a new door opened: tap the signpost, "Adventure", in the bar at the top of the screen.',
    'It leads to a big map with Paradise Island and five more lands. One Mochi of yours travels there. Everything you do there stays done, for good.'] },
  advmap: { title: 'The Adventure map', pages: [
    'Drag to look around and pinch to zoom. Purple clouds hide the lands that are not open yet.',
    'Tap an open place and choose the Mochi that travels there. Hearts you earn in any place open the next ones, and the clouds part.'] },
  beach: { title: 'Walking around', pages: [
    'Move your Mochi with the joystick. A "!" stands over everybody who wants a word, and the little arrow shows where to go next.',
    'The card at the top lists what to do. Walk up to things to pick them up, and tap the green button when you stand next to somebody or something.',
    'The signpost leads to the other places of the island and shows the eggs of this land. Pause has the way home.'] },
  fishing: { title: 'Fishing', pages: [
    'Cast and wait for the splash, then tap. Hold to pull and let go to rest: keep the marker in the green.',
    'If a fish swims off, just cast again. Every kind can bite at any hour. Every fish swims home again afterwards.'] },
  place: { title: 'A new place', pages: [
    'Every place has people with a story. Talk to them, help them and play the little game of the place. What you do changes the place for good.',
    'Chapters, new game levels and daily wishes pay Hearts and coins. Hearts open more places and lands.',
    'Each land lays four special eggs for four goals: the signpost shows them. The eggs travel home and hatch in one of your towns.'] },
  again: { title: 'The blue "!"', pages: [
    'Every story of this land is told. A blue "!" means: this friend would love your help once more.',
    'Do it as often as you like. Each time pays coins and a little friendship, sometimes a card pack, and now and then an egg of this land.'] },
} as const satisfies Record<string, { title: string; pages: readonly string[] }>;
export type TipId = keyof typeof TIPS;
/** The key a card is saved under. */
export const tipKey = (id: TipId): string => `tip_${id}`;
