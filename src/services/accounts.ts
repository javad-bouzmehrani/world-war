/**
 * Google sign-in, password sign-in and cookie sessions.
 *
 * Flow: /api/auth/google/start sends the browser to Google; the callback
 * exchanges the code and either signs the account in (a session cookie) or, for
 * a first visit, hands back a one-time ticket that lets the user pick a
 * password. Passwords are PBKDF2-HMAC-SHA256 with a per-account salt.
 */

import { hashToken, readCookie, SESSION_COOKIE } from '../auth';
import { isRoomCountry } from '../country-ids';
import { ApiError, badRequest, conflict, notFound, unauthorized } from '../http/errors';
import { createPlayerForCountry } from './players';
import type { CountryRow, PlayerRow } from '../db';

export const OAUTH_STATE_COOKIE = 'ww_oauth';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
export const SIGNUP_TICKET_TTL_SECONDS = 60 * 30;
export const OAUTH_STATE_TTL_SECONDS = 60 * 10;

// Workers counts PBKDF2 against the invocation's CPU budget, and the free plan
// gives 10 ms: 210k iterations blew that budget and every sign-up died with a 500.
// 25k keeps a hash around 3–4 ms of that budget and is still a real work factor;
// the iteration count is stored in every hash, so older accounts keep verifying.
const PASSWORD_ITERATIONS = 25_000;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const SESSION_TOKEN_PREFIX = 'ws_';
const TICKET_PREFIX = 'st_';

const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const GOOGLE_TIMEOUT_MS = 10_000;

export interface AccountRow {
	id: string;
	google_sub: string;
	email: string;
	email_verified: number;
	name: string;
	password_hash: string | null;
	player_id: string | null;
	/** The room the account is in; null on the rooms page. */
	active_room_id?: string | null;
	/** The free-world commander, restored when a room is left. */
	solo_player_id?: string | null;
	created_at: number;
	last_login_at: number | null;
}

export interface GoogleProfile {
	sub: string;
	email: string;
	emailVerified: boolean;
	name: string;
}

export interface SignedIn {
	account: AccountRow;
	player: PlayerRow;
	country: CountryRow;
	sessionToken: string;
}

function toHex(bytes: Uint8Array): string {
	let out = '';
	for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
	return out;
}

function fromHex(hex: string): Uint8Array {
	const bytes = new Uint8Array(hex.length / 2);
	for (let i = 0; i < bytes.length; i++) bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
	return bytes;
}

function randomToken(prefix: string): string {
	const bytes = crypto.getRandomValues(new Uint8Array(24));
	return prefix + toHex(bytes);
}

function sameBytes(left: Uint8Array, right: Uint8Array): boolean {
	if (left.length !== right.length) return false;
	let diff = 0;
	for (let i = 0; i < left.length; i++) diff |= left[i]! ^ right[i]!;
	return diff === 0;
}

async function derivePassword(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
	const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
	const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
	return new Uint8Array(bits);
}

export function passwordProblem(password: string): string | null {
	if (password.length < PASSWORD_MIN) return `رمز عبور باید حداقل ${PASSWORD_MIN} کاراکتر باشد.`;
	if (password.length > PASSWORD_MAX) return `رمز عبور حداکثر ${PASSWORD_MAX} کاراکتر است.`;
	if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return 'رمز عبور باید هم حرف و هم رقم داشته باشد.';
	return null;
}

export async function hashPassword(password: string): Promise<string> {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const hash = await derivePassword(password, salt, PASSWORD_ITERATIONS);
	return `pbkdf2$${PASSWORD_ITERATIONS}$${toHex(salt)}$${toHex(hash)}`;
}

/** Constant-time check of a stored `pbkdf2$…` string. */
export async function verifyPassword(stored: string, password: string): Promise<boolean> {
	const parts = stored.split('$');
	if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
	const iterations = Number.parseInt(parts[1]!, 10);
	if (!Number.isFinite(iterations) || iterations < 1000) return false;
	const salt = fromHex(parts[2]!);
	if (salt.length !== 16) return false;
	const expected = fromHex(parts[3]!);
	const actual = await derivePassword(password, salt, iterations);
	return sameBytes(actual, expected);
}

export function googleConfig(env: Env, requestUrl: URL): { clientId: string; clientSecret: string; redirectUri: string } {
	const config = env as Env & { GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string; GOOGLE_REDIRECT_URI?: string };
	const clientId = (config.GOOGLE_CLIENT_ID ?? '').trim();
	const clientSecret = (config.GOOGLE_CLIENT_SECRET ?? '').trim();
	if (!clientId || !clientSecret) {
		throw new ApiError(503, 'google_not_configured', 'Google sign-in is not configured on this server');
	}
	const redirectUri = (config.GOOGLE_REDIRECT_URI ?? '').trim() || new URL('/api/auth/google/callback', requestUrl.origin).toString();
	return { clientId, clientSecret, redirectUri };
}

