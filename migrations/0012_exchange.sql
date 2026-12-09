-- The commodity exchange. No one sells to the world any more: a sale only
-- happens when another player's order meets it, and the goods then travel as
-- cargo from the seller's country to the buyer's. Money sits in escrow until
-- the cargo lands.

CREATE TABLE IF NOT EXISTS commodity_orders (
	id TEXT PRIMARY KEY,
	player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	country_id TEXT NOT NULL REFERENCES countries (id),
	commodity_id TEXT NOT NULL,
	side TEXT NOT NULL CHECK (side IN ('buy', 'sell')),
	-- Limit price per unit, in dollars.
	price INTEGER NOT NULL,
	quantity INTEGER NOT NULL,
	remaining INTEGER NOT NULL,
	-- Buy orders: money held for what is still unfilled (remaining × price).
	escrow INTEGER NOT NULL DEFAULT 0,
	-- Sell orders: how the cargo leaves the seller's country.
	mode TEXT NOT NULL DEFAULT 'sea' CHECK (mode IN ('sea', 'land', 'air')),
	status TEXT NOT NULL CHECK (status IN ('open', 'partial', 'filled', 'cancelled')),
	created_at INTEGER NOT NULL,
	updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_book
	ON commodity_orders (commodity_id, status, side, price, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_player ON commodity_orders (player_id, status);

CREATE TABLE IF NOT EXISTS commodity_trades (
	id TEXT PRIMARY KEY,
	commodity_id TEXT NOT NULL,
	buyer_id TEXT NOT NULL,
	seller_id TEXT NOT NULL,
	buy_order_id TEXT NOT NULL,
	sell_order_id TEXT NOT NULL,
	quantity INTEGER NOT NULL,
	unit_price INTEGER NOT NULL,
	total INTEGER NOT NULL,
	fee INTEGER NOT NULL,
	freight INTEGER NOT NULL,
	shipment_id TEXT NOT NULL,
	arrive_at INTEGER NOT NULL,
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_trades_commodity ON commodity_trades (commodity_id, created_at);
CREATE INDEX IF NOT EXISTS idx_trades_buyer ON commodity_trades (buyer_id, created_at);
CREATE INDEX IF NOT EXISTS idx_trades_seller ON commodity_trades (seller_id, created_at);

-- A shipment now carries who receives it, what it settles at the far end, and
-- the fee taken out of the seller's proceeds before the freight is paid.
ALTER TABLE shipments ADD COLUMN buyer_id TEXT;
ALTER TABLE shipments ADD COLUMN trade_id TEXT;
ALTER TABLE shipments ADD COLUMN fee INTEGER NOT NULL DEFAULT 0;

-- The world's reference price stays; the exchange keeps the last price it saw.
ALTER TABLE commodity_state ADD COLUMN last_price INTEGER;
ALTER TABLE commodity_state ADD COLUMN last_trade_at INTEGER;
