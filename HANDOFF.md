# Mochi Hollow™ development handoff

HamieTon.dev · updated 2026-12-23 for 1.9.8 (tracker sections 96 to 102).
**The owner approved the Mochi Arcade on 2026-12-23 ("Approve, push 1.9.9"): version 1.9.9 goes out for Android and iPhone (tracker 103 and 104). iPhone uploads: Xcode 26 again since 1.9.11 on the owner's suggestion, Xcode 27 before April 2027 (tracker 105).**
**1.9.8 was released on 2026-12-23 on the owner's order ("build the andoird and iphone updates"; tracker 102): 26 languages, the larger bottom bar and shorter Settings page (with the switch "Button Labels"), dish prices that follow town income, Mochi Mart coin prices a tenth, ReaderGecko (the last Glitched Encrypted Mochi of every town), builds that finish even while the game clock waits, and no shadow under the Decoration shop. Android: tag `v1.9.8` on `ec206eae`; the owner signed the Google Play bundle that day. iPhone: tag `ios-v1.9.8` on `0fe7d313` (the same game; only the iPhone workflows differ); **the build passed in 11 minutes and version 1.9.8, build `202612231526`, is in App Store Connect.** GitHub did not hand out its Xcode 27 Mac (`xcode-27`, an Apple-chip Mac), so both iPhone workflows ask for `macos-26-intel` again (Xcode 26.6): Apple's warning 90725 (uploads from April 2027 need Xcode 27) is still open. **Owner's rule, 2026-12-23: "Next version must be built with IOS 27 included in xcode 27 or later": the next iPhone build has to come from a Mac with Xcode 27. Do not tag an iPhone build on the Intel Mac again and do not fall back to it quietly (tracker 102).** ReaderGecko's share of hatches (one in ten Glitched Encrypted) and his building numbers (5 times as fast) went out as stand-ins the owner was told about (tracker 99): ask before changing them.**
**The interface changed on 2026-12-22 (tracker 94): a jelly theme in the player's colour on every window, a plate of glass with the numbers at the top left, a bar of places at the top right and one at the bottom. For players "Biomes" are "Towns" and the Map is "Mochi Towns"; ids and code names kept the old words.**
Cozy single-player idle game: hatch eggs, the Mochi work by themselves, earn coins, upgrade, open new biomes.
Work happens on the branch `codex/phase5-stability`. Do not merge to `main` without the owner.

**Start here:** run the checks in section 6, then read sections 2 and 4. `game/docs/DEVELOPMENT_TRACKER.md` is the long-form log.

## 0. State on 2026-12-26 (newest)
- **2026-12-29: iPhones with iOS 16 and 17 close the game at launch**, very likely in every version up to 1.9.15, also 1.9.14 in App Store review. Cause and fix: tracker section 118. Before 1.9.14 is released to the public, tell the owner this again and let them choose.

**Fractal Meadow, the secret late-game town, is built completely (tracker 111 to 113, `game/docs/FRACTAL_MEADOW.md`), and goes out with version 1.9.14 on both phones (tags `v1.9.14` and `ios-v1.9.14`, 2026-12-27, owner: "Push and build both"; tracker 114).** Test page of the development build: `http://hatch.localhost:5188/?hatch`. It must never be hinted at in the game, tips or store texts.

**Version 1.9.12 (tracker 106): 21 songs of the PC game's track list, on the owner's order for Android and the TestFlight group "Mochi testers" (8 people).** Bought songs: `game/docs/MUSIC_LICENSE.md`. The App Store submission of 1.9.11 was REJECTED on 2026-12-24 (Kids Category; switched off on 2026-12-26). The fixes are in version 1.9.13 (tracker 107): **submitted to the App Store on 2026-12-26 at 2:19 PM with the eight products, "Waiting for Review". Release is manual: after the approval the owner decides when it goes public.**
- iPhone: builds `202612261855` (1.9.13) and `202612251937` (1.9.12) wait for Apple's test review. 1.9.11 is in testing on both phones.
- Android: 1.9.13 (tag `v1.9.13`, version code 36) signed by the owner and sent to Google for review on "Alpha test" on 2026-12-26. Internal testing carries 1.9.13 too since that day, so the advertising ID error has no cause any more (tracker 108). The permission check in every build (108) and the longer tutorial (109) go out with 1.9.14. **Android and iPhone always carry the same version (owner, 2026-12-26).**

