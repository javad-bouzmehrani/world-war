/**
 * Early warning radar: where the dish stands, what it listens for, and the
 * batteries it is allowed to buy on its own.
 */

import { requirePlayer } from '../auth';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { requireObject, stringField } from '../http/validate';
import { badRequest } from '../http/errors';
import { placeRadar, radarSetup } from '../services/radar';

function numberField(body: unknown, key: string): number {
	const record = body as Record<string, unknown>;
	const value = record[key];
	if (typeof value !== 'number' || !Number.isFinite(value)) throw badRequest(`${key} لازم است`, { field: key });
	return value;
}

export function registerRadarRoutes(router: Router): void {
	router.get('/api/radars', async (c) => {
		const player = await requirePlayer(c);
		return json(await radarSetup(c.env.DB, player));
	});

	router.post('/api/radars', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const defenseItemId = stringField(body, 'defenseItemId', { max: 32 });
		const result = await placeRadar(
			c.env.DB,
			player,
			{ lat: numberField(body, 'lat'), lon: numberField(body, 'lon'), defenseItemId },
			Math.floor(Date.now() / 1000),
		);
		return json(result, { status: 201 });
	});
}
