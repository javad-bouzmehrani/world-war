/**
 * Rooms: each room is a world of its own, with its own copy of the map.
 *
 * A room is created empty (lobby) with a five-digit code that is also its world
 * id; joining puts you in the lobby, the owner starts the game once at least
 * five commanders are in, and only then does every member get a country and a
 * player. From that moment the account's session plays the room's player, so
 * the rest of the game needs no room awareness at all.
 */

import { baseCountryId, countryInWorld } from '../country-ids';
import { badRequest, conflict, forbidden, notFound } from '../http/errors';
import { hashPassword, verifyPassword } from './accounts';
import { createPlayerForCountry } from './players';

export const ROOM_CAPACITY_MAX = 40;
export const ROOM_MIN_PLAYERS = 5;
export const ROOM_CODE_LOW = 10_000;
export const ROOM_CODE_HIGH = 99_999;
export const ROOM_MESSAGES_PAGE = 60;

export type RoomVisibility = 'public' | 'private';
export type RoomCountryMode = 'random' | 'choose';
export type RoomStatus = 'lobby' | 'running' | 'closed';

export interface RoomRow {
	code: string;
	id: string;
	name: string;
	visibility: RoomVisibility;
	password_hash: string | null;
	country_mode: RoomCountryMode;
	owner_account_id: string;
	status: RoomStatus;
	capacity: number;
	created_at: number;
	started_at: number | null;
}

export interface RoomMemberRow {
	room_id: string;
	account_id: string;
	name: string;
	role: 'owner' | 'member';
	player_id: string | null;
	country_id: string | null;
	joined_at: number;
}

export interface RoomMessageRow {
	id: string;
	room_id: string;
	account_id: string;
	name: string;
	body: string;
	created_at: number;
	country_name?: string | null;
	country_flag?: string | null;
}

export interface RoomMemberView {
	accountId: string;
	name: string;
	role: 'owner' | 'member';
	countryId: string | null;
	countryName: string | null;
	flag: string | null;
	joinedAt: number;
}

export interface RoomView {
	code: string;
	name: string;
	visibility: RoomVisibility;
	countryMode: RoomCountryMode;
	status: RoomStatus;
	capacity: number;
	members: number;
	ownerName: string | null;
	createdAt: number;
	startedAt: number | null;
	/** The viewer's own seat in this room, or null when they have not joined. */
	me: { role: 'owner' | 'member'; countryId: string | null; countryName: string | null } | null;
}

export interface RoomDetail {
	room: RoomView;
	seat: RoomMemberView[];
	/** Countries of this room, strongest first: what the owner may hand out. */
	countries: { id: string; baseId: string; nameFa: string; flag: string; strength: number; takenBy: string | null }[];
	messages: RoomMessageView[];
	canStart: boolean;
	startProblem: string | null;
	/** The five-digit code is the only way into a private room. */
	searchOnly: boolean;
}

export interface RoomMessageView {
	id: string;
	accountId: string;
	name: string;
	/** The country the writer held when writing, when they had one. */
	countryName: string | null;
	flag: string | null;
	body: string;
	createdAt: number;
	mine: boolean;
}

export interface RoomInput {
	name: string;
	visibility: string;
	countryMode: string;
	password?: string;
	capacity?: number;
}

/** The world id of a country's room, or null for the free world. */
export function worldCountryPrefix(roomCode: string): string {
	return countryInWorld(roomCode, '');
}

export function roomCountryWhere(): string {
	return "instr(id, '.') = 6";
}

/**
 * How big a country is on the board: land, people and income, each on a log
 * scale so one huge country cannot swallow the ranking. "The widest and
 * strongest" is exactly the order this sorts by.
 */
export function countryStrength(areaKm2: number, population: number, gdpPerCapita: number): number {
	const width = Math.log10(Math.max(1, areaKm2));
	const people = Math.log10(Math.max(1, population));
	const wealth = Math.log10(Math.max(1, gdpPerCapita));
	return Math.round((width + people + wealth * 0.5) * 100) / 100;
}

function cleanName(raw: string): string {
	const name = raw.trim().replace(/\s+/g, ' ');
	if (name.length < 2 || name.length > 32) throw badRequest('The room name needs 2 to 32 characters');
	return name;
}

