import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { api, buy, join, useFreshDatabase } from './helpers';

useFreshDatabase();

async function twoPlayers() {
	const attacker = await join('Attacker', 'iran');
	const defender = await join('Defender', 'japan');
	return { attacker, defender };
}

describe('attacking a country', () => {
	it('damages an undefended country and spends the missiles', async () => {
		const { attacker } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 10);

		const response = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 10 }] },
		});

		expect(response.status).toBe(201);
		expect(response.body.incoming).toBe(10);
		expect(response.body.intercepted).toBe(0);
		// Iran's missile doctrine adds 12% to every warhead: 120 -> 134.
		expect(response.body.damage).toBe(1_340);
		expect(response.body.integrityBefore).toBe(5_000);
		expect(response.body.integrityAfter).toBe(3_660);
		expect(response.body.captured).toBe(false);

		const me = await api('/api/me', { token: attacker.token });
		expect(me.body.inventory).toEqual([]);

		const country = await api('/api/countries/japan');
		expect(country.body.integrity).toBe(3_660);
	});

	it('lets a tier 1 defense stop 15 incoming tier 1 missiles', async () => {
		const { attacker, defender } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 20);
		await buy(defender.token, 'defense_1', 1);

		const response = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 20 }] },
		});

		expect(response.status).toBe(201);
		// Japan's island defense lifts a D1 battery from 15 to 17 interceptions.
		expect(response.body.intercepted).toBe(17);
		expect(response.body.damage).toBe(402);
		expect(response.body.integrityAfter).toBe(4_598);

		const defenderState = await api('/api/me', { token: defender.token });
		expect(defenderState.body.inventory).toEqual([{ itemId: 'defense_1', quantity: 1 }]);
	});

	it('ignores a tier 1 defense when tier 3 missiles are launched', async () => {
		const { attacker, defender } = await twoPlayers();
		await buy(attacker.token, 'missile_3', 2);
		await buy(defender.token, 'defense_1', 1);

		const response = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_3', quantity: 2 }] },
		});

		expect(response.body.intercepted).toBe(0);
		expect(response.body.damage).toBe(2_240);
		expect(response.body.integrityAfter).toBe(2_760);
	});

	it('destroys tanks that absorb the damage', async () => {
		const { attacker, defender } = await twoPlayers();
		await buy(attacker.token, 'missile_2', 1);
		await buy(defender.token, 'tank_1', 2);

		const response = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_2', quantity: 1 }] },
		});

		// 448 damage (Iran's warheads) against 400 armour leaves 48 through.
		expect(response.body.armorAbsorbed).toBe(400);
		expect(response.body.damage).toBe(48);
		expect(response.body.tanksLost).toBe(2);
		expect(response.body.integrityAfter).toBe(4_952);

		const defenderState = await api('/api/me', { token: defender.token });
		expect(defenderState.body.inventory).toEqual([]);
	});

	it('captures a country when its integrity reaches zero', async () => {
		const { attacker, defender } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 1);
		await env.DB.prepare('UPDATE countries SET integrity = 100 WHERE id = ?').bind('japan').run();

		const response = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 1 }] },
		});

		expect(response.status).toBe(201);
		expect(response.body.captured).toBe(true);
		expect(response.body.ownerIdAfter).toBe(attacker.id);
		expect(response.body.integrityAfter).toBe(5_000);
		expect(response.body.defenderEliminated).toBe(true);

		const country = await api('/api/countries/japan');
		expect(country.body.ownerId).toBe(attacker.id);
		expect(country.body.integrity).toBe(5_000);

		// Japan was their only country, so the defender is out of the game.
		const defenderState = await api('/api/me', { token: defender.token });
		expect(defenderState.status).toBe(401);

		const attackerState = await api('/api/me', { token: attacker.token });
		expect(attackerState.body.countries).toHaveLength(2);
		expect(attackerState.body.attacksWon).toBe(1);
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

		const first = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 4 }] },
		});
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

		const country = await api('/api/countries/japan');
		expect(country.body.integrity).toBe(4_732);
	});

	it('lists the battles a player took part in', async () => {
		const { attacker, defender } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 2);
		await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 2 }] },
		});

		const attackerBattles = await api('/api/attacks', { token: attacker.token });
		expect(attackerBattles.body.battles).toHaveLength(1);
		expect(attackerBattles.body.battles[0].countryName).toBe('Japan');
		expect(attackerBattles.body.battles[0].attackerName).toBe('Attacker');

		const defenderBattles = await api('/api/attacks', { token: defender.token });
		expect(defenderBattles.body.battles).toHaveLength(1);
	});
});
