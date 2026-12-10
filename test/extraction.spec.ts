import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { tickExtraction } from '../src/services/industry';
import { join, useFreshDatabase } from './helpers';
import type { PlayerRow } from '../src/db';

useFreshDatabase();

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

/** A bare warehouse and a clock that started at `now`. */
async function reset(playerId: string, now: number): Promise<void> {
	await env.DB.prepare('DELETE FROM commodity_holdings WHERE player_id = ?').bind(playerId).run();
	await env.DB.prepare('UPDATE players SET extract_ticked_at = ? WHERE id = ?').bind(now, playerId).run();
}

/** What the ground yields when the reads arrive every `step` seconds. */
async function yieldAcross(playerId: string, start: number, step: number, count: number): Promise<number> {
	await reset(playerId, start);
	for (let index = 1; index <= count; index += 1) {
		await tickExtraction(env.DB, await playerRow(playerId), start + step * index);
	}
	return holding(playerId, 'ore');
}

describe('the ground', () => {
	it('does not lose the minutes between two quick reads', async () => {
		const start = Math.floor(Date.now() / 1_000);
		const player = await join('Digger', 'iran');
		const stepwise = await yieldAcross(player.id, start, 20, 15);
		const whole = await yieldAcross(player.id, start, 300, 1);

		expect(stepwise).toBeGreaterThan(0);
		expect(stepwise).toBe(whole);
	});

	it('carries a fraction of a unit to the next read instead of dropping it', async () => {
		const start = Math.floor(Date.now() / 1_000);
		const player = await join('Patient', 'iran');
		const windows = await yieldAcross(player.id, start, 300, 5);
		const whole = await yieldAcross(player.id, start, 1_500, 1);

		expect(whole).toBeGreaterThanOrEqual(5);
		expect(windows).toBe(whole);
	});
});
