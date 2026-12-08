-- The economy: a world market whose prices follow supply and demand, an
-- inflation rate the whole price list follows, World Bank credit, and the tax
-- rate and debt of every player.
--
-- Money is whole dollars. Rates are basis points (100 bp = 1%). Timestamps are
-- Unix seconds.

CREATE TABLE IF NOT EXISTS market_prices (
	item_id TEXT PRIMARY KEY,
	price INTEGER NOT NULL,
	supply REAL NOT NULL,
	demand REAL NOT NULL,
	updated_at INTEGER NOT NULL
);

INSERT INTO market_prices (item_id, price, supply, demand, updated_at) VALUES
	('mine_gold', 100000000, 20, 0, 0),
	('mine_oil', 250000000, 20, 0, 0),
	('mine_diamond', 600000000, 20, 0, 0),
	('missile_1', 3000000, 20, 0, 0),
	('missile_2', 9000000, 20, 0, 0),
	('missile_3', 20000000, 20, 0, 0),
	('defense_1', 20000000, 20, 0, 0),
	('defense_2', 60000000, 20, 0, 0),
	('defense_3', 150000000, 20, 0, 0),
	('tank_1', 40000000, 20, 0, 0);

-- One row: the state of the world economy.
CREATE TABLE IF NOT EXISTS economy_state (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	inflation_bp INTEGER NOT NULL DEFAULT 0,
	printed INTEGER NOT NULL DEFAULT 0,
	money_supply INTEGER NOT NULL DEFAULT 0,
	updated_at INTEGER NOT NULL DEFAULT 0
);

INSERT INTO economy_state (id, inflation_bp, printed, money_supply, updated_at) VALUES (1, 0, 0, 0, 0);

-- Debt together with the tax rate each player sets on their own people.
ALTER TABLE players ADD COLUMN debt INTEGER NOT NULL DEFAULT 0;

ALTER TABLE players ADD COLUMN tax_rate_cents INTEGER NOT NULL DEFAULT 2;

-- One row per loan, so the bank can show what was taken and when it is due.
CREATE TABLE IF NOT EXISTS loans (
	id TEXT PRIMARY KEY,
	player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
	principal INTEGER NOT NULL,
	balance INTEGER NOT NULL,
	rate_bp_per_day INTEGER NOT NULL,
	taken_at INTEGER NOT NULL,
	due_at INTEGER NOT NULL,
	repaid_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_loans_player ON loans (player_id);
