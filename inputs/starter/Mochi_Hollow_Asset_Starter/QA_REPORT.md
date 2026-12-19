# Technical validation
- PASS: 2,222 legacy source IDs and source columns exactly retained (including ordering and original names).
- PASS: 2,222 master and 2,222 legacy PNGs have exact dimensions, RGBA, nonempty transparent art and transparent outer corners.
- Master PNG uniqueness: 2,222 byte-unique variants (duplicates: 0). Visual differences can be subtle; these are cosmetic eggs, not 2,222 species.
- PASS: 12 pet prototype neutral sprites, 12 idle sheets, all 8 cells nonempty, 12 preview loops.
- PASS: 24 representative hatch sheets 3072×2048 RGBA, 96 cells each, sampled first and burst frame nonempty; final egg-only empty/with-pet present as intended. 24 preview loops, up to 48 subsampled frames (WebP may merge identical frames).
- PASS: 16 WAV files 48kHz, 16-bit mono, nonclipping; 12 hatch tracks exactly 3.2 seconds; all 16 paired Ogg files decoded by FFmpeg. Highest sample peak 0.528 of full scale.
- Visual check: contact sheet reviewed; representative Legendary hatch frames 0/36/50/51/56/72/95 reviewed. Art is intentionally simple procedural prototype, not a finished illustration collection.
- Not verified: runtime performance, renderer/import settings, gameplay integration, full directional movement, full pet interactions, PixelLab output consistency, final name clearances, or perceived audio quality on real mobile speakers.
