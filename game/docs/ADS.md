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
   - 2026-12-23: Play Data safety is filled in as a DRAFT (not saved for review): location, crash logs, diagnostics, app interactions, device IDs collected and shared (analytics, advertising, fraud prevention); user IDs and other actions collected only (cloud saves). Ads and Advertising ID answers not changed yet.
   - Play's target ages are 6-8, 9-12, 13-15, 16-17, 18+. With children in it, Google wants an age question and no advertising ID for children; the game has neither. Waiting for the owner: 13 and up, or build the age question.
   - App Store Connect has no draft: each data type ends with "Publish". Coarse location, device ID, product interaction, advertising data, crash and performance data; none published yet.
5. `app-ads.txt` at the top of the website; the apps linked to their store pages in AdMob once public. Until Google has reviewed the apps, few or no paying ads arrive.
6. One test on a real iPhone and a real Android phone with sample ads.
