# MOCHI HOLLOW — Claude Code + PixelLab asset-production master prompt

> Paste this document into Claude Code from the game project root. Place the accompanying `Mochi_Hollow_Asset_Starter.zip` and the original Cyber Operative egg ZIPs in an inputs directory, extract them outside the runtime assets directory, and keep them read-only. The starter pack contains a new original procedural art direction and test-ready prototypes, not an approved final art bible. Do not use Frog Kitchen assets or copy its screens, frogs, outfits, layouts, typography, icons, logos, colors in exact combinations, or animations. Use only broad qualities from the references: joyful saturation, readable silhouettes, warm outlines, subtle shading, and a lively cozy community.

## 0. Mission and constraints

You are the lead art pipeline engineer, game UI designer and technical artist for **Mochi Hollow**, an original cozy idle virtual-pet collection and nurturing game. Players hatch eggs, care for pets, decorate a growing hollow and watch the residents interact, accrue resources, and discover new creatures. Inspiration is the general genre of virtual pet gardens and cozy idle management; design an original world and original mechanics/visual expressions.

Produce a cohesive mobile-first art system, not random disconnected illustrations. Prioritize readable playfield pets, environments, hatch reveal, accessibility and reusable modular assets before content volume. Do not create a complete game or spend all PixelLab quota before approving the art direction.

**Credit budget:** Account showed 4,774/10,000 used (~5,226 remaining) when this brief was created. Read actual remaining quota and tool prices if available before generating. Do not assume one tool invocation uses one credit. Default initial production limit: the lower of 3,000 generation units or 60% of remaining quota; preserve at least 2,000 units if available. Pilot limit 250 units inclusive of retries. Ask the user to approve pilot contact sheets and a budget forecast before the full run; stop on any rate limit, tool error, or budget breach. Cache successful outputs, never blindly regenerate rejected assets, and use deterministic palette/marking variants for common egg permutations. Record credit spend estimates and actual deltas where available. Never request the user paste a secret token into the chat or commit it. If MCP is not configured, stop and tell the user to connect PixelLab via its official setup instructions at https://www.pixellab.ai/mcp. Inspect actual tools/schemas at runtime; no invented tool arguments.

## 1. First inspect local project and assets

1. Identify the engine/framework, platform, target orientation, existing scene/import conventions, renderer and asset paths, project config, dependency/build scripts. Do not assume an engine. If none exists, design engine-neutral output and report suggested integration for a portrait mobile game. Do not overwrite source assets or alter gameplay data without user approval.
2. Extract and inspect the starter pack. Read `egg_manifest.csv`, `pet_manifest.json`, `hatch_profiles.json`, `README.md`, and `style_preview.png`. Inspect representative assets and previews visually. The source Cyber Operative pack is a legacy technical reference, NOT the visual target.
3. Legacy inputs: 2,222 transparent 48×48 egg PNGs, original manifest (index/page/cell/rarity/name); 12 rarity profiles; 96 hatch frames at 30 fps, 3.2 s; burst at 1.7 s (frame 51); raw 768×768 frames and 12×8 sheets with 256×256 cells. There is a representative animation with and without a pet per tier. Preserve stable source egg **index**, original rarity keys and ID mappings; do not assume each cosmetic variant is a new species or that all rarity tiers have different probabilities.
4. Starter outputs: 2,222 original restyled egg masters at 128×128 + 48×48 compatibility icons, 12 prototype pets with 8-frame idle sheets, 24 representative hatch sheets at 256px/cell, twelve original synthesized 3.2-second hatch cues plus individual cues. Keep the original source manifest columns as immutable migration fields; add display names/metadata separately. Treat old rarity keys as internal compatibility identifiers. All visual prototype art is replaceable following approval.
5. Create a clear asset inventory, dependencies and QA report before generating. Audit duplicate names by ID; preserve all IDs, even where display names collide. Never write outputs over the template input.

## 2. Visual art bible: original Mochi Hollow

