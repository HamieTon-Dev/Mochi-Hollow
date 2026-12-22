-- Mochi Hollow friends server (Cloudflare D1). No names, no e-mail: a random id, the hash of a secret key, a friend code.
CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, key_hash TEXT NOT NULL, code TEXT NOT NULL UNIQUE, made INTEGER NOT NULL, seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL, b TEXT NOT NULL, made INTEGER NOT NULL, PRIMARY KEY (a, b));
-- A request to be friends, from a to b, until b answers.
CREATE TABLE IF NOT EXISTS asks (a TEXT NOT NULL, b TEXT NOT NULL, made INTEGER NOT NULL, PRIMARY KEY (a, b));
CREATE INDEX IF NOT EXISTS asks_to ON asks (b);