async function roomByCode(db: D1Database, code: string): Promise<RoomRow | null> {
	return db.prepare('SELECT * FROM rooms WHERE code = ?').bind(code).first<RoomRow>();
}

export async function myRoom(db: D1Database, accountId: string): Promise<RoomRow | null> {
	const row = await db
		.prepare(
			`SELECT r.* FROM accounts a JOIN rooms r ON r.code = a.active_room_id
			  WHERE a.id = ? AND r.status <> 'closed'`,
		)
		.bind(accountId)
		.first<RoomRow>();
	return row ?? null;
}

async function memberOf(db: D1Database, code: string, accountId: string): Promise<RoomMemberRow | null> {
	return db
		.prepare('SELECT * FROM room_members WHERE room_id = ? AND account_id = ?')
		.bind(code, accountId)
		.first<RoomMemberRow>();
}

async function memberCount(db: D1Database, code: string): Promise<number> {
	const row = await db
		.prepare('SELECT COUNT(*) AS total FROM room_members WHERE room_id = ?')
		.bind(code)
		.first<{ total: number }>();
	return row?.total ?? 0;
}

async function newCode(db: D1Database): Promise<string> {
	for (let attempt = 0; attempt < 40; attempt++) {
		const code = String(ROOM_CODE_LOW + Math.floor(Math.random() * (ROOM_CODE_HIGH - ROOM_CODE_LOW + 1)));
		const taken = await db.prepare('SELECT 1 AS ok FROM rooms WHERE code = ?').bind(code).first();
		if (!taken) return code;
	}
	throw conflict('The rooms are full right now; try again in a moment');
}

/** A copy of the free world's map, sheet and provinces, under this room's code. */
async function buildWorld(db: D1Database, code: string): Promise<void> {
	await db
		.prepare(
			`INSERT INTO countries (id, name, name_fa, flag, owner_id, integrity, max_integrity, integrity_at, war_with)
			 SELECT ? || '.' || id, name, name_fa, flag, NULL, integrity, max_integrity, integrity_at, NULL
			   FROM countries WHERE instr(id, '.') = 0`,
		)
		.bind(code)
		.run();
	await db
		.prepare(
			`INSERT INTO country_profiles (country_id, area_km2, population, climate, regime, gdp_per_capita, region, traits)
			 SELECT ? || '.' || country_id, area_km2, population, climate, regime, gdp_per_capita, region, traits
			   FROM country_profiles WHERE instr(country_id, '.') = 0`,
		)
		.bind(code)
		.run();
	await db
		.prepare(
			`INSERT INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital, occupied_by, occupied_at)
			 SELECT ? || '.' || country_id, id, name_fa, share_bp, weight, is_capital, NULL, NULL
			   FROM country_provinces WHERE instr(country_id, '.') = 0`,
		)
		.bind(code)
		.run();
	// The strategic sites come along too, otherwise a room country has no refinery,
	// port or capital to show, aim at or lose.
	await db
		.prepare(
			`INSERT INTO country_assets (country_id, id, province_id, kind, name_fa, health, hits, destroyed_at, repaired_at, lat, lon)
			 SELECT ? || '.' || country_id, id, province_id, kind, name_fa, health, 0, NULL, NULL, lat, lon
			   FROM country_assets WHERE instr(country_id, '.') = 0`,
		)
		.bind(code)
		.run();
}

interface RoomCountryRow {
	id: string;
	name_fa: string;
	flag: string;
	area_km2: number | null;
	population: number | null;
	gdp_per_capita: number | null;
}

/** Every country of a room, widest and strongest first. */
async function roomCountries(db: D1Database, code: string): Promise<RoomCountryRow[]> {
	const { results } = await db
		.prepare(
			`SELECT c.id, c.name_fa, c.flag, p.area_km2, p.population, p.gdp_per_capita
			   FROM countries c LEFT JOIN country_profiles p ON p.country_id = c.id
			  WHERE substr(c.id, 1, 5) = ? AND instr(c.id, '.') = 6`,
		)
		.bind(code)
		.all<RoomCountryRow>();
	return results;
}

function strengthOf(row: RoomCountryRow): number {
	return countryStrength(row.area_km2 ?? 1, row.population ?? 1, row.gdp_per_capita ?? 1);
}

