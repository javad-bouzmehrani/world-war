import { forbidden, unauthorized } from './http/errors';
import type { RequestContext } from './http/router';
import type { PlayerRow } from './db';

const TOKEN_PREFIX = 'ww_';
const SESSION_PREFIX = 'ws_';

/** Cookie that carries a signed-in browser's session token. */
export const SESSION_COOKIE = 'ww_session';

function toHex(bytes: Uint8Array): string {
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** A bearer token handed to an API client once. Only its hash is stored. */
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

export function readCookie(request: Request, name: string): string | null {
	const header = request.headers.get('Cookie');
	if (!header) return null;
	for (const part of header.split(';')) {
		const index = part.indexOf('=');
		if (index < 0) continue;
		if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
	}
	return null;
}

function bearerToken(request: Request): string | null {
	const header = request.headers.get('Authorization');
	if (!header) return null;
	const match = /^Bearer\s+(.+)$/i.exec(header.trim());
	return match ? match[1].trim() : null;
}

/** Session token from an `Authorization: Bearer ws_…` header or the session cookie. */
export function sessionTokenFrom(request: Request): string | null {
	const header = bearerToken(request);
	if (header?.startsWith(SESSION_PREFIX)) return header;
	return readCookie(request, SESSION_COOKIE);
}

/** The player behind a session token, or null when it is unknown or expired. */
export async function playerFromSession(db: D1Database, token: string): Promise<PlayerRow | null> {
	const now = Math.floor(Date.now() / 1000);
	return db
		.prepare(
			`SELECT p.* FROM sessions s
			 JOIN accounts a ON a.id = s.account_id
			 JOIN players p ON p.id = a.player_id
			 WHERE s.token_hash = ? AND s.expires_at > ?`,
		)
		.bind(await hashToken(token), now)
		.first<PlayerRow>();
}

async function playerFromRequest(c: RequestContext): Promise<PlayerRow | null> {
	const token = bearerToken(c.request) ?? readCookie(c.request, SESSION_COOKIE);
	if (!token) return null;
	if (token.startsWith(SESSION_PREFIX)) return playerFromSession(c.env.DB, token);
	if (!token.startsWith(TOKEN_PREFIX)) return null;
	return c.env.DB.prepare('SELECT * FROM players WHERE token_hash = ?').bind(await hashToken(token)).first<PlayerRow>();
}

/** Resolves the caller from the session cookie or an Authorization header, or throws 401. */
export async function requirePlayer(c: RequestContext): Promise<PlayerRow> {
	const player = await playerFromRequest(c);
	if (!player) throw unauthorized('Sign in first: the session cookie or `Authorization: Bearer <token>` is missing or expired');
	return player;
}

/** The caller when they are signed in, `null` otherwise: for public pages that personalise. */
export async function optionalPlayer(c: RequestContext): Promise<PlayerRow | null> {
	return playerFromRequest(c);
}

/** What the rooms page needs to know about the signed-in account. */
export interface AccountSession {
	id: string;
	name: string;
	email: string;
	player_id: string | null;
	active_room_id: string | null;
	solo_player_id: string | null;
}

/**
 * The account behind the session cookie. The rooms page works before a room
 * has started, so it cannot go through the player like the game does.
 */
export async function requireAccount(c: RequestContext): Promise<AccountSession> {
	const token = readCookie(c.request, SESSION_COOKIE);
	if (!token || !token.startsWith(SESSION_PREFIX)) throw unauthorized('Sign in first');
	const account = await c.env.DB.prepare(
		`SELECT a.id, a.name, a.email, a.player_id, a.active_room_id, a.solo_player_id
		   FROM sessions s JOIN accounts a ON a.id = s.account_id
		  WHERE s.token_hash = ? AND s.expires_at > ?`,
	)
		.bind(await hashToken(token), Math.floor(Date.now() / 1000))
		.first<AccountSession>();
	if (!account) throw unauthorized('Sign in first');
	return account;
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
