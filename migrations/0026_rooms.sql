-- Rooms: a room is a whole world of its own. Its countries are copies of the
-- free world's map, stored as `<room code>.<base id>` (`48213.iran`), so every
-- table that keys on a country id keeps working without a room column.
--
-- The account plays in one room at a time: `active_room_id` says which, and
-- `player_id` points at the commander in that room. `solo_player_id` keeps the
-- free-world commander so leaving a room puts the account back where it was.

ALTER TABLE accounts ADD COLUMN active_room_id TEXT;
ALTER TABLE accounts ADD COLUMN solo_player_id TEXT;

ALTER TABLE players ADD COLUMN room_id TEXT;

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

CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms (status, visibility);
CREATE INDEX IF NOT EXISTS idx_rooms_owner ON rooms (owner_account_id);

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

CREATE INDEX IF NOT EXISTS idx_room_members_account ON room_members (account_id);

CREATE TABLE IF NOT EXISTS room_messages (
	id TEXT PRIMARY KEY,
	room_id TEXT NOT NULL REFERENCES rooms (code) ON DELETE CASCADE,
	account_id TEXT NOT NULL,
	name TEXT NOT NULL,
	body TEXT NOT NULL,
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_room_messages_room ON room_messages (room_id, created_at);
