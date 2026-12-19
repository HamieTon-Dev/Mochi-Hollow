# Mochi Hollow (Phaser 4 + TypeScript + Vite)

Run in a terminal from this folder:

    npm install
    npm run dev        # http://localhost:5173
    npm run build      # type-check + production build into dist/

Flow: Boot -> Splash (HamieTon.dev card, Mochi Hollow splash, melt) -> Title -> Hollow (preview only).
Tap / Space / Enter / Esc skips a splash hold. Settings: sound, reduce motion (crossfade instead of melt).

Capacitor/Steam readiness: `base: './'` (relative URLs), portrait 720x1280 design frame with
Phaser EXPAND scaling, no server calls, settings in localStorage. Not yet done: staging only the
shipped assets (public/assets/mochi_expansion is the full 120 MB development library), Capacitor
install, Android project, save system.

Assets: public/assets/startup (intro art + OFL fonts from the Godot startup pack),
mochi_expansion (Expansion + Batch2 merged with its merge tool), mochi_hollow (PixelLab Phase A pilot).
Third-party licences: licenses/THIRD_PARTY_SOURCES.md and each kenney_* folder's LICENSE.txt.

## Art rule (hybrid, chosen 2026-12-18)
Painted world, pixel Mochi. Backdrops, scenery, placeable props, splash/title key art and large
panels use the illustrated pack (smooth filtering). Mochi, eggs, hatch sequences, the incubator and
small icons use PixelLab pixel art (nearest filtering, 128px masters, feet at (64,114)). Illustrated
Mochi drawings are kept as design references and key art, never mixed in-game with the pixel
version of the same species. See previews/style_mix_compare.png.