**2026-12-28, evening (owner: "Push 1.9.15"): version 1.9.15 (speed, three picture levels, "Less motion" on below 4 GB; tracker 115 to 117) is out for testers.** Tags `v1.9.15` and `ios-v1.9.15` on `e6d349e3`. iPhone: build 202612282344, the first made with Xcode 27.1 / iOS 27.1 SDK, sent for TestFlight review for "Mochi testers". Android: code 40, signed by the owner and checked (AD_ID in it); the owner uploaded it, in review at Google. **Owner's decision: 1.9.14 stays in App Store review and goes live first; until then new updates go only to testers, afterwards the latest version goes to the App Store.** Tracks looked at that evening: active are only 38 (Alpha test) and 36 (Internal testing), both with AD_ID. Not proven on a real old device yet. An `xcode-27` Mac came only at the fourth try (45 minutes).

**2026-12-28: speed work (tracker 115), in 1.9.15.** Before the push the owner tried it on the local test page first ("Let me see a local test before we push this as an update for testers").

**Newest state, 2026-12-27 (replaces the 1.9.13 lines above):** 1.9.14 waits for Apple's App Store review (with the eight products, manual release) and TestFlight review; the owner uploaded Android code 38. The 1.9.13 App Store submission was withdrawn by us ("Developer Rejected" is not a rejection by Apple). Still to do: look at every Google Play track. Tracker 114.

**Next iPhone update (owner, 2026-12-27: "next time we push an iphone update we need to try to build it in the newest SDK"):** before the release tag, try the newest Xcode and iOS SDK GitHub offers (`xcode-27` Mac, `ios-build.yml`). If no such Mac comes, ask the owner before using Xcode 26 again. 1.9.14 was built with Xcode 26.

## 0b. State on 2026-12-23, evening (still true where 0 says nothing)

