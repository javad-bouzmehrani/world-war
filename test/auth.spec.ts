import { env } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { googleConfig } from '../src/services/accounts';
import { api, join, pendingGoogleAccount, raw, useFreshDatabase } from './helpers';

const CLIENT_ID = 'test-client-id.apps.googleusercontent.com';

useFreshDatabase();

function base64Url(value: string): string {
	return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** An id_token shaped the way Google's token endpoint answers. */
function idToken(claims: Record<string, unknown>): string {
	const now = Math.floor(Date.now() / 1000);
	const payload = {
		iss: 'https://accounts.google.com',
		aud: CLIENT_ID,
		iat: now,
		exp: now + 600,
		email_verified: true,
		...claims,
	};
	return `${base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${base64Url(JSON.stringify(payload))}.signature`;
}

/**
 * The worker and the tests share one isolate, so replacing globalThis.fetch
 * stands in for Google: every code exchange gets the id_token we hand it.
 */
const realFetch = globalThis.fetch.bind(globalThis);
let googleExchanges = 0;
let googleReply: string | null = null;

/** Stands in for Google's token endpoint; installed by mockGoogle per test. */
function patchedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
	const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
	if (url.startsWith('https://oauth2.googleapis.com/token')) {
		googleExchanges += 1;
		if (!googleReply) return Promise.reject(new Error('Google was not mocked for this test'));
		return Promise.resolve(
			new Response(googleReply, { status: 200, headers: { 'Content-Type': 'application/json' } }),
		);
	}
	return realFetch(input as RequestInfo, init);
}

function mockGoogle(claims: Record<string, unknown>): void {
	googleReply = JSON.stringify({ id_token: idToken(claims), token_type: 'Bearer', expires_in: 3600 });
	globalThis.fetch = patchedFetch as typeof fetch;
}

function cookieValue(response: Response, name: string): string | null {
	const header = response.headers.get('set-cookie') ?? '';
	const match = new RegExp(`${name}=([^;,]*)`).exec(header);
	return match ? match[1]! : null;
}

function stateOf(response: Response): string {
	const location = response.headers.get('Location') ?? '';
	return new URL(location).searchParams.get('state') ?? '';
}

async function startGoogle(): Promise<{ state: string; cookie: string }> {
	const response = await raw('/api/auth/google/start');
	expect(response.status).toBe(302);
	const cookie = cookieValue(response, 'ww_oauth');
	expect(cookie).toBeTruthy();
	return { state: stateOf(response), cookie: cookie! };
}

async function googleCallback(state: string, cookie: string, code = 'auth-code'): Promise<Response> {
	return raw(`/api/auth/google/callback?code=${code}&state=${encodeURIComponent(state)}`, {
		headers: { Cookie: `ww_oauth=${cookie}` },
	});
}

afterEach(() => {
	globalThis.fetch = realFetch;
	googleReply = null;
	googleExchanges = 0;
});

describe('Google sign-in', () => {
	it('sends the browser to Google with a one-time state and a state cookie', async () => {
		const response = await raw('/api/auth/google/start');
		expect(response.status).toBe(302);

		const location = new URL(response.headers.get('Location')!);
		expect(location.origin).toBe('https://accounts.google.com');
		expect(location.searchParams.get('client_id')).toBe(CLIENT_ID);
		expect(location.searchParams.get('redirect_uri')).toBe('https://world-war.test/api/auth/google/callback');
		expect(location.searchParams.get('scope')).toBe('openid email profile');
		expect(location.searchParams.get('prompt')).toBe('select_account');
		expect(location.searchParams.get('state')).toMatch(/^[0-9a-f]{48}$/);
		expect(cookieValue(response, 'ww_oauth')).toBe(location.searchParams.get('state'));
	});

	it('refuses a callback whose state does not match the cookie', async () => {
		const { cookie } = await startGoogle();
		const response = await googleCallback('f'.repeat(48), cookie);

		expect(response.status).toBe(302);
		expect(response.headers.get('Location')).toBe('/?auth_error=state');
	});

	it('refuses a state that was already used, even with the right cookie', async () => {
		const { state, cookie } = await startGoogle();
		mockGoogle({ sub: 'google-replay', email: 'replay@test.local', name: 'Replay' });

		const first = await googleCallback(state, cookie);
		expect(first.status).toBe(302);
		const replay = await googleCallback(state, cookie);
		expect(replay.headers.get('Location')).toBe('/?auth_error=state');
	});

	it('asks a brand-new account to pick a password', async () => {
		const { state, cookie } = await startGoogle();
		mockGoogle({ sub: 'google-new', email: 'new@test.local', name: 'New Commander' });

		const response = await googleCallback(state, cookie);
		expect(response.status).toBe(302);
		const location = response.headers.get('Location')!;
		expect(location.startsWith('/?setup=st_')).toBe(true);

		const account = await env.DB.prepare('SELECT * FROM accounts WHERE google_sub = ?')
			.bind('google-new')
			.first<{ email: string; password_hash: string | null; player_id: string | null }>();
		expect(account?.email).toBe('new@test.local');
		expect(account?.password_hash).toBeNull();
		expect(account?.player_id).toBeNull();
		expect(cookieValue(response, 'ww_session')).toBeNull();
	});

	it('reports a cancelled consent screen back to the gate', async () => {
		const response = await raw('/api/auth/google/callback?error=access_denied');
		expect(response.status).toBe(302);
		expect(response.headers.get('Location')).toBe('/?auth_error=cancelled');
	});
});

