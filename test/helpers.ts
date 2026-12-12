import { env, SELF } from 'cloudflare:test';
import { beforeEach, expect } from 'vitest';
import { hashToken } from '../src/auth';
import initSql from '../migrations/0001_init.sql';
import seedSql from '../migrations/0002_seed_countries.sql';
import profilesSql from '../migrations/0003_country_profiles.sql';
import economySql from '../migrations/0004_economy.sql';
import newsSql from '../migrations/0005_news.sql';
import peopleSql from '../migrations/0006_people.sql';
import diplomacySql from '../migrations/0007_diplomacy.sql';
import warSql from '../migrations/0008_war.sql';
import eventsSql from '../migrations/0009_events.sql';
import empireSql from '../migrations/0010_empire.sql';
import logisticsSql from '../migrations/0011_logistics.sql';
import exchangeSql from '../migrations/0012_exchange.sql';
import orderModesSql from '../migrations/0013_order_modes.sql';
import missilesSql from '../migrations/0014_missiles.sql';
import sitesSql from '../migrations/0015_sites.sql';
import silosSql from '../migrations/0016_silos.sql';
import groundSql from '../migrations/0017_ground.sql';
import layoutSql from '../migrations/0018_site_layout.sql';
import factoriesSql from '../migrations/0019_factories.sql';
import extractSql from '../migrations/0020_extract_clock.sql';
import allianceSql from '../migrations/0021_alliance.sql';
import radarSql from '../migrations/0022_radar.sql';
import declarationsSql from '../migrations/0024_war_declarations.sql';
import accountsSql from '../migrations/0025_accounts.sql';
import roomsSql from '../migrations/0026_rooms.sql';
import blackmailSql from '../migrations/0027_blackmail.sql';
import roomIndexesSql from '../migrations/0028_room_indexes.sql';
import utilitiesSql from '../migrations/0030_utilities.sql';
import selectCountriesSql from '../migrations/0031_select_countries.sql';

export const ADMIN_TOKEN = 'test-admin-token';

const TABLES = [
	'room_messages',
	'room_members',
	'rooms',
	'ground_units',
	'radars',
	'missile_strikes',
	'satellites',
	'missile_silos',
	'shipments',
	'commodity_trades',
	'commodity_orders',
	'idempotency_keys',
	'event_responses',
	'event_memory',
	'world_events',
	'event_state',
	'cyber_operations',
	'tribute_obligations',
	'blackmail_demands',
	'bloc_members',
	'blocs',
	'research',
	'production_lines',
	'trade_deals',
	'commodity_holdings',
	'commodity_state',
	'laws',
	'country_parties',
	'country_geo',
	'utility_grid',
	'battles',
	'invasions',
	'war_crimes',
	'country_assets',
	'country_provinces',
	'loans',
	'inventory',
	'country_profiles',
	'market_prices',
	'economy_state',
	'news_state',
	'news_events',
	'country_people',
	'diplomacy_relations',
	'diplomacy_treaties',
	'diplomacy_sanctions',
	'diplomacy_resolutions',
	'diplomacy_votes',
	'espionage_networks',
	'sessions',
	'signup_tickets',
	'oauth_states',
	'accounts',
	'countries',
	'players',
];

/**
 * D1 `exec` runs one statement per line, so multi-line DDL never works there.
 * Split the migration files ourselves and prepare each statement.
 */
function splitStatements(sql: string): string[] {
	return sql
		.split('\n')
		.filter((line) => !line.trim().startsWith('--'))
		.join('\n')
		.split(';')
		.map((statement) => statement.trim())
		.filter((statement) => statement.length > 0);
}

