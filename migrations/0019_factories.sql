-- Factories: the kind of works a site carries and how far its daily dial is
-- turned, plus the one-time flag that says a country has been given the raw
-- materials its first factories need.

ALTER TABLE country_assets ADD COLUMN factory_type TEXT;
ALTER TABLE country_assets ADD COLUMN factory_batches INTEGER NOT NULL DEFAULT 0;
ALTER TABLE country_assets ADD COLUMN factory_progress REAL NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN factory_seeded_at INTEGER;
ALTER TABLE players ADD COLUMN factory_ticked_at INTEGER;
