/**
 * The war desk: which provinces a country has, what its infrastructure looks
 * like, what a ground invasion achieved, and what occupation pays.
 */

import { optionalPlayer, requirePlayer } from '../auth';
import { findCountry } from '../db';
import { idempotent } from '../http/idempotency';
import { notFound } from '../http/errors';
import { json } from '../http/responses';
import type { Router } from '../http/router';
import { intField, requireObject, stringField } from '../http/validate';
import { RADAR_SATELLITE_NAME, RADAR_SATELLITE_NAME_FA, RADAR_SATELLITE_PRICE } from '../config';
import { sitesOf, summariseSites } from '../services/sites';
import { servicesFor } from '../services/infrastructure';
import { buyRadarSatellite, siloViews } from '../services/silos';
import { invade, provinceViews, repairAsset, warStateOf } from '../services/war';
import { groundStateOf, launchGround, resolveDueGround } from '../services/ground';

export function registerWarRoutes(router: Router): void {
	router.get('/api/war', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		return json(await warStateOf(c.env.DB, player, now));
	});

	router.get('/api/countries/:id/provinces', async (c) => {
		const id = c.params.id ?? '';
		return json({ countryId: id, provinces: await provinceViews(c.env.DB, id) });
	});

	// The focus view: every strategic site of one country, with its real point,
	// so the globe can zoom in and a salvo can name a single target.
	router.get('/api/countries/:id/sites', async (c) => {
		const id = c.params.id ?? '';
		const country = await findCountry(c.env.DB, id);
		if (!country) throw notFound('Country not found');
		const sites = await sitesOf(c.env.DB, id);
		const viewer = await optionalPlayer(c);
		const silos = await siloViews(c.env.DB, id, viewer);
		return json({
			country: { id: country.id, name: country.name, nameFa: country.name_fa, flag: country.flag },
			sites,
			silos,
			summary: summariseSites(sites),
			// What those sites do for the country today: mood, income and the
			// oil, goods, research and sea/air access they still support.
			services: await servicesFor(c.env.DB, id),
		});
	});

	// The Lacrosse radar satellite: research first, then a heavy invoice, and
	// the buried silos of every country light up on the focus map.
	router.post('/api/logistics/radar-satellite', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		const result = await buyRadarSatellite(c.env.DB, player, now);
		return json({ boughtAt: result.boughtAt, name: RADAR_SATELLITE_NAME, nameFa: RADAR_SATELLITE_NAME_FA, price: RADAR_SATELLITE_PRICE });
	});

	router.post('/api/invasions', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const input = {
			countryId: stringField(body, 'countryId', { max: 64 }),
			provinceId: stringField(body, 'provinceId', { max: 64 }),
			tanks: intField(body, 'tanks', { min: 0, max: 100_000 }),
			troops: intField(body, 'troops', { min: 0, max: 100_000_000 }),
		};
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { invasion: input }, now, async () => ({
			status: 201,
			body: await invade(c.env.DB, player, input, now),
		}));
	});

	router.post('/api/infrastructure/repair', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const assetId = stringField(body, 'assetId', { max: 120 });
		const points = body.points === undefined ? undefined : intField(body, 'points', { min: 1, max: 100 });
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { repair: { assetId, points } }, now, async () => ({
			status: 200,
			body: await repairAsset(c.env.DB, player, { assetId, points }, now),
		}));
	});

	// The ground desk. An army is bought and lifted here, then it sails, rolls or
	// flies for a while, and only fights once it lands.
	router.get('/api/ground', async (c) => {
		const player = await requirePlayer(c);
		const now = Math.floor(Date.now() / 1000);
		await resolveDueGround(c.env.DB, now);
		return json(await groundStateOf(c.env.DB, player, now));
	});

	router.post('/api/ground/launch', async (c) => {
		const player = await requirePlayer(c);
		const body = requireObject(c.body);
		const input = {
			countryId: stringField(body, 'countryId', { max: 64 }),
			provinceId: stringField(body, 'provinceId', { max: 64 }),
			mode: stringField(body, 'mode', { max: 24 }),
			troops: intField(body, 'troops', { min: 1, max: 10_000_000 }),
			tanks: intField(body, 'tanks', { min: 0, max: 100_000 }),
		};
		const now = Math.floor(Date.now() / 1000);

		return idempotent(c, player.id, { ground: input }, now, async () => ({
			status: 201,
			body: await launchGround(c.env.DB, player, input, now),
		}));
	});
}
