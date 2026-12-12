import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { STARTING_MONEY } from '../src/config';
import { api, buy, freezeIncome, join, landStrikes, useFreshDatabase } from './helpers';

useFreshDatabase();

/** Trust is written straight into the relations table, as the other desks do. */
async function trust(a: string, b: string, value: number): Promise<void> {
	for (const [from, to] of [
		[a, b],
		[b, a],
	]) {
		await env.DB.prepare(
			`INSERT INTO diplomacy_relations (observer_id, subject_id, trust, at_war, updated_at) VALUES (?, ?, ?, 0, 0)
			 ON CONFLICT (observer_id, subject_id) DO UPDATE SET trust = excluded.trust`,
		)
			.bind(from, to, value)
			.run();
	}
}

async function foundBloc(token: string, nameFa = 'اتحاد خلیج'): Promise<string> {
	const bloc = await api('/api/blocs', { method: 'POST', body: { nameFa, kind: 'defense' }, token });
	expect(bloc.status).toBe(201);
	return bloc.body.id as string;
}

async function moneyOf(token: string): Promise<number> {
	return (await api('/api/me', { token })).body.money as number;
}

async function stockOf(token: string, itemId: string): Promise<number> {
	const me = await api('/api/me', { token });
	const row = (me.body.inventory ?? []).find((entry: { itemId: string }) => entry.itemId === itemId);
	return row?.quantity ?? 0;
}

async function place(
	token: string,
	lat: number,
	lon: number,
	defenseItemId = 'defense_3',
): Promise<{ status: number; body: Record<string, unknown> }> {
	return api('/api/radars', { method: 'POST', token, body: { lat, lon, defenseItemId } });
}

describe('planting a dish', () => {
	it('takes a spot inside the country, and charges for it', async () => {
		const player = await join('Radar-dar', 'iran');
		await freezeIncome(player.id);
		const start = await moneyOf(player.token);

		const placed = await place(player.token, 35.7, 51.4);
		expect(placed.status).toBe(201);
		expect((placed.body.radar as { countryId: string }).countryId).toBe('iran');
		expect(await moneyOf(player.token)).toBe(start - 80_000_000);

		const setup = await api('/api/radars', { token: player.token });
		expect(setup.body.radars).toHaveLength(1);
		expect(setup.body.rangeKm).toBe(2_500);
		expect(setup.body.autoMissiles).toBe(100);
	});

	it('refuses the open sea and another countrys soil', async () => {
		const player = await join('Darya', 'iran');
		await freezeIncome(player.id);

		const ocean = await place(player.token, 0, -150);
		expect(ocean.status).toBe(400);
		expect(JSON.stringify(ocean.body)).toContain('کشور');

		const foreign = await place(player.token, 51.5, -0.1);
		expect(foreign.status).toBe(400);
	});

	it('opens an allies border only once the alliance holds two flags', async () => {
		const founder = await join('Sardar', 'iran');
		const ally = await join('Hamposht', 'turkey');
		await freezeIncome(founder.id, ally.id);
		const blocId = await foundBloc(founder.token);
		await trust('iran', 'turkey', 90);
		await api(`/api/blocs/${blocId}/join`, { method: 'POST', token: ally.token });

		// Iran's player may now plant on Turkish soil.
		const placed = await place(founder.token, 39.9, 32.9);
		expect(placed.status).toBe(201);
		expect((placed.body.radar as { countryId: string }).countryId).toBe('turkey');
		expect((placed.body.radar as { countryNameFa: string }).countryNameFa).toBe('ترکیه');

		// A lone founder has no allies at all, so Turkish soil stays out of reach.
		const loner = await join('Tanha', 'germany');
		await freezeIncome(loner.id);
		const alone = await place(loner.token, 39.9, 32.9);
		expect(alone.status).toBe(400);
	});

	it('will not sell a station the treasury cannot pay for', async () => {
		const player = await join('Bipool', 'iran');
		await freezeIncome(player.id);
		await env.DB.prepare('UPDATE players SET money = 1000 WHERE id = ?').bind(player.id).run();
		const poor = await place(player.token, 35.7, 51.4);
		expect(poor.status).toBe(402);
	});
});

describe('what the dish does when a salvo crosses it', () => {
	it('buys its own batteries and meets the missiles with them', async () => {
		const victim = await join('Sepah', 'iran');
		const attacker = await join('Tajavoz', 'iraq');
		await freezeIncome(victim.id, attacker.id);
		const placed = await place(victim.token, 35.7, 51.4, 'defense_3');
		expect(placed.status).toBe(201);
		expect(await moneyOf(victim.token)).toBe(STARTING_MONEY - 80_000_000);

		await buy(attacker.token, 'missile_1', 6);
		const fired = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'iran', missiles: [{ itemId: 'missile_1', quantity: 6 }] },
		});
		expect(fired.status).toBe(201);

		const report = await landStrikes(victim.token);
		const battle = (report.body.battles ?? []).at(-1);
		expect(battle.radar.units).toBe(1);
		expect(battle.radar.spent).toBe(150_000_000);
		expect(battle.intercepted).toBeGreaterThan(0);
		// Paid for on the spot: the treasury is lighter and the shelf is fuller.
		expect(await moneyOf(victim.token)).toBe(STARTING_MONEY - 230_000_000);
		expect(await stockOf(victim.token, 'defense_3')).toBe(1);
	});

	it('buys nothing when the treasury is empty', async () => {
		const victim = await join('Khis', 'iran');
		const attacker = await join('Toofan', 'iraq');
		await freezeIncome(victim.id, attacker.id);
		await place(victim.token, 35.7, 51.4, 'defense_3');
		await env.DB.prepare('UPDATE players SET money = 0 WHERE id = ?').bind(victim.id).run();

		await buy(attacker.token, 'missile_1', 2);
		await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'iran', missiles: [{ itemId: 'missile_1', quantity: 2 }] },
		});
		const report = await landStrikes(victim.token);
		const battle = (report.body.battles ?? []).at(-1);
		expect(battle.radar).toBeNull();
		expect(battle.intercepted).toBe(0);
	});

	it('stays quiet when the salvo never crosses its circle', async () => {
		const victim = await join('Aram', 'iran');
		const ally = await join('Yar', 'germany');
		const attacker = await join('Khanjar', 'iraq');
		await freezeIncome(victim.id, ally.id, attacker.id);
		const blocId = await foundBloc(victim.token);
		await trust('iran', 'germany', 90);
		await api(`/api/blocs/${blocId}/join`, { method: 'POST', token: ally.token });

		// The dish stands on German soil, far from a salvo flying Iraq to Iran.
		const placed = await place(victim.token, 52.5, 13.4, 'defense_3');
		expect(placed.status).toBe(201);

		await buy(attacker.token, 'missile_1', 2);
		await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'iran', missiles: [{ itemId: 'missile_1', quantity: 2 }] },
		});
		const report = await landStrikes(victim.token);
		const battle = (report.body.battles ?? []).at(-1);
		expect(battle.radar).toBeNull();
		// Starting balance, less the 40M it took to found the alliance and the dish.
		expect(await moneyOf(victim.token)).toBe(STARTING_MONEY - 120_000_000);
	});
});
