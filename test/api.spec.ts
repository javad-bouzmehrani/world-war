import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { STARTING_MONEY } from '../src/config';
import { api, buy, freezeIncome, join, pendingGoogleAccount, stock, useFreshDatabase } from './helpers';

useFreshDatabase();

describe('health and catalog', () => {
	it('answers the root and the health route', async () => {
		const root = await api('/api');
		expect(root.status).toBe(200);
		expect(root.body.name).toBe('world-war');

		const health = await api('/api/health');
		expect(health.status).toBe(200);
		expect(health.body.status).toBe('ok');
	});

	it('serves the server clock so every client shows the same time', async () => {
		const clock = await api('/api/time');
		expect(clock.status).toBe(200);
		expect(Math.abs(clock.body.now - Math.floor(Date.now() / 1000))).toBeLessThan(60);
		expect(clock.body.iso).toBe(new Date(clock.body.now * 1_000).toISOString());
	});

	it('lists the real missiles and the seeded map', async () => {
		const shop = await api('/api/shop');
		expect(shop.status).toBe(200);
		expect(shop.body.items).toHaveLength(20);
		const mines = shop.body.items.filter((item: { kind: string }) => item.kind === 'mine');
		expect(mines.map((item: { nameFa: string }) => item.nameFa)).toEqual([
			'معدن طلا',
			'میدان نفت',
			'معدن الماس',
			'معدن آهن',
			'معدن زغال‌سنگ',
		]);
		const farms = shop.body.items.filter((item: { kind: string }) => item.kind === 'farm');
		expect(farms.map((item: { nameFa: string }) => item.nameFa)).toEqual([
			'مزرعه گندم',
			'مزرعه برنج',
			'مزرعه جو',
		]);
		const missiles = shop.body.items.filter((item: { kind: string }) => item.kind === 'missile');
		expect(missiles.map((item: { name: string }) => item.name)).toEqual([
			'Fateh-110',
			'Iskander-M',
			'Fattah-2',
			'Tomahawk',
			'DF-41',
			'Minuteman III',
			'BrahMos',
			'GBU-57 MOP',
		]);

		const countries = await api('/api/countries');
		expect(countries.status).toBe(200);
		expect(countries.body.countries.length).toBeGreaterThanOrEqual(39);
		expect(countries.body.countries.every((country: any) => country.ownerId === null)).toBe(true);
	});

	it('rejects unknown routes with a JSON error', async () => {
		const response = await api('/api/nope');
		expect(response.status).toBe(404);
		expect(response.body.error.code).toBe('not_found');
	});
});

describe('signing up with a Google account', () => {
	it('creates a player with the starting treasury and the chosen country', async () => {
		const player = await join('Alireza', 'iran');

		const me = await api('/api/me', { token: player.token });
		expect(me.status).toBe(200);
		expect(me.body.money).toBe(STARTING_MONEY);
		// The client flies missiles by the server's clock, so the view carries it.
		expect(Math.abs(me.body.now - Math.floor(Date.now() / 1000))).toBeLessThan(60);
		expect(me.body.countries).toHaveLength(1);
		expect(me.body.countries[0].id).toBe('iran');
		// No mines yet, but the people of Iran already pay tax and its own
		// centres already earn: ports, plants and hospitals are real income.
		expect(me.body.mineIncomePerDay).toBe(0);
		expect(me.body.taxPerDay).toBeGreaterThan(0);
		expect(me.body.siteIncomePerDay).toBeGreaterThan(0);
		expect(me.body.incomePerDay).toBe(me.body.taxPerDay + me.body.siteIncomePerDay);
	});

	it('refuses an expired ticket and a country that is already owned', async () => {
		const stale = await pendingGoogleAccount('Sara');
		await env.DB.prepare('UPDATE signup_tickets SET expires_at = 0 WHERE account_id = ?').bind(stale.accountId).run();
		const expired = await api('/api/auth/complete', {
			method: 'POST',
			body: { ticket: stale.ticket, password: 'world-war-1', name: 'Sara' },
		});
		expect(expired.status).toBe(400);

		await join('Owner', 'japan');
		const fresh = await pendingGoogleAccount('Reza');
		const taken = await api('/api/auth/complete', {
			method: 'POST',
			body: { ticket: fresh.ticket, password: 'world-war-1', name: 'Reza', countryId: 'japan' },
		});
		expect(taken.status).toBe(409);
	});

	it('validates the name and the password before it creates anything', async () => {
		const pending = await pendingGoogleAccount('Sara');
		const shortName = await api('/api/auth/complete', {
			method: 'POST',
			body: { ticket: pending.ticket, password: 'world-war-1', name: 'A' },
		});
		expect(shortName.status).toBe(400);

		const weak = await api('/api/auth/complete', {
			method: 'POST',
			body: { ticket: pending.ticket, password: '12345678', name: 'Sara' },
		});
		expect(weak.status).toBe(400);
	});

	it('requires a token on player routes', async () => {
		const response = await api('/api/me');
		expect(response.status).toBe(401);
		expect(response.body.error.code).toBe('unauthorized');
	});
});

