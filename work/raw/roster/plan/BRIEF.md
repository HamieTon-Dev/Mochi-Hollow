# Mochi Hollow: artist brief (18 artists share this)
You draw pixel-art Mochi for a cozy idle game with PixelLab (MCP tools `mcp__pixellab__*`, deferred: load
`create_image_pro_flash, animate_image, wait_for_jobs, get_image, get_upload_url` with one ToolSearch `select:` call).
Work folder: the folder holding this `plan/` directory ("roster"). Your list: `plan/artist_NN.json`.

## Hard limits (owner-approved budget, shared account)
- At most ONE PixelLab job of yours running at a time. The account allows 20 and 18 artists share it.
- Exactly one front (6 generations) per `fronts_then_idles` entry and one idle (2 generations) per entry in both lists.
  NO redraws, variants or other paid tools. If a result is poor, keep it and report it; the lead decides redraws.
- If a job is refused for the concurrent limit, wait 30 s and retry that same call (a refusal costs nothing), up to 10 times.
  On any other error (rate limit, balance, server): stop and report. Before retrying a call that returned no clear
  answer, check whether it created a job, so nothing is paid twice.
- Never ask for or write a token. Only touch files for your own ids. Do not edit anything under `game/`.
- Run Python as `py -3.13 -I -X utf8`.

## Front (only `fronts_then_idles`)
Look at `<biome>/ref/<id>.png` first (Read). Then `create_image_pro_flash`: width 128, height 128,
seed = 1 + the id's digits (T08-04 -> 10804; add 20000 for starlight_grotto), and
style_image = {"url": "<ref from your list>", "usage_description": "The exact character to draw: same design, colors, pose and size."}
description = "A cute round mochi creature, front view, full body, centered: <what you see in the reference, using the hint>,
small black shiny eyes, rosy cheeks. Fine dark plum outline, soft cel shading. Same character as the reference, drawn with finer detail."
Sleeping characters keep closed eyes: say so and drop the eyes phrase. Use original wording, never a brand or franchise name.
Download https://api.pixellab.ai/mcp/images/<job_id>/download (curl -sSf -A asset-fetch) to `<biome>/front/<id>.png`.
HTTP 423 means not finished yet. Append `<id> <job_id>` to `<biome>/jobs_front/<id>.txt` (create the folder).
View it: right character, whole body inside the canvas, transparent background, no stray marks.

## Idle (both lists)
Upload `<biome>/front/<id>.png`: `get_upload_url` (valid 15 min, reusable), then curl -sS -F "file=@<png>" "<url>" -> `upload:<id>`.
`animate_image`: first_frame_url = last_frame_url = that upload, frame_count 8, action =
"subtle calm idle: the body squashes down a tiny bit and rises again once, both eyes blink once, the <accent> sways slightly.
Mouth stays closed, no arms appear, same body shape, feet planted in place"
(<accent> = ears, tail, leaves, flame...; sleepers: replace the blink with "eyes stay closed"; if it already has arms: "arms stay still").
Download index 0..8 (`/download?index=N`) to `<biome>/idle/<id>_N.png`; job id to `<biome>/jobs_idle/<id>.txt`.
Make ONE review strip in `<biome>/review/<id>.png` (frames 0-7 at 2x, nearest, flat green) and look at it.

## Report for each id, one line, nothing else
`<biome> <id> blink=<frame 1-7 with the most closed eyes, or - > skip=<odd frames to drop: flashes, extra limbs, clipped parts, or - > left=<yes if the art clearly faces the viewer's left, else no> note=<problem, or ok>`
Then one line: fronts made, idles made, anything missing. Say plainly what failed.
