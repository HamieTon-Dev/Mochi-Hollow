# Mochi Hollow™ — Phase A startup prototype

This is a self-contained Godot 4 project, built on the **unchanged Phase A asset pack** supplied by the developer. The input ZIP contained artwork and Python asset scripts, not project.godot or an existing main-menu scene. The sample menu and garden are therefore demonstrations, not the full game.

## Quick start

1. Extract the complete ZIP into a new folder.
2. In Godot Project Manager, select **Import** and choose the extracted `project.godot`.
3. Open the project in Godot 4.x (tested with 4.8 stable, Compatibility renderer).
4. Press F6 while viewing a particular scene, or **F5** to launch the full startup from the configured main scene. Use F5 to see both splashes.
5. Tap/click during either hold, or press Space/Enter/Escape, to advance the intro. It also advances without input.
6. The playable demo menu opens the existing meadow artwork through **Enter the Hollow**; **Replay intro** starts the sequence again.

## Startup sequence

- **HamieTon.dev**: clean developer/studio mark on a deep charcoal background, mint terminal emblem and soft gold accent. Animated understated cursor.
- **Mochi Hollow™**: original full-bleed portrait illustration depicting Sproutbun, Bubblefin, Honeybop, supporting concept pets, and the three family eggs. The art is separate from the editable wordmark, and subtle sparkles are drawn at runtime.
- **Melt**: a CanvasItem shader reveals a real menu scene underneath while the illustrated splash recedes in rounded liquid waves. The scene has already entered the tree before the melt begins.
- **Demo menu**: responsive cream card over the existing meadow art, with a real preview button and replay button.

The default timing is approximately 5 seconds: studio short lead plus 1.2 s hold, 0.25 s fade, game 0.34 s fade-in and 2.0 s hold, then 1.15 s melt. Timing can be adjusted in the inspector on `startup/scenes/boot.tscn`. Tap-to-advance is available during holds. For a simple crossfade in place of the melt, launch with the user argument `--reduce-motion` (e.g. `godot --path . -- --reduce-motion`); connect this to your accessibility settings in the production game.

## Asset and scene layout

| Path | Purpose |
|---|---|
| `startup/scenes/boot.tscn` | Main scene / setup and configurable menu destination |
| `startup/scripts/boot.gd` | Creates the temporary root-level startup overlay |
| `startup/scripts/boot_overlay.gd` | Complete timing, tap-to-advance, scene handoff, cleanup |
| `startup/scripts/studio_screen.gd` | HamieTon.dev screen |
| `startup/scripts/game_splash.gd` | Game art and animated sparkle overlay |
| `startup/art/mochi_hollow_intro.png` | Original cover art, 941 × 1672 PNG (approximately 9:16) |
| `startup/scripts/intro_ui.gd` | Editable title treatment, fonts, shared helpers |
| `startup/shaders/mochi_melt.gdshader` | Single-pass liquid-edge transition |
| `startup/scenes/main_menu_demo.tscn` | Sample menu, replace with final main menu |
| `startup/scenes/garden_preview.tscn` | Sample garden, not gameplay |
| `startup/tests/smoke_test.gd` | Automated scene lifecycle, navigation and cleanup checks |
| `assets/mochi_hollow/` | Supplied Phase A assets, retained |
| `scripts/` | Supplied Python asset scripts, retained |

All artwork in the original archive remains unmodified. The new artwork is generated cover illustration, not a replacement for the in-game sprites. No PixelLab credits were spent. Three OFL fonts are included with their separate licenses in startup/fonts/.

## Integration

Follow CLAUDE_INTEGRATION.md. In the final game, target the actual main menu scene via the exported property. Do not replace a production project.godot wholesale; merge only the startup configuration and needed settings.

## Test results

- Godot 4.8 stable headless: startup scene successfully loaded, studio and game splash ran, demo menu loaded, melt completed, overlay cleaned up.
- The automated smoke test passes boot creation, overlay existence, scene replacement, overlay cleanup, and demo navigation in both directions.
- Reduced-motion branch completed on a headless run.
- The Compatibility renderer was used with Mesa software OpenGL to render the full intro at 720×1280 (9:16) and 432×960 (20:9), and inspect the melt and title positioning.
- Android device runtime, Android export/signing, production game systems and commercial IP registration status were not tested or verified. This is a Godot source project, not an APK.
- The ™ glyph is included as requested. It does not represent a registered trademark.

Run the smoke suite from the project directory:
```bash
godot --headless --path . --fixed-fps 60 --script res://startup/tests/smoke_test.gd
```
