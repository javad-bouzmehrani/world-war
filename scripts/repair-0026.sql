-- Repair for migration 0026 when it stopped half way (the accounts columns are
-- there but the rest is not). Paste each block into the D1 console of the
-- `world-war` database, in order, on https://dash.cloudflare.com → Workers &
-- Pages → D1 → world-war → Console.
--
-- Every block says what a failure means, because SQLite cannot make an
-- ALTER TABLE ADD COLUMN conditional.

-- 1) Check what is already there.
SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('rooms', 'room_members', 'room_messages');
SELECT name FROM pragma_table_info('players') WHERE name = 'room_id';
SELECT name FROM pragma_table_info('accounts') WHERE name IN ('active_room_id', 'solo_player_id');

-- 2) Columns on players. "duplicate column name: room_id" means it is already
--    there and this block can be skipped.
ALTER TABLE players ADD COLUMN room_id TEXT;

-- 3) The three room tables and their indexes. Safe to run again.
CREATE TABLE IF NOT EXISTS rooms (
	code TEXT PRIMARY KEY,
	id TEXT NOT NULL UNIQUE,
	name TEXT NOT NULL,
	visibility TEXT NOT NULL CHECK (visibility IN ('public', 'private')),
	password_hash TEXT,
	country_mode TEXT NOT NULL CHECK (country_mode IN ('random', 'choose')),
	owner_account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
	status TEXT NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'running', 'closed')),
	capacity INTEGER NOT NULL DEFAULT 40,
	created_at INTEGER NOT NULL,
	started_at INTEGER
);

CREATE TABLE IF NOT EXISTS room_members (
	room_id TEXT NOT NULL REFERENCES rooms (code) ON DELETE CASCADE,
	account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
	name TEXT NOT NULL,
	role TEXT NOT NULL CHECK (role IN ('owner', 'member')),
	player_id TEXT,
	country_id TEXT,
	joined_at INTEGER NOT NULL,
	PRIMARY KEY (room_id, account_id)
);

CREATE TABLE IF NOT EXISTS room_messages (
	id TEXT PRIMARY KEY,
	room_id TEXT NOT NULL REFERENCES rooms (code) ON DELETE CASCADE,
	account_id TEXT NOT NULL,
	name TEXT NOT NULL,
	body TEXT NOT NULL,
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms (status, visibility);
CREATE INDEX IF NOT EXISTS idx_rooms_owner ON rooms (owner_account_id);
CREATE INDEX IF NOT EXISTS idx_room_members_account ON room_members (account_id);
CREATE INDEX IF NOT EXISTS idx_room_messages_room ON room_messages (room_id, created_at);

-- 4) Mark the migration as applied so `wrangler d1 migrations apply --remote`
--    does not stop on the blocks above. Only run this once blocks 2 and 3 are in.
INSERT OR IGNORE INTO d1_migrations (name) VALUES ('0026_rooms.sql');

-- 5) Prove it: the worker answers {"ok": true} once the schema is complete.
--    https://world-war.world-war.workers.dev/api/health
