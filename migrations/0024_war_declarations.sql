-- A formal declaration of war: public, free of a standing hit, and the target
-- gets a full day to dig in before the first shot may be fired.

CREATE TABLE IF NOT EXISTS war_declarations (
	attacker_id TEXT NOT NULL,
	target_country TEXT NOT NULL,
	declared_at INTEGER NOT NULL,
	PRIMARY KEY (attacker_id, target_country)
);
