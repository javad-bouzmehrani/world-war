-- Statecraft: parliament and laws, commodity trade, war industry and research,
-- alliances, real peace deals, cyber operations, and the geography that decides
-- how far an army has to march.

-- ---------------------------------------------------------------- parliament
-- Seats are derived from the regime when read; the row keeps who sits where.
CREATE TABLE IF NOT EXISTS country_parties (
	country_id TEXT NOT NULL REFERENCES countries (id) ON DELETE CASCADE,
	id TEXT NOT NULL,
	name_fa TEXT NOT NULL,
	ideology TEXT NOT NULL CHECK (ideology IN ('conservative', 'liberal', 'nationalist', 'socialist', 'religious', 'technocrat')),
	seats INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY (country_id, id)
);

CREATE TABLE IF NOT EXISTS laws (
	id TEXT PRIMARY KEY,
	country_id TEXT NOT NULL REFERENCES countries (id) ON DELETE CASCADE,
	kind TEXT NOT NULL,
	title_fa TEXT NOT NULL,
	effects_json TEXT NOT NULL,
	status TEXT NOT NULL CHECK (status IN ('voting', 'passed', 'failed', 'repealed')),
	votes_for INTEGER NOT NULL DEFAULT 0,
	votes_against INTEGER NOT NULL DEFAULT 0,
	proposed_by TEXT REFERENCES players (id) ON DELETE SET NULL,
	created_at INTEGER NOT NULL,
	decided_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_laws_country ON laws (country_id, status);

-- --------------------------------------------------------------------- trade
CREATE TABLE IF NOT EXISTS commodity_state (
	id TEXT PRIMARY KEY,
	name_fa TEXT NOT NULL,
	base_price INTEGER NOT NULL,
	price INTEGER NOT NULL,
	supply INTEGER NOT NULL DEFAULT 0,
	demand INTEGER NOT NULL DEFAULT 0,
	updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS commodity_holdings (
	player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	commodity_id TEXT NOT NULL,
	quantity INTEGER NOT NULL DEFAULT 0,
	avg_price INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY (player_id, commodity_id)
);

CREATE TABLE IF NOT EXISTS trade_deals (
	id TEXT PRIMARY KEY,
	player_id TEXT NOT NULL,
	country_id TEXT NOT NULL,
	commodity_id TEXT NOT NULL,
	kind TEXT NOT NULL CHECK (kind IN ('buy', 'sell')),
	quantity INTEGER NOT NULL,
	unit_price INTEGER NOT NULL,
	total INTEGER NOT NULL,
	created_at INTEGER NOT NULL
);

-- ------------------------------------------------------------------ industry
CREATE TABLE IF NOT EXISTS production_lines (
	id TEXT PRIMARY KEY,
	player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	item_id TEXT NOT NULL,
	rate_per_day INTEGER NOT NULL,
	progress_bp INTEGER NOT NULL DEFAULT 0,
	active INTEGER NOT NULL DEFAULT 1,
	created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS research (
	player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	tech_id TEXT NOT NULL,
	progress_bp INTEGER NOT NULL DEFAULT 0,
	completed_at INTEGER,
	started_at INTEGER NOT NULL,
	PRIMARY KEY (player_id, tech_id)
);

-- --------------------------------------------------------------------- blocs
CREATE TABLE IF NOT EXISTS blocs (
	id TEXT PRIMARY KEY,
	name_fa TEXT NOT NULL,
	kind TEXT NOT NULL CHECK (kind IN ('defense', 'economic')),
	founder_id TEXT NOT NULL,
	created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS bloc_members (
	bloc_id TEXT NOT NULL REFERENCES blocs (id) ON DELETE CASCADE,
	player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	joined_at INTEGER NOT NULL,
	PRIMARY KEY (bloc_id, player_id)
);

-- --------------------------------------------------------------------- peace
CREATE TABLE IF NOT EXISTS peace_offers (
	id TEXT PRIMARY KEY,
	from_player TEXT NOT NULL,
	to_player TEXT NOT NULL,
	country_id TEXT NOT NULL REFERENCES countries (id) ON DELETE CASCADE,
	terms_json TEXT NOT NULL,
	status TEXT NOT NULL CHECK (status IN ('offered', 'accepted', 'rejected', 'expired')),
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS tribute_obligations (
	id TEXT PRIMARY KEY,
	payer_id TEXT NOT NULL,
	receiver_id TEXT NOT NULL,
	country_id TEXT NOT NULL,
	per_day INTEGER NOT NULL,
	remaining_days INTEGER NOT NULL,
	created_at INTEGER NOT NULL
);

-- --------------------------------------------------------------------- cyber
CREATE TABLE IF NOT EXISTS cyber_operations (
	id TEXT PRIMARY KEY,
	attacker_id TEXT NOT NULL,
	target_country TEXT NOT NULL REFERENCES countries (id) ON DELETE CASCADE,
	kind TEXT NOT NULL,
	success INTEGER NOT NULL DEFAULT 0,
	exposed INTEGER NOT NULL DEFAULT 0,
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cyber_attacker ON cyber_operations (attacker_id, created_at);

-- ---------------------------------------------------------------- geography
CREATE TABLE IF NOT EXISTS country_geo (
	country_id TEXT PRIMARY KEY REFERENCES countries (id) ON DELETE CASCADE,
	lat REAL NOT NULL,
	lon REAL NOT NULL
);

INSERT OR IGNORE INTO country_geo (country_id, lat, lon) VALUES
	('iran', 35.7, 51.4), ('iraq', 33.3, 44.4), ('turkey', 39.9, 32.9), ('saudi-arabia', 24.7, 46.7),
	('uae', 24.5, 54.4), ('qatar', 25.3, 51.5), ('oman', 23.6, 58.5), ('kuwait', 29.4, 47.9),
	('egypt', 30.0, 31.2), ('russia', 55.8, 37.6), ('germany', 52.5, 13.4), ('france', 48.9, 2.4),
	('italy', 41.9, 12.5), ('united-kingdom', 51.5, -0.1), ('spain', 40.4, -3.7), ('greece', 38.0, 23.7),
	('poland', 52.2, 21.0), ('ukraine', 50.4, 30.5), ('united-states', 38.9, -77.0), ('canada', 45.4, -75.7),
	('mexico', 19.4, -99.1), ('brazil', -15.8, -47.9), ('argentina', -34.6, -58.4), ('china', 39.9, 116.4),
	('japan', 35.7, 139.7), ('south-korea', 37.6, 127.0), ('north-korea', 39.0, 125.8), ('india', 28.6, 77.2),
	('pakistan', 33.7, 73.1), ('afghanistan', 34.5, 69.2), ('australia', -35.3, 149.1), ('indonesia', -6.2, 106.8),
	('malaysia', 3.1, 101.7), ('vietnam', 21.0, 105.8), ('thailand', 13.8, 100.5), ('singapore', 1.35, 103.8),
	('south-africa', -25.7, 28.2), ('nigeria', 9.1, 7.5), ('israel', 31.8, 35.2), ('azerbaijan', 40.4, 49.9);

-- The five things the world actually trades.
INSERT OR IGNORE INTO commodity_state (id, name_fa, base_price, price, updated_at) VALUES
	('oil', 'نفت خام', 80, 80, unixepoch()),
	('gas', 'گاز طبیعی', 40, 40, unixepoch()),
	('wheat', 'گندم', 300, 300, unixepoch()),
	('gold', 'طلا', 2_400, 2_400, unixepoch()),
	('rare-earth', 'فلزات کمیاب', 900, 900, unixepoch());
