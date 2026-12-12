/**
 * The utility network: where the water, power and gas lines stand, and what one
 * more level of any of them costs. Buying is instant; the money is taken here.
 */
import { requirePlayer } from '../auth';
import { UTILITY_KINDS, type UtilityKind } from '../config';
import { badRequest, insufficientFunds } from '../http/errors';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { requireObject, stringField } from '../http/validate';
import { accrueIncome } from '../services/economy';
import { capitalProfile } from '../services/profiles';
import { upgradeUtility, utilitySetup, utilityPrice } from '../services/utilities';
import { findPlayer } from '../db';

function kindField(body: Record<string, unknown>): UtilityKind {
	const kind = stringField(body, 'kind', { max: 16 });
	if (!(UTILITY_KINDS as readonly string[]).includes(kind)) {
		throw badRequest('نوع شبکه را انتخاب کن: آب، برق یا گاز.', { field: 'kind' });
	}
	return kind as UtilityKind;
}

export function registerUtilityRoutes(router: Router): void {
	router.get('/api/utilities', async (c) => {
		const player = await requirePlayer(c);
		await accrueIncome(c.env.DB, player, Math.floor(Date.now() / 1000));
		const fresh = await findPlayer(c.env.DB, player.id);
		const profile = await capitalProfile(c.env.DB, player);
		const setup = profile ? await utilitySetup(c.env.DB, profile) : null;
		return json({ money: fresh?.money ?? 0, utilities: setup });
	});

	router.post('/api/utilities/upgrade', async (c) => {
		const player = await requirePlayer(c);
		const kind = kindField(requireObject(c.body));
		const now = Math.floor(Date.now() / 1000);
		await accrueIncome(c.env.DB, player, now);
		const fresh = await findPlayer(c.env.DB, player.id);
		const money = fresh?.money ?? 0;
		const profile = await capitalProfile(c.env.DB, player);
		if (!profile) throw badRequest('اول یک کشور بردار.');
		const setup = await utilitySetup(c.env.DB, profile);
		const current = setup.kinds.find((row) => row.kind === kind);
		const price = current?.price ?? utilityPrice(current?.level ?? 0);
		if (money < price) {
			throw insufficientFunds(`ساخت این سطح ${price.toLocaleString('en-US')} دلار می‌خواهد.`);
		}
		await c.env.DB.prepare('UPDATE players SET money = money - ? WHERE id = ?').bind(price, player.id).run();
		const upgraded = await upgradeUtility(c.env.DB, profile, kind, now);
		return json({ money: money - price, spent: price, utilities: upgraded });
	});
}
