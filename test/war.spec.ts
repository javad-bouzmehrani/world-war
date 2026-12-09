import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { recordAtrocity } from '../src/services/war';
import { api, buy, join, landStrikes, useFreshDatabase } from './helpers';

useFreshDatabase();

async function provinceOf(countryId: string) {
	const response = await api(`/api/countries/${countryId}/provinces`);
	expect(response.status).toBe(200);
	return response.body.provinces as {
		id: string;
		nameFa: string;
		isCapital: boolean;
		population: number;
		garrison: number;
		occupiedBy: string | null;
		assets: { id: string; kind: string; health: number; destroyed: boolean }[];
	}[];
}

async function standingOf(playerId: string): Promise<number> {
	const row = await env.DB.prepare('SELECT world_standing FROM players WHERE id = ?')
		.bind(playerId)
		.first<{ world_standing: number }>();
	return row?.world_standing ?? 0;
}

describe('the provinces of a country', () => {
	it('splits Iran into its real provinces, each with a garrison and a barracks', async () => {
		const provinces = await provinceOf('iran');

		expect(provinces).toHaveLength(9);
		expect(provinces.map((province) => province.nameFa)).toContain('تهران');
		expect(provinces.map((province) => province.nameFa)).toContain('خوزستان');
		const capitals = provinces.filter((province) => province.isCapital);
		expect(capitals).toHaveLength(1);
		expect(capitals[0].nameFa).toBe('تهران');
		expect(capitals[0].assets.map((asset) => asset.kind)).toEqual(
			expect.arrayContaining(['barracks', 'power-plant', 'capital', 'airport']),
		);

		const people = provinces.reduce((sum, province) => sum + province.population, 0);
		expect(people).toBeGreaterThan(80_000_000);
		expect(provinces.every((province) => province.garrison > 0)).toBe(true);
	});

	it('gives a small country fewer provinces and an unknown one none', async () => {
		expect(await provinceOf('qatar')).toHaveLength(3);
		expect(await provinceOf('atlantis')).toEqual([]);
	});
});

describe('targeted missile strikes', () => {
	async function twoPlayers() {
		const attacker = await join('khashayar', 'iran');
		const defender = await join('parvaneh', 'iraq');
		await buy(attacker.token, 'missile_1', 2);
		return { attacker, defender };
	}

	async function refineryOf(countryId: string) {
		const provinces = await provinceOf(countryId);
		return provinces.flatMap((province) => province.assets).find((asset) => asset.kind === 'refinery');
	}

	it('breaks the refinery that was named, and she does not come back on her own', async () => {
		const { attacker } = await twoPlayers();
		const refinery = await refineryOf('iraq');
		expect(refinery).toBeDefined();

		const response = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: {
				countryId: 'iraq',
				missiles: [{ itemId: 'missile_1', quantity: 1 }],
				targets: [{ assetId: refinery!.id }],
			},
		});

		expect(response.status).toBe(201);
		const landed = await landStrikes(attacker.token);
		const report = landed.body.landed[0];
		expect(report.targets).toHaveLength(1);
		expect(report.targets[0].assetId).toBe(refinery!.id);
		expect(report.targets[0].healthAfter).toBeLessThan(report.targets[0].healthBefore);

		const after = await refineryOf('iraq');
		expect(after!.health).toBeLessThan(100);
		expect(after!.health).toBe(report.targets[0].healthAfter);
	});

	it('refuses a target that does not exist', async () => {
		const { attacker } = await twoPlayers();

		const response = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: {
				countryId: 'iraq',
				missiles: [{ itemId: 'missile_1', quantity: 1 }],
				targets: [{ assetId: 'iraq-nowhere-refinery' }],
			},
		});

		expect(response.status).toBe(400);
		expect(response.body.error.code).toBe('bad_request');
	});

	it('lets the owner pay to rebuild what was hit', async () => {
		const { attacker, defender } = await twoPlayers();
		const refinery = await refineryOf('iraq');
		await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'iraq', missiles: [{ itemId: 'missile_1', quantity: 1 }], targets: [{ assetId: refinery!.id }] },
		});
		await landStrikes(attacker.token);
		const broken = await refineryOf('iraq');
		expect(broken!.health).toBeLessThan(100);

		const before = await api('/api/me', { token: defender.token });
		const repair = await api('/api/infrastructure/repair', {
			method: 'POST',
			token: defender.token,
			body: { assetId: refinery!.id },
		});

		expect(repair.status).toBe(200);
		expect(repair.body.healthAfter).toBe(100);
		expect(repair.body.cost).toBe((100 - broken!.health) * 500_000);
		expect(repair.body.money).toBeLessThan(before.body.money);

		const fixed = await refineryOf('iraq');
		expect(fixed!.health).toBe(100);
		expect(fixed!.destroyed).toBe(false);
	});
});

