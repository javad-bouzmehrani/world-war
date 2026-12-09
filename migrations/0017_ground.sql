-- Ground offensives. A country is only ever taken province by province, and
-- only by an army that got there: helicopters, armoured carriers or a carrier
-- battlegroup, each with its own price, lift and travel time.
--
-- Missiles no longer take ground on their own. They break power plants and
-- refineries, which makes the people unhappy, and an unhappy country has a
-- lower cohesion — that is what makes its garrison fold faster when the army
-- finally arrives.

CREATE TABLE IF NOT EXISTS ground_units (
	id TEXT PRIMARY KEY,
	player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	home_country TEXT NOT NULL REFERENCES countries (id) ON DELETE CASCADE,
	target_country TEXT NOT NULL REFERENCES countries (id) ON DELETE CASCADE,
	target_province TEXT NOT NULL,
	mode TEXT NOT NULL CHECK (mode IN ('helicopter', 'apc', 'carrier')),
	troops INTEGER NOT NULL,
	tanks INTEGER NOT NULL,
	cost INTEGER NOT NULL,
	depart_at INTEGER NOT NULL,
	arrive_at INTEGER NOT NULL,
	resolved_at INTEGER,
	won INTEGER,
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ground_units_player ON ground_units (player_id);
CREATE INDEX IF NOT EXISTS idx_ground_units_arrival ON ground_units (resolved_at, arrive_at);

-- Cohesion itself is not stored: it is read live from how the people feel, so
-- a country can never drift out of step with its own mood.
