/**
 * The traffic layer of the globe: what is moving, by which of the three ways of
 * carrying freight, and when it lands. A satellite is what unlocks the world
 * view; without one a player sees only their own convoys.
 */

import { requirePlayer } from '../auth';
import { idempotent } from '../http/idempotency';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { intField, requireObject, stringField } from '../http/validate';
import {
	buySatellite,
	launchShipment,
	logisticsView,
	tickShipments,
} from '../services/logistics';

export function registerLogisticsRoutes(router: Router): void {
	router.get('/api/logistics', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		await tickShipments(c.env.DB, now);
		return json(await logisticsView(c.env.DB, player, now));
	});

	router.post('/api/logistics/shipments', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const input = {
			commodityId: stringField(body, 'commodityId', { max: 32 }),
			quantity: intField(body, 'quantity', { min: 1, max: 100_000 }),
			toCountryId: stringField(body, 'toCountryId', { max: 32 }),
			mode: stringField(body, 'mode', { max: 8 }),
		};
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { shipment: input }, now, async () => ({
			status: 201,
			body: await launchShipment(c.env.DB, player, input, now),
		}));
	});

	router.post('/api/logistics/satellite', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { satellite: true }, now, async () => ({
			status: 201,
			body: await buySatellite(c.env.DB, player, now),
		}));
	});
}
