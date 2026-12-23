# iPhone and iPad release

`.github/workflows/ios-release.yml` builds the app on one of GitHub's Mac machines, lets Apple sign it, and uploads it to App Store Connect. No Mac is needed. It never submits the app for review: the owner does that on the website.

**Status (2026-12-23): it works.** The first build, 1.9.7 (build `202612230325`), was signed by Apple and uploaded from one of GitHub's Intel Macs (`macos-26-intel`) in 13 minutes. With `macos-latest` (Apple-chip Macs) the job was twice cancelled after 15 minutes without ever getting a Mac. To build the same version again after a change of the secrets, press "Re-run all jobs" on the run (GitHub > Actions > iOS release).

## Once: what the owner sets up

1. **The app's id.** Register the App ID `dev.hamieton.mochihollow` (developer.apple.com > Identifiers > the plus button > App IDs > App, Explicit) and tick **iCloud** in its list of capabilities (keep "Include CloudKit support"; no container is needed). In-App Purchase is on for every App ID. Then create the app in App Store Connect with that bundle ID. If an app there was made with another id, say so before the first build: the id in the project has to match. (Owner, 2026-12-22: registering it now.)
2. **An API key.** App Store Connect > Users and Access > Integrations > App Store Connect API > Team Keys > the plus button. Name it "GitHub", role **Admin** (Apple only signs in the cloud for Admin keys). Download the `.p8` file: Apple offers it once. Note the **Key ID** beside the key and the **Issuer ID** above the list.
3. **The Team ID.** developer.apple.com > Account > Membership details: 10 letters and digits.
4. **Four secrets on GitHub.** The repository > Settings > Secrets and variables > Actions > New repository secret:

   | Name | Value |
   |---|---|
   | `APPLE_TEAM_ID` | the Team ID |
   | `ASC_ISSUER_ID` | the Issuer ID |
   | `ASC_KEY_ID` | the Key ID |
   | `ASC_KEY_P8` | the whole text of the `.p8` file (open it in Notepad, copy everything) |

   Enter them only on that GitHub page. Never in a chat, a file in the repository or an e-mail. Keep the `.p8` file somewhere safe and off the repository.

   On Windows the `.p8` file does not open by double-click. Open Notepad first and use File > Open with "All files", or put its text on the clipboard without showing it:
   `Get-ChildItem "$env:USERPROFILE\Downloads\AuthKey_*.p8" | Sort-Object LastWriteTime | Select-Object -Last 1 | Get-Content -Raw | Set-Clipboard`.
   The Key ID is also the part of that file's name after `AuthKey_`.

   **The build checks the four in its first step** (added 2026-12-22, after the owner was unsure what belongs in which box): each must be there and be of the right kind. Team ID and Key ID: 10 capital letters and digits. Issuer ID: 36 characters with four dashes. The key: from its BEGIN line to its END line. A space or a line break that came along when pasting is forgiven (the later steps use the cleaned values `TEAM`, `KEY_ID`, `ISSUER`). A wrong one is named within seconds; only its length is printed, never its value. The three ids are handed to that step only, no longer to the whole job.

## Every release

1. The version is the one in `game/package.json`. Push a tag `ios-v<version>`, for example `ios-v1.9.7`. (Or press Run workflow on the Actions page, once the workflow file is on the default branch.)
2. About 20 to 30 minutes later the run is green and the build is with Apple. After Apple has processed it, it appears in App Store Connect under TestFlight.
3. On the App Store Connect website: test it through TestFlight, then choose the build for the new version and submit it for review.

The build number is the minute of the build (for example `202612221530`), so every upload is newer than the last.

## The app icon

