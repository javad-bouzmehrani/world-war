/**
 * The diplomacy desk: relations, treaties, sanctions, Security Council
 * resolutions, declarations of war and the spy networks. A player speaks
 * through their capital country; money is what makes a proposal serious.
 */

import { requirePlayer } from '../auth';
import type { PlayerRow } from '../db';
import { TREATY_KINDS, type TreatyKind } from '../config';
import { badRequest } from '../http/errors';
import { idempotent } from '../http/idempotency';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { intField, optionalStringField, requireObject, stringField } from '../http/validate';
import { declareWar } from '../services/combat';
import { declarationsOf, fileDeclaration } from '../services/declarations';
import { DECLARED_WAR_STANDING_COST } from '../config';
import {
	changeWorldStanding,
	breakTreaty,
	establishNetwork,
	imposeSanction,
	liftSanction,
	listResolutions,
	listSanctions,
	networksOf,
	proposeResolution,
	proposeTreaty,
	relationOf,
	runNetworks,
	treatiesOf,
	voteResolution,
	warWith,
} from '../services/diplomacy';
import { capitalProfile } from '../services/profiles';

type Vote = 'for' | 'against' | 'abstain' | 'veto';
const VOTES: Vote[] = ['for', 'against', 'abstain', 'veto'];
const RESOLUTION_KINDS = ['sanction', 'ceasefire', 'condemn', 'aid', 'expel'];

const now = () => Math.floor(Date.now() / 1000);

export async function diplomacyDesk(db: D1Database, player: PlayerRow, now_: number): Promise<Record<string, unknown>> {
	const capital = await capitalProfile(db, player);
	if (!capital) throw badRequest('You hold no country, so you have no diplomacy');

	const { results: relations } = await db
		.prepare('SELECT * FROM diplomacy_relations WHERE observer_id = ? ORDER BY trust DESC')
		.bind(capital.countryId)
		.all();

	return {
		country: capital.countryId,
		worldStanding: player.world_standing,
		warWith: await warWith(db, capital.countryId),
		relations,
		treaties: await treatiesOf(db, capital.countryId),
		sanctionsOnUs: await listSanctions(db, capital.countryId),
		sanctionsByUs: (await listSanctions(db)).filter((sanction) => sanction.imposed_by === capital.countryId),
		resolutions: await listResolutions(db, true),
		networks: await runNetworks(db, player, now_),
	};
}

export function registerDiplomacyRoutes(router: Router): void {
	// The whole picture from one player's seat: relations of their capital,
	// treaties, sanctions, open resolutions, networks and world standing.
	router.get('/api/diplomacy', async (c) => {
		const player = await requirePlayer(c);
		const now_ = now();
		return json(await diplomacyDesk(c.env.DB, player, now_));
	});

	// What country A thinks of country B.
	router.get('/api/diplomacy/relations/:a/:b', async (c) => {
		const relation = await relationOf(c.env.DB, c.params.a, c.params.b, now());
		return json(relation);
	});

	router.post('/api/diplomacy/treaties', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const kind = stringField(body, 'kind') as TreatyKind;
		if (!TREATY_KINDS.includes(kind)) throw badRequest('Unknown treaty kind', { field: 'kind' });
		const targetId = stringField(body, 'targetId');
		return idempotent(c, player.id, body, now(), async () => ({
			status: 201,
			body: await proposeTreaty(c.env.DB, player, { kind, targetId, now: now() }),
		}));
	});

	router.post('/api/diplomacy/treaties/:id/break', async (c) => {
		const player = await requirePlayer(c);
		return json(await breakTreaty(c.env.DB, player, c.params.id, now()));
	});

	router.post('/api/diplomacy/sanctions', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const targetId = stringField(body, 'targetId');
		const severity = intField(body, 'severity', { min: 1, max: 3 });
		const reason = stringField(body, 'reason', { max: 400 });
		return idempotent(c, player.id, body, now(), async () => ({
			status: 201,
			body: await imposeSanction(c.env.DB, player, { targetId, severity, reason, now: now() }),
		}));
	});

	router.post('/api/diplomacy/sanctions/:id/lift', async (c) => {
		const player = await requirePlayer(c);
		return json(await liftSanction(c.env.DB, player, c.params.id, now()));
	});

	router.get('/api/diplomacy/sanctions', async (c) => {
		return json({ sanctions: await listSanctions(c.env.DB, c.url.searchParams.get('country') ?? undefined) });
	});

	router.post('/api/diplomacy/resolutions', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const kind = stringField(body, 'kind');
		if (!RESOLUTION_KINDS.includes(kind)) throw badRequest('Unknown resolution kind', { field: 'kind' });
		const countryId = optionalStringField(body, 'countryId');
		return idempotent(c, player.id, body, now(), async () => ({
			status: 201,
			body: await proposeResolution(c.env.DB, player, {
				kind: kind as never,
				countryId: countryId ?? undefined,
				titleFa: stringField(body, 'titleFa', { max: 200 }),
				bodyFa: stringField(body, 'bodyFa', { max: 800 }),
				now: now(),
			}),
		}));
	});

	router.post('/api/diplomacy/resolutions/:id/vote', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const vote = stringField(body, 'vote') as Vote;
		if (!VOTES.includes(vote)) throw badRequest('Vote must be for, against, abstain or veto', { field: 'vote' });
		return json(await voteResolution(c.env.DB, player, c.params.id, vote, now()));
	});

	router.get('/api/diplomacy/resolutions', async (c) => {
		return json({ resolutions: await listResolutions(c.env.DB, c.url.searchParams.get('open') === '1') });
	});

	// A formal declaration of war is public and free: it costs no standing and no
	// trust, and it opens the front 24 hours later, giving the target time to dig in.
	router.post('/api/diplomacy/war-declarations', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const targetId = stringField(body, 'targetId');
		const capital = await capitalProfile(c.env.DB, player);
		if (!capital) throw badRequest('You hold no country');

		const target = await c.env.DB.prepare('SELECT owner_id FROM countries WHERE id = ?').bind(targetId).first<{ owner_id: string | null }>();
		if (!target) throw badRequest('Unknown country', { field: 'targetId' });
		if (target.owner_id === player.id) throw badRequest('You already own that country');

		const at = now();
		await declareWar(c.env.DB, player, capital.countryId, targetId, at, { penaliseTrust: false });
		const declaration = await fileDeclaration(c.env.DB, capital.countryId, targetId, at);
		await changeWorldStanding(c.env.DB, player.id, -DECLARED_WAR_STANDING_COST, at);
		return json({ declared: true, target: targetId, declaration }, { status: 201 });
	});

	router.get('/api/diplomacy/war-declarations', async (c) => {
		const player = await requirePlayer(c);
		const capital = await capitalProfile(c.env.DB, player);
		if (!capital) throw badRequest('You hold no country');
		return json({ declarations: await declarationsOf(c.env.DB, capital.countryId, now()) });
	});

	router.get('/api/diplomacy/networks', async (c) => {
		const player = await requirePlayer(c);
		return json({ networks: await networksOf(c.env.DB, player) });
	});

	router.post('/api/diplomacy/networks', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const targetId = stringField(body, 'targetId');
		const level = intField(body, 'level', { min: 1, max: 3 });
		return idempotent(c, player.id, body, now(), async () => ({
			status: 201,
			body: await establishNetwork(c.env.DB, player, { targetId, level, now: now() }),
		}));
	});
}
