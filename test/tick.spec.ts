import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { runWorldTick } from '../src/services/tick';
import { api, buy, join, useFreshDatabase } from './helpers';

useFreshDatabase();

/** Fires a salvo that is still in the air and returns its id. */
async function salvoInTheAir(): Promise<string> {
	const attacker = await join('Attacker', 'iran');
	await join('Defender', 'japan');
	await buy(attacker.token, 'missile_1', 6);

	const launch = await api('/api/attacks', {
		method: 'POST',
		token: attacker.token,
		body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 6 }] },
	});
	expect(launch.status).toBe(201);
	return launch.body.id as string;
}

describe('the world heartbeat', () => {
	it('lands a salvo whose flight time is over, exactly once', async () => {
		const strikeId = await salvoInTheAir();
		const now = Math.floor(Date.now() / 1000) + 3_600;
		await env.DB.prepare('UPDATE missile_strikes SET arrive_at = ? WHERE resolved_at IS NULL').bind(now).run();

		const first = await runWorldTick(env.DB, now);
		expect(first.strikes).toBe(1);
		expect(first.now).toBe(now);

		const row = await env.DB.prepare('SELECT resolved_at, damage FROM missile_strikes WHERE id = ?')
			.bind(strikeId)
			.first<{ resolved_at: number | null; damage: number | null }>();
		expect(row?.resolved_at).toBe(now);
		expect(row?.damage).toBeGreaterThan(0);

		// A second heartbeat, or one from a request path, cannot land it again.
		const second = await runWorldTick(env.DB, now);
		expect(second.strikes).toBe(0);
		const after = await env.DB.prepare('SELECT resolved_at FROM missile_strikes WHERE id = ?')
			.bind(strikeId)
			.first<{ resolved_at: number | null }>();
		expect(after?.resolved_at).toBe(now);
	});

	it('reports the other clocks of the world without failing on an empty one', async () => {
		const tick = await runWorldTick(env.DB, Math.floor(Date.now() / 1000));
		expect(tick.strikes).toBe(0);
		expect(tick.ground).toBe(0);
		expect(tick.shipments).toBe(0);
		expect(tick.news).toBeGreaterThanOrEqual(0);
		expect(tick.events).toBeGreaterThanOrEqual(0);
	});
});
