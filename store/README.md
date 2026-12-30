# Google Play store graphics
- `icon_512.png`: app icon. Full square on purpose: Google rounds the corners itself.
- `feature_graphic_1024x500.png`: feature graphic.
- `icon_other_colors/`: the same icon on blue and orange.

Alt text for the feature graphic: "Happy Mochi creatures around a nest of three colorful eggs in a flowery meadow, with the name Mochi Hollow."

Made from the game's own start-screen painting. To rebuild, run in `game/` with a scratch folder that contains an empty `cut` folder:
`py tools/store_art/cut.py DIR`, then `trace.py DIR`, then `compose.py DIR` (needs Pillow, NumPy and OpenCV).

The game's menu scene uses the same cutouts: after those, run `cut2.py DIR`, then `layers.py DIR public/assets/startup/title`.

## Phone screenshots
`phone_screenshot_1` to `_4`: 1080 x 1920 PNG (9:16), taken from the release build with a late-game save. No test text, no ad buttons.
Alt text: 1 "Mochi around the food cart, egg merchant and hatchery in Sprout Meadow." 2 "A Mochi stirring batter at the food cart." 3 "Ten Mochi picked for a journey." 4 "Mochi around the egg merchant, food cart and beehives in Honey Orchard."
