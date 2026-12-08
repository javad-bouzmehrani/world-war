import { CATALOG, MAX_ITEMS_PER_PURCHASE } from '../config';
import { optionalPlayer, requirePlayer } from '../auth';
import { idempotent } from '../http/idempotency';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { intField, requireObject, stringField } from '../http/validate';
import { capitalProfile } from '../services/profiles';
import { buyItem, priceFor } from '../services/shop';

export function registerShopRoutes(router: Router): void {
	router.get('/api/shop', async (c) => {
		const player = await optionalPlayer(c);
		if (!player) return json({ items: CATALOG });
		// A signed-in player sees their own prices: industry turns some items cheaper.
		const profile = await capitalProfile(c.env.DB, player);
		const effects = profile?.effects;
		if (!effects) return json({ items: CATALOG });
		return json({
			items: CATALOG.map((item) => ({ ...item, basePrice: item.price, price: priceFor(item, effects) })),
		});
	});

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
