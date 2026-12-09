/**
 * The exchange desk: the board of live orders, filing one, pulling one back.
 * The world price is still quoted here, but it only suggests what to ask.
 */

import { requirePlayer } from '../auth';
import { idempotent } from '../http/idempotency';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { intField, optionalStringField, requireObject, stringField } from '../http/validate';
import { acceptOrder, cancelOrder, marketView, placeOrder } from '../services/exchange';
import { tickCommodities } from '../services/industry';
import { tickShipments } from '../services/logistics';

export function registerExchangeRoutes(router: Router): void {
	router.get('/api/trade', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		await tickCommodities(c.env.DB, now);
		await tickShipments(c.env.DB, now);
		return json(await marketView(c.env.DB, player, now));
	});

	router.post('/api/trade/orders', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const input = {
			commodityId: stringField(body, 'commodityId', { max: 32 }),
			side: stringField(body, 'side', { max: 8 }),
			quantity: intField(body, 'quantity', { min: 1, max: 10_000 }),
			price: intField(body, 'price', { min: 1, max: 1_000_000 }),
			mode: optionalStringField(body, 'mode', { max: 8 }),
			modes: body.modes,
		};
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { order: input }, now, async () => {
			const result = await placeOrder(c.env.DB, player, input, now);
			return { status: 201, body: { ...result, market: await marketView(c.env.DB, player, now) } };
		});
	});

	router.post('/api/trade/orders/:id/accept', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const quantity = body.quantity === undefined || body.quantity === null ? undefined : intField(body, 'quantity', { min: 1, max: 10_000 });
		const mode = optionalStringField(body, 'mode', { max: 8 });
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { accept: c.params.id, quantity, mode }, now, async () => ({
			status: 200,
			body: {
				...await acceptOrder(c.env.DB, player, c.params.id, { quantity, mode }, now),
				market: await marketView(c.env.DB, player, now),
			},
		}));
	});

	router.post('/api/trade/orders/:id/cancel', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { cancel: c.params.id }, now, async () => ({
			status: 200,
			body: { order: await cancelOrder(c.env.DB, player, c.params.id, now) },
		}));
	});
}
