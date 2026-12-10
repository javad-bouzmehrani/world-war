import { MAX_MISSILES_PER_ATTACK } from '../config';
import { requirePlayer } from '../auth';
import { idempotent } from '../http/idempotency';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { arrayField, intField, requireObject, stringField } from '../http/validate';
import { launchAttack } from '../services/combat';

export function registerCombatRoutes(router: Router): void {
	router.post('/api/attacks', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const countryId = stringField(body, 'countryId', { max: 64 });
		const missiles = arrayField(body, 'missiles').map((entry) => {
			const missile = requireObject(entry);
			return {
				itemId: stringField(missile, 'itemId', { max: 40 }),
				quantity: intField(missile, 'quantity', { min: 1, max: MAX_MISSILES_PER_ATTACK }),
			};
		});
		const now = Math.floor(Date.now() / 1000);
		// Optional aiming: name the refineries, power plants, ports, airports and
		// barracks the missiles should fall on. Without it, the old country-wide
		// barrage is unchanged.
		const targets = Array.isArray(body.targets)
			? body.targets.map((entry) => {
					const target = requireObject(entry);
					return {
						assetId: target.assetId === undefined ? undefined : stringField(target, 'assetId', { max: 120 }),
						provinceId: target.provinceId === undefined ? undefined : stringField(target, 'provinceId', { max: 64 }),
						kind: target.kind === undefined ? undefined : stringField(target, 'kind', { max: 40 }),
						siloId: target.siloId === undefined ? undefined : stringField(target, 'siloId', { max: 120 }),
					};
				})
			: undefined;

		return idempotent(c, player.id, { countryId, missiles, targets }, now, async () => ({
			status: 201,
			body: await launchAttack(c.env.DB, player, { countryId, missiles, targets }, now),
		}));
	});
}
