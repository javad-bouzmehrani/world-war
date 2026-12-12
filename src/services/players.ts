/**
 * A commander's seat: one account, one player row, one country on the globe.
 *
 * This game has no money, no army and no industry any more. The player row
 * exists so the globe knows whose colour a country carries, and a claim is a
 * conditional update so two commanders can never hold the same country.
 */

import { hashToken, newPlayerToken } from '../auth';
import { findCountry, findPlayer, type CountryRow, type PlayerRow } from '../db';
import { conflict, notFound } from '../http/errors';

export interface NewPlayer {
	player: PlayerRow;
	token: string;
	country: CountryRow;
}

export async function createPlayerForCountry(
	db: D1Database,
	input: { name: string; countryId: string },
	now: number,
): Promise<NewPlayer> {
	const country = await findCountry(db, input.countryId);
	if (!country) throw notFound('Country not found');
	if (country.owner_id) throw conflict('That country already has a commander');

	const playerId = crypto.randomUUID();
	const token = newPlayerToken();

	await db
		.prepare(
			`INSERT INTO players (id, name, token_hash, money, created_at, last_income_at, capital_country_id, tax_rate_cents)
			 VALUES (?, ?, ?, 0, ?, ?, ?, 0)`,
		)
		.bind(playerId, input.name, await hashToken(token), now, now, country.id)
		.run();

	const claim = await db
		.prepare('UPDATE countries SET owner_id = ?, integrity_at = ? WHERE id = ? AND owner_id IS NULL')
		.bind(playerId, now, country.id)
		.run();

	if (claim.meta.changes === 0) {
		await db.prepare('DELETE FROM players WHERE id = ?').bind(playerId).run();
		throw conflict('That country has just been taken by someone else');
	}

	const player = await findPlayer(db, playerId);
	if (!player) throw conflict('Could not create the player, try again');

	return { player, token, country: { ...country, owner_id: playerId } };
}
