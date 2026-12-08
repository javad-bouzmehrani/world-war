import { CATALOG, MAX_ITEMS_PER_PURCHASE } from '../config';
import { optionalPlayer, requirePlayer } from '../auth';
import { idempotent } from '../http/idempotency';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { intField, requireObject, stringField } from '../http/validate';
import { capitalProfile } from '../services/profiles';
import { marketQuotes } from '../services/market';
import { activeNews, newsEffectsFor } from '../services/news';
import { buyItem, priceFor } from '../services/shop';

export function registerShopRoutes(router: Router): void {
	router.get('/api/shop', async (c) => {
		const now = Math.floor(Date.now() / 1000);
		const quotes = await marketQuotes(c.env.DB, now);
		const market = new Map(quotes.items.map((quote) => [quote.itemId, quote.price]));
		const player = await optionalPlayer(c);
		// A signed-in player sees their own prices: industry turns some items cheaper,
		// and the news of their capital makes them dearer.
		const profile = player ? await capitalProfile(c.env.DB, player) : null;
		const effects = profile?.effects;
		const news = newsEffectsFor(await activeNews(c.env.DB, now), profile?.countryId ?? null);

		return json({
			inflationBp: quotes.inflationBp,
			items: CATALOG.map((item) => {
				const marketPrice = market.get(item.id) ?? item.price;
				return effects
					? { ...item, price: priceFor(item, effects, marketPrice, news), basePrice: marketPrice }
					: { ...item, price: marketPrice };
			}),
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
