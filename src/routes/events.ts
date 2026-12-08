/**
 * The event desk routes: what is happening to the player's country, and how the
 * player answers it.
 */

import { requirePlayer } from '../auth';
import { idempotent } from '../http/idempotency';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { requireObject, stringField } from '../http/validate';
import { eventsFor, respondToEvent, tickEvents } from '../services/events';

export function registerEventRoutes(router: Router): void {
	router.get('/api/events', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		await tickEvents(c.env.DB, now);
		return json(await eventsFor(c.env.DB, player, now));
	});

	router.post('/api/events/:id/respond', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const input = { eventId: c.params.id ?? '', choiceId: stringField(body, 'choiceId', { max: 64 }) };
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { respond: input }, now, async () => ({
			status: 200,
			body: await respondToEvent(c.env.DB, player, input, now),
		}));
	});
}
