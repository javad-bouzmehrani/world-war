import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import { findPlayer } from '../src/db';
import { tickExtraction, tickProduction } from '../src/services/industry';
import { facilityProblem } from '../src/services/logistics';
import { SERVICE_MOOD_FLOOR, servicesFor, servicesOf } from '../src/services/infrastructure';
import { strikeTargets } from '../src/services/war';
import { join, resetDatabase } from './helpers';

beforeEach(async () => {
	await resetDatabase();
});

const healthy = (kind: Parameters<typeof servicesOf>[0][number]['kind'], count = 1, health = 100) =>
	Array.from({ length: count }, () => ({ kind, health }));

/** Every service a country can have, all standing: the neutral case. */
const everyService = () =>
	servicesOf([
		...healthy('port', 2),
		...healthy('power-plant', 2),
		...healthy('water'),
		...healthy('hospital', 2),
		...healthy('telecom'),
		...healthy('university'),
		...healthy('rail'),
		...healthy('airport'),
		...healthy('capital'),
		...healthy('dam'),
		...healthy('refinery'),
		...healthy('factory'),
		...healthy('barracks', 3),
	]);

describe('what the centres do for a country', () => {
	it('pays income and keeps the people calm while everything stands', () => {
		const services = everyService();
		expect(services.incomePerDay).toBeGreaterThan(0);
		expect(services.happiness).toBe(0);
		expect(services.sea).toBe(true);
		expect(services.air).toBe(true);
		expect(services.oil).toBe(1);
		expect(services.goods).toBe(1);
		expect(services.research).toBe(1);
	});

	it('cuts the country off the sea with no port and the air with no airport', () => {
		const services = servicesOf([...healthy('power-plant'), ...healthy('water')]);
		expect(services.sea).toBe(false);
		expect(services.air).toBe(false);
		expect(services.oil).toBe(0);
		expect(services.goods).toBe(0);
		expect(services.research).toBe(0);
	});

	it('drops the mood hard when water, hospitals and telecom are gone', () => {
		const whole = everyService();
		const none = servicesOf(healthy('port'));
		expect(whole.happiness).toBe(0);
		expect(none.happiness).toBeLessThanOrEqual(-30);
		expect(none.happiness).toBeGreaterThanOrEqual(SERVICE_MOOD_FLOOR);
	});

	it('never sits below the floor, however much is rubble', () => {
		const services = servicesOf([]);
		expect(services.happiness).toBe(SERVICE_MOOD_FLOOR);
		expect(services.incomePerDay).toBe(0);
		expect(services.standing.every((entry) => entry.count === 0 && entry.healthPct === 0)).toBe(true);
	});

	it('halves the oil, goods and research when the plants are half wrecked', () => {
		const services = servicesOf([
			...healthy('refinery', 2, 50),
			...healthy('factory', 1, 50),
			...healthy('university', 4, 50),
		]);
		expect(services.oil).toBeCloseTo(0.5);
		expect(services.goods).toBeCloseTo(0.5);
		expect(services.research).toBeCloseTo(0.5);
	});
});

describe('ships and aircraft need their gates', () => {
	it('closes the sea when the ports of a country are rubble', async () => {
		const blocked = await facilityProblem(env.DB, 'iran', 'saudi-arabia', 'sea');
		expect(blocked).toBeNull();
		await env.DB.prepare("UPDATE country_assets SET health = 0 WHERE country_id = 'saudi-arabia' AND kind = 'port'").run();
		const closed = await facilityProblem(env.DB, 'iran', 'saudi-arabia', 'sea');
		expect(closed).toContain('مقصد');
	});

	it('closes the air when the airports are rubble', async () => {
		await env.DB.prepare("UPDATE country_assets SET health = 0 WHERE country_id = 'iran' AND kind = 'airport'").run();
		const closed = await facilityProblem(env.DB, 'iran', 'turkey', 'air');
		expect(closed).toContain('مبدأ');
	});

	it('leaves land convoys alone', async () => {
		await env.DB.prepare("UPDATE country_assets SET health = 0 WHERE country_id = 'iran'").run();
		expect(await facilityProblem(env.DB, 'iran', 'turkey', 'land')).toBeNull();
	});
});

describe('servicesFor reads the war map', () => {
	it('sees every seeded centre of a country', async () => {
		const services = await servicesFor(env.DB, 'iran');
		const ports = services.standing.find((entry) => entry.kind === 'port');
		expect(ports?.count).toBeGreaterThan(0);
		expect(services.sea).toBe(true);
		expect(services.incomePerDay).toBeGreaterThan(0);
	});

	it('hides the sea once every port of the country is destroyed', async () => {
		await env.DB.prepare("UPDATE country_assets SET health = 0 WHERE country_id = 'iran' AND kind = 'port'").run();
		const services = await servicesFor(env.DB, 'iran');
		expect(services.sea).toBe(false);
		expect(services.standing.find((entry) => entry.kind === 'port')?.healthPct).toBe(0);
	});
});