export function googleAuthorizeUrl(input: { clientId: string; redirectUri: string; state: string }): string {
	const url = new URL(GOOGLE_AUTHORIZE_URL);
	url.searchParams.set('client_id', input.clientId);
	url.searchParams.set('redirect_uri', input.redirectUri);
	url.searchParams.set('response_type', 'code');
	url.searchParams.set('scope', 'openid email profile');
	url.searchParams.set('state', input.state);
	url.searchParams.set('prompt', 'select_account');
	url.searchParams.set('access_type', 'online');
	return url.toString();
}

export async function issueOAuthState(db: D1Database, now: number): Promise<string> {
	const state = randomToken('');
	await db.prepare('DELETE FROM oauth_states WHERE expires_at <= ?').bind(now).run();
	await db
		.prepare('INSERT INTO oauth_states (state_hash, created_at, expires_at) VALUES (?, ?, ?)')
		.bind(await hashToken(state), now, now + OAUTH_STATE_TTL_SECONDS)
		.run();
	return state;
}

/** Single use: the row is gone whether or not the rest of the callback succeeds. */
export async function consumeOAuthState(db: D1Database, state: string, now: number): Promise<void> {
	const removed = await db
		.prepare('DELETE FROM oauth_states WHERE state_hash = ? AND expires_at > ?')
		.bind(await hashToken(state), now)
		.run();
	if (!removed.meta.changes) throw badRequest('This sign-in link has expired; start again from the sign-in page.');
}

function decodeBase64Url(value: string): string {
	const padded = value.replace(/-/g, '+').replace(/_/g, '/');
	const binary = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, '='));
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return new TextDecoder().decode(bytes);
}

/**
 * The id_token comes straight from Google's token endpoint over TLS in answer
 * to our own client_secret request, so it is authentic without a signature
 * check; the claims below still have to match this client and be fresh.
 */
export function profileFromIdToken(idToken: string, clientId: string, now: number): GoogleProfile {
	const parts = idToken.split('.');
	if (parts.length !== 3) throw new ApiError(502, 'google_rejected', 'Google returned an unreadable token');
	let claims: Record<string, unknown>;
	try {
		claims = JSON.parse(decodeBase64Url(parts[1]!)) as Record<string, unknown>;
	} catch {
		throw new ApiError(502, 'google_rejected', 'Google returned an unreadable token');
	}
	const issuer = String(claims.iss ?? '');
	const audience = String(claims.aud ?? '');
	const expiry = Number(claims.exp ?? 0);
	const sub = String(claims.sub ?? '');
	const email = String(claims.email ?? '').trim().toLowerCase();
	if (!GOOGLE_ISSUERS.has(issuer) || audience !== clientId) {
		throw new ApiError(502, 'google_rejected', 'Google token was issued for another app');
	}
	if (!Number.isFinite(expiry) || expiry * 1000 <= now) throw new ApiError(502, 'google_rejected', 'Google token has expired');
	if (!sub || !email) throw new ApiError(502, 'google_rejected', 'Google did not share an email address');
	return {
		sub,
		email,
		emailVerified: claims.email_verified === true || claims.email_verified === 'true',
		name: String(claims.name ?? '').trim() || email.split('@')[0]!,
	};
}

export async function exchangeGoogleCode(input: {
	clientId: string;
	clientSecret: string;
	code: string;
	redirectUri: string;
	now: number;
}): Promise<GoogleProfile> {
	const body = new URLSearchParams({
		code: input.code,
		client_id: input.clientId,
		client_secret: input.clientSecret,
		redirect_uri: input.redirectUri,
		grant_type: 'authorization_code',
	});
	let response: Response;
	try {
		response = await fetch(GOOGLE_TOKEN_URL, {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: body.toString(),
			signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
		});
	} catch {
		throw new ApiError(502, 'google_unavailable', 'Could not reach Google; try again in a moment');
	}
	if (!response.ok) throw new ApiError(502, 'google_rejected', 'Google refused the sign-in code');
	let payload: { id_token?: unknown };
	try {
		payload = (await response.json()) as { id_token?: unknown };
	} catch {
		throw new ApiError(502, 'google_rejected', 'Google returned an unreadable answer');
	}
	if (typeof payload.id_token !== 'string') throw new ApiError(502, 'google_rejected', 'Google did not return an identity token');
	return profileFromIdToken(payload.id_token, input.clientId, input.now);
}

export async function findAccount(db: D1Database, id: string): Promise<AccountRow | null> {
	return db.prepare('SELECT * FROM accounts WHERE id = ?').bind(id).first<AccountRow>();
}

