-- Water, power and gas: what a country lays across its own soil. The grid is
-- the country's, not the player's seat, so a capital change keeps it standing.

CREATE TABLE IF NOT EXISTS utility_grid (
	country_id TEXT PRIMARY KEY,
	water INTEGER NOT NULL DEFAULT 0,
	power INTEGER NOT NULL DEFAULT 0,
	gas INTEGER NOT NULL DEFAULT 0,
	built_at INTEGER NOT NULL
);
