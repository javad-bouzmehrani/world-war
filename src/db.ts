/**
 * Row shapes exactly as they come back from D1, plus the small helpers every
 * service needs. Values are always plain JSON-friendly types.
 */

export interface PlayerRow {
	id: string;
	name: string;
	token_hash: string;
	money: number;
	referral_code: string;
	created_at: number;
	last_income_at: number;
	last_attack_at: number | null;
	attacks_won: number;
	attacks_lost: number;
	/** The country whose traits and people the player commands. */
	capital_country_id: string | null;
	world_standing: number;
	/** What the player owes the World Bank, interest included. */
	debt: number;
	/** Tax the country charges each person, in cents per day. */
	tax_rate_cents: number;
}

/** The real-world sheet of a country. Traits are ids resolved in country-traits.ts. */
export interface CountryProfileRow {
	country_id: string;
	area_km2: number;
	population: number;
	climate: string;
	regime: string;
	gdp_per_capita: number;
	region: string;
	traits: string;
}

export interface CountryRow {
	id: string;
	name: string;
	name_fa: string;
	flag: string;
	owner_id: string | null;
	integrity: number;
	max_integrity: number;
	integrity_at: number;
}

export interface ReferralRow {
	code: string;
	country_id: string;
	note: string | null;
	created_at: number;
	used_by: string | null;
	used_at: number | null;
}

export interface InventoryRow {
	item_id: string;
	quantity: number;
}

export interface BattleRow {
	id: string;
	attacker_id: string;
	defender_id: string | null;
	country_id: string;
	created_at: number;
	missiles_json: string;
	intercepted: number;
	raw_damage: number;
	damage: number;
	tanks_lost: number;
	captured: number;
	integrity_after: number;
	civilian_losses: number;
	military_losses: number;
}

export interface InventoryEntry {
	itemId: string;
	quantity: number;
}

export interface MissileLaunch {
	itemId: string;
	quantity: number;
}

export async function findCountry(db: D1Database, countryId: string): Promise<CountryRow | null> {
	return db.prepare('SELECT * FROM countries WHERE id = ?').bind(countryId).first<CountryRow>();
}

export async function listInventory(db: D1Database, playerId: string): Promise<InventoryEntry[]> {
	const { results } = await db
		.prepare('SELECT item_id, quantity FROM inventory WHERE player_id = ? AND quantity > 0 ORDER BY item_id')
		.bind(playerId)
		.all<InventoryRow>();
	return results.map((row) => ({ itemId: row.item_id, quantity: row.quantity }));
}

export async function findPlayer(db: D1Database, playerId: string): Promise<PlayerRow | null> {
	return db.prepare('SELECT * FROM players WHERE id = ?').bind(playerId).first<PlayerRow>();
}