/** Create or refresh the account for a Google identity. */
export async function accountFromGoogle(
	db: D1Database,
	profile: GoogleProfile,
	now: number,
): Promise<{ account: AccountRow; needsPassword: boolean }> {
	const existing = await db
		.prepare('SELECT * FROM accounts WHERE google_sub = ?')
		.bind(profile.sub)
		.first<AccountRow>();
	if (existing) {
		await db
			.prepare('UPDATE accounts SET email = ?, email_verified = ?, name = ?, last_login_at = ? WHERE id = ?')
			.bind(profile.email, profile.emailVerified ? 1 : 0, profile.name, now, existing.id)
			.run();
		const account = { ...existing, email: profile.email, name: profile.name, last_login_at: now };
		return { account, needsPassword: account.password_hash === null };
	}
	const byEmail = await db.prepare('SELECT id FROM accounts WHERE email = ?').bind(profile.email).first<{ id: string }>();
	if (byEmail) throw conflict('This email already belongs to another sign-in method');
	const account: AccountRow = {
		id: crypto.randomUUID(),
		google_sub: profile.sub,
		email: profile.email,
		email_verified: profile.emailVerified ? 1 : 0,
		name: profile.name,
		password_hash: null,
		player_id: null,
		created_at: now,
		last_login_at: now,
	};
	await db
		.prepare(
			'INSERT INTO accounts (id, google_sub, email, email_verified, name, password_hash, player_id, created_at, last_login_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?)',
		)
		.bind(account.id, account.google_sub, account.email, account.email_verified, account.name, now, now)
		.run();
	return { account, needsPassword: true };
}

export async function issueSignupTicket(db: D1Database, accountId: string, now: number): Promise<string> {
	const ticket = randomToken(TICKET_PREFIX);
	await db.prepare('DELETE FROM signup_tickets WHERE account_id = ? OR expires_at <= ?').bind(accountId, now).run();
	await db
		.prepare('INSERT INTO signup_tickets (token_hash, account_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
		.bind(await hashToken(ticket), accountId, now, now + SIGNUP_TICKET_TTL_SECONDS)
		.run();
	return ticket;
}

async function accountFromTicket(db: D1Database, ticket: string, now: number): Promise<AccountRow> {
	const row = await db
		.prepare(
			'SELECT a.* FROM signup_tickets t JOIN accounts a ON a.id = t.account_id WHERE t.token_hash = ? AND t.expires_at > ?',
		)
		.bind(await hashToken(ticket), now)
		.first<AccountRow>();
	if (!row) throw badRequest('This sign-up link has expired; sign in with Google again.');
	return row;
}

async function freeCountry(db: D1Database, countryId?: string): Promise<CountryRow> {
	const country = countryId
		? await db.prepare('SELECT * FROM countries WHERE id = ? AND selectable = 1').bind(countryId).first<CountryRow>()
		: await db
				.prepare("SELECT * FROM countries WHERE owner_id IS NULL AND selectable = 1 AND instr(id, '.') = 0 ORDER BY RANDOM() LIMIT 1")
				.first<CountryRow>();
	if (!country) throw countryId ? notFound('That country does not exist') : conflict('No free country is left on the map');
	if (country.owner_id) throw conflict('That country already has a commander');
	if (isRoomCountry(country.id)) throw notFound('That country belongs to a room');
	return country;
}

/** Give the account a player, reusing the existing one when it still stands. */
async function ensurePlayer(db: D1Database, account: AccountRow, name: string, now: number): Promise<{ player: PlayerRow; country: CountryRow }> {
	if (account.player_id) {
		const player = await db.prepare('SELECT * FROM players WHERE id = ?').bind(account.player_id).first<PlayerRow>();
		if (player) {
			const country = player.capital_country_id
				? await db.prepare('SELECT * FROM countries WHERE id = ?').bind(player.capital_country_id).first<CountryRow>()
				: null;
			if (country) return { player, country };
			throw conflict('Your country is gone; ask the world government to restore it');
		}
	}
	const country = await freeCountry(db);
	const created = await createPlayerForCountry(db, { name, countryId: country.id }, now);
	await db.prepare('UPDATE accounts SET player_id = ? WHERE id = ?').bind(created.player.id, account.id).run();
	return { player: created.player, country };
}

export async function startSession(db: D1Database, accountId: string, now: number): Promise<string> {
	const token = randomToken(SESSION_TOKEN_PREFIX);
	await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now).run();
	await db
		.prepare('INSERT INTO sessions (id, account_id, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
		.bind(crypto.randomUUID(), accountId, await hashToken(token), now, now + SESSION_TTL_SECONDS)
		.run();
	return token;
}

export async function endSession(db: D1Database, token: string): Promise<void> {
	await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hashToken(token)).run();
}

