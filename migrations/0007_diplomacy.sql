-- Politics and diplomacy: how countries see each other, what they have signed,
-- who is sanctioned, and what the spies know.

-- Trust between two countries, -100 (hostile) to +100 (allied). One row per
-- ordered pair; the mirror row is kept in step by the service.
CREATE TABLE IF NOT EXISTS diplomacy_relations (
	observer_id TEXT NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
	subject_id TEXT NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
	trust INTEGER NOT NULL DEFAULT 0,
	treaty TEXT,
	at_war INTEGER NOT NULL DEFAULT 0,
	updated_at INTEGER NOT NULL,
	PRIMARY KEY (observer_id, subject_id)
);

CREATE INDEX IF NOT EXISTS idx_relations_subject ON diplomacy_relations (subject_id);

-- Signed treaties between two countries, with the daily price of keeping them.
CREATE TABLE IF NOT EXISTS diplomacy_treaties (
	id TEXT PRIMARY KEY,
	kind TEXT NOT NULL CHECK (kind IN ('non-aggression', 'trade-pact', 'defense-pact', 'alliance')),
	a_id TEXT NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
	b_id TEXT NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
	status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'broken')),
	signed_at INTEGER NOT NULL,
	broken_at INTEGER,
	broken_by TEXT
);

CREATE INDEX IF NOT EXISTS idx_treaties_status ON diplomacy_treaties (status, a_id, b_id);

-- Sanctions. One country can be named, or a resolution can sanction a country
-- with the Security Council's votes behind it.
CREATE TABLE IF NOT EXISTS diplomacy_sanctions (
	id TEXT PRIMARY KEY,
	country_id TEXT NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
	imposed_by TEXT NOT NULL,
	severity INTEGER NOT NULL DEFAULT 1 CHECK (severity BETWEEN 1 AND 3),
	reason TEXT NOT NULL,
	status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'lifted')),
	created_at INTEGER NOT NULL,
	lifted_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_sanctions_active ON diplomacy_sanctions (country_id, status);

-- Security Council and General Assembly resolutions: proposed, voted, passed,
-- vetoed or failed.
CREATE TABLE IF NOT EXISTS diplomacy_resolutions (
	id TEXT PRIMARY KEY,
	kind TEXT NOT NULL CHECK (kind IN ('sanction', 'ceasefire', 'condemn', 'aid', 'expel')),
	country_id TEXT REFERENCES countries(id) ON DELETE SET NULL,
	title_fa TEXT NOT NULL,
	body_fa TEXT NOT NULL,
	proposed_by TEXT NOT NULL,
	status TEXT NOT NULL DEFAULT 'voting' CHECK (status IN ('voting', 'passed', 'vetoed', 'failed', 'expired')),
	votes_for INTEGER NOT NULL DEFAULT 0,
	votes_against INTEGER NOT NULL DEFAULT 0,
	vetoes INTEGER NOT NULL DEFAULT 0,
	created_at INTEGER NOT NULL,
	decided_at INTEGER
);

-- Votes of one player's country on one resolution.
CREATE TABLE IF NOT EXISTS diplomacy_votes (
	resolution_id TEXT NOT NULL REFERENCES diplomacy_resolutions(id) ON DELETE CASCADE,
	player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
	vote TEXT NOT NULL CHECK (vote IN ('for', 'against', 'abstain', 'veto')),
	voted_at INTEGER NOT NULL,
	PRIMARY KEY (resolution_id, player_id)
);

-- Spy networks: an intel level from 0 to 3 that must be bought and kept, with
-- what it has most recently learned.
CREATE TABLE IF NOT EXISTS espionage_networks (
	operator_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
	target_id TEXT NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
	intel_level INTEGER NOT NULL DEFAULT 0 CHECK (intel_level BETWEEN 0 AND 3),
	daily_cost INTEGER NOT NULL DEFAULT 0,
	last_report_fa TEXT,
	established_at INTEGER NOT NULL,
	updated_at INTEGER NOT NULL,
	PRIMARY KEY (operator_id, target_id)
);

-- World opinion of one player's conduct: starting wars and surprise attacks
-- cost trust, aid and peace earn it back.
ALTER TABLE players ADD COLUMN world_standing INTEGER NOT NULL DEFAULT 50;
ALTER TABLE players ADD COLUMN standing_at INTEGER NOT NULL DEFAULT 0;

-- A war that was formally declared, so the world can tell an invasion from a
-- border skirmish.
ALTER TABLE countries ADD COLUMN war_with TEXT;
ALTER TABLE battles ADD COLUMN surprise INTEGER NOT NULL DEFAULT 0;
