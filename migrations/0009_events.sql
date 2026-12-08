-- The event engine: what the world throws at a country, and what its commander
-- can do about it. Events are not headlines: they carry an immediate effect and
-- a set of answers with a price, a window to answer in, and a memory so the same
-- disaster does not repeat on the same country for a long time.

CREATE TABLE IF NOT EXISTS world_events (
	id TEXT PRIMARY KEY,
	template TEXT NOT NULL,
	kind TEXT NOT NULL CHECK (kind IN ('nature', 'health', 'politics', 'economy', 'society', 'science')),
	scope TEXT NOT NULL CHECK (scope IN ('world', 'country')),
	country_id TEXT REFERENCES countries (id) ON DELETE CASCADE,
	severity INTEGER NOT NULL DEFAULT 2,
	title_fa TEXT NOT NULL,
	body_fa TEXT NOT NULL,
	-- What happened when it landed, already applied.
	effects TEXT NOT NULL,
	-- The answers open to the country, each with a price and a consequence.
	choices TEXT NOT NULL,
	started_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL,
	resolved_at INTEGER,
	resolved_by TEXT REFERENCES players (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_world_events_open ON world_events (expires_at);
CREATE INDEX IF NOT EXISTS idx_world_events_country ON world_events (country_id, started_at);
CREATE INDEX IF NOT EXISTS idx_world_events_template ON world_events (template, started_at);

-- One answer per player per event. A country event closes after its owner
-- answers; a world event is answered country by country.
CREATE TABLE IF NOT EXISTS event_responses (
	event_id TEXT NOT NULL REFERENCES world_events (id) ON DELETE CASCADE,
	player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	choice_id TEXT NOT NULL,
	outcome_fa TEXT NOT NULL,
	at INTEGER NOT NULL,
	PRIMARY KEY (event_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_event_responses_player ON event_responses (player_id, at);

-- The event memory: the last time a template hit a country, so the seismograph
-- does not report the same earthquake every week.
CREATE TABLE IF NOT EXISTS event_memory (
	country_id TEXT NOT NULL,
	template TEXT NOT NULL,
	last_at INTEGER NOT NULL,
	times INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY (country_id, template)
);

-- When the engine last filed a world event and last touched country events.
CREATE TABLE IF NOT EXISTS event_state (
	id INTEGER PRIMARY KEY,
	world_last_at INTEGER NOT NULL,
	country_last_at INTEGER NOT NULL
);

INSERT OR IGNORE INTO event_state (id, world_last_at, country_last_at)
	VALUES (1, unixepoch(), unixepoch());
