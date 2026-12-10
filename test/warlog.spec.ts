import { describe, expect, it } from 'vitest';
import { api, buy, join, landStrikes, useFreshDatabase } from './helpers';

useFreshDatabase();

async function twoPlayers() {
	const attacker = await join('Attacker', 'iran');
	const defender = await join('Defender', 'japan');
	return { attacker, defender };
}

describe('the war diary', () => {
	it('starts empty and says nothing about a war nobody fought', async () => {
		const player = await join('Reporter', 'iran');
		const log = await api('/api/log', { token: player.token });
		expect(log.status).toBe(200);
		expect(log.body.entries).toEqual([]);
	});

	it('writes an incoming salvo from the defender’s side, with the interception', async () => {
		const { attacker, defender } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 6);
		await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 6 }] },
		});
		await landStrikes(attacker.token);

		const log = await api('/api/log', { token: defender.token });
		expect(log.status).toBe(200);
		const entry = log.body.entries[0];
		expect(entry.kind).toBe('missile');
		expect(entry.side).toBe('incoming');
		expect(entry.other).toBe('ایران');
		expect(entry.fired).toBe(6);
		expect(entry.intercepted).toBe(0);
		expect(entry.hits).toBe(6);
		expect(entry.damage).toBeGreaterThan(0);
		// Japan owns sites, so the salvo names what it damaged.
		expect(Array.isArray(entry.targets)).toBe(true);
	});

	it('shows the same salvo as the attacker’s own operation', async () => {
		const { attacker } = await twoPlayers();
		await buy(attacker.token, 'missile_1', 4);
		await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 4 }] },
		});
		await landStrikes(attacker.token);

		const log = await api('/api/log', { token: attacker.token });
		const entry = log.body.entries[0];
		expect(entry.side).toBe('outgoing');
		expect(entry.other).toBe('ژاپن');
		expect(entry.fired).toBe(4);
		// The attacker does not get the defender's damage list.
		expect(entry.targets).toEqual([]);
	});
});
