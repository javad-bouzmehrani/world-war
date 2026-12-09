import { LEADERBOARD_SIZE } from '../config';
import { requirePlayer } from '../auth';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { requireObject, stringField } from '../http/validate';
import { listStrikes, recentBattles, resolveDueStrikes } from '../services/combat';
import { resolveDueGround } from '../services/ground';
import { getCountrySummary } from '../services/countries';
import { satelliteOf } from '../services/logistics';
import { buildPlayerView, joinGame, leaderboard } from '../services/players';

const NAME_PATTERN = /^[\p{L}\p{N} ._-]{2,24}$/u;
const CODE_PATTERN = /^[A-Z0-9-]{4,32}$/;

export function registerPlayerRoutes(router: Router): void {
	router.post('/api/players', async (c) => {
		const body = requireObject(c.body);
		const name = stringField(body, 'name', { min: 2, max: 24, pattern: NAME_PATTERN });
		const referralCode = stringField(body, 'referralCode', { min: 4, max: 32, pattern: CODE_PATTERN });
		const now = Math.floor(Date.now() / 1000);

		const result = await joinGame(c.env.DB, { name, referralCode }, now);
		const country = await getCountrySummary(c.env.DB, result.country.id, now);
		return json(
			{
				token: result.token,
				player: { id: result.player.id, name: result.player.name, money: result.player.money },
				country,
			},
			{ status: 201 },
		);
	});

	router.get('/api/me', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		return json(await buildPlayerView(c.env.DB, player, now));
	});

	router.get('/api/leaderboard', async (c) => {
		return json({ entries: await leaderboard(c.env.DB, LEADERBOARD_SIZE) });
	});

	router.get('/api/attacks', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		const limit = Math.min(Math.max(Number(c.url.searchParams.get('limit') ?? 20), 1), 50);
		// Reading the war also moves it: every salvo that has had its flight
		// time lands here, and the reporter sees the fresh battle reports.
		const landed = await resolveDueStrikes(c.env.DB, now);
		// Ground lifts land on the same clock: an army that has arrived fights.
		const groundLanded = await resolveDueGround(c.env.DB, now);
		const recon = await satelliteOf(c.env.DB, player.id, 'recon');
		return json({
			now,
			landed,
			groundLanded,
			battles: await recentBattles(c.env.DB, player.id, limit),
			missiles: await listStrikes(c.env.DB, player, now, recon.owned),
		});
	});
}
