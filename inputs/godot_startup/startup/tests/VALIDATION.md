# Validation — December 18, 2026

Tested Godot 4.8 stable with the Compatibility renderer (Mesa llvmpipe software OpenGL).

- Normal full startup headless: PASS.
- Reduced-motion startup headless: PASS.
- Automated smoke test: PASS (boot loads, overlay exists, menu replaces boot, overlay removes itself, menu design instantiates, enter button exists, sample garden opens, garden back button exists, back returns to menu).
- Rendered 720×1280 / 30 FPS capture: PASS; studio mark, illustrated splash, progressive shader reveal and final demo menu inspected.
- Rendered 432×960 / 30 FPS capture: PASS; title and trademark remain in the visible safe center, edge art is cropped intentionally to fill the tall portrait screen, melt reveals the responsive menu.
- Device/GPU caveat: software OpenGL emitted a harmless V-Sync support warning; no Godot script or shader errors in the final rendered sessions. Android hardware, APK export, mobile performance, and final game scene integration remain to be checked.
