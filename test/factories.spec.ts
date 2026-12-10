import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { COMMODITY_HOLDING_MAX } from '../src/config';
import { tickFactories } from '../src/services/factories';
import { api, join, useFreshDatabase } from './helpers';
import type { PlayerRow } from '../src/db';

useFreshDatabase();

const DAY = 86_400;

async function playerRow(id: string): Promise<PlayerRow> {
	const row = await env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(id).first<PlayerRow>();
	expect(row).toBeTruthy();
	return row as PlayerRow;
}

async function holding(playerId: string, commodityId: string): Promise<number> {
	const row = await env.DB.prepare('SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = ?')
		.bind(playerId, commodityId)
		.first<{ quantity: number }>();
	return row?.quantity ?? 0;
}

async function setHolding(playerId: string, commodityId: string, quantity: number): Promise<void> {
	await env.DB.prepare(
		`INSERT INTO commodity_holdings (player_id, commodity_id, quantity, avg_price) VALUES (?, ?, ?, 0)
		 ON CONFLICT (player_id, commodity_id) DO UPDATE SET quantity = excluded.quantity`,
	)
		.bind(playerId, commodityId, quantity)
		.run();
}

async function firstFactory(player: { token: string }) {
	const list = await api('/api/factories', { token: player.token });
	expect(list.status).toBe(200);
	expect(list.body.factories.length).toBeGreaterThan(0);
	return list.body.factories[0];
}

/** One factory alone, so its figures are not mixed with the country's others. */
async function onlyFactory(player: { id: string; countryId: string; token: string }) {
	const factory = await firstFactory(player);
	await env.DB.prepare("DELETE FROM country_assets WHERE kind = 'factory' AND country_id = ? AND id <> ?")
		.bind(player.countryId, factory.id)
		.run();
	return factory;
}

