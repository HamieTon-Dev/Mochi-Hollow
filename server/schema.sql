-- Mochi Hollow friends server (Cloudflare D1). No names, no e-mail: a random id, the hash of a secret key, a friend code.
CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, key_hash TEXT NOT NULL, code TEXT NOT NULL UNIQUE, made INTEGER NOT NULL, seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL, b TEXT NOT NULL, made INTEGER NOT NULL, PRIMARY KEY (a, b));
-- A request to be friends, from a to b, until b answers.
CREATE TABLE IF NOT EXISTS asks (a TEXT NOT NULL, b TEXT NOT NULL, made INTEGER NOT NULL, PRIMARY KEY (a, b));
CREATE INDEX IF NOT EXISTS asks_to ON asks (b);
-- A coin bag from a to b: when it was sent, and when b opened it (0 = not yet). The server never handles coins.
CREATE TABLE IF NOT EXISTS bags (a TEXT NOT NULL, b TEXT NOT NULL, made INTEGER NOT NULL, opened INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (a, b));
CREATE INDEX IF NOT EXISTS bags_to ON bags (b);
-- A trade between two friends: a asked, b answers. give_a and give_b are short lists (JSON) of what each one gives: a Mochi's biome, rarity, egg number and seed, or a card's id.
-- state: asked, answered, agreed, declined, expired. got_a / got_b: that side has taken what the end of the trade gave them. The server never holds the things themselves.
CREATE TABLE IF NOT EXISTS trades (id TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT NOT NULL, state TEXT NOT NULL, give_a TEXT NOT NULL, give_b TEXT NOT NULL, made INTEGER NOT NULL, at INTEGER NOT NULL, got_a INTEGER NOT NULL DEFAULT 0, got_b INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS trades_a ON trades (a);
CREATE INDEX IF NOT EXISTS trades_b ON trades (b);