/** The strongest country still free in a room: the priority the owner starts from. */
async function strongestFree(db: D1Database, code: string): Promise<string | null> {
	const taken = await db
		.prepare('SELECT country_id FROM room_members WHERE room_id = ? AND country_id IS NOT NULL')
		.bind(code)
		.all<{ country_id: string }>();
	const used = new Set(taken.results.map((row) => row.country_id));
	const ranked = (await roomCountries(db, code)).sort((a, b) => strengthOf(b) - strengthOf(a));
	const free = ranked.find((row) => !used.has(row.id));
	return free?.id ?? null;
}

export async function createRoom(db: D1Database, accountId: string, name: string, input: RoomInput, now: number): Promise<RoomRow> {
	const roomName = cleanName(input.name);
	const visibility = input.visibility === 'private' ? 'private' : 'public';
	const countryMode = input.countryMode === 'choose' ? 'choose' : 'random';
	const capacity = Math.min(Math.max(Math.trunc(Number(input.capacity ?? ROOM_CAPACITY_MAX)), ROOM_MIN_PLAYERS), ROOM_CAPACITY_MAX);

	if (visibility === 'private') {
		const password = String(input.password ?? '');
		if (password.length < 4) throw badRequest('A private room needs a password of at least 4 characters');
	}

	const current = await myRoom(db, accountId);
	if (current) throw conflict('You are already in a room; leave it first');

	const code = await newCode(db);
	const room: RoomRow = {
		code,
		id: crypto.randomUUID(),
		name: roomName,
		visibility,
		password_hash: visibility === 'private' ? await hashPassword(String(input.password)) : null,
		country_mode: countryMode,
		owner_account_id: accountId,
		status: 'lobby',
		capacity,
		created_at: now,
		started_at: null,
	};

	await db
		.prepare(
			`INSERT INTO rooms (code, id, name, visibility, password_hash, country_mode, owner_account_id, status, capacity, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, 'lobby', ?, ?)`,
		)
		.bind(room.code, room.id, room.name, room.visibility, room.password_hash, room.country_mode, room.owner_account_id, room.capacity, now)
		.run();

	await buildWorld(db, code);
	await seat(db, room, accountId, 'owner', name, now, true);
	return room;
}

/**
 * Puts an account in a room. In "choose" mode the seat starts on the strongest
 * free country, so the lobby is playable straight away and the owner only
 * changes what they want to change.
 */
async function seat(
	db: D1Database,
	room: RoomRow,
	accountId: string,
	role: 'owner' | 'member',
	name: string,
	now: number,
	skipCountry: boolean,
): Promise<void> {
	const countryId = skipCountry ? null : room.country_mode === 'choose' ? await strongestFree(db, room.code) : null;
	await db
		.prepare(
			`INSERT INTO room_members (room_id, account_id, name, role, player_id, country_id, joined_at)
			 VALUES (?, ?, ?, ?, NULL, ?, ?)`,
		)
		.bind(room.code, accountId, name, role, countryId, now)
		.run();
	await db.prepare('UPDATE accounts SET active_room_id = ? WHERE id = ?').bind(room.code, accountId).run();
}

export async function joinRoom(
	db: D1Database,
	accountId: string,
	accountName: string,
	code: string,
	password: string,
	now: number,
): Promise<RoomRow> {
	const room = await roomByCode(db, String(code).trim());
	if (!room || room.status === 'closed') throw notFound('No room with that code');
	if (await memberOf(db, room.code, accountId)) return room;
	if (room.status !== 'lobby') throw conflict('This game has already started');
	if (room.visibility === 'private' && !(await verifyPassword(room.password_hash ?? '', password))) {
		throw forbidden('That password is not right');
	}

	const current = await myRoom(db, accountId);
	if (current && current.code !== room.code) throw conflict('You are already in another room; leave it first');

	const members = await memberCount(db, room.code);
	if (members >= room.capacity) throw conflict('This room is full');

	const account = await db.prepare('SELECT name FROM accounts WHERE id = ?').bind(accountId).first<{ name: string }>();
	await seat(db, room, accountId, 'member', account?.name ?? accountName, now, false);
	return room;
}

