# Mochi Hollow — Asset Starter (version 0.1)

This is an original **prototype art pipeline pack**, not a complete production art set. Original user-provided Cyber Operative ZIPs were used as technical inventory/schema references; no cyberpunk source pixels or Frog Kitchen game assets were copied into the new artwork. The egg master shapes and all pet prototypes were drawn procedurally with original palettes and motifs, and original sound effects were synthesized. Approve the aesthetic before commissioning further PixelLab generations.

## Contents

- `eggs/128px/`: 2,222 original soft-outline redesigned egg images, using every original art index; no individual legacy designs were pixel-for-pixel restyled.
- `eggs/48px/`: same IDs at the original 48×48 technical resolution, RGBA.
- `egg_manifest.csv`: exact legacy source index, page, cell, rarity and original name, plus new display label, motif, asset paths and hatch profile. Legacy IDs/rarity strings are retained intentionally. Use the manifest paths rather than legacy Cyber Operative filenames.
- `pets/prototype/`: 12 original starter pet prototypes; each has 128px neutral image, 8-frame 4×2 idle sheet and looping WebP preview. These illustrate palette, body scale and anchor; not final four-direction animation sets.
- `pet_manifest.json`: proposed creature IDs/names and references. Names/rarity labels are suggestions requiring approval and trademark checks where appropriate.
- `hatch/`: 12 profiles × 2 modes (egg-only or with one representative pet). Each sheet is 12 columns × 8 rows × 256px cells with 96 frames at 30fps; 3.2s, burst at frame 51 / 1.7s. Animated WebP previews are subsampled for review. This deliberately omits 768px individual frame archives, whose duplication would add size without enhancing 256px playback.
- `hatch_profiles.json`: timing, representative egg index, representative pet ID and sheet paths.
- `audio/`: 12 original 3.2 second tier-specific hatch sounds, plus four individual cues (wiggle, shell crack, pop, reveal), each exported 48kHz mono PCM WAV and Ogg. Align full hatch cue with start or individual pop at 1.7s; do not double-trigger. No existing music or sound recordings used.
- `style_preview.png`: sample contact sheet with 36 of the 2,222 eggs and all 12 pet prototypes.
- `CLAUDE_PIXEL_LAB_PROMPT.md`: production spec and staged handoff for Claude Code + PixelLab.
- `tools/build_pack.py`: reproducible prototype generator; needs Python, Pillow, NumPy, FFmpeg, and the original user-provided egg ZIP. Run `python tools/build_pack.py /path/CyberOperative_Eggs.zip /path/new_empty_output_folder`. It refuses to overwrite a nonempty destination. It regenerates the visual/audio assets and manifests, not the readme/prompt/QA report. It is not an engine integration script.
- `QA_REPORT.md`: validated file structure, counts and technical checks.

## Integration instructions

Use 128×128 PNG masters for visible eggs and pet sprites, with default feet/baseline pivot at (64,114) (top-left origin). Use 48px icons for legacy UI if needed. Maintain consistent camera, sprite scale, and lighting across asset categories. Adopt approved final palette and sprite format after PixelLab pilot.

Use representative animation sheets only for previews/testing. The actual game should implement a reusable hatch controller which composits the player's selected egg and selected pet dynamically, using the same 96-frame timing and reusable particles/shell/crack overlays. The source generator illustrates this timeline but is not a portable real-time code integration. Do not show a different egg variant or pet in the reveal animation. The egg-only sheet becomes empty at the end by design.

Suggested next steps: choose engine, portrait orientation and style, approve/replace prototypes, create four-direction animations with PixelLab, design modular biomes and UI components, integrate a real hatch controller and audio. See the Claude prompt for exact specs.

No real PixelLab credits were spent creating this pack. No engine runtime test was performed.
