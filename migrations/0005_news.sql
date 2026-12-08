-- The news: world events and country events with the effects they carry, so the
-- economy can follow what the world reads in the morning.

CREATE TABLE IF NOT EXISTS news_events (
	id TEXT PRIMARY KEY,
	template TEXT NOT NULL,
	kind TEXT NOT NULL,
	scope TEXT NOT NULL,
	country_id TEXT REFERENCES countries (id) ON DELETE CASCADE,
	severity INTEGER NOT NULL,
	title_fa TEXT NOT NULL,
	body_fa TEXT NOT NULL,
	effects TEXT NOT NULL,
	started_at INTEGER NOT NULL,
	ends_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_news_active ON news_events (ends_at);
CREATE INDEX IF NOT EXISTS idx_news_country ON news_events (country_id);

-- When the desk last filed a story, so a fresh world starts calm and the first
-- headline arrives hours later instead of on the first request.
CREATE TABLE IF NOT EXISTS news_state (
	id INTEGER PRIMARY KEY,
	world_last_at INTEGER NOT NULL,
	country_last_at INTEGER NOT NULL
);

INSERT OR IGNORE INTO news_state (id, world_last_at, country_last_at)
	VALUES (1, unixepoch(), unixepoch());
