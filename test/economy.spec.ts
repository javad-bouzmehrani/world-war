import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { STARTING_MONEY, UPKEEP_PER_DAY } from '../src/config';
import { api, buy, freezeIncome, join, useFreshDatabase } from './helpers';

useFreshDatabase();

const DAY = 86_400;

async function me(token: string) {
	return api('/api/me', { token });
}

describe('tax', () => {
	it('collects per head, so a big country takes in more than a small one', async () => {
		const iran = await join('Ali', 'iran');
		const singapore = await join('Sara', 'singapore');

		const iranState = await me(iran.token);
		const singaporeState = await me(singapore.token);

		expect(iranState.body.taxRateCents).toBe(10);
		// 91,567,738 people at 10 cents, plus Iran's 6% tax trait.
		expect(iranState.body.taxPerDay).toBe(9_706_180);
		expect(singaporeState.body.taxPerDay).toBe(583_239);
		expect(iranState.body.taxPerDay).toBeGreaterThan(singaporeState.body.taxPerDay);
	});

	it('lets the country set its own rate per person', async () => {
		const player = await join('Ali', 'iran');

		const raised = await api('/api/policy/tax', { method: 'POST', token: player.token, body: { cents: 20 } });

		expect(raised.status).toBe(200);
		expect(raised.body.taxRateCents).toBe(20);
		// 91,567,738 people at 20 cents, plus the 6% trait.
		expect(raised.body.taxPerDay).toBe(19_412_361);
	});

	it('refuses a rate outside the allowed range', async () => {
		const player = await join('Ali', 'iran');
		const response = await api('/api/policy/tax', { method: 'POST', token: player.token, body: { cents: 500 } });

		expect(response.status).toBe(400);
	});
});

describe('army salaries', () => {
	it('charges a daily upkeep for every unit in service', async () => {
		const player = await join('Ali', 'iran');
		await buy(player.token, 'missile_1', 2);
		await buy(player.token, 'defense_2', 1);

		const state = await me(player.token);

		expect(state.body.upkeepPerDay).toBe(2 * UPKEEP_PER_DAY.missile_1 + UPKEEP_PER_DAY.defense_2);
		expect(state.body.netPerDay).toBe(state.body.incomePerDay - state.body.upkeepPerDay);
	});

	it('turns an unpaid salary bill into debt instead of free units', async () => {
		const player = await join('Ali', 'iran');
		// 400 heavy missiles cost many times what the country collects in a day.
		await env.DB.prepare('INSERT INTO inventory (player_id, item_id, quantity) VALUES (?, ?, ?)')
			.bind(player.id, 'missile_3', 400)
			.run();
		await env.DB.prepare('UPDATE players SET money = 0, last_income_at = ? WHERE id = ?')
			.bind(Math.floor(Date.now() / 1000) - DAY, player.id)
			.run();

		const state = await me(player.token);

		expect(state.body.money).toBe(0);
		expect(state.body.debt).toBeGreaterThan(0);
		expect(state.body.upkeepPerDay).toBe(400 * UPKEEP_PER_DAY.missile_3);
	});
});