/** Frees every seat in a room and sends its members back to the rooms page. */
async function releaseSeats(db: D1Database, code: string): Promise<void> {
	const { results } = await db.prepare('SELECT account_id FROM room_members WHERE room_id = ?').bind(code).all<{ account_id: string }>();
	for (const row of results) {
		await db
			.prepare('UPDATE accounts SET active_room_id = NULL, player_id = COALESCE(solo_player_id, player_id) WHERE id = ?')
			.bind(row.account_id)
			.run();
	}
}

export async function leaveRoom(db: D1Database, accountId: string): Promise<void> {
	const room = await myRoom(db, accountId);
	if (!room) return;
	const member = await memberOf(db, room.code, accountId);
	if (!member) {
		await db.prepare('UPDATE accounts SET active_room_id = NULL WHERE id = ?').bind(accountId).run();
		return;
	}
	if (room.status === 'running') throw conflict('The game is running; there is nothing to leave in the middle of');

	if (member.role === 'owner') {
		// The owner closing the room ends it for everyone.
		await releaseSeats(db, room.code);
		await db.prepare("UPDATE rooms SET status = 'closed' WHERE code = ?").bind(room.code).run();
		await db.prepare('DELETE FROM room_members WHERE room_id = ?').bind(room.code).run();
		await db.prepare('DELETE FROM room_messages WHERE room_id = ?').bind(room.code).run();
		await db.prepare('DELETE FROM countries WHERE substr(id, 1, 5) = ? AND instr(id, \'.\') = 6').bind(room.code).run();
		await db.prepare('DELETE FROM rooms WHERE code = ?').bind(room.code).run();
		return;
	}

	await db.prepare('DELETE FROM room_members WHERE room_id = ? AND account_id = ?').bind(room.code, accountId).run();
	await db.prepare('UPDATE accounts SET active_room_id = NULL WHERE id = ?').bind(accountId).run();
}

/** The owner hands a seat its country, in "choose" mode only. */
export async function assignCountry(
	db: D1Database,
	accountId: string,
	code: string,
	targetAccountId: string,
	countryId: string,
): Promise<void> {
	const room = await requireLobbyRoom(db, code);
	if (room.owner_account_id !== accountId) throw forbidden('Only the room owner picks the countries');
	if (room.country_mode !== 'choose') throw conflict('This room deals the countries at random');

	const member = await memberOf(db, room.code, targetAccountId);
	if (!member) throw notFound('That commander is not in this room');
	if (baseCountryId(countryId) === countryId || !countryId.startsWith(`${room.code}.`)) {
		throw badRequest('That country is not part of this room');
	}
	const taken = await db
		.prepare('SELECT account_id FROM room_members WHERE room_id = ? AND country_id = ? AND account_id <> ?')
		.bind(room.code, countryId, targetAccountId)
		.first<{ account_id: string }>();
	if (taken) throw conflict('Another commander already holds that country');

	const country = await db.prepare('SELECT id FROM countries WHERE id = ?').bind(countryId).first();
	if (!country) throw notFound('That country is not part of this room');
	await db.prepare('UPDATE room_members SET country_id = ? WHERE room_id = ? AND account_id = ?').bind(countryId, room.code, targetAccountId).run();
}

async function requireLobbyRoom(db: D1Database, code: string): Promise<RoomRow> {
	const room = await roomByCode(db, code);
	if (!room || room.status === 'closed') throw notFound('No room with that code');
	return room;
}

function shuffle<T>(items: T[]): T[] {
	for (let i = items.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[items[i], items[j]] = [items[j]!, items[i]!];
	}
	return items;
}

/**
 * The widest and strongest countries go to the room, then the seats without a
 * country are drawn for them at random — the owner's draw button and the start
 * button both land here. Passing "redeal" throws the whole old draw away first.
 */
