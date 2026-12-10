-- The alliance grows teeth: it keeps its own clock for daily loyalty, and a
-- volley fired in a member's defence is marked so it never sets off another
-- round of retaliation.

ALTER TABLE blocs ADD COLUMN last_loyalty_at INTEGER;

ALTER TABLE missile_strikes ADD COLUMN ally_volley INTEGER NOT NULL DEFAULT 0;
