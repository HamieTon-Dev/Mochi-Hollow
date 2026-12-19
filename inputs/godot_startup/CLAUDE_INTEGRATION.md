# Claude Code integration prompt — Mochi Hollow startup

Paste this into Claude Code after extracting this package into a workspace accessible to Claude alongside the actual game source.

---

Integrate the provided Mochi Hollow Phase A startup module into the current Godot 4.x GDScript project. Do not regenerate the art, spend PixelLab credits, redesign the game, modify the existing game systems unnecessarily, or overwrite production files without inspecting them first. The supplied archive is a complete standalone smoke-test project; the following instructions are specifically for merging the startup into the production game when one exists.

1. Inspect project.godot, the actual main menu PackedScene, all autoloads, startup/saving flow, and Android display settings. Preserve them.
2. Copy the supplied `startup/` folder with the art, licensed fonts, scripts, scenes, and shader. If your project already has all Phase A assets, retain its versions; demo scene dependencies are the Phase A files under `assets/mochi_hollow/`. If you omit demo scenes, also update the fallback path in boot_overlay.gd and remove demo-only references appropriately. Keep the original source file names intact.
3. Set the exported `main_menu_scene` property in `res://startup/scenes/boot.tscn` to the actual production menu scene path. In project settings, set run/main_scene to `res://startup/scenes/boot.tscn` instead of the former main entry (only after confirming the correct initialization sequence). Copy only needed settings, not the entire provided project.godot. Keep portrait and the existing render method if supported; this startup is tested using Godot 4 Compatibility.
4. Preserve the sequencing: HamieTon.dev → Mochi Hollow™ illustrated splash → real main menu hidden beneath the splash → 1.15 s liquid-edge reveal → remove startup overlay. The independent CanvasLayer is deliberately attached to the root so changing the current scene does not destroy it before the reveal. Do not add an autoload copy of the overlay.
5. Preserve title spelling and capitalization exactly (HamieTon.dev and Mochi Hollow™), and retain the editable title. Do not use a registered ® symbol. Respect mobile safe areas and 9:16 plus tall-phone aspect ratios.
6. If an accessibility setting already exists, map reduced motion to a simple crossfade. The prototype has a `--reduce-motion` user-argument test path. Optionally map the game's saved preference to the existing reduce_motion variable without changing the default behavior.
7. Verify the menu is actually entering the tree before the shader begins. Test fresh launch, tap-to-advance, normal timing, reduced motion, menu interactions after cleanup, and launch on the target Android device. Check for leaked overlays, doubled initialization, and UI touch blocking.
8. Retain the original Phase A files and their manifest. Do not regenerate pilot pets or reinterpret the supporting concept characters as final approved launch species. This splash is cover artwork only.

The three implemented sample/demo menu and garden scripts are not a request to replace the production game's menu, inventory, or garden. The actual game should remain the source of truth. Report all changed files, test outcomes, and any limitations.

---
