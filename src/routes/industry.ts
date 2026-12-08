/**
 * The industrial desk: world commodity prices, deals, production lines and the
 * research that decides who shoots further and sees first.
 */

import { requirePlayer } from '../auth';
import { idempotent } from '../http/idempotency';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { intField, requireObject, stringField } from '../http/validate';
import {
	buildLine,
	commodityMarket,
	productionView,
	researchView,
	startResearch,
	tickCommodities,
	trade,
} from '../services/industry';

export function registerIndustryRoutes(router: Router): void {
	router.get('/api/trade', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		await tickCommodities(c.env.DB, now);
		return json({ commodities: await commodityMarket(c.env.DB, player, now) });
	});

	router.post('/api/trade', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const input = {
			commodityId: stringField(body, 'commodityId', { max: 32 }),
			quantity: intField(body, 'quantity', { min: 1, max: 100_000 }),
			kind: stringField(body, 'kind', { max: 8 }),
		};
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { trade: input }, now, async () => ({
			status: 200,
			body: await trade(c.env.DB, player, input, now),
		}));
	});

	router.get('/api/industry', async (c) => {
		const player = await requirePlayer(c);
		return json({ lines: await productionView(c.env.DB, player) });
	});

	router.post('/api/production', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const itemId = stringField(body, 'itemId', { max: 32 });
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { line: itemId }, now, async () => ({
			status: 201,
			body: await buildLine(c.env.DB, player, itemId, now),
		}));
	});

	router.get('/api/research', async (c) => {
		const player = await requirePlayer(c);
		return json({ techs: await researchView(c.env.DB, player) });
	});

	router.post('/api/research', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const techId = stringField(body, 'techId', { max: 32 });
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { tech: techId }, now, async () => ({
			status: 201,
			body: await startResearch(c.env.DB, player, techId, now),
		}));
	});
}