describe('a broken dam floods the country', () => {
	async function damOf(countryId: string): Promise<{ id: string; name_fa: string }> {
		return (await env.DB.prepare(
			"SELECT id, name_fa FROM country_assets WHERE country_id = ? AND kind = 'dam' LIMIT 1",
		)
			.bind(countryId)
			.first<{ id: string; name_fa: string }>()) as { id: string; name_fa: string };
	}

	it('kills downstream and blames the government when a missile breaks a dam', async () => {
		const dam = await damOf('iran');
		await env.DB.prepare('UPDATE country_assets SET health = 5 WHERE id = ?').bind(dam.id).run();
		const strike = await strikeTargets(env.DB, {
			countryId: 'iran',
			targets: [{ assetId: dam.id }],
			missiles: [{ damage: 60 }],
			now: 1_800_000_000,
		});
		expect(strike.flood).not.toBeNull();
		expect(strike.flood?.dams).toContain(dam.name_fa);
		expect(strike.flood?.deaths).toBeGreaterThan(0);
		expect(strike.flood?.moodPoints).toBe(8);
	});

	it('does not flood when the missiles hit something else', async () => {
		const port = (await env.DB.prepare(
			"SELECT id FROM country_assets WHERE country_id = 'iran' AND kind = 'port' LIMIT 1",
		).first<{ id: string }>()) as { id: string };
		await env.DB.prepare('UPDATE country_assets SET health = 5 WHERE id = ?').bind(port.id).run();
		const strike = await strikeTargets(env.DB, {
			countryId: 'iran',
			targets: [{ assetId: port.id }],
			missiles: [{ damage: 60 }],
			now: 1_800_000_000,
		});
		expect(strike.flood).toBeNull();
	});
});

describe('the refinery gates oil', () => {
	it('stores no oil while every refinery is down', async () => {
		const player = await join('نفتی', 'iran');
		const row = await findPlayer(env.DB, player.id);
		expect(row).not.toBeNull();
		const clock = (at: number) =>
			env.DB.prepare('UPDATE players SET extract_ticked_at = ? WHERE id = ?').bind(at, player.id).run();
		await clock(1_800_000_000 - 86_400);
		await tickExtraction(env.DB, row!, 1_800_000_000);
		const stocked = await env.DB.prepare(
			"SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = 'oil'",
		)
			.bind(player.id)
			.first<{ quantity: number }>();
		expect(stocked?.quantity ?? 0).toBeGreaterThan(0);

		await env.DB.prepare("UPDATE country_assets SET health = 0 WHERE country_id = 'iran' AND kind = 'refinery'").run();
		await env.DB.prepare("DELETE FROM commodity_holdings WHERE player_id = ? AND commodity_id = 'oil'")
			.bind(player.id)
			.run();
		await clock(1_800_086_400 - 86_400);
		await tickExtraction(env.DB, row!, 1_800_086_400);
		const empty = await env.DB.prepare(
			"SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = 'oil'",
		)
			.bind(player.id)
			.first<{ quantity: number }>();
		expect(empty?.quantity ?? 0).toBe(0);
	});
});

describe('the factory gates production', () => {
	it('makes no goods while every factory is down', async () => {
		const player = await join('Sanaat', 'iran');
		const row = await findPlayer(env.DB, player.id);
		await env.DB.prepare(
			"INSERT INTO production_lines (id, player_id, item_id, rate_per_day, progress_bp, active, created_at) VALUES (?, ?, 'missile_1', 4, 0, 1, ?)",
		)
			.bind('line-test', player.id, 1_800_000_000)
			.run();
		// A missile eats steel, explosives and ammunition, so the warehouse starts full.
		for (const [commodity, quantity] of [
			['steel', 400],
			['explosives', 400],
			['ammo', 400],
		]) {
			await env.DB.prepare(
				'INSERT INTO commodity_holdings (player_id, commodity_id, quantity, avg_price) VALUES (?, ?, ?, 100)',
			)
				.bind(player.id, commodity, quantity)
				.run();
		}

		const running = await tickProduction(env.DB, row!, 86_400, 1_800_000_000);
		expect(running.produced.length).toBeGreaterThan(0);
		const steel = await env.DB.prepare("SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = 'steel'")
			.bind(player.id)
			.first<{ quantity: number }>();
		expect(steel?.quantity ?? 0).toBeLessThan(400);

		await env.DB.prepare("UPDATE country_assets SET health = 0 WHERE country_id = 'iran' AND kind = 'factory'").run();
		await env.DB.prepare("UPDATE production_lines SET progress_bp = 0 WHERE id = 'line-test'").run();
		const stopped = await tickProduction(env.DB, row!, 86_400, 1_800_086_400);
		expect(stopped.produced).toHaveLength(0);
		expect(stopped.cost).toBe(0);
	});

	it('builds no missile without steel in the warehouse', async () => {
		const player = await join('Foulad', 'iran');
		const row = await findPlayer(env.DB, player.id);
		await env.DB.prepare(
			"INSERT INTO production_lines (id, player_id, item_id, rate_per_day, progress_bp, active, created_at) VALUES (?, ?, 'missile_1', 4, 0, 1, ?)",
		)
			.bind('line-steel', player.id, 1_800_000_000)
			.run();

		const run = await tickProduction(env.DB, row!, 86_400, 1_800_000_000);
		expect(run.produced).toHaveLength(0);
		expect(run.cost).toBe(0);

		const line = await env.DB.prepare("SELECT progress_bp FROM production_lines WHERE id = 'line-steel'").first<{
			progress_bp: number;
		}>();
		// The finished missile waits on the dock instead of piling up unbuilt.
		expect(line?.progress_bp).toBe(10000);
	});
});
