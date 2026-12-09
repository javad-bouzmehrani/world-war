-- Missile silos. A country that owns missiles needs somewhere to put them:
-- every silo hides 30 airframes at a secret point of the owning country, and
-- the game picks that point at random when the silo is built. Silos never
-- appear on a map unless the viewer owns them or flies a Lacrosse radar
-- satellite over the country.

CREATE TABLE IF NOT EXISTS missile_silos (
	id TEXT PRIMARY KEY,
	player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	country_id TEXT NOT NULL REFERENCES countries (id) ON DELETE CASCADE,
	capacity INTEGER NOT NULL DEFAULT 30,
	lat REAL NOT NULL,
	lon REAL NOT NULL,
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_missile_silos_player ON missile_silos (player_id);

-- The satellites table checks its kinds; let the Lacrosse radar bird in.
CREATE TABLE IF NOT EXISTS satellites_new (
	player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	kind TEXT NOT NULL CHECK (kind IN ('logistics', 'recon', 'radar-imaging')),
	country_id TEXT NOT NULL REFERENCES countries (id),
	bought_at INTEGER NOT NULL,
	PRIMARY KEY (player_id, kind)
);

INSERT OR IGNORE INTO satellites_new (player_id, kind, country_id, bought_at)
	SELECT player_id, kind, country_id, bought_at FROM satellites;

DROP TABLE satellites;
ALTER TABLE satellites_new RENAME TO satellites;
