/**
 * Rooms: the page between signing in and playing. A room has a five-digit code,
 * a public list or a private code, a lobby with the seats and the chat, and the
 * owner's start button that hands every seat its country.
 */

import { requireAccount } from '../auth';
import { badRequest } from '../http/errors';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { requireObject, stringField } from '../http/validate';
import {
	assignCountry,
	createRoom,
	drawRoomCountries,
	joinRoom,
	leaveRoom,
	lobbyState,
	messagesSince,
	peekRoom,
	postMessage,
	roomDetail,
	startRoom,
} from '../services/rooms';

function nowSeconds(): number {
	return Math.floor(Date.now() / 1000);
}

export function registerRoomRoutes(router: Router): void {
	router.get('/api/rooms', async (c) => {
		const account = await requireAccount(c);
		return json(await lobbyState(c.env.DB, account.id));
	});

	router.post('/api/rooms', async (c) => {
		const account = await requireAccount(c);
		const body = requireObject(c.body);
		const room = await createRoom(
			c.env.DB,
			account.id,
			account.name,
			{
				name: stringField(body, 'name', { min: 2, max: 32 }),
				visibility: stringField(body, 'visibility', { max: 12 }),
				countryMode: stringField(body, 'countryMode', { max: 12 }),
				password: typeof body.password === 'string' ? body.password : '',
				capacity: typeof body.capacity === 'number' ? body.capacity : undefined,
			},
			nowSeconds(),
		);
		return json({ code: room.code, room: await roomDetail(c.env.DB, account.id, room.code) }, { status: 201 });
	});

	router.post('/api/rooms/leave', async (c) => {
		const account = await requireAccount(c);
		await leaveRoom(c.env.DB, account.id);
		return json({ ok: true });
	});

	router.post('/api/rooms/:code/join', async (c) => {
		const account = await requireAccount(c);
		const body = requireObject(c.body);
		const room = await joinRoom(c.env.DB, account.id, account.name, c.params.code!, typeof body.password === 'string' ? body.password : '', nowSeconds());
		return json(await roomDetail(c.env.DB, account.id, room.code));
	});

	router.get('/api/rooms/:code/peek', async (c) => {
		await requireAccount(c);
		return json(await peekRoom(c.env.DB, c.params.code!));
	});

	router.get('/api/rooms/:code', async (c) => {
		const account = await requireAccount(c);
		const after = Number.parseInt(c.url.searchParams.get('after') ?? '', 10);
		return json(await roomDetail(c.env.DB, account.id, c.params.code!, Number.isFinite(after) && after > 0 ? after : 0));
	});

	router.post('/api/rooms/:code/start', async (c) => {
		const account = await requireAccount(c);
		const room = await startRoom(c.env.DB, account.id, c.params.code!, nowSeconds());
		return json({ room: await roomDetail(c.env.DB, account.id, room.code) });
	});

	router.post('/api/rooms/:code/draw', async (c) => {
		const account = await requireAccount(c);
		await drawRoomCountries(c.env.DB, account.id, c.params.code!);
		return json(await roomDetail(c.env.DB, account.id, c.params.code!));
	});

	router.post('/api/rooms/:code/messages', async (c) => {
		const account = await requireAccount(c);
		const body = requireObject(c.body);
		const message = await postMessage(c.env.DB, account.id, c.params.code!, stringField(body, 'body', { max: 400 }), nowSeconds());
		return json({ message }, { status: 201 });
	});

	router.get('/api/rooms/:code/messages', async (c) => {
		const account = await requireAccount(c);
		const after = Number(c.url.searchParams.get('after') ?? 0);
		return json({ messages: await messagesSince(c.env.DB, account.id, c.params.code!, Number.isFinite(after) ? after : 0) });
	});

	router.post('/api/rooms/:code/seats/:accountId/country', async (c) => {
		const account = await requireAccount(c);
		const body = requireObject(c.body);
		await assignCountry(c.env.DB, account.id, c.params.code!, c.params.accountId!, stringField(body, 'countryId', { max: 40 }));
		return json(await roomDetail(c.env.DB, account.id, c.params.code!));
	});

	// Kept so a client can learn how a room is priced and sized without guessing.
	router.get('/api/rooms/:code/countries', async (c) => {
		const account = await requireAccount(c);
		const detail = await roomDetail(c.env.DB, account.id, c.params.code!);
		return json({ countries: detail.countries, room: detail.room });
	});
}
