import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { api, buy, join, landStrikes, useFreshDatabase } from './helpers';

useFreshDatabase();

async function twoPlayers() {
	const attacker = await join('Attacker', 'iran');
	const defender = await join('Defender', 'japan');
	return { attacker, defender };
}

/** Launches a salvo and returns the launch, which is still in the air. */
async function fire(token: string, countryId: string, itemId: string, quantity: number) {
	const response = await api('/api/attacks', {
		method: 'POST',
		token,
		body: { countryId, missiles: [{ itemId, quantity }] },
	});
	expect(response.status).toBe(201);
	return response;
}

/** Shortens the flight to nothing and returns the impact report. */
async function impact(token: string) {
	const landed = await landStrikes(token);
	expect(landed.status).toBe(200);
	expect(landed.body.landed).toHaveLength(1);
	return landed.body.landed[0];
}

describe('attacking a country', () => {
	it('destroys a silo with six bunker busters and burns its stock', async () => {
		const owner = await join('silo-owner-3', 'brazil');
		await buy(owner.token, 'missile_1', 50);
		const attacker = await join('buster', 'japan');
		await env.DB.prepare(
			"INSERT INTO satellites (player_id, kind, country_id, bought_at) VALUES (?, 'radar-imaging', ?, 0)",
		)
			.bind(attacker.id, attacker.countryId)
			.run();
		await buy(attacker.token, 'missile_8', 6);

		const sites = await api(`/api/countries/${owner.countryId}/sites`, { token: owner.token });
		const silos = sites.body.silos as { id: string; capacity: number }[];
		expect(silos.length).toBe(1);

		const launch = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: owner.countryId, missiles: [{ itemId: 'missile_8', quantity: 6 }], targets: [{ siloId: silos[0].id }] },
		});
		expect(launch.status).toBe(201);

		const landed = await landStrikes(attacker.token);
		expect(landed.status).toBe(200);
		const report = landed.body.landed[0] as { targets: { kind: string; destroyed: boolean }[] };
		expect(report.targets[0].kind).toBe('silo');
		expect(report.targets[0].destroyed).toBe(true);

		const after = await api(`/api/countries/${owner.countryId}/sites`, { token: owner.token });
		expect((after.body.silos as unknown[]).length).toBe(0);
		const sheet = await api('/api/me', { token: owner.token });
		expect(sheet.status).toBe(200);
		const left = (sheet.body.inventory as { itemId: string; quantity: number }[]).filter(
			(entry) => entry.itemId.startsWith('missile_') && entry.quantity > 0,
		);
		expect(left).toEqual([]);
	});

	it('leaves a silo standing when too few busters reach it', async () => {
		const owner = await join('silo-owner-4', 'spain');
		await buy(owner.token, 'missile_1', 10);
		const attacker = await join('buster-2', 'egypt');
		await env.DB.prepare(
			"INSERT INTO satellites (player_id, kind, country_id, bought_at) VALUES (?, 'radar-imaging', ?, 0)",
		)
			.bind(attacker.id, attacker.countryId)
			.run();
		await buy(attacker.token, 'missile_8', 5);

		const sites = await api(`/api/countries/${owner.countryId}/sites`, { token: owner.token });
		const silos = sites.body.silos as { id: string }[];

		const launch = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: owner.countryId, missiles: [{ itemId: 'missile_8', quantity: 5 }], targets: [{ siloId: silos[0].id }] },
		});
		expect(launch.status).toBe(201);
		await landStrikes(attacker.token);

		const after = await api(`/api/countries/${owner.countryId}/sites`, { token: owner.token });
		expect((after.body.silos as { id: string }[]).length).toBe(1);
	});

	it('refuses to aim at a silo without a radar satellite', async () => {
		const owner = await join('silo-owner-5', 'france');
		await buy(owner.token, 'missile_1', 3);
		const attacker = await join('blind', 'greece');
		await buy(attacker.token, 'missile_8', 6);

		const sites = await api(`/api/countries/${owner.countryId}/sites`, { token: owner.token });
		const silos = sites.body.silos as { id: string }[];

		const launch = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: owner.countryId, missiles: [{ itemId: 'missile_8', quantity: 6 }], targets: [{ siloId: silos[0].id }] },
		});
		expect(launch.status).toBe(400);
	});

	it('damages an undefended country and spends the missiles', async () => {
		const { attacker } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 10);

		const launch = await fire(attacker.token, 'japan', 'missile_1', 10);
		// The salvo is in the air: it has a flight time and nothing has landed yet.
		expect(launch.body.arriveAt).toBeGreaterThan(launch.body.launchedAt);
		expect(launch.body.flightSeconds).toBeGreaterThan(0);
		expect(launch.body.distanceKm).toBeGreaterThan(5_000);

		const untouched = await api('/api/countries/japan');
		expect(untouched.body.integrity).toBe(5_000);

		// Missiles are spent at launch, not at impact.
		const me = await api('/api/me', { token: attacker.token });
		expect(me.body.inventory).toEqual([]);

		const report = await impact(attacker.token);
		expect(report.incoming).toBe(10);
		expect(report.intercepted).toBe(0);
		// Iran's missile doctrine adds 12% to every warhead: 120 -> 134.
		expect(report.damage).toBe(1_340);
		expect(report.integrityBefore).toBe(5_000);
		// Missiles wreck what the country runs on; they no longer take it.
		expect(report.integrityAfter).toBe(5_000);
		expect(report.captured).toBe(false);

		const country = await api('/api/countries/japan');
		expect(country.body.integrity).toBe(5_000);
	});

	it('lets a tier 1 defense stop 15 incoming tier 1 missiles', async () => {
		const { attacker, defender } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 20);
		await buy(defender.token, 'defense_1', 1);

		await fire(attacker.token, 'japan', 'missile_1', 20);
		const report = await impact(attacker.token);

		// Japan's island defense lifts a D1 battery from 15 to 17 interceptions.
		expect(report.intercepted).toBe(17);
		expect(report.damage).toBe(402);
		expect(report.integrityAfter).toBe(5_000);

		const defenderState = await api('/api/me', { token: defender.token });
		expect(defenderState.body.inventory).toEqual([{ itemId: 'defense_1', quantity: 1 }]);
	});

	it('ignores a tier 1 defense when tier 3 missiles are launched', async () => {
		const { attacker, defender } = await twoPlayers();
		await buy(attacker.token, 'missile_3', 2);
		await buy(defender.token, 'defense_1', 1);

		await fire(attacker.token, 'japan', 'missile_3', 2);
		const report = await impact(attacker.token);

		expect(report.intercepted).toBe(0);
		expect(report.damage).toBe(2_240);
		expect(report.integrityAfter).toBe(5_000);
	});

	it('destroys tanks that absorb the damage', async () => {
		const { attacker, defender } = await twoPlayers();
		await buy(attacker.token, 'missile_2', 1);
		await buy(defender.token, 'tank_1', 2);

		await fire(attacker.token, 'japan', 'missile_2', 1);
		const report = await impact(attacker.token);

		// 448 damage (Iran's warheads) against 400 armour leaves 48 through.
		expect(report.armorAbsorbed).toBe(400);
		expect(report.damage).toBe(48);
		expect(report.tanksLost).toBe(2);
		expect(report.integrityAfter).toBe(5_000);

		const defenderState = await api('/api/me', { token: defender.token });
		expect(defenderState.body.inventory).toEqual([]);
	});

	it('leaves the country standing even when its integrity is nearly gone', async () => {
		const { attacker, defender } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 1);
		await env.DB.prepare('UPDATE countries SET integrity = 100 WHERE id = ?').bind('japan').run();

		await fire(attacker.token, 'japan', 'missile_1', 1);
		const report = await impact(attacker.token);

		// Air power wrecks the country but never signs it over: only a ground
		// offensive that takes every province can do that.
		expect(report.captured).toBe(false);
		expect(report.ownerIdAfter).toBe(defender.id);
		expect(report.defenderEliminated).toBe(false);

		const country = await api('/api/countries/japan');
		expect(country.body.ownerId).toBe(defender.id);

		const defenderState = await api('/api/me', { token: defender.token });
		expect(defenderState.status).toBe(200);
		const attackerState = await api('/api/me', { token: attacker.token });
		expect(attackerState.body.countries).toHaveLength(1);
	});

	it('refuses to attack a country the player owns', async () => {
		const { attacker } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 1);

		const own = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'iran', missiles: [{ itemId: 'missile_1', quantity: 1 }] },
		});
		expect(own.status).toBe(403);
	});

	it('enforces the attack cooldown', async () => {
		const { attacker } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 5);

		const first = await fire(attacker.token, 'japan', 'missile_1', 4);
		expect(first.status).toBe(201);

		const cooldown = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 1 }] },
		});
		expect(cooldown.status).toBe(429);
		expect(cooldown.body.error.details.retryAfterSeconds).toBeGreaterThan(0);
	});

	it('rejects missiles the player does not own', async () => {
		const { attacker } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 1);

		const notEnough = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_3', quantity: 1 }] },
		});
		expect(notEnough.status).toBe(400);
	});

	it('treats a repeated Idempotency-Key as the same attack', async () => {
		const { attacker } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 2);

		const payload = { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 2 }] };
		const first = await api('/api/attacks', { method: 'POST', token: attacker.token, body: payload, idempotencyKey: 'attack-1' });
		const second = await api('/api/attacks', { method: 'POST', token: attacker.token, body: payload, idempotencyKey: 'attack-1' });

		expect(first.status).toBe(201);
		expect(second.status).toBe(201);
		expect(second.body.id).toBe(first.body.id);

		await landStrikes(attacker.token);
		const country = await api('/api/countries/japan');
		expect(country.body.integrity).toBe(5_000);
	});

	it('lists the battles a player took part in', async () => {
		const { attacker, defender } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 2);
		await fire(attacker.token, 'japan', 'missile_1', 2);
		await landStrikes(attacker.token);

		const attackerBattles = await api('/api/attacks', { token: attacker.token });
		expect(attackerBattles.body.battles).toHaveLength(1);
		expect(attackerBattles.body.battles[0].countryName).toBe('Japan');
		expect(attackerBattles.body.battles[0].attackerName).toBe('Attacker');

		const defenderBattles = await api('/api/attacks', { token: defender.token });
		expect(defenderBattles.body.battles).toHaveLength(1);
	});
});

