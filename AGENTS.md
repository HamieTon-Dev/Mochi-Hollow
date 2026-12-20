# Mochi Hollow: read first
1. Read `HANDOFF.md` (status, next tasks, approved decisions) before changing anything.
2. The game is in `game/`. Before and after changes run there: `npm run typecheck`, `npm test`, `npm run build`.
3. Ask the owner before spending PixelLab generations beyond the approved plan, or changing prices, odds, art style, existing ids or species order.
4. Never commit secrets. Never edit a shipped save migration: add a new one.
5. When you finish work, update `game/docs/DEVELOPMENT_TRACKER.md`.
6. Keep the owner's game guide current. With every game update or test build follow "Game guide" in `game/docs/DEVELOPMENT_TRACKER.md` (section 29).