async function dealRandomCountries(db: D1Database, room: RoomRow, redeal = false): Promise<RoomMemberRow[]> {
	if (redeal) await db.prepare('UPDATE room_members SET country_id = NULL WHERE room_id = ?').bind(room.code).run();
	const { results: seats } = await db
		.prepare('SELECT * FROM room_members WHERE room_id = ? ORDER BY joined_at, account_id')
		.bind(room.code)
		.all<RoomMemberRow>();
	const countryless = seats.filter((row) => !row.country_id);
	if (countryless.length === 0) return seats;

	const taken = new Set(seats.map((row) => row.country_id).filter((id): id is string => Boolean(id)));
	const ranked = (await roomCountries(db, room.code)).sort((a, b) => strengthOf(b) - strengthOf(a));
	const pool = shuffle(ranked.filter((row) => !taken.has(row.id)).slice(0, countryless.length));
	if (pool.length < countryless.length) throw conflict('This room does not have enough countries for its commanders');

	for (let index = 0; index < countryless.length; index++) {
		const seatRow = countryless[index]!;
		seatRow.country_id = pool[index]!.id;
		await db.prepare('UPDATE room_members SET country_id = ? WHERE room_id = ? AND account_id = ?').bind(seatRow.country_id, room.code, seatRow.account_id).run();
	}
	return seats;
}

/** The owner's draw button: every seat gets one of the strongest countries of the room, at random. */
export async function drawRoomCountries(db: D1Database, accountId: string, code: string): Promise<RoomRow> {
	const room = await requireLobbyRoom(db, code);
	if (room.owner_account_id !== accountId) throw forbidden('Only the room owner draws the countries');
	if (room.status === 'running') throw conflict('The game has already started');
	if (room.country_mode !== 'random') throw conflict('This room picks its countries by hand');
	await dealRandomCountries(db, room, true);
	return room;
}

/**
 * The owner starts the game: every seat gets a country and a commander, and the
 * account's session starts playing that commander.
 */
export async function startRoom(db: D1Database, accountId: string, code: string, now: number): Promise<RoomRow> {
	const room = await requireLobbyRoom(db, code);
	if (room.owner_account_id !== accountId) throw forbidden('Only the room owner starts the game');
	if (room.status === 'running') return room;

	const { results: seats } = await db
		.prepare('SELECT * FROM room_members WHERE room_id = ? ORDER BY joined_at, account_id')
		.bind(room.code)
		.all<RoomMemberRow>();
	if (seats.length < ROOM_MIN_PLAYERS) {
		throw conflict(`A game needs at least ${ROOM_MIN_PLAYERS} commanders; ${seats.length} are in`);
	}

	let planned: { seat: RoomMemberRow; countryId: string }[];
	if (room.country_mode === 'choose') {
		const missing = seats.filter((row) => !row.country_id);
		if (missing.length > 0) throw conflict('Every commander needs a country before the game starts');
		planned = seats.map((seatRow) => ({ seat: seatRow, countryId: seatRow.country_id! }));
	} else {
		// A random room deals at the draw button or right here, so a countryless owner never blocks the start.
		const dealtSeats = await dealRandomCountries(db, room);
		planned = dealtSeats.map((seatRow) => ({ seat: seatRow, countryId: seatRow.country_id! }));
	}

	for (const { seat: seatRow, countryId } of planned) {
		const existing = seatRow.player_id ? await db.prepare('SELECT id FROM players WHERE id = ?').bind(seatRow.player_id).first() : null;
		let playerId = existing?.id ?? null;
		if (!playerId) {
			const created = await createPlayerForCountry(db, { name: seatRow.name, countryId, roomId: room.code }, now);
			playerId = created.player.id;
		}
		await db.prepare('UPDATE room_members SET player_id = ?, country_id = ? WHERE room_id = ? AND account_id = ?').bind(playerId, countryId, room.code, seatRow.account_id).run();
		await db
			.prepare('UPDATE accounts SET active_room_id = ?, solo_player_id = COALESCE(solo_player_id, player_id), player_id = ? WHERE id = ?')
			.bind(room.code, playerId, seatRow.account_id)
			.run();
	}

	await db.prepare("UPDATE rooms SET status = 'running', started_at = ? WHERE code = ?").bind(now, room.code).run();
	await addMessage(db, room.code, room.owner_account_id, 'سیستم', 'بازی این روم شروع شد.', now);
	return { ...room, status: 'running', started_at: now };
}