describe('the World Bank', () => {
	it('lends against ninety days of income and records the debt', async () => {
		const player = await join('Ali', 'iran');
		await freezeIncome(player.id);

		const loan = await api('/api/bank/borrow', { method: 'POST', token: player.token, body: { amount: 100_000_000 } });

		expect(loan.status).toBe(201);
		expect(loan.body.money).toBe(STARTING_MONEY + 100_000_000);
		expect(loan.body.debt).toBe(100_000_000);
		expect(loan.body.rateBpPerDay).toBeGreaterThanOrEqual(30);
		expect(loan.body.loans).toHaveLength(1);

		const state = await me(player.token);
		expect(state.body.money).toBe(STARTING_MONEY + 100_000_000);
		expect(state.body.debt).toBe(100_000_000);
		expect(state.body.creditLimit).toBeGreaterThan(0);
	});

	it('refuses more than the credit line', async () => {
		const player = await join('Ali', 'iran');
		const bank = await api('/api/bank', { token: player.token });

		const tooMuch = await api('/api/bank/borrow', {
			method: 'POST',
			token: player.token,
			body: { amount: bank.body.available + 1_000_000 },
		});
		expect(tooMuch.status).toBe(400);
		expect(tooMuch.body.error.details.code).toBe('credit_limit');
	});

	it('takes a daily interest on what is owed', async () => {
		const player = await join('Ali', 'iran');
		await api('/api/bank/borrow', { method: 'POST', token: player.token, body: { amount: 100_000_000 } });
		await env.DB.prepare('UPDATE players SET last_income_at = ? WHERE id = ?')
			.bind(Math.floor(Date.now() / 1000) - DAY, player.id)
			.run();

		const state = await me(player.token);

		// 0.30% is the floor; a deep loan costs more, so at least 300,000 a day was charged.
		expect(state.body.debt).toBeGreaterThan(100_300_000);
		expect(state.body.loanRateBpPerDay).toBeGreaterThanOrEqual(30);
		expect(state.body.interestPerDay).toBe(Math.round((state.body.debt * state.body.loanRateBpPerDay) / 10_000));
	});

	it('repays a loan and lowers the debt', async () => {
		const player = await join('Ali', 'iran');
		await freezeIncome(player.id);
		const startedAt = Date.now();
		await api('/api/bank/borrow', { method: 'POST', token: player.token, body: { amount: 100_000_000 } });

		const repayment = await api('/api/bank/repay', { method: 'POST', token: player.token, body: { amount: 40_000_000 } });

		expect(repayment.status).toBe(200);
		expect(repayment.body.repaid).toBe(40_000_000);
		// Interest accrues per wall-clock second between the two calls, so the window is measured.
		const perSecond = Math.ceil((60_000_000 * repayment.body.rateBpPerDay) / 10_000 / 86_400) + 1;
		const seconds = Math.ceil((Date.now() - startedAt) / 1000) + 1;
		expect(repayment.body.debt).toBeGreaterThanOrEqual(60_000_000);
		expect(repayment.body.debt).toBeLessThanOrEqual(60_000_000 + perSecond * seconds);
		expect(repayment.body.money).toBe(STARTING_MONEY + 60_000_000);
	});
});

describe('the market', () => {
	it('publishes a price and moves it when someone buys', async () => {
		const player = await join('Ali', 'iran');
		const before = await api('/api/market');
		const start = before.body.items.find((item: { itemId: string }) => item.itemId === 'missile_1');

		expect(start.basePrice).toBe(3_000_000);
		expect(start.price).toBe(3_000_000);

		await buy(player.token, 'missile_1', 10);

		const after = await api('/api/market');
		const moved = after.body.items.find((item: { itemId: string }) => item.itemId === 'missile_1');
		expect(moved.price).toBeGreaterThan(start.price);
		expect(moved.demand).toBeGreaterThan(0);
		expect(moved.changePct).toBeGreaterThan(0);
	});

	it('brings the price home once the world produces again', async () => {
		const now = Math.floor(Date.now() / 1000);
		await env.DB.prepare('UPDATE market_prices SET price = ?, supply = 0, demand = 40, updated_at = ? WHERE item_id = ?')
			.bind(9_000_000, now, 'missile_1')
			.run();
		await env.DB.prepare('UPDATE economy_state SET updated_at = ? WHERE id = 1').bind(now - 3 * DAY).run();

		const market = await api('/api/market');
		const missile = market.body.items.find((item: { itemId: string }) => item.itemId === 'missile_1');

		// Three days of production and decay put it back on the catalogue price.
		expect(missile.price).toBeLessThanOrEqual(3_100_000);
		expect(missile.price).toBeGreaterThanOrEqual(3_000_000);
		expect(missile.supply).toBe(20);
	});

	it('charges the shop the market price, not the catalogue price', async () => {
		const player = await join('Ali', 'iran');
		await buy(player.token, 'missile_1', 10);

		const shop = await api('/api/shop', { token: player.token });
		const missile = shop.body.items.find((item: { id: string }) => item.id === 'missile_1');
		const market = await api('/api/market');
		const quote = market.body.items.find((item: { itemId: string }) => item.itemId === 'missile_1');

		expect(missile.basePrice).toBe(quote.price);
		expect(missile.price).toBeGreaterThan(3_000_000);
	});
});