describe('factories', () => {
	it('gives every country its works, each with a type and a dial', async () => {
		const player = await join('Industrialist', 'iran');
		const factory = await firstFactory(player);
		expect(factory.typeFa.length).toBeGreaterThan(0);
		expect(factory.batches).toBeGreaterThan(0);
		expect(factory.maxBatches).toBeGreaterThan(0);
		expect(factory.inputs.length).toBeGreaterThanOrEqual(1);
		expect(factory.inputs.length).toBeLessThanOrEqual(2);
		expect(typeof factory.output.commodity).toBe('string');
		expect(factory.health).toBe(100);
	});

	it('runs a day of batches and balances what it eats against what it makes', async () => {
		const player = await join('Miller', 'iran');
		const factory = await onlyFactory(player);
		const dial = 5;
		const turned = await api(`/api/factories/${factory.id}`, {
			method: 'PATCH',
			token: player.token,
			body: { batches: dial },
		});
		expect(turned.status).toBe(200);
		expect(turned.body.factory.batches).toBe(dial);

		const input = turned.body.factory.inputs[0];
		const output = turned.body.factory.output;
		await setHolding(player.id, input.commodity, 1_000);
		await setHolding(player.id, output.commodity, 0);

		const now = Math.floor(Date.now() / 1_000) + DAY;
		await env.DB.prepare('UPDATE players SET factory_ticked_at = ? WHERE id = ?').bind(now - DAY, player.id).run();
		const run = await tickFactories(env.DB, await playerRow(player.id), now);

		expect(run.factories).toBe(1);
		expect(run.batches).toBe(dial);
		expect(1_000 - (await holding(player.id, input.commodity))).toBe(input.units);
		expect(await holding(player.id, output.commodity)).toBe(output.units);
	});

	it('runs only the batches its raw material can feed, and says what is missing', async () => {
		const player = await join('Starved', 'iran');
		const factory = await onlyFactory(player);
		await api(`/api/factories/${factory.id}`, { method: 'PATCH', token: player.token, body: { batches: 5 } });

		const input = factory.inputs[0];
		await setHolding(player.id, input.commodity, 0);

		const now = Math.floor(Date.now() / 1_000) + DAY;
		await env.DB.prepare('UPDATE players SET factory_ticked_at = ? WHERE id = ?').bind(now - DAY, player.id).run();
		const run = await tickFactories(env.DB, await playerRow(player.id), now);
		expect(run.factories).toBe(0);
		expect(await holding(player.id, factory.output.commodity)).toBe(0);

		const after = await api('/api/factories', { token: player.token });
		const again = after.body.factories.find((entry: { id: string }) => entry.id === factory.id);
		expect(again.running).toBe(false);
		expect(again.blocked).toContain(input.nameFa);
	});

	it('turns barley into feed and malt on the two new works', async () => {
		const player = await join('Barley', 'iran');
		const factory = await onlyFactory(player);
		for (const [typeId, output, inputs] of [
			['feed', 'feed', ['barley', 'wheat']],
			['malt', 'malt', ['barley', 'gas']],
		] as const) {
			await env.DB.prepare('UPDATE country_assets SET factory_type = ?, factory_batches = 2, factory_progress = 0 WHERE id = ?')
				.bind(typeId, factory.id)
				.run();
			for (const commodity of inputs) await setHolding(player.id, commodity, 1_000);
			await setHolding(player.id, output, 0);

			const now = Math.floor(Date.now() / 1_000) + DAY;
			await env.DB.prepare('UPDATE players SET factory_ticked_at = ? WHERE id = ?').bind(now - DAY, player.id).run();
			const run = await tickFactories(env.DB, await playerRow(player.id), now);

			expect(run.consumed.barley).toBeGreaterThan(0);
			expect(run.produced[output]).toBeGreaterThan(0);
		}
	});

	it('stops when its warehouse is full instead of eating raw materials', async () => {
		const player = await join('Overflow', 'iran');
		const factory = await onlyFactory(player);
		await api(`/api/factories/${factory.id}`, { method: 'PATCH', token: player.token, body: { batches: 5 } });

		const input = factory.inputs[0];
		await setHolding(player.id, input.commodity, 1_000);
		await setHolding(player.id, factory.output.commodity, COMMODITY_HOLDING_MAX);

		const now = Math.floor(Date.now() / 1_000) + DAY;
		await env.DB.prepare('UPDATE players SET factory_ticked_at = ? WHERE id = ?').bind(now - DAY, player.id).run();
		const run = await tickFactories(env.DB, await playerRow(player.id), now);

		expect(run.factories).toBe(0);
		expect(await holding(player.id, input.commodity)).toBe(1_000);
	});

	it('banks the work it could not do when the stock runs short', async () => {
		const player = await join('Shortstock', 'iran');
		const factory = await onlyFactory(player);
		const input = factory.inputs[0];
		const perBatch = Math.max(1, Math.round(input.units / Math.max(1, factory.batches)));
		await api(`/api/factories/${factory.id}`, {
			method: 'PATCH',
			token: player.token,
			body: { batches: factory.maxBatches },
		});
		await setHolding(player.id, input.commodity, perBatch * 2);
		await setHolding(player.id, factory.output.commodity, 0);

		// A whole day of dial with food for two batches only: the rest is banked.
		const now = Math.floor(Date.now() / 1_000) + DAY;
		await env.DB.prepare('UPDATE players SET factory_ticked_at = ? WHERE id = ?').bind(now - DAY, player.id).run();
		const starved = await tickFactories(env.DB, await playerRow(player.id), now);
		expect(starved.batches).toBe(2);

		// One more batch of stock a minute later: the banked batch runs at once.
		await setHolding(player.id, input.commodity, perBatch);
		const run = await tickFactories(env.DB, await playerRow(player.id), now + 60);
		expect(run.batches).toBe(1);
	});

	it('refuses a dial above the works capacity and a factory that is not yours', async () => {
		const player = await join('Foreman', 'iran');
		const factory = await firstFactory(player);

		const tooMuch = await api(`/api/factories/${factory.id}`, {
			method: 'PATCH',
			token: player.token,
			body: { batches: factory.maxBatches + 1 },
		});
		expect(tooMuch.status).toBe(400);

		const stranger = await api('/api/factories/not-a-factory', {
			method: 'PATCH',
			token: player.token,
			body: { batches: 1 },
		});
		expect(stranger.status).toBe(404);
	});
});
