import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { SATELLITE_PRICE } from '../src/config';
import { estimateLegs, greatCircleKm, landRouteExists } from '../src/services/logistics';
import { api, buy, join, useFreshDatabase } from './helpers';

useFreshDatabase();

const TEHRAN = { lat: 35.7, lon: 51.4 };
const TOKYO = { lat: 35.7, lon: 139.7 };

describe('cargo routes', () => {
	it('measures real great-circle distance and bends the road', () => {
		const air = greatCircleKm(TEHRAN, TOKYO);
		expect(air).toBeGreaterThan(7_000);
		expect(air).toBeLessThan(8_500);

		const legs = estimateLegs('iran', 'japan', TEHRAN, TOKYO, 100_000);
		const byMode = new Map(legs.map((leg) => [leg.mode, leg]));
		expect(byMode.get('sea')?.available).toBe(true);
		expect(byMode.get('sea')?.distanceKm).toBe(air);
		expect(byMode.get('land')?.available).toBe(false);
		expect(byMode.get('land')?.distanceKm).toBeGreaterThan(air);
	});

	it('orders the three ways of moving freight by speed and price', () => {
		const legs = estimateLegs('iran', 'iraq', TEHRAN, { lat: 33.3, lon: 44.4 }, 1_000_000);
		const sea = legs.find((leg) => leg.mode === 'sea');
		const land = legs.find((leg) => leg.mode === 'land');
		const air = legs.find((leg) => leg.mode === 'air');
		expect(sea && land && air).toBeTruthy();
		expect(air.seconds).toBeLessThan(land.seconds);
		expect(land.seconds).toBeLessThan(sea.seconds);
		expect(air.freight).toBeGreaterThan(land.freight);
		expect(land.freight).toBeGreaterThan(sea.freight);
	});

	it('knows who has a shore and who shares a border', () => {
		const afghan = estimateLegs('afghanistan', 'japan', { lat: 34.5, lon: 69.2 }, TOKYO, 100_000);
		expect(afghan.find((leg) => leg.mode === 'sea')?.available).toBe(false);
		expect(afghan.find((leg) => leg.mode === 'air')?.available).toBe(true);
		expect(landRouteExists('iran', 'iraq')).toBe(true);
		expect(landRouteExists('iran', 'japan')).toBe(false);
	});
});

describe('satellites and convoys', () => {
	it('sells one satellite and keeps the world traffic behind it', async () => {
		const man = await join('Trader', 'iran');

		const before = await api('/api/logistics', { token: man.token });
		expect(before.status).toBe(200);
		expect(before.body.satellite.owned).toBe(false);
		expect(before.body.satellite.price).toBe(SATELLITE_PRICE);
		expect(before.body.fighters).toEqual([]);
		expect(Object.keys(before.body.provinces).length).toBeGreaterThan(30);

		const bought = await api('/api/logistics/satellite', { method: 'POST', token: man.token, body: {} });
		expect(bought.status).toBe(201);
		expect(bought.body.owned).toBe(true);

		const again = await api('/api/logistics/satellite', { method: 'POST', token: man.token, body: {} });
		expect(again.status).toBe(409);
	});

	it('sails cargo to another country and pays out on landing', async () => {
		const man = await join('Sailor', 'iran');
		await api('/api/logistics/satellite', { method: 'POST', token: man.token, body: {} });
		await buy(man.token, 'mine', 'gold');

		const bought = await api('/api/trade', {
			method: 'POST',
			token: man.token,
			body: { commodityId: 'oil', quantity: 200, kind: 'buy' },
		});
		expect(bought.status).toBe(200);
		expect(bought.body.holding).toBeGreaterThanOrEqual(200);

		const wallet = await api('/api/me', { token: man.token });
		const moneyBefore = wallet.body.money as number;

		const sent = await api('/api/logistics/shipments', {
			method: 'POST',
			token: man.token,
			body: { commodityId: 'oil', quantity: 200, toCountryId: 'japan', mode: 'sea' },
		});
		expect(sent.status).toBe(201);
		expect(sent.body.shipment.to).toBe('japan');
		expect(sent.body.shipment.arriveAt).toBeGreaterThan(sent.body.shipment.departAt);
		expect(sent.body.holding).toBe((bought.body.holding as number) - 200);
		expect(sent.body.money).toBe(moneyBefore - (sent.body.shipment.freight as number));

		const inFlight = await api('/api/logistics', { token: man.token });
		const mine = (inFlight.body.shipments as { id: string }[]).find((row) => row.id === sent.body.shipment.id);
		expect(mine).toBeTruthy();

		await env.DB.prepare('UPDATE shipments SET arrive_at = 1 WHERE id = ?').bind(sent.body.shipment.id).run();
		const landed = await api('/api/logistics', { token: man.token });
		expect((landed.body.shipments as { id: string }[]).some((row) => row.id === sent.body.shipment.id)).toBe(false);

		const after = await api('/api/me', { token: man.token });
		expect(after.body.money).toBeGreaterThan(sent.body.money);
	});

	it('refuses a ship out of a landlocked country and a truck over the ocean', async () => {
		const man = await join('Hauler', 'afghanistan');
		const stocked = await api('/api/trade', {
			method: 'POST',
			token: man.token,
			body: { commodityId: 'oil', quantity: 50, kind: 'buy' },
		});
		expect(stocked.status).toBe(200);

		const sea = await api('/api/logistics/shipments', {
			method: 'POST',
			token: man.token,
			body: { commodityId: 'oil', quantity: 10, toCountryId: 'japan', mode: 'sea' },
		});
		expect(sea.status).toBe(409);

		const truck = await api('/api/logistics/shipments', {
			method: 'POST',
			token: man.token,
			body: { commodityId: 'oil', quantity: 10, toCountryId: 'japan', mode: 'land' },
		});
		expect(truck.status).toBe(409);

		const road = await api('/api/logistics/shipments', {
			method: 'POST',
			token: man.token,
			body: { commodityId: 'oil', quantity: 10, toCountryId: 'iran', mode: 'land' },
		});
		expect(road.status).toBe(201);
	});

	it('keeps another player’s convoy off a globe without a satellite', async () => {
		const seller = await join('Exporter', 'iran');
		const watcher = await join('Spy', 'indonesia');
		await api('/api/trade', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'oil', quantity: 100, kind: 'buy' },
		});
		const sent = await api('/api/logistics/shipments', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'oil', quantity: 20, toCountryId: 'japan', mode: 'sea' },
		});
		expect(sent.status).toBe(201);

		const blind = await api('/api/logistics', { token: watcher.token });
		expect((blind.body.shipments as unknown[]).length).toBe(0);

		await api('/api/logistics/satellite', { method: 'POST', token: watcher.token, body: {} });
		const seeing = await api('/api/logistics', { token: watcher.token });
		const ids = (seeing.body.shipments as { id: string }[]).map((row) => row.id);
		expect(ids).toContain(sent.body.shipment.id);
	});
});
