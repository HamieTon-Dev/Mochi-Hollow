# Mochi Hollow friends server

A small Cloudflare Worker with a D1 database. It keeps friend codes, who is friends with whom, coin bags on their way and
trades that wait (for a trade: which Mochi kinds and cards each side offers). It keeps no names, no e-mail and nothing else from the save. The rules are in `game/src/game/friendsCore.ts` (tested in `game/tests/friends.test.ts`).
**Nobody has deployed this yet.** The database statements (`store.ts`) run in the game's tests on a real SQLite (`game/tests/friendsServer.test.ts`), but never yet on Cloudflare itself.

## Putting it online (owner, in their own Cloudflare account)
**The owner's way, all in the browser:** `game/docs/store_guides/friends_server.html` (its PDF and the file to paste, `friends-server.txt`, are made by `bash game/docs/store_guides/make.sh <folder>`). Make a D1 database `mochi-hollow-friends`, make a Worker `mochi-hollow-friends` from "Hello World", bind the database to it with the variable name `DB`, and paste the one-file server into the Worker's editor. Opened in a browser, the Worker's address says `Mochi Hollow friends server: ready.` or what is missing.

- `bash server/build.sh` makes that one file, `server/dist/worker.js` (not in git), and tries it against an empty database (`try_bundle.mjs`).
- **Nobody runs `schema.sql` by hand.** The server makes whatever tables are missing the first time it is used (`TABLES` and `ready()` in `store.ts`; a test keeps `TABLES` and `schema.sql` the same). An update that adds a table needs only the new file pasted.

With the command line instead (same result): `npx wrangler login`, `npx wrangler d1 create mochi-hollow-friends`, copy the `database_id` into `wrangler.toml`, `npx wrangler deploy`.

Then give the address to the game: `VITE_FRIENDS_URL=<address>` when building. Without it the game shows nothing about friends. **Only on the owner's words "add in friends feature".**

Before release: the privacy policy and the Data safety form must say that the game stores a random player id and a friend list online.
Still to add before many players use it: a limit on requests per device. Until then the worst a flood can do on the free plan is use up the day (100,000 calls, 100,000 written rows; every call writes one row for "last seen"), and Friends says "busy" until midnight UTC.
Known cost to watch when the tables get big: `sweepTrades` reads the whole `trades` table each time a finished trade is put away.
