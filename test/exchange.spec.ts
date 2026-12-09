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
	it('keeps a request on the board until another player accepts it', async () => {
		const player = await join('Lonely', 'iran');
		await stock(player.id, 'oil', 40);
		await freezeIncome(player.id);

		const sell = await api('/api/trade/orders', {
			method: 'POST',
			token: player.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 40, price: 80 },
		});
		expect(sell.status).toBe(201);
		expect(sell.body.holding).toBe(0);
		expect(sell.body.order.remaining).toBe(40);

		const market = await api('/api/trade', { token: player.token });
		expect(market.body.orders).toHaveLength(1);
		expect(market.body.requests).toEqual([]);

		const money = await moneyOf(player.token);
		const cancelled = await api(`/api/trade/orders/${sell.body.order.id}/cancel`, {
			method: 'POST',
			token: player.token,
		});
		expect(cancelled.status).toBe(200);
		expect(await holdingOf(player.id, 'oil')).toBe(40);
		expect(await moneyOf(player.token)).toBe(money);
	});

	it('shows other players’ requests and accepts a sell request at its price', async () => {
		const seller = await join('Seller', 'iran');
		const buyer = await join('Buyer', 'turkey');
		await stock(seller.id, 'oil', 100);
		await freezeIncome(seller.id, buyer.id);

		const sell = await api('/api/trade/orders', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 100, price: 82, mode: 'sea' },
		});
		const board = await api('/api/trade', { token: buyer.token });
		expect(board.body.requests).toHaveLength(1);
		expect(board.body.requests[0].countryFa).toBeTruthy();

		const before = await moneyOf(buyer.token);
		const took = await api(`/api/trade/orders/${sell.body.order.id}/accept`, {
			method: 'POST',
			token: buyer.token,
			body: {},
		});
		expect(took.status).toBe(200);
		expect(took.body.fills).toHaveLength(1);
		expect(took.body.fills[0].unitPrice).toBe(82);
		expect(took.body.order.remaining).toBe(0);
		expect(before - (await moneyOf(buyer.token))).toBe(100 * 82);

		const tape = await api('/api/trade', { token: buyer.token });
		expect(tape.body.tape[0].unitPrice).toBe(82);
		expect(tape.body.tape[0].status).toBe('transit');
		expect((await api('/api/logistics', { token: seller.token })).body.shipments).toHaveLength(1);
	});

	it('accepts part of a request and leaves the rest open', async () => {
		const seller = await join('Wholesaler', 'saudi-arabia');
		const first = await join('First', 'germany');
		const second = await join('Second', 'france');
		await stock(seller.id, 'gas', 100);

		const sell = await api('/api/trade/orders', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'gas', side: 'sell', quantity: 100, price: 40 },
		});
		const piece = await api(`/api/trade/orders/${sell.body.order.id}/accept`, {
			method: 'POST',
			token: first.token,
			body: { quantity: 30 },
		});
		expect(piece.body.fills[0].quantity).toBe(30);
		expect(piece.body.order.remaining).toBe(70);

		const rest = await api(`/api/trade/orders/${sell.body.order.id}/accept`, {
			method: 'POST',
			token: second.token,
			body: { quantity: 70 },
		});
		expect(rest.body.order.remaining).toBe(0);
		expect(rest.body.order.status).toBe('filled');
	});

	it('lets a seller accept a buy request and ships the goods to the buyer', async () => {
		const buyer = await join('Refinery', 'japan');
		const seller = await join('Tanker', 'saudi-arabia');
		await stock(seller.id, 'oil', 50);
		await freezeIncome(seller.id, buyer.id);

		const bid = await api('/api/trade/orders', {
			method: 'POST',
			token: buyer.token,
			body: { commodityId: 'oil', side: 'buy', quantity: 50, price: 90 },
		});
		expect(bid.body.order.escrow).toBe(50 * 90);

		const wallet = await moneyOf(buyer.token);
		const took = await api(`/api/trade/orders/${bid.body.order.id}/accept`, {
			method: 'POST',
			token: seller.token,
			body: { quantity: 50, mode: 'sea' },
		});
		expect(took.status).toBe(200);
		expect(took.body.fills[0].from).toBe('saudi-arabia');
		expect(took.body.fills[0].to).toBe('japan');
		expect(took.body.fills[0].side).toBe('sell');
		expect(await holdingOf(seller.id, 'oil')).toBe(0);
		expect(await moneyOf(buyer.token)).toBe(wallet);

		const fill = took.body.fills[0];
		await env.DB.prepare('UPDATE shipments SET arrive_at = 1 WHERE trade_id = ?').bind(fill.tradeId).run();
		await api('/api/trade', { token: seller.token });
		expect(await holdingOf(buyer.id, 'oil')).toBe(50);
	});

	it('never lets a player accept their own request', async () => {
		const player = await join('Wash', 'iran');
		await stock(player.id, 'oil', 20);
		const sell = await api('/api/trade/orders', {
			method: 'POST',
			token: player.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 20, price: 80 },
		});
		const self = await api(`/api/trade/orders/${sell.body.order.id}/accept`, {
			method: 'POST',
			token: player.token,
			body: {},
		});
		expect(self.status).toBe(409);
		expect(await holdingOf(player.id, 'oil')).toBe(0);
	});

	it('refuses a request it cannot back and a price far from the world quote', async () => {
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

	it('caps how many requests a player may keep open', async () => {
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
		const took = await api(`/api/trade/orders/${listed.body.order.id}/accept`, {
			method: 'POST',
			token: buyer.token,
			body: {},
		});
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

		const listed = await api('/api/trade/orders', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 1500, price: 80, mode: 'sea' },
		});
		const took = await api(`/api/trade/orders/${listed.body.order.id}/accept`, {
			method: 'POST',
			token: buyer.token,
			body: {},
		});

		expect(took.body.fills).toHaveLength(3);
		expect(took.body.fills.map((fill: { quantity: number }) => fill.quantity)).toEqual([600, 600, 300]);

		const traffic = await api('/api/logistics', { token: buyer.token });
		expect((traffic.body.shipments as unknown[]).length).toBe(3);
	});

	it('lets the requester offer several routes and the accepter pick one', async () => {
		const seller = await join('MultiSeller', 'iran');
		await stock(seller.id, 'oil', 60);
		await freezeIncome(seller.id);
		const filed = await api('/api/trade/orders', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 60, price: 80, modes: ['sea', 'air'] },
		});
		expect(filed.status).toBe(201);
		expect(filed.body.order.modes).toEqual(['sea', 'air']);

		const buyer = await join('MultiBuyer', 'japan');
		await freezeIncome(buyer.id);
		const board = await api('/api/trade', { token: buyer.token });
		const request = (board.body.requests as { id: string; modes: string[] }[]).find((row) => row.id === filed.body.order.id)!;
		expect(request.modes).toEqual(['sea', 'air']);

		const refused = await api(`/api/trade/orders/${filed.body.order.id}/accept`, {
			method: 'POST',
			token: buyer.token,
			body: { quantity: 60, mode: 'land' },
		});
		expect(refused.status).toBe(400);

		const took = await api(`/api/trade/orders/${filed.body.order.id}/accept`, {
			method: 'POST',
			token: buyer.token,
			body: { quantity: 60, mode: 'air' },
		});
		expect(took.status).toBe(200);
		expect(took.body.fills[0].mode).toBe('air');
	});

	it('tells the accepter which routes the load can actually take', async () => {
		const seller = await join('RouteSeller', 'iran');
		await stock(seller.id, 'oil', 20);
		await freezeIncome(seller.id);
		const filed = await api('/api/trade/orders', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 20, price: 80, modes: ['sea', 'land', 'air'] },
		});
		expect(filed.status).toBe(201);

		const buyer = await join('RouteBuyer', 'japan');
		const board = await api('/api/trade', { token: buyer.token });
		const request = (board.body.requests as { id: string; options: { id: string; ok: boolean; reasonFa: string | null }[] }[]).find(
			(row) => row.id === filed.body.order.id,
		)!;
		const land = request.options.find((option) => option.id === 'land')!;
		expect(land.ok).toBe(false);
		expect(land.reasonFa).toContain('مرز زمینی');
		expect(request.options.find((option) => option.id === 'sea')!.ok).toBe(true);
		expect(request.options.find((option) => option.id === 'air')!.ok).toBe(true);

		const refused = await api(`/api/trade/orders/${filed.body.order.id}/accept`, {
			method: 'POST',
			token: buyer.token,
			body: { quantity: 20, mode: 'land' },
		});
		expect(refused.status).toBe(409);
		expect(refused.body.error.message).toContain('زمینی');
	});

	it('refuses a request that names no route at all', async () => {
		const player = await join('NoRoute', 'iran');
		await stock(player.id, 'oil', 10);
		const filed = await api('/api/trade/orders', {
			method: 'POST',
			token: player.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 10, price: 80, modes: [] },
		});
		expect(filed.status).toBe(400);
	});

	it('moves prices with the news', async () => {
		const player = await join('Reader', 'iran');
		const before = (await api('/api/trade', { token: player.token })).body.commodities as { id: string; worldPrice: number }[];
		const oilBefore = before.find((row) => row.id === 'oil')!.worldPrice;

		const now = Math.floor(Date.now() / 1000);
		await env.DB.prepare(
			`INSERT INTO news_events (id, template, kind, scope, country_id, severity, title_fa, body_fa, effects, started_at, ends_at)
			 VALUES (?, 'oil-shock', 'energy', 'world', NULL, 3, 'شوک نفتی', 'خط لوله‌ها بسته شد', ?, ?, ?)`,
		)
			.bind(crypto.randomUUID(), JSON.stringify({ commodityPct: { oil: 60 } }), now, now + 3600)
			.run();
		// The survey runs once an hour; pretend the last one was an hour ago.
		await env.DB.prepare('UPDATE commodity_state SET updated_at = ?').bind(now - 4000).run();

		const after = (await api('/api/trade', { token: player.token })).body.commodities as { id: string; worldPrice: number }[];
		const oilAfter = after.find((row) => row.id === 'oil')!.worldPrice;
		expect(oilAfter).toBeGreaterThan(oilBefore);
	});
});