describe('inflation', () => {
	it('raises prices when the bank prints money', async () => {
		const player = await join('Ali', 'iran');
		const before = await api('/api/market');

		await api('/api/bank/borrow', { method: 'POST', token: player.token, body: { amount: 100_000_000 } });
		// The next tick is what turns printed money into inflation.
		await env.DB.prepare('UPDATE economy_state SET updated_at = ? WHERE id = 1')
			.bind(Math.floor(Date.now() / 1000) - 120)
			.run();

		const state = await me(player.token);
		const after = await api('/api/market');
		const mine = after.body.items.find((item: { itemId: string }) => item.itemId === 'mine_gold');

		expect(state.body.inflationBp).toBeGreaterThan(0);
		expect(after.body.inflationBp).toBe(state.body.inflationBp);
		expect(after.body.inflationBp).toBeGreaterThan(before.body.inflationBp);
		expect(mine.price).toBeGreaterThan(100_000_000);
	});
});

describe('farms', () => {
	it('feed the people: rice eaten pays the treasury, other crops do not', async () => {
		const player = await join('Farmer', 'iran');
		await freezeIncome(player.id);
		const before = (await api('/api/me', { token: player.token })).body;

		await buy(player.token, 'farm_rice', 1);
		const after = (await api('/api/me', { token: player.token })).body;
		// One paddy feeds part of the population, so the country earns from the
		// bowls it fills, scaled by the country's standing.
		expect(after.mineIncomePerDay).toBeGreaterThan(before.mineIncomePerDay);

		await buy(player.token, 'farm_wheat', 1);
		const wheat = (await api('/api/me', { token: player.token })).body;
		// Wheat is sold raw or worked into goods: it pays no daily money.
		expect(wheat.mineIncomePerDay).toBe(after.mineIncomePerDay);
	});
});

describe('the shops', () => {
	it('sell a factory good to the people and empty the shelf for it', async () => {
		const player = await join('Bazaar', 'iran');
		await env.DB.prepare(
			'INSERT INTO commodity_holdings (player_id, commodity_id, quantity, avg_price) VALUES (?, ?, ?, 100)',
		)
			.bind(player.id, 'cement', 20_000)
			.run();
		const before = (await api('/api/me', { token: player.token })).body;
		const line = before.consumption.find((row: { commodity: string }) => row.commodity === 'cement');
		expect(line.soldPerDay).toBeGreaterThan(0);
		expect(line.incomePerDay).toBeGreaterThan(0);
		expect(line.shortfall).toBe(0);

		// One day later the people have eaten into the shelf.
		const dayAgo = Math.floor(Date.now() / 1000) - DAY;
		await env.DB.prepare('UPDATE players SET last_income_at = ? WHERE id = ?').bind(dayAgo, player.id).run();
		await api('/api/me', { token: player.token });
		const left = await env.DB.prepare("SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = 'cement'")
			.bind(player.id)
			.first<{ quantity: number }>();
		expect(left?.quantity ?? 0).toBeLessThan(20_000);
	});

	it('pay nothing for a good the warehouse does not hold', async () => {
		const player = await join('Empty', 'iran');
		const state = (await api('/api/me', { token: player.token })).body;
		const line = state.consumption.find((row: { commodity: string }) => row.commodity === 'cement');
		expect(line.soldPerDay).toBe(0);
		expect(line.incomePerDay).toBe(0);
		expect(line.shortfall).toBeGreaterThan(0);
	});
});
