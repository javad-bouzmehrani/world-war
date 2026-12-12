import { describe, expect, it } from 'vitest';
import { api, join, useFreshDatabase } from './helpers';

async function me(token: string) {
	return api('/api/me', { token });
}

describe('the water, power and gas network', () => {
	useFreshDatabase();

	it('starts with no lines and pays nothing', async () => {
		const player = await join('Ali', 'iran');
		const state = await me(player.token);

		expect(state.body.utilityIncomePerDay).toBe(0);
		expect(state.body.utilities.level).toBe(0);
		expect(state.body.utilities.mood).toBe(0);
		for (const kind of state.body.utilities.kinds) {
			expect(kind.level).toBe(0);
			expect(kind.price).toBeGreaterThan(0);
		}
	});

	it('earns more and cheers the people with every level', async () => {
		const player = await join('Ali', 'iran');
		const before = await me(player.token);

		const bought = await api('/api/utilities/upgrade', { method: 'POST', token: player.token, body: { kind: 'power' } });
		expect(bought.status).toBe(200);
		expect(bought.body.spent).toBeGreaterThan(0);

		const after = await me(player.token);
		// The clock runs between the two reads: a second of income may land on top.
		const drift = before.body.money - bought.body.spent - after.body.money;
		expect(Math.abs(drift)).toBeLessThanOrEqual(10_000);
		expect(after.body.utilityIncomePerDay).toBeGreaterThan(0);
		expect(after.body.utilities.mood).toBeGreaterThan(0);
		expect(after.body.incomePerDay).toBeGreaterThan(before.body.incomePerDay);
	});

	it('grows land-limited: a small country runs out of room early', async () => {
		const player = await join('Ali', 'singapore');
		const first = await me(player.token);
		const cap = first.body.utilities.kinds[0].cap;
		expect(cap).toBeLessThan(10);

		for (let level = 0; level < cap; level++) {
			const bought = await api('/api/utilities/upgrade', { method: 'POST', token: player.token, body: { kind: 'water' } });
			expect(bought.status).toBe(200);
		}

		const full = await api('/api/utilities/upgrade', { method: 'POST', token: player.token, body: { kind: 'water' } });
		expect(full.status).toBe(409);
	});

	it('refuses a network it does not know', async () => {
		const player = await join('Ali', 'iran');
		const bad = await api('/api/utilities/upgrade', { method: 'POST', token: player.token, body: { kind: 'rail' } });
		expect(bad.status).toBe(400);
	});
});
