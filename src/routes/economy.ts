/**
 * The economic controls a player has: the world market, World Bank credit and
 * the tax rate their own people pay.
 */

import { requirePlayer } from '../auth';
import { TAX_RATE_MAX_CENTS } from '../config';
import type { PlayerRow } from '../db';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { intField, requireObject } from '../http/validate';
import { loanStatus, repayLoan, takeLoan } from '../services/bank';
import { accrueIncome } from '../services/economy';
import { marketQuotes } from '../services/market';
import { buildPlayerView } from '../services/players';
import { taxPreview } from '../services/taxes';

export async function bankDesk(db: D1Database, player: PlayerRow, now: number): Promise<Record<string, unknown>> {
	const accrued = await accrueIncome(db, player, now);
	const status = await loanStatus(db, accrued.debt, accrued.incomePerDay);
	return { ...status, money: accrued.player.money };
}

export function taxDesk(
	db: D1Database,
	player: PlayerRow,
	cents: number,
	now: number,
): ReturnType<typeof taxPreview> {
	return taxPreview(db, player, cents, now);
}

export function registerEconomyRoutes(router: Router): void {
	router.get('/api/market', async (c) => json(await marketQuotes(c.env.DB, Math.floor(Date.now() / 1000))));

	router.get('/api/bank', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		return json(await bankDesk(c.env.DB, player, now));
	});

	router.post('/api/bank/borrow', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const amount = intField(body, 'amount', { min: 1 });
		const now = Math.floor(Date.now() / 1000);
		const accrued = await accrueIncome(c.env.DB, player, now);
		const result = await takeLoan(c.env.DB, accrued.player, amount, now, accrued.incomePerDay);
		return json(result, { status: 201 });
	});

	router.post('/api/bank/repay', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const amount = intField(body, 'amount', { min: 1 });
		const now = Math.floor(Date.now() / 1000);
		const accrued = await accrueIncome(c.env.DB, player, now);
		const result = await repayLoan(c.env.DB, accrued.player, amount, now, accrued.incomePerDay);
		return json(result);
	});

	// What a rate would do before it is saved: the take per day and the mood the
	// people settle at, so the slider can show the cost of every step.
	router.get('/api/policy/tax', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		const raw = c.url.searchParams.get('cents');
		const asked = raw === null ? NaN : Number(raw);
		const cents = Number.isFinite(asked) ? asked : player.tax_rate_cents;
		return json(await taxDesk(c.env.DB, player, cents, now));
	});

	router.post('/api/policy/tax', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const cents = intField(body, 'cents', { min: 0, max: TAX_RATE_MAX_CENTS });
		const now = Math.floor(Date.now() / 1000);

		await c.env.DB.prepare('UPDATE players SET tax_rate_cents = ? WHERE id = ?').bind(cents, player.id).run();
		const view = await buildPlayerView(c.env.DB, { ...player, tax_rate_cents: cents }, now);
		return json({
			taxRateCents: view.taxRateCents,
			taxPerDay: view.taxPerDay,
			incomePerDay: view.incomePerDay,
			preview: await taxPreview(c.env.DB, { ...player, tax_rate_cents: cents }, cents, now),
		});
	});
}