- **Mood:** a whimsical forest nook filled with soft, bouncy, dumpling-like magical animals, warm afternoon light, peach/coral, butter yellow, mint, sage, sky blue, lavender and cream. Strong color groups and foreground-background separation rather than neon cyberpunk, dark metal or overdesigned effects.
- **Proportions:** softly rounded and compact, readable at ~64-96px on a 720-wide portrait screen; oversized head/body, tiny low-set feet, gentle expressions, distinctive silhouette; do not use recognizable frog character designs, Chao features or copied outfits. Give each species unique ears/fin/leaf/tail/crest shapes, names and faces. Avoid a single uniform blob silhouette for the entire roster.
- **Linework:** dark brown/plum-green outlines (not pure black), consistently 2-3px at 128×128 master, subtle inner marks, limited palette per species (5-10 principal colors), matte highlights, small blush patches, gentle shadows, no photorealism. Use high-density pixel art at 128px for PixelLab so it feels illustrated. Preserve original native pixels in exports, do not indiscriminately smooth pixel outlines or mix wildly different resolutions. The procedural starter assets have antialiased edges; choose **one** final production direction in the pilot: high-density illustrated/pixel-soft or deliberately crisp pixel. Harmonize all assets after approval, including the egg family templates, using the same sampling rules. Do not let background art overwhelm pets.
- **Perspective:** cozy oblique 3/4 top-down world showing tops and fronts of furniture; consistent camera, scale, lighting from upper left, no perspective vanishing point mismatches. Exact camera determined once in pilot. Pets use 4 directions (south/front, north/back, east, west), oblique front/back 3/4 silhouettes as needed. Only mirror east/west where markings and anatomy are symmetric.
- **Palette guide:** cream #FFF5DF, outline #534456, sprout #BFDDA5, mint #86D2A7, sky #83C8E9, lavender #C6A7E8, honey #F2C865, coral #F1A487, rose #F0ADCB. Treat these as a starting palette, not a mandate to reproduce the reference game.
- **Rarity identity:** maintain readable motifs/patterns/shapes and not only hue; names are display labels, not mechanics or drop odds: COMMON/Sprout, UNCOMMON/Clover, RARE/Tide, EPIC/Petal, LEGENDARY/Honey, GLITCHED/Enchanted, FORGED/Ember, VOLTAIC/Sunburst, CELESTIAL/Starlight, ABYSSAL/Moonshade, ENCRYPTED/Dreambound, GLITCHED_ENCRYPTED/Mythic. Confirm names with owner; do not assume legacy rarities are the new economy.

## 3. Canonical format contract

The new project should render sprites at consistent scale, not reinterpret individual image sizes. All production PNGs: 8-bit RGBA (straight alpha), sRGB, no solid backgrounds or baked shadows; no white matte/color fringes; no text/watermarks; retain fixed dimensions and transparent padding. Export native PNG and optionally a lossless WebP build artifact only if engine supports it; not JPEG/GIF for runtime. GIF or animated WebP preview only. Keep source/editable files (Aseprite, layered PNG, PixelLab source IDs/seeds/prompt) where actually available. Use stable snake_case file names. Use metadata for anchors, animation timing and hitboxes. Add 2-4px extruded padding when packing final atlases, not to fixed cell source sheets. Never trim individual animation frames without recording offset/pivot.

| Asset | Canonical canvas | Additional exports / notes |
|---|---|---|
| Egg | 128×128 | legacy 48×48, 64×64 UI, 256×256 only if actual larger detail warranted; central baseline (64,114), bounding silhouette ~76×100; no shadow |
| Pet world sprite | 128×128 per frame | baseline anchor (64,114), feet stay constant, height normally 70–100px; rare horns/ears inside safe margin; alpha padding at least 6px |
| Pet collection portrait | 256×256 | optional 128 square icon and 64 UI; same species design, not a different interpretation; no text/rarity frame baked |
| Pet ground shadow | 64×32 | separate neutral ellipse, scale/position in engine |
| Egg hatch | 256×256 frame | 96 frames, 12×8 grid, 3072×2048 sheet, 30fps; burst frame 51; no padding in sheet; global hatch stage centered |
| Tile | 32×32 | standard top-down base terrain and path autotiles; bigger 64px macro tiles if implemented/approved, no mixed logical grid without metadata |
| Props | 64×64 / 128×128 / 256×256 | anchor at footprint bottom center; large furniture includes 32px tile footprint/occlusion metadata and separate front/overhang where needed |
| Walls, roofs, trees, buildings | modular multiples of 32, master ≤256px where supported | split very large structures into overlapping approved modules or compose from generated pieces; keep collision/depth masks separate |
| UI icons | 64×64 and 128×128 master | 1:1 clear, transparent; consistent line weight; currency, resource, inventory, pet state, navigation |
| UI panels & buttons | 128×128/256×256 piece(s) | 9-slice cap insets and padding in JSON; export states normal/pressed/disabled/selected; no baked labels |
| Map/environment backgrounds | 720×1280 logical portrait canvas, optionally 1080×1920 composition | compose from tiles and modular pieces; separate noninteractive scenery from interactive props; back/mid/foreground + weather/decor overlays; no screen-sized text |
| Audio | 48 kHz 16-bit PCM mono WAV master | Ogg Vorbis runtime or platform-appropriate; loopable ambience/stereo only where appropriate; normalized conservative peak, never clip, no existing music/sounds |