/** First visit: the Google account exists but has no password yet. */
export async function completeSignup(
	db: D1Database,
	input: { ticket: string; password: string; name: string; countryId?: string },
	now: number,
): Promise<SignedIn> {
	const problem = passwordProblem(input.password);
	if (problem) throw badRequest(problem);
	const account = await accountFromTicket(db, input.ticket, now);
	if (account.password_hash) throw conflict('This account already has a password; sign in instead');
	const country = await freeCountry(db, input.countryId);
	const passwordHash = await hashPassword(input.password);
	const claimed = await db
		.prepare('UPDATE accounts SET password_hash = ?, name = ?, last_login_at = ? WHERE id = ? AND password_hash IS NULL')
		.bind(passwordHash, input.name, now, account.id)
		.run();
	if (!claimed.meta.changes) throw conflict('This account already has a password; sign in instead');
	const created = await createPlayerForCountry(db, { name: input.name, countryId: country.id }, now);
	await db.prepare('UPDATE accounts SET player_id = ? WHERE id = ?').bind(created.player.id, account.id).run();
	await db.prepare('DELETE FROM signup_tickets WHERE account_id = ?').bind(account.id).run();
	const sessionToken = await startSession(db, account.id, now);
	return {
		account: { ...account, password_hash: passwordHash, name: input.name, player_id: created.player.id },
		player: created.player,
		country: created.country,
		sessionToken,
	};
}

/** A password account made on this site, with no Google in the way. */
export async function signUpWithPassword(
	db: D1Database,
	input: { email: string; password: string; name: string; countryId?: string },
	now: number,
): Promise<SignedIn> {
	const problem = passwordProblem(input.password);
	if (problem) throw badRequest(problem);
	const email = input.email.trim().toLowerCase();
	const existing = await db.prepare('SELECT id FROM accounts WHERE email = ?').bind(email).first<{ id: string }>();
	if (existing) throw conflict('An account with that email already exists; sign in instead');
	const country = await freeCountry(db, input.countryId);
	const passwordHash = await hashPassword(input.password);
	const accountId = crypto.randomUUID();
	await db
		.prepare(
			`INSERT INTO accounts (id, google_sub, email, email_verified, name, password_hash, created_at, last_login_at)
			 VALUES (?, ?, ?, 1, ?, ?, ?, ?)`,
		)
		.bind(accountId, 'password:' + accountId, email, input.name, passwordHash, now, now)
		.run();
	const created = await createPlayerForCountry(db, { name: input.name, countryId: country.id }, now);
	await db.prepare('UPDATE accounts SET player_id = ? WHERE id = ?').bind(created.player.id, accountId).run();
	const account = await db.prepare('SELECT * FROM accounts WHERE id = ?').bind(accountId).first<AccountRow>();
	if (!account) throw conflict('Could not create the account, try again');
	const sessionToken = await startSession(db, account.id, now);
	return { account, player: created.player, country: created.country, sessionToken };
}

export async function signInWithPassword(
	db: D1Database,
	input: { email: string; password: string },
	now: number,
): Promise<SignedIn> {
	const email = input.email.trim().toLowerCase();
	const account = await db.prepare('SELECT * FROM accounts WHERE email = ?').bind(email).first<AccountRow>();
	if (!account?.password_hash) throw unauthorized('Email or password is wrong');
	const ok = await verifyPassword(account.password_hash, input.password);
	if (!ok) throw unauthorized('Email or password is wrong');
	const { player, country } = await ensurePlayer(db, account, account.name, now);
	await db.prepare('UPDATE accounts SET last_login_at = ? WHERE id = ?').bind(now, account.id).run();
	const sessionToken = await startSession(db, account.id, now);
	return { account, player, country, sessionToken };
}

/** Returning Google user with a password: straight in. */
export async function signInWithGoogleAccount(db: D1Database, account: AccountRow, now: number): Promise<SignedIn> {
	const { player, country } = await ensurePlayer(db, account, account.name, now);
	const sessionToken = await startSession(db, account.id, now);
	return { account, player, country, sessionToken };
}

export function sessionCookie(token: string, secure: boolean): string {
	const parts = [`${SESSION_COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${SESSION_TTL_SECONDS}`];
	if (secure) parts.push('Secure');
	return parts.join('; ');
}

export function clearSessionCookie(secure: boolean): string {
	const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
	if (secure) parts.push('Secure');
	return parts.join('; ');
}

export function oauthStateCookie(state: string, secure: boolean): string {
	const parts = [`${OAUTH_STATE_COOKIE}=${state}`, 'Path=/api/auth', 'HttpOnly', 'SameSite=Lax', `Max-Age=${OAUTH_STATE_TTL_SECONDS}`];
	if (secure) parts.push('Secure');
	return parts.join('; ');
}

export function clearOAuthStateCookie(secure: boolean): string {
	const parts = [`${OAUTH_STATE_COOKIE}=`, 'Path=/api/auth', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
	if (secure) parts.push('Secure');
	return parts.join('; ');
}