describe('ground war', () => {
	async function invaders() {
		const attacker = await join('siavash', 'iran');
		const defender = await join('forough', 'kuwait');
		return { attacker, defender };
	}

	it('refuses to invade without tanks or without soldiers', async () => {
		const { attacker } = await invaders();

		const noTanks = await api('/api/invasions', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'kuwait', provinceId: 'capital', tanks: 0, troops: 50_000 },
		});
		expect(noTanks.status).toBe(400);

		const noTroops = await api('/api/invasions', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'kuwait', provinceId: 'capital', tanks: 1, troops: 10 },
		});
		expect(noTroops.status).toBe(400);
	});

	it('takes a province one battle at a time and the occupied land pays tribute', async () => {
		const { attacker } = await invaders();
		await buy(attacker.token, 'tank_1', 1);

		const response = await api('/api/invasions', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'kuwait', provinceId: 'capital', tanks: 1, troops: 80_000 },
		});

		expect(response.status).toBe(201);
		expect(response.body.won).toBe(true);
		expect(response.body.occupied).toBe(true);
		expect(response.body.countryCaptured).toBe(false);
		expect(response.body.defenderGarrison).toBeGreaterThan(0);
		expect(response.body.civilianLosses).toBeGreaterThan(0);

		const provinces = await provinceOf('kuwait');
		expect(provinces.find((province) => province.id === 'capital')!.occupiedBy).toBe(attacker.id);

		const state = await api('/api/war', { token: attacker.token });
		expect(state.status).toBe(200);
		expect(state.body.tribute.perDay).toBeGreaterThan(0);
		expect(state.body.occupied.some((row: { provinceId: string }) => row.provinceId === 'capital')).toBe(true);
	});

	it('hands the country over only when every province has fallen', async () => {
		const { attacker } = await invaders();
		await buy(attacker.token, 'tank_1', 3);

		const capitals = (await provinceOf('kuwait')).map((province) => province.id);
		expect(capitals).toHaveLength(3);

		const results = [];
		for (const provinceId of capitals) {
			const response = await api('/api/invasions', {
				method: 'POST',
				token: attacker.token,
				body: { countryId: 'kuwait', provinceId, tanks: 1, troops: 80_000 },
			});
			expect(response.status).toBe(201);
			expect(response.body.won).toBe(true);
			results.push(response.body.countryCaptured);
		}

		expect(results.slice(0, -1).every((captured) => captured === false)).toBe(true);
		expect(results.at(-1)).toBe(true);

		const owner = await env.DB.prepare('SELECT owner_id FROM countries WHERE id = ?')
			.bind('kuwait')
			.first<{ owner_id: string }>();
		expect(owner!.owner_id).toBe(attacker.id);

		const provinces = await provinceOf('kuwait');
		expect(provinces.every((province) => province.occupiedBy === null)).toBe(true);
	});
});

describe('the world counts the dead', () => {
	it('costs world standing when a battle kills a share of a nation', async () => {
		const attacker = await join('arash', 'iran');
		await join('mahin', 'iraq');
		const before = await standingOf(attacker.id);

		const result = await recordAtrocity(env.DB, {
			attackerId: attacker.id,
			countryId: 'iraq',
			civilianDeaths: 500_000,
			population: 43_000_000,
			now: 1_000_000,
		});

		expect(result?.kind).toBe('massacre');
		expect(result?.sanctioned).toBe(false);
		expect(await standingOf(attacker.id)).toBeLessThan(before);
	});

	it('brings a Security Council sanction for a massacre of two per cent', async () => {
		const attacker = await join('arash', 'iran');
		await join('mahin', 'iraq');
		const before = await standingOf(attacker.id);

		const result = await recordAtrocity(env.DB, {
			attackerId: attacker.id,
			countryId: 'iraq',
			civilianDeaths: 1_000_000,
			population: 43_000_000,
			now: 1_000_000,
		});

		expect(result?.kind).toBe('atrocity');
		expect(result?.sanctioned).toBe(true);
		expect(await standingOf(attacker.id)).toBe(before - 35);

		const sanction = await env.DB.prepare(
			"SELECT severity, imposed_by FROM diplomacy_sanctions WHERE country_id = 'iraq' AND status = 'active'",
		).first<{ severity: number; imposed_by: string }>();
		expect(sanction).toEqual({ severity: 2, imposed_by: 'security-council' });

		const crimes = await api('/api/war', { token: attacker.token });
		expect(crimes.body.crimes).toHaveLength(1);
		expect(crimes.body.crimes[0].kind).toBe('atrocity');
	});
});
