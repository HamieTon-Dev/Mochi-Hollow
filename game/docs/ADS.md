# Reward ads (Google AdMob)

Only reward ads: a player taps Watch for a gift. Three places (Shop, Mochi Push, journeys); 3 ads, then a 25-minute wait shared by all of them.

| What | Where |
|---|---|
| Rules, limits, pay | `ADS` in `src/data/economy.ts`, `src/game/economy.ts`, `src/core/ads.ts` |
| Consent, loading, showing | `src/core/deviceAds.ts` (plugin `@capacitor-community/admob` 9.1.2) |
| The numbers and the switch `REAL_ADS` | `src/data/adNumbers.ts` |
| App IDs in the app files | `android/app/src/main/res/values/ads.xml`, `ios/App/App/Info.plist` (compared by `tests/realAds.test.ts`) |

## Which ads play where
- **Sample ads** ("Test Ad", may be tapped freely): the tester app from GitHub (id `….test`) and every iPhone copy from TestFlight (`sandbox` in `AppleStorePlugin.swift`).
- **Paying ads:** store apps, only while `REAL_ADS` is true. While it is false, store apps show no Watch button.
- A copy installed from Google Play's closed test counts as a store app. The owner never watches a paying ad there: test in the GitHub tester app.
- Order at the first Watch: Google's consent message where the law asks for one, Apple's tracking question on iPhone, then the ad. Nothing of the ad software starts before that. Content rating: General (G).
- The gift is paid when the ad has been watched and closed. Closed early, no ad or no internet: nothing is paid and no ad is used up.
- Where the law wants it, Settings has "Ad privacy choices".

`REAL_ADS` is true since 1.9.11.

## Before a build with real ads reaches players
1. ~~The owner approves what an ad pays.~~ Approved 2026-12-23 ("Approve the rewards"): then doubled ("Ads give double the amount of coins"): Shop 10 minutes of all towns' income, at least 100 coins, and 1 Crystal; Mochi Push one play, 250 machine coins (left alone); journeys end the journey or the rest.
2. ~~The privacy policy names ads.~~ Published 2026-12-23 on the owner's yes, with cloud saves and the App Store part.
3. ~~AdMob › Privacy & messaging.~~ The European and the US states message were published for both apps on 2026-12-23 on the owner's yes.
4. App Store Connect › App Privacy, and the Play Console's Data safety, "Contains ads" and Advertising ID answers (`docs/store_guides/admob.html`, Part H). App Store Connect must not say "Data Not Collected" for a version with ads.
   - Done 2026-12-23 on the owner's yes. Apple: six data types PUBLISHED (coarse location, device ID, product interaction, advertising data, performance: linked and tracking; crash data: neither; all for third-party advertising and analytics).
   - Google Play: target ages now 13 and up (owner's decision; no age question in the game, so never add younger ages without one), Data safety and Advertising ID saved, Ads was already "Yes". They wait under Publishing overview and are NOT sent for review.
   - Apple's age rating questions already say "Yes" to advertising (looked up 2026-12-23).
5. `app-ads.txt` at the top of the website; the apps linked to their store pages in AdMob once public. Until Google has reviewed the apps, few or no paying ads arrive.
6. One test on a real iPhone and a real Android phone with sample ads.
