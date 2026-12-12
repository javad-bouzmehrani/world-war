/**
 * The statecraft desk: the chamber, the alliances, the blackmail desk, the cyber
 * command and the map that says how far an army has to march.
 */

import { requirePlayer } from '../auth';
import { CYBER_OPERATION_COST } from '../config';
import type { PlayerRow } from '../db';
import { idempotent } from '../http/idempotency';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { requireObject, stringField } from '../http/validate';
import { badRequest } from '../http/errors';
import {
	CYBER_KINDS,
	answerDemand,
	blocsView,
	blocOf,
	createBloc,
	cyberAttack,
	defendAllies,
	demandDesk,
	distanceKm,
	joinBloc,
	lawBonus,
	leaveBloc,
	makeDemand,
	parliamentOf,
	payTributes,
	proposeLaw,
	tributesOf,
} from '../services/statecraft';

/** The cyber menu: what each operation costs and how often it lands. */
export function cyberDesk(): {
	operations: { id: keyof typeof CYBER_KINDS; titleFa: string; chance: number; cost: number }[];
} {
	return {
		operations: (Object.keys(CYBER_KINDS) as (keyof typeof CYBER_KINDS)[]).map((kind) => ({
			id: kind,
			titleFa: CYBER_KINDS[kind].titleFa,
			chance: CYBER_KINDS[kind].chance,
			cost: CYBER_OPERATION_COST[kind] ?? 0,
		})),
	};
}

export function blocsDesk(db: D1Database): Promise<{ blocs: unknown; mine: null }> {
	return blocsView(db).then((blocs) => ({ blocs, mine: null }));
}

export function demandsDesk(db: D1Database, player: PlayerRow, now: number): Promise<Record<string, unknown>> {
	return demandDesk(db, player, now).then(async (desk) => ({ ...desk, tributes: await tributesOf(db, player) }));
}

export function registerStatecraftRoutes(router: Router): void {
	router.get('/api/cyber', async (c) => {
		await requirePlayer(c);
		return json(cyberDesk());
	});

	router.get('/api/parliament', async (c) => {
		const player = await requirePlayer(c);
		const countryId = c.url.searchParams.get('countryId') ?? player.capital_country_id;
		if (!countryId) throw badRequest('Join a country first');
		const now = Math.floor(Date.now() / 1000);
		return json(await parliamentOf(c.env.DB, countryId, now));
	});

	router.get('/api/parliament/:id', async (c) => {
		const now = Math.floor(Date.now() / 1000);
		return json(await parliamentOf(c.env.DB, c.params.id ?? '', now));
	});

	router.post('/api/laws', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const input = {
			lawId: stringField(body, 'lawId', { max: 64 }),
			countryId: body.countryId === undefined ? player.capital_country_id : stringField(body, 'countryId', { max: 64 }),
		};
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { law: input }, now, async () => ({
			status: 200,
			body: await proposeLaw(c.env.DB, player, input, now),
		}));
	});

	router.get('/api/laws/bonus', async (c) => {
		const player = await requirePlayer(c);
		if (!player.capital_country_id) return json({ taxPct: 0, incomePct: 0, manpowerPct: 0, researchPct: 0, happiness: 0, active: [] });
		return json(await lawBonus(c.env.DB, player.capital_country_id));
	});

	router.get('/api/blocs', async (c) => {
		await requirePlayer(c);
		return json(await blocsDesk(c.env.DB));
	});

	router.post('/api/blocs', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const input = {
			nameFa: stringField(body, 'nameFa', { max: 40 }),
			kind: stringField(body, 'kind', { max: 16 }),
		};
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { bloc: input }, now, async () => ({
			status: 201,
			body: await createBloc(c.env.DB, player, input, now),
		}));
	});

	router.post('/api/blocs/:id/join', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		return idempotent(c, player.id, { join: c.params.id }, now, async () => ({
			status: 200,
			body: await joinBloc(c.env.DB, player, c.params.id ?? '', now),
		}));
	});

	router.post('/api/blocs/:id/leave', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		return idempotent(c, player.id, { leave: c.params.id }, now, async () => ({
			status: 200,
			body: await leaveBloc(c.env.DB, player, c.params.id ?? '', now),
		}));
	});

	router.get('/api/demands', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		return json(await demandsDesk(c.env.DB, player, now));
	});

	router.post('/api/demands', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const input = {
			toPlayerId: stringField(body, 'toPlayerId', { max: 64 }),
			terms: body.terms,
		};
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { demand: input }, now, async () => ({
			status: 201,
			body: await makeDemand(c.env.DB, player, input, now),
		}));
	});

	router.post('/api/demands/:id/answer', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const answer = stringField(body, 'answer', { max: 8 }) === 'refuse' ? 'refuse' : 'pay';
		const now = Math.floor(Date.now() / 1000);
		return idempotent(c, player.id, { demandAnswer: c.params.id, answer }, now, async () => ({
			status: 200,
			body: await answerDemand(c.env.DB, player, c.params.id ?? '', answer, now),
		}));
	});

	router.post('/api/tributes/collect', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		return json({ ...(await payTributes(c.env.DB, player, now)), tributes: await tributesOf(c.env.DB, player) });
	});

	router.post('/api/cyber', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const input = {
			targetCountryId: stringField(body, 'targetCountryId', { max: 64 }),
			kind: stringField(body, 'kind', { max: 16 }),
		};
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { cyber: input }, now, async () => ({
			status: 200,
			body: await cyberAttack(c.env.DB, player, input, now),
		}));
	});

	router.get('/api/geo/:from/:to', async (c) => {
		const km = await distanceKm(c.env.DB, c.params.from ?? '', c.params.to ?? '');
		return json({ from: c.params.from, to: c.params.to, distanceKm: km });
	});

	router.get('/api/blocs/mine', async (c) => {
		const player = await requirePlayer(c);
		const bloc = await blocOf(c.env.DB, player.id);
		return json({ bloc });
	});

	router.post('/api/blocs/:id/defend', async (c) => {
		const player = await requirePlayer(c);
		if (!player.capital_country_id) throw badRequest('Join a country first');
		const body = requireObject(c.body);
		const targetCountryId = stringField(body, 'targetCountryId', { max: 64 });
		const now = Math.floor(Date.now() / 1000);
		return json({ allies: await defendAllies(c.env.DB, player.capital_country_id, targetCountryId, now) });
	});
}
