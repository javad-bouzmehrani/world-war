import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { COMMODITY_ORDERS_MAX } from '../src/config';
import { api, freezeIncome, join, stock, useFreshDatabase } from './helpers';

useFreshDatabase();

async function moneyOf(token: string): Promise<number> {
	return (await api('/api/me', { token })).body.money as number;
}

async function holdingOf(playerId: string, commodityId: string): Promise<number> {
	const row = await env.DB.prepare('SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = ?')
		.bind(playerId, commodityId)
		.first<{ quantity: number }>();
	return row?.quantity ?? 0;
}

describe('the commodity exchange', () => {
	it('will not sell to the world: an order needs a counterparty', async () => {
		const player = await join('Lonely', 'iran');
		await stock(player.id, 'oil', 40);

		const sell = await api('/api/trade/orders', {
			method: 'POST',
			token: player.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 40, price: 80 },
		});
		expect(sell.status).toBe(201);
		expect(sell.body.holding).toBe(0);
		expect(sell.body.fills).toEqual([]);

		const market = await api('/api/trade', { token: player.token });
		expect(market.body.orders).toHaveLength(1);
		expect(market.body.books.oil.asks[0]).toEqual({ price: 80, quantity: 40, orders: 1 });

		const money = await moneyOf(player.token);
		const cancelled = await api(`/api/trade/orders/${sell.body.order.id}/cancel`, {
			method: 'POST',
			token: player.token,
		});
		expect(cancelled.status).toBe(200);
		expect(await holdingOf(player.id, 'oil')).toBe(40);
		expect(await moneyOf(player.token)).toBe(money);
	});

	it('fills a resting ask at its own price, so the buyer pays less than its limit', async () => {
		const seller = await join('Seller', 'iran');
		const buyer = await join('Buyer', 'turkey');
		await stock(seller.id, 'oil', 100);
		await freezeIncome(seller.id, buyer.id);

		await api('/api/trade/orders', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 100, price: 82 },
		});
		const before = await moneyOf(buyer.token);
		const took = await api('/api/trade/orders', {
			method: 'POST',
			token: buyer.token,
			body: { commodityId: 'oil', side: 'buy', quantity: 100, price: 95 },
		});

		expect(took.status).toBe(201);
		expect(took.body.fills).toHaveLength(1);
		expect(took.body.fills[0].unitPrice).toBe(82);
		expect(took.body.order.escrow).toBe(0);
		expect(before - (await moneyOf(buyer.token))).toBe(100 * 82);

		const tape = await api('/api/trade', { token: buyer.token });
		expect(tape.body.tape[0].unitPrice).toBe(82);
		expect(tape.body.tape[0].status).toBe('transit');
	});

	it('fills an order in pieces as the other side arrives', async () => {
		const seller = await join('Wholesaler', 'saudi-arabia');
		const first = await join('First', 'germany');
		const second = await join('Second', 'france');
		await stock(seller.id, 'gas', 100);

		await api('/api/trade/orders', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'gas', side: 'sell', quantity: 100, price: 40 },
		});

		const piece = await api('/api/trade/orders', {
			method: 'POST',
			token: first.token,
			body: { commodityId: 'gas', side: 'buy', quantity: 30, price: 41 },
		});
		expect(piece.body.fills[0].quantity).toBe(30);

		const rest = await api('/api/trade/orders', {
			method: 'POST',
			token: second.token,
			body: { commodityId: 'gas', side: 'buy', quantity: 90, price: 44 },
		});
		expect(rest.body.fills).toHaveLength(1);
		expect(rest.body.fills[0].quantity).toBe(70);
		expect(rest.body.order.remaining).toBe(20);

		const market = await api('/api/trade', { token: second.token });
		expect(market.body.books.gas.asks).toEqual([]);
		expect(market.body.books.gas.bids[0]).toEqual({ price: 44, quantity: 20, orders: 1 });
	});

	it('never lets a player trade with their own order', async () => {
		const player = await join('Wash', 'iran');
		await stock(player.id, 'oil', 20);
		const sell = await api('/api/trade/orders', {
			method: 'POST',
			token: player.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 20, price: 80 },
		});
		const self = await api('/api/trade/orders', {
			method: 'POST',
			token: player.token,
			body: { commodityId: 'oil', side: 'buy', quantity: 20, price: 90 },
		});
		expect(self.body.fills).toEqual([]);
		expect(sell.body.order.remaining).toBe(20);
	});

	it('refuses an order it cannot back and a price far away from the world quote', async () => {
		const player = await join('Reckless', 'iran');

		const shortsell = await api('/api/trade/orders', {
			method: 'POST',
			token: player.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 10, price: 80 },
		});
		expect(shortsell.status).toBe(409);

		const absurd = await api('/api/trade/orders', {
			method: 'POST',
			token: player.token,
			body: { commodityId: 'oil', side: 'buy', quantity: 10, price: 2 },
		});
		expect(absurd.status).toBe(400);

		const huge = await api('/api/trade/orders', {
			method: 'POST',
			token: player.token,
			body: { commodityId: 'oil', side: 'buy', quantity: 10, price: 800_000 },
		});
		expect(huge.status).toBe(400);
	});

	it('caps how many orders a player may keep open', async () => {
		const player = await join('Hoarder', 'iran');
		for (let i = 0; i < COMMODITY_ORDERS_MAX; i++) {
			const open = await api('/api/trade/orders', {
				method: 'POST',
				token: player.token,
				body: { commodityId: 'oil', side: 'buy', quantity: 1, price: 80 },
			});
			expect(open.status).toBe(201);
		}
		const overflow = await api('/api/trade/orders', {
			method: 'POST',
			token: player.token,
			body: { commodityId: 'oil', side: 'buy', quantity: 1, price: 80 },
		});
		expect(overflow.status).toBe(409);
	});

	it('makes the seller pay the freight out of the sale, not the buyer', async () => {
		const seller = await join('Shipper', 'iran');
		const buyer = await join('Receiver', 'japan');
		await stock(seller.id, 'gold', 10);
		await freezeIncome(seller.id, buyer.id);

		const listed = await api('/api/trade/orders', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'gold', side: 'sell', quantity: 10, price: 2400, mode: 'air' },
		});
		expect(listed.status).toBe(201);
		const listedMoney = await moneyOf(seller.token);

		const buyerBefore = await moneyOf(buyer.token);
		const took = await api('/api/trade/orders', {
			method: 'POST',
			token: buyer.token,
			body: { commodityId: 'gold', side: 'buy', quantity: 10, price: 2400 },
		});
		expect(took.body.fills).toHaveLength(1);
		const fill = took.body.fills[0];
		expect(fill.freight).toBeGreaterThan(0);
		expect(fill.mode).toBe('air');
		expect(buyerBefore - (await moneyOf(buyer.token))).toBe(10 * 2400);

		await env.DB.prepare('UPDATE shipments SET arrive_at = 1 WHERE trade_id = ?').bind(fill.tradeId).run();
		await api('/api/trade', { token: seller.token });
		expect(await moneyOf(seller.token)).toBe(listedMoney + 10 * 2400 - fill.fee - fill.freight);
		expect(await holdingOf(buyer.id, 'gold')).toBe(10);
	});

	it('splits a load larger than one ship into several convoys', async () => {
		const seller = await join('Tanker', 'saudi-arabia');
		const buyer = await join('Refinery', 'japan');
		await stock(seller.id, 'oil', 1500);

		await api('/api/trade/orders', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 1500, price: 80, mode: 'sea' },
		});
		const took = await api('/api/trade/orders', {
			method: 'POST',
			token: buyer.token,
			body: { commodityId: 'oil', side: 'buy', quantity: 1500, price: 80 },
		});

		expect(took.body.fills).toHaveLength(3);
		expect(took.body.fills.map((fill: { quantity: number }) => fill.quantity)).toEqual([600, 600, 300]);

		const traffic = await api('/api/logistics', { token: buyer.token });
		expect((traffic.body.shipments as unknown[]).length).toBe(3);
	});
});
