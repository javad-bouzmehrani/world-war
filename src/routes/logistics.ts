/**
 * The traffic layer of the globe: what is moving, by which of the three ways of
 * carrying freight, and when it lands. A satellite is what unlocks the world
 * view; without one a player sees only their own convoys.
 */

import { requirePlayer } from '../auth';
import { idempotent } from '../http/idempotency';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { requireObject } from '../http/validate';
import { buySatellite, logisticsView, tickShipments } from '../services/logistics';

export function registerLogisticsRoutes(router: Router): void {
	router.get('/api/logistics', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		await tickShipments(c.env.DB, now);
		return json(await logisticsView(c.env.DB, player, now));
	});

	router.post('/api/logistics/satellite', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		const body = requireObject(c.body ?? {});
		const kind = body.kind === 'recon' ? 'recon' : 'logistics';

		return idempotent(c, player.id, { satellite: kind }, now, async () => ({
			status: 201,
			body: await buySatellite(c.env.DB, player, now, kind),
		}));
	});
}
