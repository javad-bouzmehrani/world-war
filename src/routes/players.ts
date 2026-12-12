import { LEADERBOARD_SIZE } from '../config';
import { requirePlayer } from '../auth';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { listStrikes, recentBattles, resolveDueStrikes } from '../services/combat';
import { resolveDueGround } from '../services/ground';
import { satelliteOf } from '../services/logistics';
import { buildPlayerView, leaderboard } from '../services/players';

export function registerPlayerRoutes(router: Router): void {
	router.get('/api/me', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		return json(await buildPlayerView(c.env.DB, player, now));
	});

	router.get('/api/leaderboard', async (c) => {
		const player = await requirePlayer(c);
		const room = (player as { room_id?: string | null }).room_id ?? null;
		return json({ entries: await leaderboard(c.env.DB, LEADERBOARD_SIZE, room) });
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
