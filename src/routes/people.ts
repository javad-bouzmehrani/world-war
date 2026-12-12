/**
 * The people of a country: how many are alive after the war, how they feel about
 * it, what is being done to them at home, and how many can still carry a rifle.
 */

import { SOLDIERS_PER_DEFENSE, SOLDIERS_PER_TANK, TAX_RATE_DEFAULT_CENTS, getItem } from '../config';
import { optionalPlayer } from '../auth';
import { listInventory } from '../db';
import type { PlayerRow } from '../db';
import { badRequest } from '../http/errors';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { marketQuotes } from '../services/market';
import { activeNews, newsEffectsFor, tickNews } from '../services/news';
import { mobilization, tickPeople } from '../services/people';
import { capitalProfile, profileOfCountry } from '../services/profiles';

export async function peopleView(
	db: D1Database,
	countryId: string,
	now: number,
	player: PlayerRow | null,
): Promise<Record<string, unknown>> {
	const profile = await profileOfCountry(db, countryId);
	if (!profile) throw badRequest(`Unknown country: ${countryId}`);

	const country = await db
		.prepare('SELECT id, name, name_fa, flag, owner_id, integrity, max_integrity FROM countries WHERE id = ?')
		.bind(countryId)
		.first<{ id: string; name: string; name_fa: string; flag: string; owner_id: string | null; integrity: number; max_integrity: number }>();

	const [quotes, events] = await Promise.all([marketQuotes(db, now), tickNews(db, now)]);
	const news = newsEffectsFor(events, countryId);
	const people = await tickPeople(db, {
		profile,
		taxRateCents: player?.tax_rate_cents ?? TAX_RATE_DEFAULT_CENTS,
		inflationBp: quotes.inflationBp,
		news,
		now,
	});

	// The garrison is people too: every battery and tank carries its crew.
	let garrison = 0;
	if (country?.owner_id) {
		for (const entry of await listInventory(db, country.owner_id)) {
			const item = getItem(entry.itemId);
			if (item?.kind === 'defense') garrison += entry.quantity * SOLDIERS_PER_DEFENSE;
			if (item?.kind === 'tank') garrison += entry.quantity * SOLDIERS_PER_TANK;
		}
	}

	return {
		now,
		country: country
			? { id: country.id, name: country.name, nameFa: country.name_fa, flag: country.flag }
			: { id: countryId },
		integrity: country?.integrity ?? 0,
		maxIntegrity: country?.max_integrity ?? 0,
		population: people.population,
		growthPerDay: people.growthPerDay,
		happiness: people.happiness,
		happinessTarget: people.happinessTarget,
		casualties: people.casualties,
		refugees: people.refugees,
		manpower: people.manpower,
		/** Soldiers already under arms, defending the country. */
		garrison,
		inflationBp: quotes.inflationBp,
		/** What the country is going through at home right now. */
		domesticNews: events.filter((event) => event.countryId === countryId),
		effects: news,
	};
}

export function registerPeopleRoutes(router: Router): void {
	router.get('/api/people', async (c) => {
		const now = Math.floor(Date.now() / 1000);
		const player = await optionalPlayer(c);
		const countryId = c.url.searchParams.get('country') ?? (player ? (await capitalProfile(c.env.DB, player))?.countryId : null);
		if (!countryId) throw badRequest('Name a country with ?country= or sign in');

		return json(await peopleView(c.env.DB, countryId, now, player));
	});
}
