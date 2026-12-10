-- Early warning radar: a dish the player plants on their own soil or an ally's.
-- Whatever crosses its range on the way to the owner is met by batteries the
-- station buys on its own.

CREATE TABLE IF NOT EXISTS radars (
	id TEXT PRIMARY KEY,
	player_id TEXT NOT NULL,
	country_id TEXT NOT NULL,
	lat REAL NOT NULL,
	lon REAL NOT NULL,
	range_km INTEGER NOT NULL,
	defense_item_id TEXT NOT NULL,
	built_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_radars_player ON radars(player_id);
CREATE INDEX IF NOT EXISTS idx_radars_country ON radars(country_id);

ALTER TABLE battles ADD COLUMN radar_units INTEGER NOT NULL DEFAULT 0;
ALTER TABLE battles ADD COLUMN radar_spent INTEGER NOT NULL DEFAULT 0;
