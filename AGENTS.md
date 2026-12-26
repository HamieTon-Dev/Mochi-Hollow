# Mochi Hollow: read first
1. Read `HANDOFF.md` (status, next tasks, approved decisions) before changing anything.
2. The game is in `game/`. Before and after changes run there: `npm run typecheck`, `npm test`, `npm run build`.
3. Ask the owner before spending PixelLab generations beyond the approved plan, or changing prices, odds, art style, existing ids or species order.
4. Never commit secrets. Never edit a shipped save migration: add a new one.
5. When you finish work, update `game/docs/DEVELOPMENT_TRACKER.md`.
6. Keep the owner's game guide current. With every game update or test build follow "Game guide" in `game/docs/DEVELOPMENT_TRACKER.md` (section 29).
7. **Owner's rule, 2026-12-26: the advertising ID error on Google Play must not come back.** No release track may keep an active bundle without `com.google.android.gms.permission.AD_ID` (every bundle before 1.9.10, version codes up to 31). Before the owner uploads: check that the signed bundle has the permission, and look at EVERY track in the Play Console, Internal testing included. An old release there has to be replaced by the newest version first. Never change the advertising ID declaration: it stays Yes.
8. **Owner's rule, 2026-12-26: Android and iPhone always carry the same version** and updates go to both at the same time.
