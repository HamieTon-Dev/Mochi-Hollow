# Android build (Phase 7)

The Android project is in `game/android` (Capacitor 9). **No APK has been built or run on a phone yet**: the PC used for Phase 7 has no Android SDK.

## Needed once
- Node 24 or newer, and the JDK 21 that comes with Android Studio.
- Android Studio with Android SDK platform 37 (its licences must be accepted by the owner).

## Build a test APK (Windows, from `game/`)
```
npm install
npm run android:debug
```
The APK lands in `android/app/build/outputs/apk/debug/`. `npm run android:sync` only refreshes the web files, for running from Android Studio.

## Test releases (built by GitHub)
Push a tag such as `v0.1.0-test.1`. `.github/workflows/test-release.yml` runs the tests, builds the `preview` app, and publishes it as a GitHub pre-release with the notes in `docs/TEST_RELEASE.md`.
- `preview` is a production build: no dev menu, frame counter, console hooks or test ads, and not debuggable. `tools/check_release.ts` stops the release if any are found.
- It is named "Mochi Hollow" like the real app (owner's choice) but has its own id, `dev.hamieton.mochihollow.test`, so both can be installed.
- Each build is signed with a throwaway key, so testers must uninstall the old one first and lose their progress. A lasting test key has to be made by the owner and stored as a GitHub secret.
- Google Play testing tracks need the `.aab` from the same release. It uses the real id `dev.hamieton.mochihollow` and is unsigned. The owner signs it with `tools/sign-for-google-play.cmd`, which makes the upload key on first use in `%USERPROFILE%\MochiHollowKeys` (never in the repository or on GitHub). The version code is the GitHub run number, so it always goes up.
- The repository is public, so its releases are public too.

## What ships
`npm run build` copies only the files the game loads (496 files, 17.6 MB; the build is about 20 MB, was 136 MB).
The list is `src/data/shipped.ts` plus the path rules in `tools/stage.ts`. `tests/stage.test.ts` fails if source code names a pack asset that is not on it.
Development tools, debug hooks and the test ad are not available in release builds.

## Phone behaviour
- Upright, sideways or turning with the phone: the Screen setting (`ScreenTurnPlugin.java`). From Android 16, large screens ignore a fixed direction unless the app is marked as a game (it is, in the manifest). Screen edges (camera, gesture bar) are kept clear: `src/core/device.ts`.
- Back closes the open window, then the open panel, then sends the app to the background: `src/core/native.ts`.
- The game saves when it leaves the screen. Back after 5 minutes or more: the welcome-back report appears.
- Settings has a battery saver (30 frames per second).

## Measurements (desktop PC, browser at 375x740, whole map on screen)
| Mochi | Frames per second | Work per frame, average | 95th percentile | JS memory |
|---:|---:|---:|---:|---:|
| 25 | 240 (screen limit) | 1.1 ms | 1.4 ms | 78 MB |
| 50 | 240 | 1.3 ms | 1.5 ms | 89 MB |
| 100 | 240 | 1.6 ms | 2.0 ms | 91 MB |
| 200 | 240 | 2.2 ms | 2.6 ms | 90 MB |

Development build. Work per frame is CPU time only. Textures in memory: 51-65 MB. First load of the release build: about 10 MB in 160 files.
Cost grows slowly with Mochi; most of it is fixed (scenery and interface). These numbers do **not** predict a phone, where the graphics chip is the likely limit.

## To check on a real phone
Frame rate at 25/50/100/200 Mochi, memory, start time, pinch zoom, sound after switching apps, Back, notch and gesture bar, battery use over 15 minutes.

## Before any store release (owner)
- App id `dev.hamieton.mochihollow` is permanent once published. Confirm or change it first.
- Signing key: create and keep it outside the repository (`*.jks`, `*.keystore` and `keystore.properties` are ignored).
- Privacy policy: https://hamieton-dev.github.io/Mochi-Hollow-Privacy-Policy/ (source: the public repository `HamieTon-Dev/Mochi-Hollow-Privacy-Policy`, branch `gh-pages`; keep it public. The older copy on this repository's own `gh-pages` branch can go once Play Console uses the new link). Since 2026-12-19 it covers optional purchases and says there are no ads or analytics: update it BEFORE releasing ads, analytics or online features.
- A real ad provider (Phase 8), store listing.

## Turning on cloud saves (owner, in Play Console)
Cloud saves (`src/game/cloudSync.ts`, `CloudSavePlugin.java`) stay off and hidden until the project number is filled in.
**Done on 2026-12-23, in the owner's browser:** project "Mochi Hollow" (number 70154431739), Saved Games on, consent screen, Android credential, both test tracks as testers, and the number in `games.xml` (from the version after 1.9.9). **Still open:** publishing the Play Games Services project and the consent screen (owner's yes; Saved Games cannot be switched off afterwards), step 6, and a try on a real phone.
1. Play Console > Mochi Hollow > Grow users > Play Games Services > Setup and management > Configuration. Choose that the game does not use Google APIs yet, and make a new project.
2. Properties: turn **Saved Games** on and save.
3. Add credentials: type Android, package `dev.hamieton.mochihollow`. Make the OAuth client with the **App signing key certificate** SHA-1 (Test and release > App integrity > App signing), not the upload key.
4. While testing: add the testers' Google accounts under Testers. Publish the Play Games Services project before the public release.
5. Put the number under the game's name (Project ID, digits only) in `android/app/src/main/res/values/games.xml` and make a new build.
6. Before release: mention the cloud save in the privacy policy and the Data safety form.
It only works in the app installed from Google Play. The tester APK has another id and key, so it is always off there.

## Turning on real purchases (owner, in Play Console)
Until these steps are done the shop says that nothing is for sale.
1. Set up a payments profile (Play Console asks for it under Monetize).
2. Upload a build that contains the shop to a test track. Test build 5 is the first one.
3. Under Monetize with Play > Products > One-time products, create each product with **exactly** this id. An id can never be changed or used again.

| Product id | Name | Suggested price | Contents |
|---|---|---:|---|
| `starter_pack` | Starter Pack | $2.99 | 300 Crystals, Blossom Basket; once |
| `crystals_150` | 150 Crystals | $0.99 | |
| `crystals_500` | 500 Crystals | $2.99 | |
| `crystals_1000` | 1,000 Crystals | $4.99 | |
| `crystals_2500` | 2,500 Crystals | $9.99 | |
| `crystals_6000` | 6,000 Crystals | $19.99 | |
| `crystals_18000` | 18,000 Crystals | $49.99 | |
| `supporter_pack` | Supporter Pack | $4.99 | 800 Crystals, 3 eggs (Abyssal or better), Golden Dome, Crystal Dome, thank-you line; once |

   In the App Store the two one-time packs have other ids: `starter_pack_once` and `supporter_pack_once`, both Non-Consumable (`APPLE_IDS` in `src/core/purchases.ts`).
   `starter_pack`, `supporter_pack` and `remove_ads` exist there as Consumable by mistake and are never submitted.
   Leave "multi-quantity" off. `remove_ads` waits until the game has real ads.
4. Add your own account under Settings > License testing, then install from the test track. Testers pay nothing.
5. Try: buy a pack, buy it again, cancel, the slow test card, close the game during payment, reinstall and Restore purchases.
6. Before selling: update the Data safety form and the content rating answers (the privacy policy already covers purchases).
