/**
 * Everything the state tab shows, in one request. The tab used to open eleven
 * separate endpoints; on the free Worker plan that is eleven requests counted
 * against the day's quota for every single look.
 */

import { requirePlayer } from '../auth';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { capitalProfile } from '../services/profiles';
import { marketQuotes } from '../services/market';
import { parliamentOf } from '../services/statecraft';
import { bankDesk, taxDesk } from './economy';
import { diplomacyDesk } from './diplomacy';
import { peopleView } from './people';
import { blocsDesk, cyberDesk, demandsDesk } from './statecraft';

/** A block the player cannot see yet is left out instead of failing the rest. */
async function quiet<T>(job: () => Promise<T>): Promise<T | null> {
	try {
		return await job();
	} catch {
		return null;
	}
}

export function registerDashboardRoutes(router: Router): void {
	router.get('/api/dashboard', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		const capital = await capitalProfile(c.env.DB, player);
		const countryId = player.capital_country_id ?? capital?.countryId ?? null;

		return json({
			parliament: countryId ? await quiet(() => parliamentOf(c.env.DB, countryId, now)) : null,
			blocs: await blocsDesk(c.env.DB),
			demands: await demandsDesk(c.env.DB, player, now),
			cyber: cyberDesk(),
			diplomacy: await quiet(() => diplomacyDesk(c.env.DB, player, now)),
			bank: await quiet(() => bankDesk(c.env.DB, player, now)),
			market: await quiet(() => marketQuotes(c.env.DB, now)),
			people: countryId ? await quiet(() => peopleView(c.env.DB, countryId, now, player)) : null,
			tax: await quiet(() => taxDesk(c.env.DB, player, player.tax_rate_cents, now)),
		});
	});
}