- **The picture.** `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`: the official Mochi Hollow icon (the same painting as the Google Play icon in `store/icon_512.png`), 1024 x 1024, no alpha channel, square corners (Apple rounds them itself), marked as sRGB. `Contents.json` beside it names that one picture as the icon for every size (`universal`, `ios`, `1024x1024`): Xcode makes all the smaller sizes from it. The Xcode project asks for it by the name `AppIcon`.
- **To change it.** In `game/`: `py tools/ios_icon.py PICTURE` with a square picture of at least 1024 px without see-through parts. Without a picture it only marks the one in place as sRGB. The Android icons are separate (`tools/store_art/phone_icon.py`) and are not touched.
- **The check.** `node tools/check_ios_icon.ts` (also part of `npm test`, `tests/iosIcon.test.ts`) fails when the picture has the wrong size, an alpha channel, cut corners, no sRGB mark, or when the catalog or the project no longer name it. With the path of a built app it also looks inside: `CFBundleIconName` must be `AppIcon` for iPhone and iPad in the app's `Info.plist` (App Store Connect and TestFlight find the icon through it), and `Assets.car` must hold the pictures named `AppIcon`. Both workflows run it on the built app; the release workflow runs it again on the signed app just before the upload.
- **Status (2026-12-22):** the picture and the catalog are checked on Windows. The look inside a compiled app has never run: it runs the first time one of the two workflows does. If it fails there although the icon shows in the build, the check's reading of `assetutil` is what to look at first (only a missing name or a missing `AppIcon` fails the build; the count of sizes is a warning).

## What the build does not do

- It does not create the in-app purchase products. They must exist in App Store Connect with the ids in `docs/ANDROID.md` before the shop can sell them; until then every pack shows "Soon".
- It does not put real ads in the game. The ads are still the test stand-in.
- It does not test anything on a real iPhone. A purchase with an Apple sandbox account has never been tried.

## If the upload step fails

- "Cloud signing permission error" or "No signing certificate": the API key is not an Admin key. Make a new one with the Admin role and replace `ASC_KEY_ID` and `ASC_KEY_P8`.
- "No profiles for 'dev.hamieton.mochihollow'": the bundle ID is not registered for this team, or the app in App Store Connect uses another id.
- "Provisioning profile ... doesn't include the com.apple.developer.ubiquity-kvstore-identifier entitlement": iCloud is not ticked for the App ID (step 1 above). Tick it, save, run again.
- "iCloud permission missing" (the workflow's own check): the signed app came out without the iCloud permission. See "Saving to iCloud" below; the way the permission is carried through the unsigned build then needs another approach (signing at build time).

## Saving to iCloud (from 1.9.8)

- **What.** `ios/App/App/AppleCloudPlugin.swift` keeps one value, the packed save, in the player's iCloud key-value storage (`NSUbiquitousKeyValueStore`, key `save_v1`, zlib, at most 1 MB; a save with 600 Mochi packs to about 55 KB). No sign-in screen, no server, no CloudKit container or schema. `src/game/appleDrive.ts` wraps it as a `CloudDrive` for the same `CloudSync` that Android uses, so the rules are the same: saves are never merged, progress on one device moves by itself, progress on two devices apart is the player's choice.
- **Why the wrapper counts saves.** iCloud keeps whichever device wrote last and tells nobody. Every value therefore carries how many saves each device has written; a device that reads a value without its own last save in it reports a conflict, and the game asks. A save that holds nothing new is not written again, so the count only rises with real play.
- **A new phone.** The first read waits up to six seconds for iCloud to bring the save. A game nobody has played is never written, and an untouched game takes the cloud's save without a question.
- **What iCloud does not tell.** An app with only key-value storage cannot ask whether the device is signed in to iCloud. Without an account the save simply waits on the device. Settings in the game therefore say "iCloud save: on ... as long as iCloud is switched on for this device". "off" is shown only when the build may not use iCloud at all.
- **The permission.** `ios/App/App/App.entitlements` asks for `com.apple.developer.ubiquity-kvstore-identifier`. The release workflow builds unsigned, so it writes that permission into the app with an ad hoc signature before Apple signs it, then signs once into a file, checks that the signed app holds the permission, and only then uploads. If a permission is ever added to `App.entitlements`, add it to that workflow step too (the step fails if the two differ).
- **Status (2026-12-22): written, never compiled, never run.** The rules are tested (`tests/appleDrive.test.ts`, with a stand-in that behaves like iCloud: last writer wins, the first download drops what the device wrote). The Swift file has not been through a compiler yet (the iOS check on GitHub does that on the next push), and nothing has run on a real iPhone.
- **Privacy.** The save lies in the player's own iCloud, which the developer cannot read, so Apple's App Privacy answers do not change for it. The privacy policy should say that the game keeps a copy of the saved game in the player's iCloud and how to remove it (Settings > the player's name > iCloud > Manage Account Storage > Mochi Hollow).