describe('finishing sign-up with a password', () => {
	async function newTicket(): Promise<string> {
		const { state, cookie } = await startGoogle();
		mockGoogle({ sub: 'google-signup', email: 'signup@test.local', name: 'Sign Up' });
		const response = await googleCallback(state, cookie);
		return new URL(response.headers.get('Location')!, 'https://world-war.test').searchParams.get('setup')!;
	}

	it('creates the player, signs the browser in and spends the ticket once', async () => {
		const ticket = await newTicket();
		const response = await raw('/api/auth/complete', {
			method: 'POST',
			body: { ticket, password: 'world-war-1', name: 'Alireza' },
		});
		expect(response.status).toBe(201);

		const body = await response.json<any>();
		expect(body.player.name).toBe('Alireza');
		expect(body.account.email).toBe('signup@test.local');
		expect(body.token).toMatch(/^ws_[0-9a-f]{48}$/);
		expect(cookieValue(response, 'ww_session')).toBe(body.token);

		// The player owns exactly one country, picked for them from the free ones.
		const me = await api('/api/me', { token: body.token });
		expect(me.status).toBe(200);
		expect(me.body.countries).toHaveLength(1);
		const owner = await env.DB.prepare('SELECT owner_id FROM countries WHERE id = ?')
			.bind(me.body.countries[0].id)
			.first<{ owner_id: string }>();
		expect(owner?.owner_id).toBe(body.player.id);

		const replay = await api('/api/auth/complete', {
			method: 'POST',
			body: { ticket, password: 'another-pass-1', name: 'Someone' },
		});
		expect(replay.status).toBe(400);
	});

	it('signs in even when the country sheet cannot be read', async () => {
		const ticket = await newTicket();
		const created = await api('/api/auth/complete', {
			method: 'POST',
			body: { ticket, password: 'world-war-1', name: 'Sheet' },
		});
		expect(created.status).toBe(201);

		// A profile table that is behind the deploy is decoration: the commander
		// still has a country, so signing in must not answer 500 over it.
		await env.DB.prepare('ALTER TABLE country_profiles RENAME TO country_profiles_hidden').run();
		try {
			const again = await api('/api/auth/password', {
				method: 'POST',
				body: { email: 'signup@test.local', password: 'world-war-1' },
			});
			expect(again.status).toBe(200);
			expect(again.body.country.id).toBeTruthy();
			expect(again.body.country.name).toBeTruthy();
			expect(again.body.player.name).toBe('Sheet');
		} finally {
			await env.DB.prepare('ALTER TABLE country_profiles_hidden RENAME TO country_profiles').run();
		}
	});

	it('names the sign-in step that a broken player row breaks', async () => {
		const ticket = await newTicket();
		const created = await api('/api/auth/complete', {
			method: 'POST',
			body: { ticket, password: 'world-war-1', name: 'Health' },
		});
		expect(created.status).toBe(201);
		const playerId = created.body.player.id as string;

		const saved = await env.DB.prepare('SELECT capital_country_id FROM players WHERE id = ?')
			.bind(playerId)
			.first<{ capital_country_id: string }>();
		await env.DB.prepare('UPDATE players SET capital_country_id = NULL WHERE id = ?').bind(playerId).run();
		try {
			const health = await api('/api/health');
			expect(health.status).toBe(200);
			expect(health.body.status).toBe('degraded');
			expect(health.body.signIn.broken).toContain('country');
		} finally {
			await env.DB.prepare('UPDATE players SET capital_country_id = ? WHERE id = ?')
				.bind(saved!.capital_country_id, playerId)
				.run();
		}
	});

	it('signs the same Google account straight in the second time', async () => {
		const { state, cookie } = await startGoogle();
		mockGoogle({ sub: 'google-back', email: 'back@test.local', name: 'Back' });
		const first = await googleCallback(state, cookie);
		const ticket = new URL(first.headers.get('Location')!, 'https://world-war.test').searchParams.get('setup')!;
		await api('/api/auth/complete', { method: 'POST', body: { ticket, password: 'world-war-1', name: 'Back' } });

		const again = await startGoogle();
		mockGoogle({ sub: 'google-back', email: 'back@test.local', name: 'Back' });
		const second = await googleCallback(again.state, again.cookie);
		expect(second.status).toBe(302);
		expect(second.headers.get('Location')).toBe('/');
		const session = cookieValue(second, 'ww_session');
		expect(session).toBeTruthy();

		const who = await raw('/api/auth/session', { headers: { Cookie: `ww_session=${session}` } });
		expect(who.status).toBe(200);
		const body = await who.json<any>();
		expect(body.account.email).toBe('back@test.local');
		expect(body.account.hasPassword).toBe(true);
		expect(body.player.name).toBe('Back');
	});
});

