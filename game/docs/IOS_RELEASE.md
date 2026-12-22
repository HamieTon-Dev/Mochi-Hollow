# iPhone and iPad release

`.github/workflows/ios-release.yml` builds the app on one of GitHub's Mac machines, lets Apple sign it, and uploads it to App Store Connect. No Mac is needed. It never submits the app for review: the owner does that on the website.

**Status (2026-12-22): written, never run.** It cannot run until the four secrets below exist, and the first run may need fixes.

## Once: what the owner sets up

1. **The app's id.** The app in App Store Connect must have the bundle ID `dev.hamieton.mochihollow`. If the app there was made with another id, say so before the first build: the id in the project has to match.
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

## Every release

1. The version is the one in `game/package.json`. Push a tag `ios-v<version>`, for example `ios-v1.9.7`. (Or press Run workflow on the Actions page, once the workflow file is on the default branch.)
2. About 20 to 30 minutes later the run is green and the build is with Apple. After Apple has processed it, it appears in App Store Connect under TestFlight.
3. On the App Store Connect website: test it through TestFlight, then choose the build for the new version and submit it for review.

The build number is the minute of the build (for example `202612221530`), so every upload is newer than the last.

## What the build does not do

- It does not create the in-app purchase products. They must exist in App Store Connect with the ids in `docs/ANDROID.md` before the shop can sell them; until then every pack shows "Soon".
- It does not put real ads in the game. The ads are still the test stand-in.
- It does not test anything on a real iPhone. A purchase with an Apple sandbox account has never been tried.

## If the upload step fails

- "Cloud signing permission error" or "No signing certificate": the API key is not an Admin key. Make a new one with the Admin role and replace `ASC_KEY_ID` and `ASC_KEY_P8`.
- "No profiles for 'dev.hamieton.mochihollow'": the bundle ID is not registered for this team, or the app in App Store Connect uses another id.
- A message about entitlements: the app is built unsigned and signed by Apple afterwards, which works as long as the app needs no special permissions. If one is added later (push messages, iCloud), the build step must sign too.
