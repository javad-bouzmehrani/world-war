import { conflict } from './errors';
import { sha256Hex } from '../auth';
import { json } from './responses';
import type { RequestContext } from './router';

interface StoredKey {
	request_hash: string;
	status: number;
	response: string;
}

export interface IdempotentResult {
	status?: number;
	body: unknown;
}

/**
 * Mobile connections retry. When the client sends `Idempotency-Key`, the same
 * key and the same payload return the original answer instead of buying twice
 * or firing a second attack.
 */
export async function idempotent(
	c: RequestContext,
	playerId: string,
	payload: unknown,
	now: number,
	run: () => Promise<IdempotentResult>,
): Promise<Response> {
	const key = c.request.headers.get('Idempotency-Key')?.trim();
	if (!key) {
		const result = await run();
		return json(result.body, { status: result.status ?? 200 });
	}
	if (key.length > 100) throw conflict('Idempotency-Key is too long');

	const fingerprint = await sha256Hex(JSON.stringify(payload ?? null));
	const existing = await c.env.DB.prepare('SELECT request_hash, status, response FROM idempotency_keys WHERE player_id = ? AND key = ?')
		.bind(playerId, key)
		.first<StoredKey>();

	if (existing) {
		if (existing.request_hash !== fingerprint) throw conflict('This Idempotency-Key was already used for a different request');
		return json(JSON.parse(existing.response), { status: existing.status });
	}

	const result = await run();
	const status = result.status ?? 200;

	await c.env.DB.prepare(
		'INSERT INTO idempotency_keys (player_id, key, request_hash, status, response, created_at) VALUES (?, ?, ?, ?, ?, ?)',
	)
		.bind(playerId, key, fingerprint, status, JSON.stringify(result.body), now)
		.run();

	return json(result.body, { status });
}