Engine scale: portrait 720×1280 logical reference, responsive safe-area HUD for 9:16 and taller phones; adapt when engine/project targets differ. World positions and collision use ground anchor, not center of transparent canvas. Render shadows behind. For a top-down world, depth sort by feet y-coordinate, overhang mask as needed. No background baked into pets/eggs/props. Labels rendered by actual UI font not generated text.

## 4. Pilot: stop for user approval

Using actual PixelLab MCP capabilities (discover tools first), generate one cohesive contact sheet style test:
- 3 species: Sproutbun-original leaf-eared bunny-like dumpling, Bubblefin-original aquatic fin creature, Honeybop-original bear-like honey puff. Reference the starter prototypes as geometry/style starting points, not copyrighted works.
- Front, back, left and right sample for at least one species; one 8-frame idle and one 8-frame walk test for that species; preserve identity, silhouette and footprint. If tool emits 4-frame clips at 128px, use those native frames and construct a coherent cycle; never claim AI made eight unique frames when repeated/resampled.
- 3 representative eggs (Sprout, Tide, Honey) and a hatch test, with clearly different motifs in the approved palette. Preserve legacy anchor and ID, not original cyberpunk shapes/patterns. Propose template-based procedural conversion for all 2222; do not spend 2222 calls.
- One modular meadow habitat tile set and path transitions, one decorative tree, two flowers, a bench, egg incubator station. One original portrait mobile scene composition using these assets, with unobstructed camera and no copied screenshot layout.
- One panel component, normal/pressed button, inventory egg icon, coin/nectar icon and heart/mood icon.
- Build screenshot-style mock of an original garden and egg reveal screen with no copied UI. Include a scale test at 64px and 48px plus light/dark transparency previews. Show actual output vs. target, what was generated vs deterministic, and remaining quota.

Only proceed after user approves pilot and budget. For rejected outputs, isolate the cause and revise one targeted constraint rather than generating indiscriminately.

## 5. Proposed full-production scope (confirm roster and features before spending)

**Pets:** Launch target 24 distinct species (2 per rarity profile, 12 prototype species already proposed; second roster decide with user). Each pet receives stable species ID, rarity and visual trait metadata, 4 directional sprites, collection portrait, transparent sprite sheets, optional layered cosmetic slots. Every color or pattern variant is deterministic if it does not change silhouette. Start with the 12 listed prototypes: Sproutbun, Cloverpuff, Bubblefin, Petalpeek, Honeybop, Glintsprig, Emberkip, Sunpip, Starwhisp, Moonmuff, Cloudlet, Prismuff. These names are internal brainstorms not legally cleared. Do not invent breeding rules/evolution odds until approved.

Character states:
- Idle loop 8 frames at 8 fps (4×2, 512×256); blink, breathing, small body wobble, grounded feet.
- Walk 8 frames per supported direction at 10–12 fps; no foot sliding. Sheet per direction/clip.
- Sleep 4–8 loop frames at ~5 fps; curl/expression with separate Z effect if used.
- Happy, eat, pet/react, celebrate and sad/hungry 6–8 frames, ~8–12fps; no copying another game's emoticons.
- Spawn/reveal 6–8 frames or engine-driven spring motion, no unnecessary direction variants.
- Optional swim/jump/dance/interact/carry when game design requires. Prioritize four-direction idle/walk and front-facing emotional reactions. Add evolution stages via genuinely distinct silhouette, not just recolor, only after system design. Keep accessories (hats, bows, tiny bags, flower crowns, scarf) on explicit attachment points head=(64,38), torso=(64,74), feet=(64,114), adjusted per anatomy. Do not copy recognizable reference costumes. If tool produces fewer frames/different layout, normalize deterministically into contract; document actual source frames and timing. Avoid duplicate frames except purposeful holds.

**All eggs:**
- Preserve 2222 source indices, old rarity enum keys, names/page/cell metadata, and a stable mapping to new design name, path, motif, palette and hatch_profile.
- Approve 12 rarity master silhouettes, 8–12 decorative motif modules (flowers, foliage, dots, ribbons, moons, waves, sun, stars, translucent swirls). Generate a limited set of reusable designs with PixelLab, then programmatically assemble/color deterministic variants by index. Keep alpha and bounds; no texture jumps across rarity colors. Use reference sprites for approved shape, not logo or source game's texture. Export 128/48 (and 64 UI as needed).
- Never use hand-modified display names as filenames or keys. Do not equate cosmetic egg entries with 2222 species. Pet selection, hatch time, rarity odds and variants must come from game design config, not image filenames.