describe('password sign-in', () => {
	it('signs in with the password chosen at sign-up and refuses a wrong one', async () => {
		const pending = await pendingGoogleAccount('Sara', 'sara@test.local');
		const created = await api('/api/auth/complete', {
			method: 'POST',
			body: { ticket: pending.ticket, password: 'world-war-1', name: 'Sara', countryId: 'iran' },
		});
		expect(created.status).toBe(201);

		const wrong = await raw('/api/auth/password', {
			method: 'POST',
			body: { email: 'sara@test.local', password: 'not-the-password-1' },
		});
		expect(wrong.status).toBe(401);
		expect((await wrong.json<any>()).error.code).toBe('unauthorized');

		const ok = await raw('/api/auth/password', {
			method: 'POST',
			body: { email: 'SARA@test.local', password: 'world-war-1' },
		});
		expect(ok.status).toBe(200);
		const session = cookieValue(ok, 'ww_session');
		expect(session).toBeTruthy();

		const me = await raw('/api/me', { headers: { Cookie: `ww_session=${session}` } });
		expect(me.status).toBe(200);
		expect((await me.json<any>()).countries[0].id).toBe('iran');
	});

	it('refuses an unknown email with the same 401 as a wrong password', async () => {
		const response = await api('/api/auth/password', {
			method: 'POST',
			body: { email: 'nobody@test.local', password: 'world-war-1' },
		});
		expect(response.status).toBe(401);
	});

	it('signs out and drops the session', async () => {
		const pending = await pendingGoogleAccount('Reza', 'reza@test.local');
		await api('/api/auth/complete', {
			method: 'POST',
			body: { ticket: pending.ticket, password: 'world-war-1', name: 'Reza', countryId: 'japan' },
		});
		const login = await raw('/api/auth/password', {
			method: 'POST',
			body: { email: 'reza@test.local', password: 'world-war-1' },
		});
		const session = cookieValue(login, 'ww_session')!;

		const out = await raw('/api/auth/logout', { method: 'POST', headers: { Cookie: `ww_session=${session}` } });
		expect(out.status).toBe(200);
		expect(cookieValue(out, 'ww_session')).toBe('');

		const after = await raw('/api/auth/session', { headers: { Cookie: `ww_session=${session}` } });
		expect(after.status).toBe(401);
	});

	it('keeps the session token working as a bearer token', async () => {
		const player = await join('Bearer', 'brazil');
		const session = await raw('/api/auth/session', { headers: { Authorization: `Bearer ${player.token}` } });
		expect(session.status).toBe(200);
		const me = await api('/api/me', { token: player.token });
		expect(me.status).toBe(200);
	});
});

describe('Google configuration', () => {
	it('stays closed when the worker has no client id or secret', () => {
		expect(() => googleConfig({} as Env, new URL('https://world-war.test/api/auth/google/start'))).toThrowError(
			/Google sign-in is not configured/,
		);
	});

	it('derives the registered callback URL from the request origin', () => {
		const env = { GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' } as unknown as Env;
		expect(googleConfig(env, new URL('https://world-war.world-war.workers.dev/api/auth/google/start'))).toEqual({
			clientId: 'id',
			clientSecret: 'secret',
			redirectUri: 'https://world-war.world-war.workers.dev/api/auth/google/callback',
		});
	});
});
