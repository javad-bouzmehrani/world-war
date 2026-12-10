import { forbidden, unauthorized } from './http/errors';
import type { RequestContext } from './http/router';
import type { PlayerRow } from './db';

const TOKEN_PREFIX = 'ww_';

function toHex(bytes: Uint8Array): string {
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** A bearer token handed to the app once, at join. Only its hash is stored. */
export function newPlayerToken(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(24));
	return TOKEN_PREFIX + toHex(bytes);
}

export async function sha256Hex(value: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
	return toHex(new Uint8Array(digest));
}

export function hashToken(token: string): Promise<string> {
	return sha256Hex(token);
}

function bearerToken(request: Request): string | null {
	const header = request.headers.get('Authorization');
	if (!header) return null;
	const match = /^Bearer\s+(.+)$/i.exec(header.trim());
	return match ? match[1].trim() : null;
}

/** Resolves the caller from the Authorization header, or throws 401. */
export async function requirePlayer(c: RequestContext): Promise<PlayerRow> {
	const token = bearerToken(c.request);
	if (!token || !token.startsWith(TOKEN_PREFIX)) throw unauthorized('Send the player token as `Authorization: Bearer <token>`');
	const hash = await hashToken(token);
	const player = await c.env.DB.prepare('SELECT * FROM players WHERE token_hash = ?').bind(hash).first<PlayerRow>();
	if (!player) throw unauthorized('Unknown player token');
	return player;
}

/** The caller when they sent a valid token, `null` otherwise: for public pages that personalise. */
export async function optionalPlayer(c: RequestContext): Promise<PlayerRow | null> {
	const token = bearerToken(c.request);
	if (!token || !token.startsWith(TOKEN_PREFIX)) return null;
	const hash = await hashToken(token);
	return c.env.DB.prepare('SELECT * FROM players WHERE token_hash = ?').bind(hash).first<PlayerRow>();
}

function constantTimeEqual(a: string, b: string): boolean {
	const left = new TextEncoder().encode(a);
	const right = new TextEncoder().encode(b);
	if (left.length !== right.length) return false;
	let diff = 0;
	for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
	return diff === 0;
}

/**
 * The owner code for the /admin panel comes from the `ADMIN_TOKEN` secret only.
 * There is deliberately no code baked into the build: this repository is public,
 * so a fallback literal would hand anyone the panel. A deploy without the secret
 * keeps the panel closed instead of half-open.
 */
export function requireAdmin(c: RequestContext): void {
	const expected = (c.env as Env & { ADMIN_TOKEN?: string }).ADMIN_TOKEN;
	if (!expected) throw forbidden('The admin panel is closed until ADMIN_TOKEN is set on the worker');
	const token = bearerToken(c.request);
	if (!token) throw unauthorized('Admin token is missing');
	if (!constantTimeEqual(token, expected)) throw unauthorized('Admin token is missing or wrong');
}
