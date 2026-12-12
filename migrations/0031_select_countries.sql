-- Twenty-five countries are playable. Every other outline on the globe is
-- ground: still drawn, no name on it, nobody can pick it. The map stays whole;
-- the game simply has fewer seats, the way a fast map game wants it.

ALTER TABLE countries ADD COLUMN selectable INTEGER NOT NULL DEFAULT 1;

UPDATE countries SET selectable = 0
 WHERE id IN (
	'iraq', 'israel', 'uae', 'qatar', 'oman', 'kuwait', 'greece', 'north-korea',
	'afghanistan', 'indonesia', 'malaysia', 'vietnam', 'thailand', 'singapore',
	'nigeria', 'azerbaijan'
 );

-- Israel, the Palestinian territories, Lebanon, Jordan, Syria and Iraq are one
-- country on the map: 750,683 km2, a little under half of Iran.
INSERT OR IGNORE INTO countries (id, name, name_fa, flag, owner_id, integrity, max_integrity, integrity_at, selectable)
VALUES ('palestine', 'Palestine', 'فلسطین', '🇵🇸', NULL, 5000, 5000, 0, 1);

INSERT OR IGNORE INTO country_profiles (country_id, area_km2, population, climate, regime, gdp_per_capita, region, traits)
VALUES ('palestine', 750683, 101000000, 'arid', 'republic', 9000, 'middle-east', '["levant-core","east-mediterranean"]');
