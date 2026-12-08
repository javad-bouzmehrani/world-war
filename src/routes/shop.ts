import { CATALOG, MAX_ITEMS_PER_PURCHASE } from '../config';
import { requirePlayer } from '../auth';
import { idempotent } from '../http/idempotency';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { intField, requireObject, stringField } from '../http/validate';
import { buyItem } from '../services/shop';

export function registerShopRoutes(router: Router): void {
	router.get('/api/shop', () => json({ items: CATALOG }));

	router.post('/api/shop/buy', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const itemId = stringField(body, 'itemId', { max: 40 });
		const quantity = intField(body, 'quantity', { min: 1, max: MAX_ITEMS_PER_PURCHASE });
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { itemId, quantity }, now, async () => ({
			status: 201,
			body: await buyItem(c.env.DB, player, itemId, quantity, now),
		}));
	});
}
