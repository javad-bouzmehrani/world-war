import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { CARGO_TIME_SCALE, CARGO_MODES, SATELLITE_PRICE } from '../src/config';
import { estimateLegs, greatCircleKm, landRouteExists, travelSeconds } from '../src/services/logistics';
import { SEA_PORTS, laneWaterShare, seaRoute } from '../src/sea-route';
import { GLOBE_COUNTRIES } from '../src/ui/globe-data';
import { api, freezeIncome, join, stock, useFreshDatabase } from './helpers';

useFreshDatabase();

const TEHRAN = { lat: 35.7, lon: 51.4 };
const TOKYO = { lat: 35.7, lon: 139.7 };

/** Every country outline the globe draws, with a bounding box for a quick reject. */
const LAND = Object.values(GLOBE_COUNTRIES).flatMap((rings) =>
	rings.map((ring) => {
		let minLon = 180;
		let maxLon = -180;
		let minLat = 90;
		let maxLat = -90;
		for (let i = 0; i < ring.length; i += 2) {
			minLon = Math.min(minLon, ring[i]);
			maxLon = Math.max(maxLon, ring[i]);
			minLat = Math.min(minLat, ring[i + 1]);
			maxLat = Math.max(maxLat, ring[i + 1]);
		}
		return { ring, minLon, maxLon, minLat, maxLat };
	})
);

function onLand(lon: number, lat: number): boolean {
	for (const poly of LAND) {
		if (poly.maxLon - poly.minLon > 300) continue; // rings that straddle the dateline
		if (lon < poly.minLon || lon > poly.maxLon || lat < poly.minLat || lat > poly.maxLat) continue;
		const ring = poly.ring;
		let inside = false;
		for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
			const xi = ring[i];
			const yi = ring[i + 1];
			const xj = ring[j];
			const yj = ring[j + 1];
			if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
		}
		if (inside) return true;
	}
	return false;
}

