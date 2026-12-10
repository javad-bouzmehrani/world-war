/**
 * The industrial desk: world commodity prices, deals, production lines and the
 * research that decides who shoots further and sees first.
 */

import { requirePlayer } from '../auth';
import { idempotent } from '../http/idempotency';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { intField, requireObject, stringField } from '../http/validate';
import { buildLine, productionView, researchView, startResearch } from '../services/industry';
import { factoryCatalogue } from '../services/factories';
import { buildFactory, factorySheet } from '../services/sites';

export function registerIndustryRoutes(router: Router): void {
	router.get('/api/industry', async (c) => {
		const player = await requirePlayer(c);
		return json({
			lines: await productionView(c.env.DB, player),
			factories: await factorySheet(c.env.DB, player.capital_country_id),
			types: factoryCatalogue(),
		});
	});

	router.post('/api/factories', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		const body = c.body && typeof c.body === 'object' ? (c.body as Record<string, unknown>) : {};
		const typeId = typeof body.typeId === 'string' ? body.typeId : null;

		return idempotent(c, player.id, { factory: typeId ?? 'build' }, now, async () => ({
			status: 201,
			body: await buildFactory(c.env.DB, player, now, typeId),
		}));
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
