-- The people of every country: how many are alive, how they feel about the war,
-- and what it has cost them. The real-world figure in country_profiles stays as
-- the baseline it was seeded from; this table is the live number.

CREATE TABLE IF NOT EXISTS country_people (
	country_id TEXT PRIMARY KEY REFERENCES countries(id) ON DELETE CASCADE,
	population INTEGER NOT NULL,
	happiness INTEGER NOT NULL,
	casualties INTEGER NOT NULL DEFAULT 0,
	refugees INTEGER NOT NULL DEFAULT 0,
	population_at INTEGER NOT NULL,
	mood_at INTEGER NOT NULL
);

INSERT OR IGNORE INTO country_people (country_id, population, happiness, casualties, refugees, population_at, mood_at)
	SELECT country_id, population, 50, 0, 0, unixepoch(), unixepoch() FROM country_profiles;

-- What a battle cost the country's people, not just its wallet.
ALTER TABLE battles ADD COLUMN civilian_losses INTEGER NOT NULL DEFAULT 0;
ALTER TABLE battles ADD COLUMN military_losses INTEGER NOT NULL DEFAULT 0;
