/**
 * The world news desk, read-only: the headlines running right now and what they
 * are doing to the reader's own country.
 */

import { optionalPlayer } from '../auth';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { newsEffectsFor, tickNews, worldInflationBp } from '../services/news';
import { capitalProfile } from '../services/profiles';

export function registerNewsRoutes(router: Router): void {
	router.get('/api/news', async (c) => {
		const now = Math.floor(Date.now() / 1000);
		// Reading the news is what makes the desk file the next story.
		const events = await tickNews(c.env.DB, now);
		const player = await optionalPlayer(c);
		const profile = player ? await capitalProfile(c.env.DB, player) : null;

		return json({
			now,
			worldInflationBp: worldInflationBp(events),
			/** What the headlines add to or take from the reader's own country. */
			effects: profile ? newsEffectsFor(events, profile.countryId) : {},
			news: events,
		});
	});
}
