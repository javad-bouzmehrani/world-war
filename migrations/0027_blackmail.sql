-- Peace leaves the game. In its place: blackmail. A strong country names a
-- price — money or crude, per day — and the weaker side pays or loses face and
-- opens itself to an attack that is no longer a surprise.
DROP TABLE IF EXISTS peace_offers;

CREATE TABLE IF NOT EXISTS blackmail_demands (
	id TEXT PRIMARY KEY,
	from_player TEXT NOT NULL,
	to_player TEXT NOT NULL,
	country_id TEXT NOT NULL,
	terms_json TEXT NOT NULL,
	status TEXT NOT NULL,
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS blackmail_demands_to ON blackmail_demands (to_player, status);

-- A tribute can now be paid in crude as well as in money.
ALTER TABLE tribute_obligations ADD COLUMN commodity_id TEXT;
