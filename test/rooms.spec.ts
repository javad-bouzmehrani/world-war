import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { ROOM_MIN_PLAYERS } from '../src/services/rooms';
import { api, pendingGoogleAccount, raw, useFreshDatabase } from './helpers';

useFreshDatabase();

interface Signer {
	accountId: string;
	cookie: string;
}

/** Signs an account up through the real endpoint and keeps its session cookie. */
async function signUp(name: string): Promise<Signer> {
	const pending = await pendingGoogleAccount(name);
	const response = await raw('/api/auth/complete', {
		method: 'POST',
		body: { ticket: pending.ticket, password: 'world-war-1', name },
	});
	expect(response.status).toBe(201);
	const cookie = response.headers.get('set-cookie') ?? '';
	const match = /ww_session=([^;]+)/.exec(cookie);
	expect(match).not.toBeNull();
	return { accountId: pending.accountId, cookie: `ww_session=${match![1]}` };
}

interface RoomCall {
	status: number;
	body: any;
}

/** A call made the way the browser makes it: with the session cookie. */
async function call(signer: Signer | null, path: string, options: { method?: string; body?: unknown } = {}): Promise<RoomCall> {
	const response = await raw(path, {
		method: options.method ?? 'GET',
		body: options.body,
		headers: signer ? { cookie: signer.cookie } : {},
	});
	const text = await response.text();
	return { status: response.status, body: text ? JSON.parse(text) : null };
}

async function createRoom(signer: Signer, body: Record<string, unknown> = {}): Promise<RoomCall> {
	return call(signer, '/api/rooms', {
		method: 'POST',
		body: { name: 'اتاق آزمون', visibility: 'public', countryMode: 'random', capacity: 40, ...body },
	});
}

async function fiveSigners(): Promise<Signer[]> {
	const signers: Signer[] = [];
	for (let index = 0; index < ROOM_MIN_PLAYERS; index++) signers.push(await signUp(`فرمانده ${index + 1}`));
	return signers;
}

async function countriesInRoom(code: string): Promise<number> {
	const row = await env.DB.prepare("SELECT COUNT(*) AS total FROM countries WHERE substr(id, 1, 5) = ? AND instr(id, '.') = 6")
		.bind(code)
		.first<{ total: number }>();
	return row?.total ?? 0;
}