**Hatch sequence:**
- Maintain 3.2s / 96 frames @30fps; t=0 static egg, 0.30–0.80 slight intermittent shake, 0.80–1.70 crack/tension, 1.70 shell pop, 1.70–2.20 spring reveal, 2.20–3.20 settle/highlight. Use original squash/stretch and subtle particles, increasing density by tier rather than screen-filling flash. Keep pet visible and avoid flashing/flickering.
- Runtime: compose the actual egg PNG + parametric egg transform + transparent shell crack layer(s) + detached shell fragment sprites tinted from palette + sparkles/glow + chosen pet sprite/animation, separate UI/stage backdrop. Skin each profile via data. The starter representative sheets are test assets, not an animation for every specific egg/pet. Do not hardcode them as universal hatch clips; instead build a small reusable HatchPlayer with data-driven burst event and exact synchronized audio. Optional representative legacy sheets use 12×8×256 exactly; create individual 768px exports only if existing runtime actually depends on that format.
- Sounds: use provided original 48kHz WAV masters and Ogg, clip timestamps aligned with burst; use either continuous hatch cue or isolated effects, not both simultaneously unless mixed deliberately. Add distinct rarity shimmer, soft UI taps, pet happy/chirp, feed, sleep, collectible pickup, ambience and nature loops in a separate audio task. Do not use PixelLab to make audio or pretend it can synthesize audio; create original licensed/synthesized sounds; document provenance. Respect mute/volume controls and reduced motion.

**World art / idle levels:** 5 proposed habitats, start with base habitat only. Design them independently (not replica maps):
1. Sprout Meadow — soft green grass, pebble paths, pond, tree grove/hatch nook, tiny cottage/greenhouse, flower patches.
2. Petal Creek — pink flowering trees, stream, stepping stones, garden pavilion.
3. Honey Orchard — butter-yellow fruit trees, baskets, beehive-shaped nectar stand, warm wood.
4. Tide Lagoon — teal water edges, beach reeds, lily pads, coral-colored accents.
5. Starlight Grotto — lavender rock pools, mushrooms, moonlit flora, soft magical crystals.
For each approved habitat: 2–4 ground textures with variation, clean 32px terrain tiles & transitions/autotiles (inspect engine bitmask requirements), path straight/turn/T/cross/end, terrain borders, water edge/corner/inner/outer transitions, optional water 4-frame loop, grass/flower clusters, 4–6 trees/large plants, 8–12 modular furniture/decor objects, 2–4 buildings or stations, 1–2 ambient particle types. Path/terrain transitions should be seam-free. Use palette variants rather than draw an entire new map. Create original layouts with open circulation paths, visibility of pets and accessible tap targets. Keep background, decor, gameplay props, occluders and navigation/collision separate. No AI-drawn text or baked UI. Provide sample authored level JSON or engine-native scene after identifying engine, plus tiles visual check and navigation mask. Additional scene art: egg hatch backdrop, collection nursery interior, shop corner, activity grounds, home garden, transitional sky/season variants. Do not add features as factual requirements; ask owner.

**UI & UX:** produce reusable theme/9-slice panels, corner pieces, tab bars, buttons, dialog, toast, tooltip, simple rarity chip shapes with pattern + color, slot frame, item/egg/pet collection card base, progress track/fill, toggle, checkbox, slider, badge, scrollbar, currency/nectar, food/bowl, heart/mood, sleep, health, egg, pet silhouette, inventory, book/codex, map, decor, shop, settings, audio, home, back/close, plus/minus, check, lock, timer, gift, sparkle, quest, event, reward icons. No text baked into PNG. Use a commercially licensed UI font, record license. Distinguish icons by shape not color alone, preserve contrast. Use 44px+ minimum touch-control sizes at logical screen scale as a design starting point, with responsive safe area. Screens (engine UI assembled from assets, not generated as flattened pictures): loading/title, garden/main HUD, hatch/egg inventory, collection detail, nursery/pet detail and care, decorate/build, shop, settings, quests/events, modal/reward. Only create modals/settings relevant to implemented functionality.

## 6. File structure and manifest contract

