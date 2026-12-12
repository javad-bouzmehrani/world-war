/**
 * Sign-in routes: Google OAuth, the password the user picks on first visit, the
 * password form, session lookup and sign-out. Browsers get an HttpOnly session
 * cookie; API clients may use the returned token as `Authorization: Bearer`.
 */

import { hashToken, readCookie, sessionTokenFrom } from '../auth';
import { ApiError, badRequest } from '../http/errors';
import { json } from '../http/responses';
import type { RequestContext, Router } from '../http/router';
import { optionalStringField, requireObject, stringField } from '../http/validate';
import { bareSummary, getCountrySummary } from '../services/countries';
import {
	OAUTH_STATE_COOKIE,
	accountFromGoogle,
	clearOAuthStateCookie,
	clearSessionCookie,
	completeSignup,
	consumeOAuthState,
	endSession,
	exchangeGoogleCode,
	findAccount,
	googleAuthorizeUrl,
	googleConfig,
	issueOAuthState,
	issueSignupTicket,
	oauthStateCookie,
	sessionCookie,
	signInWithGoogleAccount,
	signInWithPassword,
	signUpWithPassword,
	startSession,
	type SignedIn,
} from '../services/accounts';

const NAME_PATTERN = /^[\p{L}\p{N} ._-]{2,24}$/u;

function nowSeconds(): number {
	return Math.floor(Date.now() / 1000);
}

function redirect(location: string, cookies: string[] = []): Response {
	const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' });
	for (const cookie of cookies) headers.append('Set-Cookie', cookie);
	return new Response(null, { status: 302, headers });
}

function isSecure(c: RequestContext): boolean {
	return c.url.protocol === 'https:';
}

async function signedInBody(db: D1Database, result: SignedIn): Promise<Record<string, unknown>> {
	// The country sheet is decoration. A profile or population row that cannot be
	// read must not turn a sign-in that already worked into a 500: the commander
	// keeps the country, and the numbers come back the next time it loads.
	let country;
	try {
		country = await getCountrySummary(db, result.country.id);
	} catch (error) {
		console.error('Country summary failed', result.country.id, error);
		country = bareSummary(result.country);
	}
	return {
		token: result.sessionToken,
		account: { email: result.account.email, name: result.account.name },
		player: { id: result.player.id, name: result.player.name, countryId: result.country.id },
		country,
	};
}