describe('rooms', () => {
	it('gives every new room a five-digit code and a copy of the map', async () => {
		const owner = await signUp('صاحب روم');
		const response = await createRoom(owner, { name: 'جنگ شنبه‌ها' });

		expect(response.status).toBe(201);
		expect(response.body.code).toMatch(/^[1-9][0-9]{4}$/);
		expect(response.body.room.room.me.role).toBe('owner');

		const free = await env.DB.prepare("SELECT COUNT(*) AS total FROM countries WHERE instr(id, '.') = 0").first<{ total: number }>();
		expect(await countriesInRoom(response.body.code)).toBe(free?.total);
		expect(free?.total).toBeGreaterThan(ROOM_MIN_PLAYERS);

		const base = await env.DB.prepare("SELECT COUNT(*) AS total FROM country_assets WHERE country_id = 'brazil'").first<{ total: number }>();
		const room = await env.DB.prepare('SELECT COUNT(*) AS total FROM country_assets WHERE country_id = ?')
			.bind(`${response.body.code}.brazil`)
			.first<{ total: number }>();
		expect(base?.total).toBeGreaterThan(10);
		expect(room?.total).toBe(base?.total);
	});

	it('fills a room country whose sites were never copied', async () => {
		const owner = await signUp('صاحب روم');
		const code = (await createRoom(owner)).body.code;
		await env.DB.prepare('DELETE FROM country_assets WHERE country_id = ?').bind(`${code}.brazil`).run();

		const sites = await call(owner, `/api/countries/${code}.brazil/sites`);
		expect(sites.status).toBe(200);
		expect(sites.body.sites.length).toBeGreaterThan(10);

		const after = await env.DB.prepare('SELECT COUNT(*) AS total FROM country_assets WHERE country_id = ?')
			.bind(`${code}.brazil`)
			.first<{ total: number }>();
		expect(after?.total).toBeGreaterThan(10);
	});

	it('lists public rooms and keeps private ones behind their code', async () => {
		const publicOwner = await signUp('صاحب روم');
		const open = await createRoom(publicOwner, { name: 'روم باز', visibility: 'public' });
		expect(open.status).toBe(201);

		const secretOwner = await signUp('صاحب روم دوم');
		const closed = await createRoom(secretOwner, { name: 'روم رمزی', visibility: 'private', password: 'secret-1' });

		const visitor = await signUp('مهمان');
		const list = await call(visitor, '/api/rooms');
		expect(list.status).toBe(200);
		expect(list.body.screen).toBe('rooms');
		const names = list.body.rooms.map((room: { name: string }) => room.name);
		expect(names).toContain('روم باز');
		expect(names).not.toContain('روم رمزی');

		const peek = await call(visitor, `/api/rooms/${closed.body.code}/peek`);
		expect(peek.status).toBe(200);
		expect(peek.body.needsPassword).toBe(true);

		const wrong = await call(visitor, `/api/rooms/${closed.body.code}/join`, { method: 'POST', body: { password: 'nope' } });
		expect(wrong.status).toBe(403);

		const right = await call(visitor, `/api/rooms/${closed.body.code}/join`, { method: 'POST', body: { password: 'secret-1' } });
		expect(right.status).toBe(200);
		expect(right.body.seat).toHaveLength(2);
		expect(closed.body.code).toMatch(/^[0-9]{5}$/);
	});

	it('refuses a second room while one is open and frees the seat on leave', async () => {
		const owner = await signUp('صاحب روم');
		const first = await createRoom(owner);
		const second = await createRoom(owner);
		expect(second.status).toBe(409);

		const left = await call(owner, '/api/rooms/leave', { method: 'POST' });
		expect(left.status).toBe(200);
		const after = await call(owner, `/api/rooms/${first.body.code}`);
		expect(after.status).toBe(404);
	});

	it('seats a joiner on the strongest free country in a choose room and lets the owner move it', async () => {
		const owner = await signUp('صاحب روم');
		const created = await createRoom(owner, { countryMode: 'choose' });
		const code = created.body.code;

		const guest = await signUp('مهمان');
		const joined = await call(guest, `/api/rooms/${code}/join`, { method: 'POST', body: {} });
		expect(joined.status).toBe(200);

		const strongest = joined.body.countries[0];
		const guestSeat = joined.body.seat.find((seat: { accountId: string }) => seat.accountId === guest.accountId);
		expect(guestSeat.countryId).toBe(strongest.id);

		const other = joined.body.countries[1];
		const moved = await call(owner, `/api/rooms/${code}/seats/${guest.accountId}/country`, {
			method: 'POST',
			body: { countryId: other.id },
		});
		expect(moved.status).toBe(200);
		const movedSeat = moved.body.seat.find((seat: { accountId: string }) => seat.accountId === guest.accountId);
		expect(movedSeat.countryId).toBe(other.id);

		const guestTry = await call(guest, `/api/rooms/${code}/seats/${guest.accountId}/country`, {
			method: 'POST',
			body: { countryId: strongest.id },
		});
		expect(guestTry.status).toBe(403);
	});

	it('needs five commanders to start and deals every seat a country of its own', async () => {
		const owner = await signUp('صاحب روم');
		const code = (await createRoom(owner)).body.code;

		const early = await call(owner, `/api/rooms/${code}/start`, { method: 'POST' });
		expect(early.status).toBe(409);

		for (let index = 0; index < 4; index++) {
			const guest = await signUp(`مهمان ${index + 1}`);
			const joined = await call(guest, `/api/rooms/${code}/join`, { method: 'POST', body: {} });
			expect(joined.status).toBe(200);
		}

		const started = await call(owner, `/api/rooms/${code}/start`, { method: 'POST' });
		expect(started.status).toBe(200);
		expect(started.body.room.room.status).toBe('running');

		const seats = started.body.room.seat as { countryId: string }[];
		expect(seats).toHaveLength(ROOM_MIN_PLAYERS);
		expect(new Set(seats.map((seat) => seat.countryId)).size).toBe(ROOM_MIN_PLAYERS);
		for (const seat of seats) expect(seat.countryId.startsWith(`${code}.`)).toBe(true);

		const owned = await env.DB.prepare(
			'SELECT COUNT(*) AS total FROM countries WHERE substr(id, 1, 5) = ? AND owner_id IS NOT NULL',
		)
			.bind(code)
			.first<{ total: number }>();
		expect(owned?.total).toBe(ROOM_MIN_PLAYERS);
	});

	it('lets a random room start with no countries dealt and draws the strongest ones on demand', async () => {
		const owner = await signUp('صاحب روم');
		const code = (await createRoom(owner)).body.code;
		for (let index = 0; index < 4; index++) {
			const guest = await signUp(`مهمان ${index + 1}`);
			expect((await call(guest, `/api/rooms/${code}/join`, { method: 'POST', body: {} })).status).toBe(200);
		}

		// The owner holds no country yet, and that must not block a random room.
		const lobby = await call(owner, `/api/rooms/${code}`);
		expect(lobby.body.room.me.countryId).toBeNull();
		expect(lobby.body.canStart).toBe(true);
		expect(lobby.body.startProblem).toBeNull();

		const drawn = await call(owner, `/api/rooms/${code}/draw`, { method: 'POST' });
		expect(drawn.status).toBe(200);
		const seats = drawn.body.seat as { countryId: string | null }[];
		expect(seats).toHaveLength(ROOM_MIN_PLAYERS);
		expect(new Set(seats.map((seat) => seat.countryId)).size).toBe(ROOM_MIN_PLAYERS);
		for (const seat of seats) expect(seat.countryId!.startsWith(`${code}.`)).toBe(true);

		const started = await call(owner, `/api/rooms/${code}/start`, { method: 'POST' });
		expect(started.status).toBe(200);
	});

	it('keeps the draw to the room owner and to random rooms', async () => {
		const owner = await signUp('صاحب روم');
		const code = (await createRoom(owner)).body.code;
		const guest = await signUp('مهمان');
		await call(guest, `/api/rooms/${code}/join`, { method: 'POST', body: {} });

		expect((await call(guest, `/api/rooms/${code}/draw`, { method: 'POST' })).status).toBe(403);

		const picky = await signUp('صاحب اتاق دستی');
		const pickyCode = (await createRoom(picky, { countryMode: 'choose' })).body.code;
		expect((await call(picky, `/api/rooms/${pickyCode}/draw`, { method: 'POST' })).status).toBe(409);
	});

	it('hands the seat back to the player of the running room after a reload', async () => {
		const signers = await fiveSigners();
		const owner = signers[0]!;
		const code = (await createRoom(owner)).body.code;
		for (const guest of signers.slice(1)) await call(guest, `/api/rooms/${code}/join`, { method: 'POST', body: {} });
		await call(owner, `/api/rooms/${code}/start`, { method: 'POST' });

		const state = await call(owner, '/api/rooms');
		expect(state.body.screen).toBe('game');
		expect(state.body.room.code).toBe(code);

		const me = await call(owner, '/api/me');
		expect(me.status).toBe(200);
		expect(me.body.countries.length).toBeGreaterThan(0);
		expect(String(me.body.countries[0].id).startsWith(`${code}.`)).toBe(true);
	});

	it('carries the room chat and keeps strangers out of it', async () => {
		const owner = await signUp('صاحب روم');
		const code = (await createRoom(owner)).body.code;

		const posted = await call(owner, `/api/rooms/${code}/messages`, { method: 'POST', body: { body: 'سلام به همه' } });
		expect(posted.status).toBe(201);

		const read = await call(owner, `/api/rooms/${code}/messages`);
		expect(read.status).toBe(200);
		expect(read.body.messages.at(-1).body).toBe('سلام به همه');

		const stranger = await signUp('غریبه');
		const refused = await call(stranger, `/api/rooms/${code}/messages`);
		expect(refused.status).toBe(403);

		const latest = (await call(owner, `/api/rooms/${code}/messages`)).body.messages[0];
		const delta = await call(owner, `/api/rooms/${code}?after=${latest.createdAt + 1}`);
		expect(delta.status).toBe(200);
		expect(delta.body.messages).toHaveLength(0);
		const full = await call(owner, `/api/rooms/${code}`);
		expect(full.body.messages).toHaveLength(1);

		await call(owner, `/api/rooms/${code}/messages`, { method: 'POST', body: { body: 'دوباره' } });
		const fresh = await call(owner, `/api/rooms/${code}?after=${latest.createdAt}`);
		expect(fresh.body.messages.length).toBeGreaterThanOrEqual(1);
		expect(fresh.body.messages.every((message: { createdAt: number }) => message.createdAt >= latest.createdAt)).toBe(true);
		expect(fresh.body.messages.some((message: { body: string }) => message.body === 'دوباره')).toBe(true);
		expect((await call(owner, `/api/rooms/${code}`)).body.messages).toHaveLength(2);
	});

	it('labels a game message with the country its writer holds', async () => {
		const signers = await fiveSigners();
		const owner = signers[0]!;
		const code = (await createRoom(owner)).body.code;
		for (const guest of signers.slice(1)) await call(guest, `/api/rooms/${code}/join`, { method: 'POST', body: {} });
		await call(owner, `/api/rooms/${code}/start`, { method: 'POST' });

		const myCountryId = (await call(owner, '/api/me')).body.countries[0].id as string;
		const countries = (await call(owner, '/api/countries')).body.countries as { id: string; nameFa: string; flag: string }[];
		const mine = countries.find((country) => country.id === myCountryId)!;

		await call(owner, `/api/rooms/${code}/messages`, { method: 'POST', body: { body: 'از جبهه سلام' } });
		const messages = (await call(owner, `/api/rooms/${code}/messages`)).body.messages as { body: string; countryName: string | null; flag: string | null }[];
		const latest = messages.find((message) => message.body === 'از جبهه سلام')!;
		expect(latest.countryName).toBe(mine.nameFa);
		expect(latest.flag).toBe(mine.flag);
	});

	it('lets the game reach a room country through the map and the sheet', async () => {
		const signers = await fiveSigners();
		const owner = signers[0]!;
		const code = (await createRoom(owner)).body.code;
		for (const guest of signers.slice(1)) await call(guest, `/api/rooms/${code}/join`, { method: 'POST', body: {} });
		await call(owner, `/api/rooms/${code}/start`, { method: 'POST' });

		const summary = await call(owner, `/api/countries`);
		expect(summary.status).toBe(200);
		const roomCountries = summary.body.countries.filter((country: { id: string }) => country.id.startsWith(`${code}.`));
		expect(roomCountries.length).toBe(await countriesInRoom(code));
		const mine = roomCountries.find((country: { ownerId: string | null }) => country.ownerId);
		expect(mine.profile).not.toBeNull();
	});

	it('answers 401 to a visitor without a session', async () => {		const refused = await call(null, '/api/rooms');
		expect(refused.status).toBe(401);
		const listed = await api('/api/countries');
		expect(listed.status).toBe(200);
	});
});

describe('schema health', () => {
	it('reports a complete schema and refuses once a table is gone', async () => {
		const healthy = await raw('/api/health');
		expect(healthy.status).toBe(200);
		const healthyBody = await healthy.json<any>();
		expect(healthyBody.schema.ok).toBe(true);

		const owner = await signUp('صاحب روم');
		const code = (await createRoom(owner)).body.code;

		await env.DB.prepare('DROP TABLE room_messages').run();
		const broken = await raw('/api/health');
		expect(broken.status).toBe(503);
		const brokenBody = await broken.json<any>();
		expect(brokenBody.schema.roomMessages).toBe(false);

		const refused = await call(owner, `/api/rooms/${code}/messages`, { method: 'POST', body: { body: 'سلام' } });
		expect(refused.status).toBe(503);
		expect(refused.body.error.code).toBe('db_not_migrated');
	});
});
