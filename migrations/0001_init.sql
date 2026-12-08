-- Players, countries, referral codes, inventory and battle reports.
-- Money is stored in whole dollars; timestamps are Unix seconds.

CREATE TABLE IF NOT EXISTS players (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	token_hash TEXT NOT NULL UNIQUE,
	money INTEGER NOT NULL,
	referral_code TEXT NOT NULL,
	created_at INTEGER NOT NULL,
	last_income_at INTEGER NOT NULL,
	last_attack_at INTEGER,
	attacks_won INTEGER NOT NULL DEFAULT 0,
	attacks_lost INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_players_money ON players (money DESC);

CREATE TABLE IF NOT EXISTS countries (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	name_fa TEXT NOT NULL,
	flag TEXT NOT NULL,
	owner_id TEXT REFERENCES players (id) ON DELETE SET NULL,
	integrity INTEGER NOT NULL,
	max_integrity INTEGER NOT NULL,
	integrity_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_countries_owner ON countries (owner_id);

CREATE TABLE IF NOT EXISTS referral_codes (
	code TEXT PRIMARY KEY,
	country_id TEXT NOT NULL REFERENCES countries (id),
	note TEXT,
	created_at INTEGER NOT NULL,
	used_by TEXT REFERENCES players (id) ON DELETE SET NULL,
	used_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_referral_codes_country ON referral_codes (country_id);

CREATE TABLE IF NOT EXISTS inventory (
	player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	item_id TEXT NOT NULL,
	quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
	PRIMARY KEY (player_id, item_id)
);

CREATE TABLE IF NOT EXISTS battles (
	id TEXT PRIMARY KEY,
	attacker_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	defender_id TEXT REFERENCES players (id) ON DELETE SET NULL,
	country_id TEXT NOT NULL REFERENCES countries (id),
	created_at INTEGER NOT NULL,
	missiles_json TEXT NOT NULL,
	intercepted INTEGER NOT NULL,
	raw_damage INTEGER NOT NULL,
	damage INTEGER NOT NULL,
	tanks_lost INTEGER NOT NULL,
	captured INTEGER NOT NULL,
	integrity_after INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_battles_attacker ON battles (attacker_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_battles_defender ON battles (defender_id, created_at DESC);

-- Retries from a flaky mobile connection must not buy twice or attack twice.
CREATE TABLE IF NOT EXISTS idempotency_keys (
	player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	key TEXT NOT NULL,
	request_hash TEXT NOT NULL,
	status INTEGER NOT NULL,
	response TEXT NOT NULL,
	created_at INTEGER NOT NULL,
	PRIMARY KEY (player_id, key)
);

CREATE INDEX IF NOT EXISTS idx_idempotency_created ON idempotency_keys (created_at);