**Version 1.9.11 is the current release on both phones (tracker 105 and after). Real ads are in it (`REAL_ADS` true).**
- **Android:** signed bundle checked, sent for review on Google Play at 6:09 PM, closed testing track "Alpha test", version code 34. Not production. The advertising ID error was passed with "Release without permission"; the old release of Dec 19 on internal testing is the likely cause. The declaration stays Yes. Target ages 13 and up; the game has no age question, so never add younger ages.
- **iPhone:** build `202612232203` waits for Apple's test review for the TestFlight group "Mochi testers" (Joey and Ryleigh, both still "Invited" at last look). Uploads use Xcode 26 until before April 2027, then Xcode 27.
- **App Store page:** saved as 1.9.11 with that build, texts, subtitle, keywords, reviewer note, 6 iPhone and 6 iPad pictures. **NOT submitted.** Order: a tester watches an ad in 1.9.11 and gets the reward, then the owner says yes, then submit together with eight products: six Crystal packs, `starter_pack_once`, `supporter_pack_once`. Never submit `starter_pack`, `supporter_pack`, `remove_ads`, or build `202612232021`. Release stays manual.
- **Published:** privacy policy (ads, cloud saves, App Store part), AdMob European and US messages, Apple's privacy answers. Details: `game/docs/ADS.md`.
- **Still to do:** `app-ads.txt` (the owner creates the repository `HamieTon-Dev.github.io`; the line is in `game/docs/ADS.md` or AdMob), link the apps in AdMob once public, Google Play cloud saves (Play Games Services project is a draft; its test lists show 0 testers; publishing it needs the owner's yes), an iPhone Remove Ads product as Non-Consumable later.
- Commits after `e562dc1e` are notes only and not pushed.

**Rules that always hold**
- Pushing, tagging, publishing, submitting and any purchase need the owner's word each time. Never merge to `main`.
- Never ask for, read or type passwords or keys. Never open the password text file in `C:\Users\steve\MochiHollowKeys`, the `AuthKey_*.p8` in Downloads, or `~/.codex/auth.json`. Never delete either `mochi-hollow-upload.jks`. The owner types the signing password in a signing window that Claude opens (`google-play/SIGN <version> - double-click me.cmd`).
- Sign-ins, legal declarations, tax and bank details are the owner's. Never repeat the private contact details shown in the store consoles.
- Never tap or watch the owner's real ads. Google Play test copies show real ads; TestFlight copies and the GitHub `.test` app show sample ads.
- Friends stays out of every release until the owner says "add in friends feature": never set `VITE_FRIENDS_URL` in a release.
- The browser upload tool takes files up to 10 MB: the owner adds the Google Play bundle to the page by hand.
- Ask before spending PixelLab generations. Do not delete anything you did not create without looking and asking.
- Answers to the owner: short, plain words, one question at the end when a decision is needed.

## Game guide (Word file for the owner)
`Mochi Hollow Game Guide.docx` lives in the folder `game-guide` beside this repository, always under the same name. Remake it with every update: tracker section 29.

## iPhone version
The Xcode project is in `game/ios`. See `game/docs/DEVELOPMENT_TRACKER.md` section 24.
Signed upload to App Store Connect: `game/docs/IOS_RELEASE.md` (workflow `ios-release.yml`, started by a tag `ios-v<version>`). **Never run on a Mac yet.** The owner entered the four GitHub secrets on 2026-12-22; the build's first step checks them and names one of the wrong kind (tracker section 86). The tag `ios-v1.9.7` was pushed on the owner's word on 2026-12-22, and GitHub cancelled the job after 15 minutes without ever giving it a Mac ("The job was not acquired by Runner of type hosted"; the same happened to `ios-check.yml` on 2026-12-21). Both iPhone workflows now ask for one of GitHub's Intel Macs (`macos-26-intel`), and the tag was pushed again on that commit (tracker section 95). That run got a Mac at once and stopped at the key check: `APPLE_TEAM_ID` and `ASC_KEY_ID` hold the same text. The owner corrected the secrets and ran it again: **the first iPhone build, 1.9.7 (build `202612230325`), was signed by Apple and uploaded to App Store Connect on 2026-12-23** (tracker section 95). Before a release to players: the privacy policy says nothing about iPhone or iCloud saving yet, and the store page needs a support address. Every further iPhone tag needs the owner's word. **The game guide for 1.9.7 is half done and was stopped by the owner: tracker section 94, last bullet.**
**Owner, 2026-12-22 in the evening: "Push and tag for both Iphone and android new version". The wait for the backlog (section 2, top) is lifted for 1.9.7.**
**1.9.7 as released:** the Android tag `v1.9.7` is on `b0010bd0` (the owner signed its Google Play bundle on 2026-12-22). The iPhone tag `ios-v1.9.7` is on the commit after it: the same game, only the two iPhone workflows and these notes differ. The local branch `ios-1.9.7` is an older state and is not used.
**1.9.8 as released (2026-12-23, tracker 102):** the Android tag `v1.9.8` is on `ec206eae`, the iPhone tag `ios-v1.9.8` on `0fe7d313`, the commit after it: the same game, only the two iPhone workflows differ. **the build passed in 11 minutes and version 1.9.8, build `202612231526`, is in App Store Connect.**
**Saving to iCloud (in the iPhone app from 1.9.7 on):** `ios/App/App/AppleCloudPlugin.swift`, `src/game/appleDrive.ts`, tracker section 84. Never compiled or run on a device; the signed build gives the app its iCloud permission in a step of its own and refuses to upload without it. Before release: a paragraph in the privacy policy (publishing it needs the owner's permission), words in the game guide, and a first try on a real iPhone.
The owner's step-by-step guides for App Store purchases, Google AdMob and putting the friends server online (browser only, tracker 90) are in `game/docs/store_guides/` (`bash make.sh <folder>` prints them to PDF with Edge); the PDFs lie in the folder `store-guides` beside this repository. The owner wants a clickable link for every page a guide names (tracker section 85); the AdMob guide does not have them yet.

## 1. Status

| Phase | State |
|---|---|
| 0-4 | Done |
| 5 Expanded Biomes | Done: five biomes, 4,984 Mochi and 24 Adventure Mochi, plus 180 Winter Mochi; cloud travel |
| 6 Mochipedia, awards, daily gift, goals, tutorial, decorations | Built and browser-tested. **Reward amounts and decoration prices are provisional** |
| Large towns (tracker 65, 66) | Built and tested, unreleased. Every biome starts small and can be expanded from level 25. Ask `data/places.ts` for positions. The storybook card displays (8 cards) and the five painted concert stages stand on the larger maps (tracker 68). The concert is built (tracker 69): band, soundcheck, four songs, lights, crowd, encore; only in expanded towns. **Next: the owner watches test concerts (Dev tools: "Test concert on each stage") and decides changes and the encore song; then guide, news PDF and release 1.9.4.** |
| 7 Android | GitHub builds the tester APK and the Google Play bundle from a tag (`game/docs/ANDROID.md`). Earlier: `v1.9.6` (1.9.4 plus the missing Angel, Fairy and Elemental egg pictures; 1.9.5 was 1.9.4 numbered up for Google Play; 2026-12-21: cards, larger towns, card displays, concerts; game guide and what's-new PDF remade for 1.9.5). **Latest: `v1.9.8` (2026-12-23, tracker 102), before it `v1.9.7` (2026-12-22, tracker 95); the owner signed both Google Play bundles. Every tag needs the owner's word** (version set in `game/package.json`, tracker sections 51 to 55). **No phone test reported yet** |
| 8 Monetization | Purchases are built for both stores with the project's own plugins (`src/core/purchases.ts`, `ios/App/App/AppleStorePlugin.swift`, `android/.../PlayStorePlugin.java`); every pack says "Soon" until its product exists in the store (ids in `src/data/products.ts`, the owner's steps in `docs/store_guides/apple_purchases.html`). Never tried on a real phone. Real ads are not wired: release builds show no ads. The AdMob plugin install is parked in `git stash` ("admob install, not part of 1.9.7"); the owner's AdMob guide is `docs/store_guides/admob.html`. Prices, amounts and ad rewards are provisional |

Saves are version 24 (22 shipped in 1.9.1). Cooking, ingredients, journeys, hatching fruit and the bag work in all five biomes (tracker sections 15 and 16). Eggs are sold by the Mochi Egg Merchant; the hatchery only hatches (section 17). Before it: 240 Mochi in Sprout Meadow, the slot machine (since replaced by three machines), choosing eggs from the bag, and day and night (tracker section 12).

## 2. Next tasks

**Owner, 2026-12-22 in the evening: "Push and tag for both Iphone and android new version": 1.9.7 was tagged for both, so the wait below is lifted for 1.9.7. Earlier that day (replacing "upload 1.9.7 to App Store Connect today"): no iPhone or TestFlight build until the whole backlog is finished.** Their words: "I need you to build a wire the decoration seller before publishing to iphone after the friend biuld. all backlog work I need you to finihsh before we build for test flight". Order: friends first, then the Decoration seller, then the rest. The backlog as shown to the owner that day (my reading of "all"):
1. **Friends** (tracker 76, 77, 89 onward): codes, requests, the button with its letter, online dots, coin bags and trading Mochi and cards (tracker 89; wording is the owner's: offering, offers back, "Accept trade", never "give") are built and switched off in releases. To build: visiting a friend's biome. Owner still decides the trade numbers and whether rarity limits a trade. Owner: put the server online (`server/README.md`; the owner deploys, never the assistant), approve the page's look and the coin bag numbers, say "add in friends feature" before any release build gets `VITE_FRIENDS_URL`; privacy policy and the stores' privacy answers first.
2. **Decoration shop: built** (tracker 93). Three places, each filled again 12 hours after it was bought. Still the owner's to confirm: the price of a decoration (one hour of income, mine) and the drawings left out. Owed: an in-game showing of the Decorator's full animation.
   **New interface: built** (tracker 94). Open picks of the owner: paintbrush 1 to 12, Mochi symbol 1 or 2, gem 1 to 4, name plates on the map, and the right "Bamboo calm" file. Fishing: every kind bites at any hour now (owner); the Golden Wishfish stays rare (one cast in 40), so one player in ten needs more than 100 casts for all eight kinds: a help for kinds never met would be the owner's to decide. The game guide is not remade for any of this yet.
3. **ReaderGecko: built** (tracker 99): the last Glitched Encrypted Mochi of every town (own egg number per town, counts in the town's Mochipedia totals, sets and awards: the owner's order of 2026-12-23); hatch reveal (stands about a second, sits, reads, turns a page); reads beside water decorations and wind chimes, earns no coins, builds only when nobody else is free and then far faster than anyone (owner 2026-12-23; 5 times is a stand-in). Released in 1.9.8 with the stand-ins (share one in ten Glitched Encrypted hatches, building 5 times as fast): ask the owner before changing them. Still the owner's: whether he gets a Mochi Card.
4. **400 new Mochi** (tracker 81): join the roster (append only); the Halloween and Easter ones stay out; home capacity numbers.
5. **Real ads: built, switched on since 1.9.11** (tracker 105, `game/docs/ADS.md`): the owner approved the rewards on 2026-12-23; still needed: the privacy policy, the AdMob messages and both stores' data forms, then `REAL_ADS`.
6. **Owner decisions owed, to ask again with pictures:** tutorial wording, fruit trees design, Egg Merchant odds.
7. **Translation: built, 26 languages** (tracker 96, `game/docs/TRANSLATION.md`; the owner left Traditional Chinese out). Machine-written, no native speaker has read them.
8. **iCloud saving** (tracker 84): never compiled; its first real test is the first TestFlight build.
9. **Store page** (`game/docs/store_page/README.md`): screenshots after the backlog, a support address, privacy policy words for iPhone (written 2026-12-23: `store-listing/privacy-page-iphone-text.txt` beside the repository; not published, that needs the owner's permission), age rating and App Privacy answers.
10. **Small fixes:** "a Abyssal pack" / "a Epic pack" in `goalPanels.ts`; tiny text in long award rows; the Mochipedia's header count leaves out Adventure Mochi; guide pictures and page links for the AdMob guide.
11. Game guide, what's-new PDF, release notes and version for whatever goes out. For 1.9.8: "What's new" lines are in `store-listing/whats-new-1.9.8.txt` beside the repository; the game guide was not remade (stopped by the owner).

**Owner, 2026-12-21, adventure areas:** every area gets at least 3 more people with a quest and a mini game. Done for Palm Village (tracker section 62) and, 2026-12-22, for eight more areas (section 78). Their Hearts and coins are still the provisional `LAND.side...` numbers: owner decision.

**Owner, 2026-12-21: the next update is friends, family eggs, trading cards and wider biomes. Brief, order and open input: `game/docs/FRIENDS_AND_CARDS_PLAN.md`.**

**Open after 1.9.2 (2026-12-21):** all 10 adventure places and the Angel, Fairy and Elemental Mochi (item 8b) are built. The pace is decided and built (Petal Creek after about 18 h, tracker section 55, in 1.9.3). Owner decision: the provisional Hearts, coins and egg goals of the lands (`game/src/data/lands.ts`).

**Owner, 2026-12-20: push an Android update (1.9.1) before building any more Adventure. This replaces the earlier order below about waiting with the release.** After it: Paradise Island (9b), when the owner returns to it.

**Earlier order: no release build until these are in: coin pusher machine (item 8, done), Adventures (item 9, built, waits for the owner's play test), then angel Mochi (item 8b) with its roads, visiting Mochi and the other mechanics. The owner gives input at every design step.** All four machines are on the map (tracker sections 39 and 41). The coin pusher is done; Adventures is next (owner, 2026-12-20).

1. Owner: approve or change the Phase 6 numbers (`game/src/data/goals.ts`); the ad reward is approved.
2. Test the latest build on a phone (checklist in `game/docs/ANDROID.md`). The Android SDK is not installed on the owner's computer; GitHub does the building.
3. Late game: incomes pass 1e15 around day 60. Decide whether ordinary numbers are enough or a big-number library is needed.
4. (Done 2026-12-19: new splash and main menu, see tracker section 14.)

5. Owner to confirm the new egg prices (asked for cheap normal eggs on 2026-12-19; tracker section 21): curve `25 x (1 + n/10)^2`, 12x per finished lowest rarity, Rare egg 10x, Legendary egg 40x. Merchant chances and countdowns are approved.
6. Test build `v0.1.0-test.4` was tagged 2026-12-19 (cooking in all biomes, egg merchant, new home screen icon): collect feedback from a real phone.

7. Winter Mochi Fest (tracker section 22): the owner tries it on a phone. Nothing has to be created in a store for it: the half-price Crystal packs are gone (owner, 2026-12-22, tracker 91).

8. (Done 2026-12-20, tracker section 41) Coin pusher machine (owner's brief 2026-12-20; build only after the capsule, vending and claw machines are finished; the owner gives design input at every step, as with the other machines):
   - A full physics coin pusher: dropped coins push eggs, coin packs, Mochi fruit and ingredient baskets off the edge; new prizes are added from time to time.
   - A fully animated machine like the other three, Mochi Hollow "Mochi paradise" theme; the game is zoomed in like the Bunny Claw.
   - A button drops a coin, the joystick moves where it drops; tap for one coin, hold for one coin a second. Play goes on until the player closes it (small close button, top right). The coins left to play are always shown on screen.
   - Cost: 2 x (coin income per minute) coins buys 250 coins to drop (was 100; owner, 2026-12-20); 10 of these coin plays a day, refreshing every 2 hours (exact refresh rule to confirm with the owner). When they are used up, offer 150 Crystals for 100 coins to drop.
   - Still to design with the owner: the machine's look, prize mix and odds, how often prizes are added, how physics stays fair when the reward rules (not the animation) must decide prizes, and saving a game in progress.

8b. Angel Mochi (owner, 2026-12-20; after Adventures): 20 new angel-like Mochi, similar to Angelbun, for every rarity in every biome (12 x 5 x 20 = 1,200). The owner approves all of them: send them in sets, one phase at a time, and apply tweaks before the next set. Start with one small set to settle the look. Estimated from earlier batches at about 5,500 generations; confirm the spend after the first set.
9. Adventures (BUILT 2026-12-20, tracker section 42; awards are provisional until the owner decides; 4-5 roads per biome, characters walk in on them; the owner inputs all mechanics, characters and tasks throughout): roads leaving each biome; visiting Mochi with a notification icon; the player steers a Mochi by joystick with 5-10 duplicates following; themed towns and tasks (cooking, bridge repair, house building, lost gems, mini games); procedural maps that never block the way; an awards screen; duplicates may stay; pause and leave any time, state survives closing; never breaks normal play or saves; some Mochi are aquatic, Forged ones fire-like.
9a. New village tasks (owner, 2026-12-20; next after the Mochipedia book):
   - **Egg gathering:** a visitor's "I need help" quest: gather eggs around the village, then hatch them on a short timer of about 3-7 seconds so more Mochi live in the village. The hatched Mochi do not come home with the player.
   - **Food cart:** villagers walk up to a food cart, 3 to 5 in line, and order new dishes. The player cooks them (cooking mini game). The cart provides all ingredients; none of the player's own are used. Everyone is happy.
9b. Adventure map. **BUILT 2026-12-21: the map, and Paradise Island's Beach with Captain Coco (tracker section 48).** Next: Palm Village, after the owner has played the Beach. The Seashell Egg and its Mochi still need drawings and approval. The owner's original words and the design:
   - The visitors' adventures stay as random events. Finishing the first one unlocks the Adventure map (`adv.done >= 1`).
   - The Map menu gets a glowing purple button "Adventure Mode". It opens a real, large map (not one portrait scene) that can be dragged left and right and zoomed out.
   - Everything is under purple clouds except the first open area, "Paradise Island"; the camera starts there. The first area to unlock after it is "Mystical Forest". Each open area can be tapped and visited with the Mochi chosen for the adventure.
   - Paradise Island: a fairly large island, three characters with quests. One chosen Mochi goes; duplicates do not come along or stay there (owner changed this the same day, see tracker section 43 for what duplicates do now).
   - **Owner, 2026-12-20: work on the map starts again, Paradise Island first.** Progress there is kept for good; several characters give quests, with mini games on some of them, that make the island better for the Mochi living there. Certain quests unlock ultra rare eggs whose Mochi exist only there.
   - PROPOSED, NOT APPROVED (names and numbers are ideas): Island Hearts open Beach, Palm Village, Lagoon, Jungle, Volcano Hot Spring; five islanders (Captain Coco pier, Chef Mango food cart, Nana Pearl egg gathering, Finn lagoon, Luma jungle); mini games fishing, pearl diving, music stones, lantern path, coconut catch, boat race; five Paradise Eggs plus a Golden Tide Egg, only from playing. First step: Beach and Palm Village with three islanders. The owner said yes to one sample on 2026-12-20: drawn (42 generations), `work/raw/paradise/sample.png` (page: `sample.html`, serve the repository root). The owner saw it and said "before building the beach, fix" the journeys first (done, tracker section 47); the Beach with Captain Coco is next. Heart costs shown to the owner as ideas: Palm Village 10, Lagoon 25, Jungle 45, Volcano Hot Spring 70.

No other PixelLab drawing is outstanding. Do not redraw finished art or spend generations without the owner's approval.

## 3. Known gaps

- Never run on a phone: pinch zoom, frame rate, audio, Back, screen edges.
- Days for gifts and goals change at midnight UTC on the saved game clock.
- The test ad works only in development builds; release builds have no ad provider.
- Music: made and owned by the owner (confirmed 2026-12-19). No rights question is open.
- New Mochi have a front view and an idle only; other motion is engine-driven, by design.

## 4. Approved decisions (do not change without the owner)

**Egg merchant** (2026-12-19, `game/src/data/eggShop.ts`): ten eggs, swapped every 4 h. Rare egg 4% per spot, 10x price, 30 min restock. Legendary egg 0.4%, 40x, 2 h, from hatchery level 3. Normal egg 5 min. A rarity whose Mochi are all home no longer hatches in that biome, and its chance passes to the next rarer one.

**Winter Mochi Fest** (2026-12-19, `game/src/data/winter.ts`): November 30 to January 31 every year; 25% off everything bought with coins (Crystals are never discounted: owner, 2026-12-22, tracker 91); 180 Winter Mochi that hatch only then; one Legendary Winter egg as a visit gift. Winter egg: 1.5x a normal egg, one per biome every 5 minutes.

**Engine and art**
- Phaser 4 + TypeScript. Keep it Capacitor-ready. Steam is later work.
- Painted world, pixel-art Mochi, eggs and incubator. Never show a painted and a pixel version of the same species.
- Every species: front + idle. Only featured Mochi get more drawn animation.
- No growth stages, merging, sacrificing or evolution.
- Expanded map (2160×3840) with pinch zoom.

**Gameplay and economy**
- 12 rarity tiers in every biome, 2× income per tier. The first 180 species are 3 per tier per biome (`game/docs/roster_proposal.json`, order is fixed); Sprout Meadow has 20 per tier.
- Day and night follow the real clock. Mochi nap 1.3× longer at night; this never changes income.
- Balance proposal E (its egg price, +20% per Mochi, was replaced on 2026-12-19 at the owner's request): upgrades +90% per level (`game/docs/BALANCE_PROPOSAL.md`).
- Pity: Rare or better by egg 8, Legendary or better by egg 30; a quick hatch counts double.
- Prices and pay ×1,000 per biome. The next biome opens at level 20 of the one before.
- Rarity is fixed when incubation starts. Rewards are never decided by an animation.
- Mochi pick their own work, play, rest and sleep, out of step with each other.
- Offline earnings are capped at 12 hours.
- Travel: clouds rise, cover the screen, then float away to show the new map.
- Ads: 3, then a 25-minute countdown on the game clock.

**Approved 2026-12-23:** each Shop ad pays 10 minutes of income (at least 100 coins) plus 1 Crystal. The numbers are in `ADS`, `src/data/economy.ts`.

**UI:** text must never touch or overlap any UI element, on any screen. Numbers: plain to 999, K/M/B/T to 999T, then scientific. Use the helpers in `src/ui/fit.ts` and `src/ui/format.ts`.

**Standing rules**
- The shop code exists (tracker section 20) but sells nothing until the owner creates the products in Play Console. Product contents and prices are provisional. Product ids are permanent.
- No real-money purchases, publishing, deploying or paid services without the owner's clear yes. Never spend Crystals automatically.
- Ask before large PixelLab spending and before finalizing prices, odds or unlock levels (simulate first).
- Never change existing ids, egg indices or species order, and never edit a shipped migration.
- No Frog Kitchen assets, layouts or look-alikes. No names or designs from other franchises.
- Never put secrets or tokens in the repository or chat.

## 5. PixelLab allowance

- Balance on 2026-12-19: **1,948 generations**. The Winter Mochi used 836; the owner allowed going below the reserve for them.
- Any further spending needs the owner's approval. Keep at least **2,000** in reserve.
- Log every spend in `game/public/assets/mochi_hollow/manifests/pixellab_jobs.jsonl`.
- The owner signs in to PixelLab; no token is stored in this project.

## 6. Build and test

From `game/` (Node 24+):

```
npm install
npm run typecheck
npm test
npm run build
npm run dev
```

Expected: type check clean, 149/149 tests, build reports "staged 1479 assets, 38.6 MB". Optional: `py -3.13 -m unittest discover -s tools -p "test_roster_progress.py"` (6 tests).
If the type check crashes without naming a file, the folder path is too long for Windows: clone to a shorter path.
In development, `hud.devAudit(name)` must return 0 hits for every screen at 375×740.

## 7. Architecture

```
HANDOFF.md, AGENTS.md    start here
game/                    the game
  src/main.ts            Phaser setup: Boot → Splash → Title → World + Hud, Clouds on top
  src/data/              settings only: rarity, biomes, stations, prices, species, egg index
  src/game/              rules with no Phaser drawing
    economy.ts           all game rules and the GameState type
    ledger.ts            every coin and Crystal change goes through here, with unique ids
    clock.ts             game clock that cannot run backwards
    save.ts              save, backup, validation, migrations
    service.ts           the one owner of live state; scenes listen to its events
  src/scenes/            screens (WorldScene = map, HudScene = all panels)
  src/world/             map builder, walking, Mochi behaviour, station views
  src/core/              pixel art loader/actor, settings, ads, asset registry
  src/ui/                theme, text fitting and overlap check, number format
  tests/                 node:test suites
  tools/                 simulators (.ts) and art tools (.py); roster/ = species specs
  docs/                  tracker, balance and pacing reports, previews
  public/assets/         shipped and development art, sound, fonts
work/raw/roster/<biome>/ new art: ref/ (approved concept), front/, idle/
assets/, scripts/, deliverables/   first art pilot and its scripts (history)
inputs/                  original asset packs (source material, never shipped)
```

Flow: `WorldScene` and `HudScene` call `economy.ts` functions on `game.state`, then `game.commit()`, which saves and emits `'changed'`. Only the current biome's art is kept in memory.

Third-party packs and licences: `game/licenses/THIRD_PARTY_SOURCES.md`.

Added since: `src/data/goals.ts` (Phase 6 numbers), `src/game/goals.ts` (its rules), `src/ui/goalPanels.ts` (its panels), `src/data/shipped.ts` + `tools/stage.ts` (what a release contains), `src/core/native.ts` and `src/core/device.ts` (phone behaviour).