export async function listRooms(db: D1Database, accountId: string): Promise<RoomView[]> {
	const { results } = await db
		.prepare(
			`SELECT r.*, (SELECT COUNT(*) FROM room_members m WHERE m.room_id = r.code) AS members,
			        (SELECT name FROM room_members m WHERE m.room_id = r.code AND m.role = 'owner') AS owner_name
			   FROM rooms r
			  WHERE r.status = 'lobby' AND r.visibility = 'public'
			  ORDER BY r.created_at DESC
			  LIMIT 60`,
		)
		.all<RoomRow & { members: number; owner_name: string | null }>();
	const mine = await myRoom(db, accountId);
	return results.map((row) => toRoomView(row, row.members, row.owner_name, mine?.code === row.code ? 'member' : null));
}

function toRoomView(
	row: RoomRow,
	members: number,
	ownerName: string | null,
	myRole: 'owner' | 'member' | null,
	detail?: { countryId: string | null; countryName: string | null },
): RoomView {
	return {
		code: row.code,
		name: row.name,
		visibility: row.visibility,
		countryMode: row.country_mode,
		status: row.status,
		capacity: row.capacity,
		members,
		ownerName,
		createdAt: row.created_at,
		startedAt: row.started_at,
		me: myRole ? { role: myRole, countryId: detail?.countryId ?? null, countryName: detail?.countryName ?? null } : null,
	};
}

/** Messages carry the country their writer held, so the game can label each bubble. */
const MESSAGE_SELECT = `SELECT m.*, c.name_fa AS country_name, c.flag AS country_flag
	  FROM room_messages m
	  LEFT JOIN room_members rm ON rm.room_id = m.room_id AND rm.account_id = m.account_id
	  LEFT JOIN countries c ON c.id = rm.country_id`;

function messageView(row: RoomMessageRow, accountId: string): RoomMessageView {
	return {
		id: row.id,
		accountId: row.account_id,
		name: row.name,
		countryName: row.country_name ?? null,
		flag: row.country_flag ?? null,
		body: row.body,
		createdAt: row.created_at,
		mine: row.account_id === accountId,
	};
}

async function messagesOf(db: D1Database, code: string, accountId: string, after = 0): Promise<RoomMessageView[]> {
	const { results } = await db
		.prepare(
			`${MESSAGE_SELECT} WHERE m.room_id = ?${after > 0 ? ' AND m.created_at >= ?' : ''}
			  ORDER BY m.created_at DESC, m.id DESC LIMIT ?`,
		)
		.bind(...(after > 0 ? [code, after, ROOM_MESSAGES_PAGE] : [code, ROOM_MESSAGES_PAGE]))
		.all<RoomMessageRow>();
	return results.reverse().map((row) => messageView(row, accountId));
}

/** Everything the room page draws: the seats, the map, the chat and the start button. */
export async function roomDetail(db: D1Database, accountId: string, code: string, after = 0): Promise<RoomDetail> {
	const room = await requireLobbyRoom(db, code);
	const member = await memberOf(db, room.code, accountId);
	if (!member) throw forbidden('You are not in this room');
	if (room.visibility === 'private' && !member) throw forbidden('This room is private');

	const { results: seats } = await db
		.prepare(
			`SELECT m.*, c.name_fa, c.flag FROM room_members m
			   LEFT JOIN countries c ON c.id = m.country_id
			  WHERE m.room_id = ? ORDER BY m.role = 'owner' DESC, m.joined_at`,
		)
		.bind(room.code)
		.all<RoomMemberRow & { name_fa: string | null; flag: string | null }>();

	const seatViews: RoomMemberView[] = seats.map((row) => ({
		accountId: row.account_id,
		name: row.name,
		role: row.role,
		countryId: row.country_id,
		countryName: row.name_fa,
		flag: row.flag,
		joinedAt: row.joined_at,
	}));

	const owner = seats.find((row) => row.role === 'owner');
	const takenBy = new Map<string, string>();
	for (const row of seats) if (row.country_id) takenBy.set(row.country_id, row.name);

	const countries = (await roomCountries(db, room.code))
		.sort((a, b) => strengthOf(b) - strengthOf(a))
		.map((row) => ({
			id: row.id,
			baseId: baseCountryId(row.id),
			nameFa: row.name_fa,
			flag: row.flag,
			strength: strengthOf(row),
			takenBy: takenBy.get(row.id) ?? null,
		}));

	const problem = startProblem(room, seats.length, seats.some((row) => !row.country_id));

	return {
		room: toRoomView(
			room,
			seats.length,
			owner?.name ?? null,
			member.role,
			{ countryId: member.country_id, countryName: seatViews.find((row) => row.accountId === accountId)?.countryName ?? null },
		),
		seat: seatViews,
		countries,
		messages: await messagesOf(db, room.code, accountId, after),
		canStart: problem === null && room.owner_account_id === accountId,
		startProblem: problem,
		searchOnly: room.visibility === 'private',
	};
}

