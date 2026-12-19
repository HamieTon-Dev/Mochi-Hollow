# Mochi Hollow™ — Expansion Art Batch 2
December 18, 2026 | Phaser 4 + TypeScript, portrait, 2.5D, Capacitor Android planned

This is an **add-on** to the previous complete Mochi Hollow Phaser 4 expansion asset pack, not a replacement. It consumes zero PixelLab credits. Four new source atlases were generated with the built-in image generation tool, then technically sliced, normalized and assembled into Phaser-ready assets. Keep original artwork/stage definitions unless approved.

## Add-on inventory
- 24 newly illustrated baby/adult east and north views for six flagship species, plus 12 mirrored west views (36 direction sets).
- Sproutbun, Bubblefin, Petalpeek, Honeybop, Starwhisp and Moonmuff now have baby and adult four-direction candidate art with their existing south-facing forms.
- 24 independently illustrated stride poses for juvenile Sproutbun, Bubblefin, Honeybop and Moonmuff (six frames each), plus mirrored west variants. Eight illustrated walk variant sets with idle/hop/happy generated from their new side-facing base pose.
- 36 illustrated placeable props, including toys, feeding, plants, utilities and four new nest/incubator designs.
- Four portrait habitat backdrops: Maple Glade, Frostbell Hollow, Cloudberry Heights, Moonlit Springs. Two layouts each, with editable placements.
- 128 runtime PNGs, 176 registered animation clips (8 illustrated walk loops, including mirrored west; remaining clips procedural), 8 map layouts. Raw source atlases, contact sheets and animated preview are separate development files.

## Use with the first asset pack
1. Extract this ZIP; review previews/ and source images. Verify the look at game size.
2. In Claude's project, first identify the **existing** public/assets/mochi_expansion folder. The target must have the original pack's manifests. Back up or commit work before merging.
3. Run the merge tool with target and --dry-run, then run without --dry-run:
   python tools/merge_batch2.py /path/to/game/public/assets/mochi_expansion --dry-run
   python tools/merge_batch2.py /path/to/game/public/assets/mochi_expansion
4. The script adds files in batch2/ only and combines matching manifests by unique keys. It stops on a conflicting key or existing asset file. No original data is erased or existing assets silently replaced.
5. Existing integration/mochiAssets.ts can load groups and register the frame range in animations.json. Load only the current habitat and visible pets; b2_ groups can be selected by the first pack's runtime staging tool, but extend its pet-array filter to handle growthDirections and illustratedWalkOverrides before shipping. The additive loader can select b2_ groups directly.
6. New pet arrays in pets.json: growthDirections (baby/adult) and illustratedWalkOverrides (juvenile alternative east/west). Merge these into the existing facing lookup by speciesId, stage and facing, rather than changing the canonical species ID or overwriting the original juvenile set. The existing spawn/animation methods work because each record has its own texture, pivot and clips.
7. Use actual pet movement/pathfinding separately. The six new walk frames are in row 1 indices 8..13, rate 9fps; indices 14 and 15 are padding and intentionally not played. Idle, hop and happy retain eight-frame procedural loops. Every pet animation sheet is 1024×512, 128×128 cells, origin (.5,.890625). 
8. Props use 256×256 PNG, origin (.5,.90625), suggested footprints and scale in batch2_props.json. Three-egg basket is a visual prop, not three runtime incubation slots. Connect to existing slot/timer/state model and align actual egg sprites.
9. Each backdrop PNG 720×1280, generated 3:4 source cells center-cropped to 9:16 to avoid distortion and upscaled. Original full uncropped atlas included. Proposed walking polygons and prop blockers need playtesting.
10. No new third-party assets in this add-on. Prior pack's CC0 sources remain available.

## Art limitations
Generated directions and walk sets are illustrated candidates, not manually cleaned production animation cels. Some facial details, accessory asymmetry and stride poses differ slightly from the original fronts. West is mirrored. The new side-facing idle/hop/happy are not independently drawn. Props were extracted from a generated semitransparent matte; alpha was normalized and edges should be checked at native size. Exact Android rendering performance and integration with current codebase have not been tested here. Existing six habitats and launch assets should remain available.

Review previews/illustrated_walk_sampler.gif for motion and the three preview PNGs before integration.