export async function resetDatabase(): Promise<void> {
	for (const table of TABLES) await env.DB.exec(`DROP TABLE IF EXISTS ${table}`);
	for (const statement of splitStatements(initSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(seedSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(profilesSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(economySql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(newsSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(peopleSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(diplomacySql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(warSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(eventsSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(empireSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(logisticsSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(exchangeSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(orderModesSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(missilesSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(sitesSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(silosSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(groundSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(layoutSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(factoriesSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(extractSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(allianceSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(radarSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(declarationsSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(accountsSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(roomsSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(blackmailSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(roomIndexesSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(utilitiesSql)) await env.DB.prepare(statement).run();
	for (const statement of splitStatements(selectCountriesSql)) await env.DB.prepare(statement).run();
}

/** Stops the daily income clock, so a test's money figures stay exact. */
export async function freezeIncome(...ids: string[]): Promise<void> {
	const future = Math.floor(Date.now() / 1000) + 86_400;
	for (const id of ids) {
		await env.DB.prepare('UPDATE players SET last_income_at = ? WHERE id = ?').bind(future, id).run();
	}
}

/** Puts goods straight into a player's warehouse, for tests that need stock. */
export async function stock(playerId: string, commodityId: string, quantity: number): Promise<void> {
	await env.DB.prepare(
		`INSERT INTO commodity_holdings (player_id, commodity_id, quantity, avg_price) VALUES (?, ?, ?, 0)
		 ON CONFLICT (player_id, commodity_id) DO UPDATE SET quantity = quantity + excluded.quantity`,
	)
		.bind(playerId, commodityId, quantity)
		.run();
}

export interface ApiOptions {
	method?: string;
	body?: unknown;
	token?: string;
	idempotencyKey?: string;
}

export interface ApiResponse {
	status: number;
	body: any;
}

export async function api(path: string, options: ApiOptions = {}): Promise<ApiResponse> {
	const headers = new Headers();
	if (options.body !== undefined) headers.set('Content-Type', 'application/json');
	if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
	if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey);

	const response = await SELF.fetch(`https://world-war.test${path}`, {
		method: options.method ?? 'GET',
		headers,
		body: options.body === undefined ? undefined : JSON.stringify(options.body),
	});

	const text = await response.text();
	return { status: response.status, body: text ? JSON.parse(text) : null };
}

/** Same as {@link api} but keeps the raw response, for cookies and redirects. */
export async function raw(path: string, options: ApiOptions & { headers?: Record<string, string> } = {}): Promise<Response> {
	const headers = new Headers(options.headers ?? {});
	if (options.body !== undefined) headers.set('Content-Type', 'application/json');
	if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
	return SELF.fetch(`https://world-war.test${path}`, {
		method: options.method ?? 'GET',
		headers,
		body: options.body === undefined ? undefined : JSON.stringify(options.body),
		redirect: 'manual',
	});
}

export function admin(path: string, options: ApiOptions = {}): Promise<ApiResponse> {
	return api(path, { ...options, token: ADMIN_TOKEN });
}

let accountCounter = 0;

export interface PendingAccount {
	accountId: string;
	email: string;
	ticket: string;
}

/**
 * The state a first-time Google visitor is in: an account row without a
 * password plus the one-time ticket the callback would have handed them.
 */
export async function pendingGoogleAccount(name: string, email?: string): Promise<PendingAccount> {
	accountCounter += 1;
	const now = Math.floor(Date.now() / 1000);
	const accountId = crypto.randomUUID();
	const address = email ?? `commander${accountCounter}.${accountId.slice(0, 8)}@test.local`;
	await env.DB.prepare(
		'INSERT INTO accounts (id, google_sub, email, email_verified, name, created_at, last_login_at) VALUES (?, ?, ?, 1, ?, ?, ?)',
	)
		.bind(accountId, `google-${accountId}`, address, name, now, now)
		.run();
	const ticket = `st_${crypto.randomUUID().replace(/-/g, '')}`;
	await env.DB.prepare('INSERT INTO signup_tickets (token_hash, account_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
		.bind(await hashToken(ticket), accountId, now, now + 1800)
		.run();
	return { accountId, email: address, ticket };
}

export interface JoinedPlayer {
	token: string;
	id: string;
	countryId: string;
}

/** Signs a test commander up through the real sign-up endpoint. */
export async function join(name: string, countryId: string): Promise<JoinedPlayer> {
	const pending = await pendingGoogleAccount(name);
	const response = await api('/api/auth/complete', {
		method: 'POST',
		body: { ticket: pending.ticket, password: 'world-war-1', name, countryId },
	});
	expect(response.status).toBe(201);
	return { token: response.body.token, id: response.body.player.id, countryId };
}

export async function buy(token: string, itemId: string, quantity = 1): Promise<ApiResponse> {
	return api('/api/shop/buy', { method: 'POST', body: { itemId, quantity }, token });
}

/**
 * Missiles fly, so a test that wants the impact shortens the flight to nothing
 * and asks the war desk for the report: reading the war resolves due strikes.
 */
export async function landStrikes(token: string): Promise<ApiResponse> {
	await env.DB.prepare('UPDATE missile_strikes SET arrive_at = 0 WHERE resolved_at IS NULL').run();
	return api('/api/attacks', { token });
}

export function useFreshDatabase(): void {
	beforeEach(async () => {
		await resetDatabase();
	});
}
