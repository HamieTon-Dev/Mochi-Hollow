# Mochi Hollow™ — Phaser 4 expansion asset pack
Prepared December 18, 2026 for HamieTon.dev. Zero PixelLab credits consumed by this work. Engine-neutral artwork and Phaser 4 + TypeScript integration examples for the existing game, with planned Capacitor Android export.

## Start here
1. Open previews/viewer.html in a modern browser, keeping its sibling preview_data.js and public/ folder intact. Select habitats, pets, stages, animation states, juvenile facings, or interact with the demo Nest Nook.
2. Review the PNG sheets and animation_sampler.gif in previews/.
3. Give Claude this ZIP and CLAUDE_INTEGRATION.md. Keep the original game architecture, saves, approved assets and mechanics. All new keys start with mh_.
4. Stage only the selected media under public/assets/mochi_expansion/ into the existing web project's asset folder; see tools/stage_runtime.py. Do not include all optional candidates and CC0 packs in the mobile build.

## Inventory
| Item | Quantity |
| --- | ---: |
| Illustrated habitat backdrops | 6 |
| Layouts | 12 (2 per backdrop) |
| New illustrated props | 36 |
| Existing Phase A props | 20 |
| Modular terrain swatches | 24 |
| Planned species | 24 |
| Distinct illustrated baby/juvenile/adult forms | 72 |
| Field Guide portraits | 72 |
| Extra juvenile views | 72 (east, north, mirrored west) |
| Original Phase A pilot directional sprites | 12 |
| Extracted prior concept candidates | 192 |
| Pet animated sprite sets | 348 |
| Pet animation clips | 1,392 (4 per set) |
| Pet animation frame slots | 11,136 (includes repeated/procedural poses) |
| Egg family example sprites | 12 |
| Egg-only hatch sequences | 12 × 96 frames |
| Original animated effects | 10 |
| New inventory/nest status icons | 16 |
| Existing Phase A UI PNG | 24 |
| New original synthesized sounds | 15 |
| Existing original Ogg sounds | 16 |
| Third-party CC0 media | 736 |
| Total loadable media records | 1,720 (includes reused and external media) |

## Technical conventions
- The new 72 growth masters have visibly distinct stage art and are candidates for approval. Original Phase A Sproutbun, Bubblefin and Honeybop pilot art is preserved separately. Pick a consistent style before shipping.
- The 24 illustrated juveniles have four facings: south, east, north and mirrored west. East/north are separate drawings. Minor consistency differences and asymmetric west details need review. Baby/adult sprites face south only.
- Sproutbun's three existing authored clips are inserted verbatim in their relevant rows. All other new movement is anchored procedural squash/stretch, sway, waddle and hop, rather than individually articulated limb cycles. Phaser supplies actual movement. Existing 192 extracted 64px concepts are reserve roughs, not a new approved roster.
- Pet sheet: 1024×512 RGBA PNG, 8 columns ×4 rows of 128×128. Row 0 idle 8fps, row 1 walk/waddle 10fps, row 2 hop 10fps, row 3 happy 12fps single-play. Pivot (64,114) = (.5,.890625). Each row has 8 frames.
- Props: 256×256 RGBA, ground anchor (.5,232/256); suggested scale/category/footprint in props.json. Minor residual key-edge imperfections may merit manual cleanup at full magnification. Use ground Y depth.
- Backdrops: 720×1280 PNG, six painted atlas cells at about 384×682 each scaled to logical resolution. Baked edge scenery with clear play space. Layout B swaps live props on the same background. 24 seamless swatches for larger modular maps; no full autotiling or baked occlusion masking.
- Twelve existing original egg-only hatch sequences, 96 frames @30fps; each split into three 2048×1024 sheets (32 256px cells each). Register cross-texture frames via hatch_animations.json. Reveal the actual committed pet separately. Original Ogg hatch sounds and profiles retained.
- Original 64×64 state/resource icons and effect sheets; separate original synthesized SFX. Nunito font under included OFL.

## Habitats and nest system
Sprout Meadow, Petal Creek, Honey Orchard, Tide Lagoon, Starlight Grotto and Nest Nook. Each has A/B layouts. Map data includes suggested central walk polygons, anchors, spawn positions and safe zones. Collision/navigation must account for live furniture and scenery; inspect before real wandering.
Nest Nook: 12 slots, capacity gates 2 → 6 → 12, 3 incubator styles, status badges, egg offsets, sample TypeScript concurrent timer/data model and slot renderer. Viewer simulates six-second incubation, temporary inventory. Merge real timers, economy and saved transactions into current game; no demo timing or inventory should overwrite production.

## Manifest data
All JSON in public/assets/mochi_expansion/data/: assets.json (paths, types, groups, dimensions and origins via other manifests), animations.json, pets.json (growthForms, juvenileDirections, pilotDirections, conceptCandidates), maps.json, props.json, eggs.json, hatch_animations.json, phaser_asset_pack.json (native loader section structure), third_party_sources.json (source URLs, SHA-256, license records).
TypeScript helpers under integration/: mochiAssets.ts (manifest preload, group-based loading, animation registration, habitat and pet positioning), hatcheryModel.ts, drawHatchery.ts, test-hatchery.mts. Load only currently visible textures and the one hatch family you need. Maintain relative base URL for Capacitor.

## Mobile staging
The ZIP is a development library, not the shipping assets folder. Run:
  python tools/stage_runtime.py --list
  python tools/stage_runtime.py --preset vertical_slice --out ./staged_vertical_slice
  python tools/stage_runtime.py --preset launch --out ./staged_launch
Use --group kenney_ui or --key mh_cc0_... for selected generic media. The script stages selected assets and filters manifests into a new folder. The launch preset omits rough concepts and third-party banks. Keep source atlases and previews outside the shipped game.

## Recommended PixelLab spending
First review cohort consistency and import the original art; prioritize tutorial baby/adult directions or true limb animation for hero pets only where needed, fix asymmetric direction details, and make distinctive close-up/feature art if missing. Basic generic UI, particle effects, flora, props, audio and squash/stretch motion should require no further PixelLab generation. Raw generated atlas art is preserved in sources/; references to original source files are for provenance and runtime requires no generation scripts.

See VALIDATION.md for tested behaviors and remaining production checks.
