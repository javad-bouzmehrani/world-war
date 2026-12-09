-- Missiles fly. A launch leaves the silo with a flight time set by the
-- distance to the target and the slowest airframe in the salvo, and the damage
-- is only applied when the strike lands, so every war has a warning window.
CREATE TABLE IF NOT EXISTS missile_strikes (
	id TEXT PRIMARY KEY,
	attacker_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	defender_id TEXT,
	attacker_country TEXT NOT NULL,
	target_country TEXT NOT NULL,
	missiles_json TEXT NOT NULL,
	targets_json TEXT,
	surprise INTEGER NOT NULL DEFAULT 0,
	launched_at INTEGER NOT NULL,
	arrive_at INTEGER NOT NULL,
	distance_km INTEGER NOT NULL,
	speed_kmps INTEGER NOT NULL,
	resolved_at INTEGER,
	battle_id TEXT,
	damage INTEGER
);

CREATE INDEX IF NOT EXISTS idx_strikes_due ON missile_strikes (resolved_at, arrive_at);
CREATE INDEX IF NOT EXISTS idx_strikes_attacker ON missile_strikes (attacker_id, launched_at DESC);

-- Every player may now own two satellites: the logistics one that watches
-- cargo, and the reconnaissance one that watches missiles.
CREATE TABLE IF NOT EXISTS satellites_by_kind (
	player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	kind TEXT NOT NULL CHECK (kind IN ('logistics', 'recon')),
	country_id TEXT NOT NULL REFERENCES countries (id),
	bought_at INTEGER NOT NULL,
	PRIMARY KEY (player_id, kind)
);

INSERT OR IGNORE INTO satellites_by_kind (player_id, kind, country_id, bought_at)
	SELECT player_id, 'logistics', country_id, bought_at FROM satellites;

DROP TABLE satellites;

ALTER TABLE satellites_by_kind RENAME TO satellites;