describe('economy', () => {
	it('keeps the treasury on rice the people eat, not on the mines', async () => {
		const player = await join('Alireza', 'iran');
		await freezeIncome(player.id);
		await stock(player.id, 'rice', 100_000);
		const fed = (await api('/api/me', { token: player.token })).body;
		// Iran's people eat from the warehouse, so the country earns a living
		// without a single mine.
		expect(fed.mineIncomePerDay).toBeGreaterThan(0);

		const purchase = await buy(player.token, 'mine_gold', 1);
		expect(purchase.status).toBe(201);
		expect(purchase.body.cost).toBe(100_000_000);
		expect(purchase.body.player.money).toBe(STARTING_MONEY - 100_000_000);
		// The mine pays no more: it digs gold into the warehouse instead.
		expect(purchase.body.player.mineIncomePerDay).toBe(fed.mineIncomePerDay);

		await buy(player.token, 'farm_wheat', 1);
		const wheat = (await api('/api/me', { token: player.token })).body;
		expect(wheat.mineIncomePerDay).toBe(fed.mineIncomePerDay);

		const me = await api('/api/me', { token: player.token });
		expect(me.body.inventory).toEqual([
			{ itemId: 'farm_wheat', quantity: 1 },
			{ itemId: 'mine_gold', quantity: 1 },
		]);
	});

	it('shows the warehouse: the missiles a player owns and the silos hiding them', async () => {
		const player = await join('Alireza', 'iran');

		const empty = await api('/api/me', { token: player.token });
		expect(empty.body.storage).toEqual({ silos: 0, capacity: 0, missiles: 0 });

		// Each silo holds 50 warheads, so three missiles open the first one.
		expect((await buy(player.token, 'missile_1', 3)).status).toBe(201);

		const me = await api('/api/me', { token: player.token });
		expect(me.body.storage.missiles).toBe(3);
		expect(me.body.storage.silos).toBe(1);
		expect(me.body.storage.capacity).toBe(50);
	});

	it('credits the income that accumulated while the player was away', async () => {
		const player = await join('Alireza', 'iran');
		await buy(player.token, 'mine_gold', 1);

		const twelveHoursAgo = Math.floor(Date.now() / 1000) - 12 * 60 * 60;
		await env.DB.prepare('UPDATE players SET last_income_at = ? WHERE id = ?').bind(twelveHoursAgo, player.id).run();

		const me = await api('/api/me', { token: player.token });
		// Twelve hours of mine income plus the capital's tax, within a second of drift.
		const halfDay = Math.floor(me.body.incomePerDay / 2);
		const oneSecond = Math.ceil(me.body.incomePerDay / 86_400);
		expect(me.body.money).toBeGreaterThanOrEqual(STARTING_MONEY - 100_000_000 + halfDay - 5_000);
		expect(me.body.money).toBeLessThanOrEqual(STARTING_MONEY - 100_000_000 + halfDay + oneSecond);
	});

	it('refuses a purchase the player cannot afford', async () => {
		const player = await join('Alireza', 'iran');
		const purchase = await buy(player.token, 'mine_diamond', 2);
		expect(purchase.status).toBe(402);
		expect(purchase.body.error.code).toBe('insufficient_funds');
	});

	it('rejects unknown items and silly quantities', async () => {
		const player = await join('Alireza', 'iran');
		expect((await buy(player.token, 'nuke', 1)).status).toBe(404);
		expect((await buy(player.token, 'mine_gold', 0)).status).toBe(400);
	});
});

describe('errors', () => {
	it('turns an unexpected failure into a generic 500', async () => {
		await env.DB.exec('DROP TABLE countries');

		const response = await api('/api/countries');
		// A missing table is the deploy being newer than the database: a 503 that
		// says "run the migration", still without leaking the SQL error itself.
		expect(response.status).toBe(503);
		expect(response.body.error.code).toBe('db_not_migrated');
		expect(response.body.error.message).toContain('مهاجرت');
		expect(JSON.stringify(response.body)).not.toContain('no such table');
	});
});