describe('missiles in the air', () => {
	it('shows a salvo only to the attacker and the target until a satellite is bought', async () => {
		const { attacker, defender } = await twoPlayers();
		const bystander = await join('Bystander', 'brazil');
		await buy(attacker.token, 'missile_1', 2);

		await fire(attacker.token, 'japan', 'missile_1', 2);

		const mine = await api('/api/attacks', { token: attacker.token });
		expect(mine.body.missiles).toHaveLength(1);
		expect(mine.body.missiles[0].own).toBe(true);
		expect(mine.body.missiles[0].missiles[0].nameFa).toBe('فاتح-110');

		const target = await api('/api/attacks', { token: defender.token });
		expect(target.body.missiles[0].incoming).toBe(true);

		// A country with no stake and no satellite sees nothing.
		const outsider = await api('/api/attacks', { token: bystander.token });
		expect(outsider.body.missiles).toEqual([]);

		const satellite = await api('/api/logistics/satellite', { method: 'POST', token: bystander.token, body: { kind: 'recon' } });
		expect(satellite.status).toBe(201);
		expect(satellite.body.name).toBe('KH-11 KENNEN');
		expect(satellite.body.owned).toBe(true);

		const watcher = await api('/api/attacks', { token: bystander.token });
		expect(watcher.body.missiles).toHaveLength(1);
		expect(watcher.body.missiles[0].to.nameFa).toBe('ژاپن');
	});

	it('gives every missile type its own speed and flight time', async () => {
		const { attacker } = await twoPlayers();
		const slow = await join('Slow', 'brazil');
		await buy(attacker.token, 'missile_4', 1); // Tomahawk: the slowest bird on the shelf
		await buy(slow.token, 'missile_3', 1); // Fattah-2: hypersonic

		const cruise = await fire(attacker.token, 'japan', 'missile_4', 1);
		const hypersonic = await fire(slow.token, 'japan', 'missile_3', 1);

		// Brazil is further from Japan than Iran is, and still arrives sooner.
		expect(cruise.body.distanceKm).toBeLessThan(hypersonic.body.distanceKm);
		expect(cruise.body.speedKmPerSec).toBe(55);
		expect(hypersonic.body.speedKmPerSec).toBe(250);
		expect(hypersonic.body.flightSeconds).toBeLessThan(cruise.body.flightSeconds);
	});

	it('flies at its airframe speed: a salvo lands within minutes', async () => {
		const { attacker } = await twoPlayers();
		await buy(attacker.token, 'missile_2', 1);
		const shot = await fire(attacker.token, 'japan', 'missile_2', 1);
		expect(shot.status).toBe(201);
		expect(shot.body.distanceKm).toBeGreaterThan(2_000);
		// The airframe table decides the flight: 135 km/s carries this salvo in under a minute.
		expect(shot.body.flightSeconds).toBeLessThanOrEqual(300);
		expect(shot.body.flightSeconds).toBeGreaterThanOrEqual(4);
		expect(shot.body.arriveAt - shot.body.launchedAt).toBe(shot.body.flightSeconds);
	});

	it('takes at least half a minute from America to China', async () => {
		const american = await join('American', 'united-states');
		await buy(american.token, 'missile_3', 1); // Fattah-2: the fastest bird on the shelf
		const shot = await fire(american.token, 'china', 'missile_3', 1);
		expect(shot.body.distanceKm).toBeGreaterThan(9_000);
		expect(shot.body.flightSeconds).toBeGreaterThanOrEqual(30);
	});

	it('aims a strike at the site it was fired at, not at the country middle', async () => {
		const { attacker } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 1);
		const site = await env.DB.prepare(
			'SELECT id, lat, lon FROM country_assets WHERE country_id = ? AND lat IS NOT NULL ORDER BY id LIMIT 1',
		)
			.bind('japan')
			.first<{ id: string; lat: number; lon: number }>();
		expect(site).toBeTruthy();

		const launch = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 1 }], targets: [{ assetId: site!.id }] },
		});
		expect(launch.status).toBe(201);

		const view = await api('/api/attacks', { token: attacker.token });
		expect(view.body.missiles[0].toLat).toBeCloseTo(site!.lat, 5);
		expect(view.body.missiles[0].toLon).toBeCloseTo(site!.lon, 5);
		// The map flies the salvo on the server's clock, so the poll returns it.
		expect(Math.abs(view.body.now - Math.floor(Date.now() / 1000))).toBeLessThan(60);
	});

	it('does not let an old salvo bomb the country it now owns', async () => {
		const { attacker } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 1);
		await env.DB.prepare('UPDATE countries SET integrity = 100 WHERE id = ?').bind('japan').run();

		await fire(attacker.token, 'japan', 'missile_1', 1);
		// The country changes hands before the salvo arrives.
		await env.DB.prepare('UPDATE countries SET owner_id = ? WHERE id = ?').bind(attacker.id, 'japan').run();

		const landed = await landStrikes(attacker.token);
		expect(landed.body.landed).toEqual([]);

		const country = await api('/api/countries/japan');
		expect(country.body.integrity).toBe(100);
	});
});
