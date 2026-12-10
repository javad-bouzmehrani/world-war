-- Extraction keeps its own clock and its own carried fractions, so a read that
-- arrives a few seconds after the last one never throws the ground's output
-- away, and a fraction of a unit waits for the next read instead of being lost.

ALTER TABLE players ADD COLUMN extract_ticked_at INTEGER;
ALTER TABLE players ADD COLUMN extract_carry TEXT;
