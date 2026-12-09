/**
 * How a country feels. Mood is the number the people service keeps for each
 * country; a wrecked power plant or a lost province moves it down, and the
 * country's cohesion — how well it holds together when an army crosses the
 * border — is read straight off it.
 */

export async function dropMood(db: D1Database, countryId: string, points: number, now: number): Promise<number> {
	const row = await db
		.prepare('SELECT happiness FROM country_people WHERE country_id = ?')
		.bind(countryId)
		.first<{ happiness: number }>();
	if (!row) return 0;
	const happiness = Math.max(0, Math.min(100, Math.round(row.happiness - Math.max(0, points))));
	await db
		.prepare('UPDATE country_people SET happiness = ?, mood_at = ? WHERE country_id = ?')
		.bind(happiness, now, countryId)
		.run();
	return happiness;
}
