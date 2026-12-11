-- Google sign-in and password accounts replace the one-time referral codes.
-- One account owns one player; a session is one signed-in device, 30 days long.
-- Timestamps are Unix seconds, passwords are `pbkdf2$<iterations>$<salt>$<hash>`.

CREATE TABLE IF NOT EXISTS accounts (
	id TEXT PRIMARY KEY,
	google_sub TEXT NOT NULL UNIQUE,
	email TEXT NOT NULL UNIQUE,
	email_verified INTEGER NOT NULL DEFAULT 0,
	name TEXT NOT NULL,
	password_hash TEXT,
	player_id TEXT UNIQUE REFERENCES players (id) ON DELETE SET NULL,
	created_at INTEGER NOT NULL,
	last_login_at INTEGER
);

CREATE TABLE IF NOT EXISTS sessions (
	id TEXT PRIMARY KEY,
	account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
	token_hash TEXT NOT NULL UNIQUE,
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions (account_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions (expires_at);

-- One-time ticket handed to a Google user who has no password yet.
CREATE TABLE IF NOT EXISTS signup_tickets (
	token_hash TEXT PRIMARY KEY,
	account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);

-- Single-use OAuth `state` values; the raw value also rides in a cookie.
CREATE TABLE IF NOT EXISTS oauth_states (
	state_hash TEXT PRIMARY KEY,
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);

DROP TABLE IF EXISTS referral_codes;

ALTER TABLE players DROP COLUMN referral_code;