describe('cargo routes', () => {
	it('measures real great-circle distance and bends the road', () => {
		const air = greatCircleKm(TEHRAN, TOKYO);
		expect(air).toBeGreaterThan(7_000);
		expect(air).toBeLessThan(8_500);

		const legs = estimateLegs('iran', 'japan', TEHRAN, TOKYO, 100_000);
		const byMode = new Map(legs.map((leg) => [leg.mode, leg]));
		const sea = seaRoute('iran', 'japan');
		expect(sea.ok).toBe(true);
		expect(byMode.get('sea')?.available).toBe(true);
		expect(byMode.get('sea')?.distanceKm).toBe(sea.distanceKm);
		// A sea lane is never shorter than the great circle and leaves the map.
		expect(sea.distanceKm).toBeGreaterThan(air);
		expect(sea.distanceKm).toBeLessThan(air * 3);
		expect(laneWaterShare(sea.points)).toBeGreaterThan(0.98);
		expect(byMode.get('land')?.available).toBe(false);
		expect(byMode.get('land')?.distanceKm).toBeGreaterThan(air);
	});

	it('connects every port to the open ocean', () => {
		const missing: string[] = [];
		for (const id of Object.keys(SEA_PORTS)) {
			if (id === 'iran') continue;
			const lane = seaRoute(id, 'iran');
			if (!lane.ok) missing.push(`${id}: ${lane.reasonFa ?? ''}`);
		}
		expect(missing).toEqual([]);
	});

	it('keeps every drawn sea lane outside the country outlines', () => {
		const pairs: [string, string][] = [
			['canada', 'united-kingdom'],
			['iran', 'japan'],
			['greece', 'spain'],
			['turkey', 'egypt'],
			['united-states', 'china'],
			['indonesia', 'australia'],
		];
		const crosses: string[] = [];
		const deep: string[] = [];
		for (const [from, to] of pairs) {
			const lane = seaRoute(from, to);
			expect(lane.ok, `${from} → ${to}: ${lane.reasonFa ?? ''}`).toBe(true);
			const points = lane.points;
			const first = points[0];
			const last = points[points.length - 1];
			let run = 0;
			let runAt = '';
			for (let i = 1; i < points.length; i++) {
				const a = points[i - 1];
				const b = points[i];
				const steps = Math.max(1, Math.ceil(Math.max(Math.abs(b.lon - a.lon), Math.abs(b.lat - a.lat)) / 0.05));
				for (let s = 1; s < steps; s++) {
					const lon = a.lon + ((b.lon - a.lon) * s) / steps;
					const lat = a.lat + ((b.lat - a.lat) * s) / steps;
					// Harbours sit on the coast; leave their own cell alone.
					if (Math.hypot(lon - first.lon, lat - first.lat) < 0.45) continue;
					if (Math.hypot(lon - last.lon, lat - last.lat) < 0.45) continue;
					if (onLand(lon, lat)) {
						if (run === 0) {
							runAt = `${lon.toFixed(2)},${lat.toFixed(2)}`;
							crosses.push(`${from} → ${to} at ${runAt}`);
						}
						run += 1;
						// A 0.25° mask cannot resolve a spit narrower than its cells;
						// anything wider than ~0.35° is a real cut across land.
						if (run * 0.05 > 0.35 && !deep.includes(`${from} → ${to} at ${runAt}`)) deep.push(`${from} → ${to} at ${runAt}`);
					} else {
						run = 0;
					}
				}
			}
		}
		expect(deep, `${crosses.length} short coastal grazes allowed`).toEqual([]);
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

	it('triples the travel time of every cargo mode', () => {
		for (const mode of CARGO_MODES) {
			const base = mode.handlingSeconds + 1_000 / mode.speedKmPerSecond;
			expect(travelSeconds(mode, 1_000)).toBe(Math.round(base * CARGO_TIME_SCALE));
		}
		expect(CARGO_TIME_SCALE).toBe(3);
	});

	it('keeps every sea lane on open water all the way between the ports', () => {
		const pairs: [string, string][] = [
			['iran', 'japan'],
			['saudi-arabia', 'germany'],
			['turkey', 'egypt'],
			['united-states', 'china'],
			['greece', 'spain'],
			['brazil', 'south-africa'],
			['indonesia', 'australia'],
		];
		for (const [from, to] of pairs) {
			const lane = seaRoute(from, to);
			expect(lane.ok, `${from} → ${to}: ${lane.reasonFa ?? ''}`).toBe(true);
			expect(laneWaterShare(lane.points), `${from} → ${to}`).toBeGreaterThan(0.99);
			expect(lane.points.length, `${from} → ${to}`).toBeLessThan(400);
		}
	});

	it('carries sold cargo to the buyer and pays the seller on landing', async () => {
		const seller = await join('Exporter', 'iran');
		const buyer = await join('Importer', 'japan');
		await stock(seller.id, 'oil', 300);
		await freezeIncome(seller.id, buyer.id);

		const listed = await api('/api/trade/orders', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 200, price: 80, mode: 'sea' },
		});
		expect(listed.status).toBe(201);
		expect(listed.body.holding).toBe(100);
		expect(listed.body.order.remaining).toBe(200);

		const wallet = await api('/api/me', { token: buyer.token });
		const filled = await api(`/api/trade/orders/${listed.body.order.id}/accept`, {
			method: 'POST',
			token: buyer.token,
			body: {},
		});
		expect(filled.status).toBe(200);
		expect(filled.body.fills).toHaveLength(1);
		const fill = filled.body.fills[0];
		expect(fill.unitPrice).toBe(80);
		expect(fill.from).toBe('iran');
		expect(fill.to).toBe('japan');
		expect(fill.mode).toBe('sea');

		const spent = await api('/api/me', { token: buyer.token });
		expect((wallet.body.money as number) - (spent.body.money as number)).toBe(200 * 80);

		const traffic = await api('/api/logistics', { token: seller.token });
		expect((traffic.body.shipments as unknown[]).length).toBe(1);
		const ship = (traffic.body.shipments as { route?: [number, number][] }[])[0];
		expect(ship.route?.length ?? 0).toBeGreaterThan(2);
		expect(laneWaterShare((ship.route ?? []).map(([lon, lat]) => ({ lon, lat })))).toBeGreaterThan(0.98);

		const sellerBefore = (await api('/api/me', { token: seller.token })).body.money as number;
		await env.DB.prepare('UPDATE shipments SET arrive_at = 1 WHERE trade_id = ?').bind(fill.tradeId).run();
		const landed = await api('/api/logistics', { token: seller.token });
		expect((landed.body.shipments as unknown[]).length).toBe(0);

		const sellerAfter = (await api('/api/me', { token: seller.token })).body.money as number;
		expect(sellerAfter).toBe(sellerBefore + 200 * 80 - fill.fee - fill.freight);

		const warehouse = await env.DB.prepare(
			'SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = ?',
		)
			.bind(buyer.id, 'oil')
			.first<{ quantity: number }>();
		expect(warehouse?.quantity).toBe(200);
	});

	it('leaves a sea order unmatched when the seller has no shore on the way', async () => {
		const seller = await join('Hauler', 'afghanistan');
		const buyer = await join('Islander', 'japan');
		await stock(seller.id, 'oil', 50);

		const listed = await api('/api/trade/orders', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 10, price: 80, mode: 'sea' },
		});
		expect(listed.status).toBe(201);

		const took = await api(`/api/trade/orders/${listed.body.order.id}/accept`, {
			method: 'POST',
			token: buyer.token,
			body: {},
		});
		expect(took.status).toBe(409);

		const board = await api('/api/trade', { token: buyer.token });
		expect(board.body.requests).toHaveLength(1);

		const cancelled = await api(`/api/trade/orders/${listed.body.order.id}/cancel`, {
			method: 'POST',
			token: seller.token,
		});
		expect(cancelled.status).toBe(200);
		const warehouse = await env.DB.prepare(
			'SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = ?',
		)
			.bind(seller.id, 'oil')
			.first<{ quantity: number }>();
		expect(warehouse?.quantity).toBe(50);
	});

	it('keeps another player’s convoy off a globe without a satellite', async () => {
		const seller = await join('Exporter', 'iran');
		const buyer = await join('Importer', 'japan');
		const watcher = await join('Spy', 'indonesia');
		await stock(seller.id, 'oil', 100);

		const listed = await api('/api/trade/orders', {
			method: 'POST',
			token: seller.token,
			body: { commodityId: 'oil', side: 'sell', quantity: 20, price: 80, mode: 'sea' },
		});
		const taken = await api(`/api/trade/orders/${listed.body.order.id}/accept`, {
			method: 'POST',
			token: buyer.token,
			body: {},
		});
		expect(taken.body.fills).toHaveLength(1);

		const blind = await api('/api/logistics', { token: watcher.token });
		expect((blind.body.shipments as unknown[]).length).toBe(0);

		await api('/api/logistics/satellite', { method: 'POST', token: watcher.token, body: {} });
		const seeing = await api('/api/logistics', { token: watcher.token });
		expect((seeing.body.shipments as unknown[]).length).toBe(1);
	});
});