export function registerAuthRoutes(router: Router): void {
	router.get('/api/auth/google/start', async (c) => {
		const { clientId, redirectUri } = googleConfig(c.env, c.url);
		const state = await issueOAuthState(c.env.DB, nowSeconds());
		const secure = isSecure(c);
		return redirect(googleAuthorizeUrl({ clientId, redirectUri, state }), [oauthStateCookie(state, secure)]);
	});

	router.get('/api/auth/google/callback', async (c) => {
		const secure = isSecure(c);
		const params = c.url.searchParams;
		const state = params.get('state') ?? '';
		const code = params.get('code') ?? '';
		const googleError = params.get('error');
		const clearState = clearOAuthStateCookie(secure);

		if (googleError) return redirect('/?auth_error=cancelled', [clearState]);

		const cookieState = readCookie(c.request, OAUTH_STATE_COOKIE);
		if (!state || !cookieState || state !== cookieState) {
			return redirect('/?auth_error=state', [clearState]);
		}

		const now = nowSeconds();
		try {
			await consumeOAuthState(c.env.DB, state, now);
		} catch (error) {
			return redirect('/?auth_error=state', [clearState]);
		}

		try {
			const config = googleConfig(c.env, c.url);
			if (!code) throw badRequest('Google did not send a code');
			const profile = await exchangeGoogleCode({ ...config, code, now });
			if (!profile.emailVerified) throw new ApiError(403, 'email_unverified', 'That Google account has no verified email');

			const { account, needsPassword } = await accountFromGoogle(c.env.DB, profile, now);
			if (needsPassword) {
				const ticket = await issueSignupTicket(c.env.DB, account.id, now);
				return redirect('/?setup=' + encodeURIComponent(ticket), [clearState]);
			}

			const result = await signInWithGoogleAccount(c.env.DB, account, now);
			return redirect('/', [clearState, sessionCookie(result.sessionToken, secure)]);
		} catch (error) {
			const reason = error instanceof ApiError && error.status === 409 ? 'conflict' : 'google';
			return redirect('/?auth_error=' + reason, [clearState]);
		}
	});

	router.post('/api/auth/complete', async (c) => {
		const body = requireObject(c.body);
		const ticket = stringField(body, 'ticket', { min: 8, max: 128 });
		const password = stringField(body, 'password', { min: 1, max: 128, trim: false });
		const name = stringField(body, 'name', { min: 2, max: 24, pattern: NAME_PATTERN });
		const countryId = optionalStringField(body, 'countryId', { min: 2, max: 64 }) ?? undefined;
		const now = nowSeconds();

		const result = await completeSignup(c.env.DB, { ticket, password, name, countryId }, now);
		return json(await signedInBody(c.env.DB, result), {
			status: 201,
			headers: { 'Set-Cookie': sessionCookie(result.sessionToken, isSecure(c)) },
		});
	});

	router.post('/api/auth/signup', async (c) => {
		const body = requireObject(c.body);
		const email = stringField(body, 'email', { min: 3, max: 160 });
		const password = stringField(body, 'password', { min: 1, max: 128, trim: false });
		const name = stringField(body, 'name', { min: 2, max: 24, pattern: NAME_PATTERN });
		const countryId = optionalStringField(body, 'countryId', { min: 2, max: 64 }) ?? undefined;
		const now = nowSeconds();

		const result = await signUpWithPassword(c.env.DB, { email, password, name, countryId }, now);
		return json(await signedInBody(c.env.DB, result), {
			status: 201,
			headers: { 'Set-Cookie': sessionCookie(result.sessionToken, isSecure(c)) },
		});
	});

	router.post('/api/auth/password', async (c) => {
		const body = requireObject(c.body);
		const email = stringField(body, 'email', { min: 3, max: 160 });
		const password = stringField(body, 'password', { min: 1, max: 128, trim: false });
		const now = nowSeconds();

		const result = await signInWithPassword(c.env.DB, { email, password }, now);
		return json(await signedInBody(c.env.DB, result), {
			headers: { 'Set-Cookie': sessionCookie(result.sessionToken, isSecure(c)) },
		});
	});

	router.get('/api/auth/session', async (c) => {
		const token = sessionTokenFrom(c.request);
		if (!token) throw new ApiError(401, 'unauthorized', 'Not signed in');
		const now = nowSeconds();
		const row = await c.env.DB.prepare(
			`SELECT a.id AS account_id, a.email, a.name AS account_name, p.id AS player_id, p.name AS player_name, p.capital_country_id
			 FROM sessions s
			 JOIN accounts a ON a.id = s.account_id
			 JOIN players p ON p.id = a.player_id
			 WHERE s.token_hash = ? AND s.expires_at > ?`,
		)
			.bind(await hashToken(token), now)
			.first<{
				account_id: string;
				email: string;
				account_name: string;
				player_id: string;
				player_name: string;
				capital_country_id: string | null;
			}>();
		if (!row) throw new ApiError(401, 'unauthorized', 'Session expired');
		const account = await findAccount(c.env.DB, row.account_id);
		return json({
			account: { email: row.email, name: row.account_name, hasPassword: Boolean(account?.password_hash) },
			player: { id: row.player_id, name: row.player_name, countryId: row.capital_country_id },
		});
	});

	router.post('/api/auth/logout', async (c) => {
		const token = sessionTokenFrom(c.request);
		if (token) await endSession(c.env.DB, token);
		return json({ ok: true }, { headers: { 'Set-Cookie': clearSessionCookie(isSecure(c)) } });
	});
}
