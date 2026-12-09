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

export function registerIndustryRoutes(router: Router): void {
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
