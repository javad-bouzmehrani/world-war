import { MAX_ITEMS_PER_PURCHASE, getItem, type GameItem } from '../config';
import type { PlayerRow } from '../db';
import { badRequest, insufficientFunds, notFound } from '../http/errors';
import { accrueIncome } from './economy';
import { buildPlayerView, type PlayerView } from './players';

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

	const { player } = await accrueIncome(db, playerInput, now);
	const cost = item.price * quantity;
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

	return {
		item,
		quantity,
		cost,
		player: await buildPlayerView(db, { ...player, money: player.money - cost }, now),
	};
}