function startProblem(room: RoomRow, members: number, hasCountryless: boolean): string | null {
	if (room.status === 'running') return 'بازی این روم شروع شده است';
	if (members < ROOM_MIN_PLAYERS) return `برای شروع دست‌کم ${ROOM_MIN_PLAYERS} فرمانده لازم است (${members} نفر حاضرند)`;
	// A random room hands the countries out when it starts, so a countryless seat only blocks a by-hand room.
	if (room.country_mode === 'choose' && hasCountryless) return 'به همه فرمانده‌ها کشور داده نشده است';
	return null;
}

export async function addMessage(db: D1Database, code: string, accountId: string, name: string, body: string, now: number): Promise<string> {
	const id = crypto.randomUUID();
	await db
		.prepare('INSERT INTO room_messages (id, room_id, account_id, name, body, created_at) VALUES (?, ?, ?, ?, ?, ?)')
		.bind(id, code, accountId, name, body, now)
		.run();
	return id;
}

export async function postMessage(db: D1Database, accountId: string, code: string, body: string, now: number): Promise<RoomMessageView> {
	const room = await requireLobbyRoom(db, code);
	const member = await memberOf(db, room.code, accountId);
	if (!member) throw forbidden('You are not in this room');
	const text = body.trim().slice(0, 400);
	if (!text) throw badRequest('Say something first');
	const id = await addMessage(db, room.code, accountId, member.name, text, now);
	const row = await db.prepare(`${MESSAGE_SELECT} WHERE m.id = ?`).bind(id).first<RoomMessageRow>();
	if (!row) return { id, accountId, name: member.name, countryName: null, flag: null, body: text, createdAt: now, mine: true };
	return messageView(row, accountId);
}

export async function messagesSince(db: D1Database, accountId: string, code: string, after: number): Promise<RoomMessageView[]> {
	const room = await requireLobbyRoom(db, code);
	if (!(await memberOf(db, room.code, accountId))) throw forbidden('You are not in this room');
	const rows = await messagesOf(db, room.code, accountId, after);
	return rows;
}

/** What a five-digit search may show before the password is typed. */
export interface RoomPeek {
	code: string;
	name: string;
	visibility: RoomVisibility;
	countryMode: RoomCountryMode;
	status: RoomStatus;
	members: number;
	capacity: number;
	needsPassword: boolean;
}

export async function peekRoom(db: D1Database, code: string): Promise<RoomPeek> {
	const room = await roomByCode(db, String(code).trim());
	if (!room || room.status === 'closed') throw notFound('No room with that code');
	return {
		code: room.code,
		name: room.name,
		visibility: room.visibility,
		countryMode: room.country_mode,
		status: room.status,
		members: await memberCount(db, room.code),
		capacity: room.capacity,
		needsPassword: room.visibility === 'private',
	};
}

/** What the client shows on load: the rooms page, a lobby, or the running game. */
export interface LobbyState {
	screen: 'rooms' | 'lobby' | 'game';
	room: RoomView | null;
	rooms: RoomView[];
}

export async function lobbyState(db: D1Database, accountId: string): Promise<LobbyState> {
	const room = await myRoom(db, accountId);
	if (room) {
		const member = await memberOf(db, room.code, accountId);
		if (member) {
			const view = toRoomView(room, await memberCount(db, room.code), null, member.role, { countryId: member.country_id, countryName: null });
			// A running game is offered as "continue" on the rooms page, not entered behind the player's back.
			const rooms = room.status === 'running' ? await listRooms(db, accountId) : [];
			return { screen: room.status === 'running' ? 'game' : 'lobby', room: view, rooms };
		}
		await db.prepare('UPDATE accounts SET active_room_id = NULL WHERE id = ?').bind(accountId).run();
	}
	return { screen: 'rooms', room: null, rooms: await listRooms(db, accountId) };
}
