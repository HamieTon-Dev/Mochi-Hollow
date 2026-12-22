# Mochi Hollow friends server

A small Cloudflare Worker with a D1 database. It keeps friend codes, who is friends with whom, coin bags on their way and
trades that wait (for a trade: which Mochi kinds and cards each side offers). It keeps no names, no e-mail and nothing else from the save. The rules are in `game/src/game/friendsCore.ts` (tested in `game/tests/friends.test.ts`).
**Nobody has deployed this yet.** The database statements (`store.ts`) run in the game's tests on a real SQLite (`game/tests/friendsServer.test.ts`), but never yet on Cloudflare itself.

## Putting it online (owner, in their own Cloudflare account)
1. Make a free Cloudflare account. Install Node.js.
2. In this folder: `npx wrangler login`
3. `npx wrangler d1 create mochi-hollow-friends` and copy the `database_id` it prints into `wrangler.toml`.
4. `npx wrangler d1 execute mochi-hollow-friends --remote --file=schema.sql` (safe to run again after an update: it only adds tables that are missing, such as `trades`)
5. `npx wrangler deploy` prints the address, like `https://mochi-hollow-friends.<name>.workers.dev`.
6. Give that address to the game: `VITE_FRIENDS_URL=<address>` when building (`game/.env.production`). Without it the game shows nothing about friends.

Before release: the privacy policy and the Data safety form must say that the game stores a random player id and a friend list online.
Still to add before many players use it: a limit on requests per device (Cloudflare rate limiting rules).
