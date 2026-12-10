/**
 * The war diary of one country: what reached it, what it sent, and what came
 * out of either. Landings that are due are settled first, so a player who opens
 * the log right after a salvo's flight time sees the landing, not an empty page.
 */

import { requirePlayer } from '../auth';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { resolveDueStrikes } from '../services/combat';
import { resolveDueGround } from '../services/ground';
import { warLog } from '../services/warlog';

export function registerWarlogRoutes(router: Router): void {
	router.get('/api/log', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		await resolveDueStrikes(c.env.DB, now);
		await resolveDueGround(c.env.DB, now);
		const entries = await warLog(c.env.DB, player);
		return json({ now, entries });
	});
}