Create in a new working folder (adapt runtime import paths after scanning):
```
assets/mochi_hollow/
  style/                  approved bible + previews + palette + source refs
  eggs/128px/<legacy_tier>/egg_0000.png
  eggs/48px/<legacy_tier>/egg_0000.png
  pets/<species_id>/<direction>/<clip>_4x2_128px.png
  pets/<species_id>/portrait_256.png
  pets/<species_id>/icon_128.png
  pets/<species_id>/metadata.json
  hatch/profiles/         timings, reusable crack, shell, fx
  hatch/<legacy_tier>/egg_only/spritesheet_12x8_256px.png
  world/<biome>/tiles/    tiles + autotile metadata
  world/<biome>/props/    independent assets + anchors/footprints
  world/<biome>/scenes/   layouts, nav/collision, optional preview
  ui/icons/
  ui/panels/
  ui/buttons/
  ui/theme/
  audio/wav/
  audio/ogg/
  manifests/egg_manifest.csv
  manifests/pet_manifest.json
  manifests/animation_manifest.json
  manifests/asset_manifest.json
  manifests/pixellab_jobs.jsonl
  previews/
  QA_REPORT.md
```
Animation record: asset_id, clip, direction (south/north/east/west or none), frame_w, frame_h, rows, columns, frame_count, fps OR per_frame_ms, frame_order=row-major, loop, anchor_x/y, bounds, atlas_path, source_id/seed where available, event_frames, version.
Pet record: species_id, display_name, display_rarity, legacy_rarity_key (only if needed), species description, base sprite path, animation sheet references, portrait, pivot pixel coords, size and footprint, accessory anchors, palette ID, version, generation method, provenance/license. 
Egg record: source index (immutable integer), page/cell/name/rarity source fields, new_name, display_rarity, master_png, legacy_png, motif and palette IDs, anchor coords, hatch_profile ID, version, provenance. Use relative POSIX paths. Never assume unique source name.
Asset record: id, usage, relative_path, type, dimensions, alpha, pivot, content hash, version, generated/tool/script/manual source, license, source job metadata, approval status. Use unique stable IDs and validated paths. No secrets/user prompts containing secrets in logs.

## 7. QA and integration checklist

Write a local validator and run before delivery.
- All 2222 unique egg indices map exactly to source manifest; every target PNG exists and is 128×128 RGBA or required 48×48 RGBA; alpha edges not opaque; nonempty bounds; check visual grid across all 12 profiles and sample 30+ random IDs. Duplicate hash detection; if deliberate recolors visually identical, report.
- Sheet dimensions exactly cols × frame_w and rows × frame_h; extract sample cells; frame 0 and last no crop or jitter, baseline stable, match directional anatomy; preview clips at declared timing. Loops should transition naturally.
- Hatch burst at frame 51 and audio aligned at 1.7s; with-pet clip is a representative test only. For actual runtime, simulate arbitrary egg and pet without mixing wrong art.
- Atlas maximum texture size by engine/platform; split efficiently; maintain transparent padding/edge extrusion, import/filter setting; preserve master assets. Avoid runtime load of every sprite. Stream/unload only needed profiles, lazy-load collection thumbnails.
- Check readable silhouette at actual gameplay scale, consistency of outline/palette/camera, alpha on cream and dark backgrounds, no stray pixels, no clipping. Tiles must tile at edges, collisions/nav correct, draw order correct.
- No borrowed logos, Chao characters, Frog Kitchen sprites, branded outfits, music or game UI. Document source/rights metadata for all assets including generated content and audio. Avoid claiming legal clearance; user handles name clearance.
- Inspect at least one playable scene in target project; integrate import settings without touching unrelated game code; test on mobile aspect ratio, responsive safe areas, performance and loading. If no project, deliver engine-neutral assets and a preview scene specification.
- Deliver staged outputs in compact ZIP plus manifests, approved art guide, reproducible scripts, preview contact sheets, actual cue timing, QA summary and quota report. Never call a failed or unverified generation successful.

## 8. User decisions to request

Confirm before expanding: game engine/repository, target platform and orientation, 3/4 camera vs isometric (recommend oblique top-down), crisp pixel vs soft illustrated high-density style, launch roster and age/evolution mechanics, number of habitats, starter rarity labels, pets movement/care/activities, whether existing Cyber Operative code is being reused or only assets, target UI aspect, size/memory limits, and budget threshold. Then return a short roadmap and pilot estimates. Do not charge, purchase, publish, or deploy anything without explicit instruction.

## PixelLab official reference

- https://www.pixellab.ai/mcp — MCP capabilities and setup.
- https://www.pixellab.ai/docs/ways-to-use-pixellab — remote HTTP configuration and Claude integration.
- https://www.pixellab.ai/docs/tools/text2animation — canvas-size/frame count constraints; 128px mode may output four frames, while 64px modes can provide more.
- https://www.pixellab.ai/docs/tools/create-tileset — standard 16/24/32px and experimental 64px options; choose 32px logical cells unless engine demands otherwise.

**Start by auditing the existing project and confirming the actual tool schema/quota. Then generate only the pilot. Stop and ask for feedback before producing everything else.**
