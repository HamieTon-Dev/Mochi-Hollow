# The App Store header, filmed from the game itself

Makes the product page header for App Store Connect: a looping video (3840 x 1646, 30 frames a second) and the still pictures
(3840 x 1646 and the "universal" 5244 x 2950). Every picture is drawn by the game; nothing is painted over it.

Apple's sizes and safe areas (read 2026-12-22):
https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications/

## How it works
- `cdp.mjs` drives a hidden Edge window. Its `clock()` replaces the page's clock and animation frames, so the game can be stepped one frame
  at a time (`__vt.hold()`, `__vt.frame(ms)`) however long a frame takes to draw. The date is shifted out of the Winter fest.
- `tool/film.js` runs inside the game's page (DEV build only): sizes the canvas to the real pixel size, arranges the title scene for a banner,
  steers the town's camera, and hands every stepped frame to the browser's own H.264 encoder (WebCodecs).
  A picture of the canvas has to be taken in the same breath as the frame was drawn: a moment later the canvas is empty.
- `film.mjs` is the storyboard: title, town by day, an egg hatching, the card book, sunset into night, the concert, back to the title.
  The first 60 title frames are kept and shown again at the very end, so the last frame is followed by the first: the loop has no seam.
- `mux.mjs` writes the encoder's frames into an .mp4 file (there is no ffmpeg on the owner's computer).
- `sheet.py` checks the film (size, frame count, dark frames, largest jumps, the loop seam) and makes a sheet of small frames with the safe area drawn in.
- `title_still.mjs` + `finish.py` make a still at any size and save it as PNG without transparency (Apple refuses an alpha channel).

## Running it (Git Bash, from a work folder W outside the repository)
1. Copy this folder to `$W/hdr`. Put the save to film into `$W/hdr/save/mh_save_main.txt` and `mh_settings_v1.txt`
   (a player's save is theirs: it stays on that computer and never goes into the repository).
2. Build the DEV game into `$W/devdist`, then start the helper: `node $W/hdr/server.mjs 5191 $W/devdist $W/hdr` (listens on 127.0.0.1 only).
3. Start a hidden Edge of its own: `msedge --headless=new --remote-debugging-port=9333 --user-data-dir=$W/hdr/profile --mute-audio about:blank`.
4. `node film.mjs $W header`, `node mux.mjs $W/hdr/out/header $W/hdr/out/header.mp4`, `py -3 -I sheet.py $W/hdr/out/header.mp4 sheet.jpg 30 4`.
5. Stills: `node title_still.mjs $W 5244 2950 '{"logo":{"x":1138,"y":364,"k":0.48},"cast":{"x":1095,"y":697,"k":0.44}}' uni`,
   then `py -3 -I finish.py in.png out.png 5244 2950 1921 660 1402 962 look.jpg`.

The numbers in `film.mjs` (places, camera paths) belong to the owner's Petal Creek as it stood on 2026-12-22; another town needs its own.

## Store screenshots (scouted 2026-12-22, to be taken when the backlog is in the game)
Apple's sizes (read 2026-12-22, https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/):
iPhone large 1320 x 2868, iPhone medium 1206 x 2622, iPad 13 inch 2064 x 2752; PNG or JPEG without transparency, 1 to 10 per size.
- `shots_boot.mjs` opens the game at a device's size in points with its pixel ratio (440 x 956 at 3, 402 x 874 at 3, 1032 x 1376 at 2) and walks into the town with all buttons showing.
  The picture is the browser's own screenshot, so it is exactly what that device shows (the game draws 720 units wide and the screen scales it up).
- `shots_scout.mjs <W> <name> <width> <height> <ratio>` takes three town views and eight windows (Hatchery, a hatch, Mochi Cards, Mochi Push, Mochipedia, Goals, Mochi Capsules, the Mochi list).
- Before a picture is kept: the test line at the bottom (`Hud.devText`) is made invisible; in Mochi Push the button "DEV: 3 card packs" and the ad button do not exist in a released game and must not be in the picture.
- A concert starts by itself in a grown town and darkens it: take the day pictures first, or switch concerts off in the copied settings and call `World.startConcert()` for the night picture.
- A good set, in this order: title, town by day, "New Mochi discovered!", Mochi Cards, Mochi Push, concert at night, Mochipedia.
