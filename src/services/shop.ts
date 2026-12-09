import { MAX_ITEMS_PER_PURCHASE, getItem, type GameItem } from '../config';
import type { PlayerRow } from '../db';
import { badRequest, insufficientFunds, notFound } from '../http/errors';
import { allocateSilos } from './silos';
import { applyPct, type Effects } from './country-effects';
import { accrueIncome } from './economy';
import { priceOf, recordPurchase } from './market';
import type { NewsEffects } from './news';
import { buildPlayerView, type PlayerView } from './players';

/**
 * What a player actually pays for an item: the country's industry (cheaper parts,
 * domestic assembly) and the headlines of the day (a war scare, a chip shortage).
 */
export function priceFor(item: GameItem, effects: Effects, marketPrice?: number, news: NewsEffects = {}): number {
	const base = marketPrice ?? item.price;
	if (item.kind === 'missile') return applyPct(applyPct(base, effects.missileCostPct), news.missileCostPct ?? 0);
	if (item.kind === 'defense') return applyPct(applyPct(base, effects.defenseCostPct), news.defenseCostPct ?? 0);
	return base;
}

export interface PurchaseResult {
	item: GameItem;
	quantity: number;
	cost: number;
	player: PlayerView;
}

export async function buyItem(
	db: D1Database,
	playerInput: PlayerRow,
	itemId: string,
	quantity: number,
	now: number,
): Promise<PurchaseResult> {
	if (quantity < 1 || quantity > MAX_ITEMS_PER_PURCHASE) {
		throw badRequest(`\`quantity\` must be between 1 and ${MAX_ITEMS_PER_PURCHASE}`, { field: 'quantity' });
	}

	const item = getItem(itemId);
	if (!item) throw notFound(`Unknown item: ${itemId}`);

	const { player, effects, news } = await accrueIncome(db, playerInput, now);
	const marketPrice = await priceOf(db, item.id, now);
	const cost = priceFor(item, effects, marketPrice, news) * quantity;
	if (cost > player.money) {
		throw insufficientFunds(`This costs $${cost.toLocaleString('en-US')} and you have $${player.money.toLocaleString('en-US')}`);
	}

	const results = await db.batch([
		db.prepare('UPDATE players SET money = money - ? WHERE id = ? AND money >= ?').bind(cost, player.id, cost),
		db
			.prepare(
				`INSERT INTO inventory (player_id, item_id, quantity) VALUES (?, ?, ?)
				 ON CONFLICT (player_id, item_id) DO UPDATE SET quantity = quantity + excluded.quantity`,
			)
			.bind(player.id, item.id, quantity),
	]);

	if (results[0].meta.changes === 0) throw insufficientFunds('Your balance changed while buying, try again');

	// The purchase itself moves the market: less stock on the shelf, more demand.
	await recordPurchase(db, item.id, quantity, now);

	// A missile needs a hole in the ground: dig the silos the new arsenal needs.
	if (item.kind === 'missile') await allocateSilos(db, player, quantity, now);

	return {
		item,
		quantity,
		cost,
		player: await buildPlayerView(db, { ...player, money: player.money - cost }, now),
	};
}
