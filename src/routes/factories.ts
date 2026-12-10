/**
 * The factory floor: what each works of the country makes, how far its daily
 * dial is turned, and what a day of it costs in raw materials. The dial is the
 * only thing a player sets.
 */

import { requirePlayer } from '../auth';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { intField, requireObject, stringField } from '../http/validate';
import { factoriesOf, setFactoryBatches } from '../services/factories';

export function registerFactoryRoutes(router: Router): void {
	router.get('/api/factories', async (c) => {
		const player = await requirePlayer(c);
		return json({ factories: await factoriesOf(c.env.DB, player) });
	});

	router.patch('/api/factories/:assetId', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const assetId = stringField({ assetId: c.params.assetId }, 'assetId', { max: 64 });
		const batches = intField(body, 'batches', { min: 0, max: 100 });
		return json({ factory: await setFactoryBatches(c.env.DB, player, assetId, batches) });
	});
}
