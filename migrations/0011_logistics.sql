-- Logistics. Cargo no longer teleports: a shipment leaves the seller's
-- warehouse, spends real time on a great-circle route at the speed of its
-- transport, and only pays out when it lands. A satellite is what lets a
-- player watch the world's traffic and the fighters over every front.

CREATE TABLE IF NOT EXISTS shipments (
	id TEXT PRIMARY KEY,
	seller_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	from_country TEXT NOT NULL REFERENCES countries (id),
	to_country TEXT NOT NULL REFERENCES countries (id),
	commodity_id TEXT NOT NULL,
	quantity INTEGER NOT NULL,
	mode TEXT NOT NULL CHECK (mode IN ('sea', 'land', 'air')),
	distance_km INTEGER NOT NULL,
	value INTEGER NOT NULL,
	freight INTEGER NOT NULL,
	depart_at INTEGER NOT NULL,
	arrive_at INTEGER NOT NULL,
	status TEXT NOT NULL CHECK (status IN ('transit', 'arrived')),
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shipments_transit ON shipments (status, arrive_at);
CREATE INDEX IF NOT EXISTS idx_shipments_seller ON shipments (seller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shipments_route ON shipments (from_country, to_country);

CREATE TABLE IF NOT EXISTS satellites (
	player_id TEXT PRIMARY KEY REFERENCES players (id) ON DELETE CASCADE,
	country_id TEXT NOT NULL REFERENCES countries (id),
	bought_at INTEGER NOT NULL
);
