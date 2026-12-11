import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { COMMODITIES } from '../src/services/industry';
import { api, buy, freezeIncome, join, useFreshDatabase } from './helpers';

useFreshDatabase();

describe('parliament and laws', () => {
	it('opens a chamber whose benches add up to a hundred seats', async () => {
		const player = await join('Chamber', 'iran');
		const response = await api('/api/parliament', { token: player.token });

		expect(response.status).toBe(200);
		expect(response.body.countryId).toBe('iran');
		expect(response.body.seatsTotal).toBe(100);
		const seats = response.body.parties.reduce((sum: number, party: any) => sum + party.seats, 0);
		expect(seats).toBe(100);
		expect(response.body.catalogue.length).toBeGreaterThan(4);
	});

	it('passes a popular law and keeps its daily effect', async () => {
		const player = await join('Reformer', 'iran');
		const vote = await api('/api/laws', { method: 'POST', body: { lawId: 'healthcare' }, token: player.token });

		expect(vote.status).toBe(200);
		expect(vote.body.passed).toBe(true);
		expect(vote.body.votes.for).toBeGreaterThanOrEqual(51);
		expect(vote.body.cost).toBeGreaterThan(0);

		const bonus = await api('/api/laws/bonus', { token: player.token });
		expect(bonus.body.active).toContain('healthcare');
		expect(bonus.body.manpowerPct).toBe(6);
	});

	it('votes down a law the chamber hates', async () => {
		const player = await join('Watcher', 'iran');
		const vote = await api('/api/laws', { method: 'POST', body: { lawId: 'surveillance' }, token: player.token });

		expect(vote.status).toBe(200);
		expect(vote.body.passed).toBe(false);
		expect(vote.body.votes.for).toBeLessThan(51);

		const bonus = await api('/api/laws/bonus', { token: player.token });
		expect(bonus.body.active).toEqual([]);
	});

	it('404s a chamber that does not exist and 400s an unknown law', async () => {
		const player = await join('Ghost', 'iran');
		const missing = await api('/api/parliament/atlantis', { token: player.token });
		expect(missing.status).toBe(404);

		const bogus = await api('/api/laws', { method: 'POST', body: { lawId: 'nonsense' }, token: player.token });
		expect(bogus.status).toBe(400);
	});
});

describe('alliances', () => {
	it('founds a bloc, takes a member and answers an attack on that member', async () => {
		const founder = await join('Founder', 'iran');
		const member = await join('Member', 'japan');
		const aggressor = await join('Aggressor', 'iraq');
		// An alliance is signed on trust: eighty points before a flag joins.
		for (const [a, b] of [
			['iran', 'japan'],
			['japan', 'iran'],
		]) {
			await env.DB.prepare(
				`INSERT INTO diplomacy_relations (observer_id, subject_id, trust, at_war, updated_at) VALUES (?, ?, 85, 0, 0)
				 ON CONFLICT (observer_id, subject_id) DO UPDATE SET trust = 85`,
			)
				.bind(a, b)
				.run();
		}

		const bloc = await api('/api/blocs', {
			method: 'POST',
			body: { nameFa: 'پیمان خلیج', kind: 'defense' },
			token: founder.token,
		});
		expect(bloc.status).toBe(201);
		expect(bloc.body.members).toHaveLength(1);

		const joined = await api(`/api/blocs/${bloc.body.id}/join`, { method: 'POST', token: member.token });
		expect(joined.status).toBe(200);
		expect(joined.body.members).toHaveLength(2);

		const answered = await api(`/api/blocs/${bloc.body.id}/defend`, {
			method: 'POST',
			body: { targetCountryId: member.countryId },
			token: aggressor.token,
		});
		expect(answered.status).toBe(200);
		expect(answered.body.allies).toHaveLength(1);
		expect(answered.body.allies[0].playerId).toBe(founder.id);
	});

	it('refuses to found a bloc without the treasury', async () => {
		const poor = await join('Poor', 'iran');
		await env.DB.prepare('UPDATE players SET money = 0 WHERE id = ?').bind(poor.id).run();

		const response = await api('/api/blocs', {
			method: 'POST',
			body: { nameFa: 'Empty Pact', kind: 'defense' },
			token: poor.token,
		});
		expect(response.status).toBe(402);
	});
});

describe('blackmail', () => {
	it('demands money and the target accepts the daily payments', async () => {
		const boss = await join('Boss', 'iran');
		const victim = await join('Victim', 'iraq');

		const demand = await api('/api/demands', {
			method: 'POST',
			body: { toPlayerId: victim.id, terms: { moneyPerDay: 1_000_000, days: 5 } },
			token: boss.token,
		});
		expect(demand.status).toBe(201);
		expect(demand.body.status).toBe('demanded');

		const desk = await api('/api/demands', { token: victim.token });
		expect(desk.body.demandsToMe.length).toBe(1);
		expect(desk.body.demandsToMe[0].terms.moneyPerDay).toBe(1_000_000);

		const answer = await api(`/api/demands/${demand.body.id}/answer`, {
			method: 'POST',
			body: { answer: 'pay' },
			token: victim.token,
		});
		expect(answer.status).toBe(200);
		expect(answer.body.paid).toBe(true);

		const after = await api('/api/demands', { token: boss.token });
		expect(after.body.tributes.length).toBe(1);
		expect(after.body.tributes[0].remainingDays).toBe(5);
	});

	it('pays the demanded money every day the blackmail lasts', async () => {
		const payer = await join('Payer', 'iraq');
		const boss = await join('Boss', 'iran');
		const demand = await api('/api/demands', {
			method: 'POST',
			body: { toPlayerId: payer.id, terms: { moneyPerDay: 2_000_000, days: 3 } },
			token: boss.token,
		});
		await api(`/api/demands/${demand.body.id}/answer`, { method: 'POST', body: { answer: 'pay' }, token: payer.token });

		await env.DB.prepare('UPDATE tribute_obligations SET created_at = 0').run();
		const paid = await api('/api/tributes/collect', { method: 'POST', token: payer.token });

		expect(paid.status).toBe(200);
		expect(paid.body.paidMoney).toBe(2_000_000);
		expect(paid.body.tributes[0].remainingDays).toBe(2);
	});

	it('turns a refusal into a declared war', async () => {
		const boss = await join('Boss', 'iran');
		const victim = await join('Victim', 'iraq');
		const demand = await api('/api/demands', {
			method: 'POST',
			body: { toPlayerId: victim.id, terms: { oilPerDay: 100, days: 4 } },
			token: boss.token,
		});

		const refused = await api(`/api/demands/${demand.body.id}/answer`, {
			method: 'POST',
			body: { answer: 'refuse' },
			token: victim.token,
		});
		expect(refused.status).toBe(200);
		expect(refused.body.paid).toBe(false);

		const diplomacy = await api('/api/diplomacy', { token: victim.token });
		expect(diplomacy.body.warWith.length).toBeGreaterThan(0);
	});

	it('refuses an answer from somebody the demand was not for', async () => {
		const a = await join('Alpha', 'iran');
		const b = await join('Beta', 'iraq');
		const c = await join('Gamma', 'japan');
		const demand = await api('/api/demands', {
			method: 'POST',
			body: { toPlayerId: b.id, terms: { moneyPerDay: 500_000, days: 3 } },
			token: a.token,
		});

		const stolen = await api(`/api/demands/${demand.body.id}/answer`, {
			method: 'POST',
			body: { answer: 'pay' },
			token: c.token,
		});
		expect(stolen.status).toBe(409);
	});
});

describe('cyber operations', () => {
	it('refuses an operation without the research programme', async () => {
		const player = await join('Hacker', 'iran');
		const response = await api('/api/cyber', {
			method: 'POST',
			body: { targetCountryId: 'japan', kind: 'sabotage' },
			token: player.token,
		});
		expect(response.status).toBe(409);
	});

	it('runs an operation once the programme is complete and charges for it', async () => {
		const player = await join('Ghost', 'iran');
		await freezeIncome(player.id);
		await env.DB.prepare(
			`INSERT INTO research (player_id, tech_id, progress_bp, started_at, completed_at) VALUES (?, 'cyber-warfare', 10000, 0, 0)`,
		)
			.bind(player.id)
			.run();
		const before = await api('/api/me', { token: player.token });

		const response = await api('/api/cyber', {
			method: 'POST',
			body: { targetCountryId: 'japan', kind: 'sabotage' },
			token: player.token,
		});
		expect(response.status).toBe(200);
		expect(response.body.cost).toBe(25_000_000);
		expect(typeof response.body.exposed).toBe('boolean');

		const after = await api('/api/me', { token: player.token });
		expect(after.body.money).toBe(before.body.money - 25_000_000);

		const again = await api('/api/cyber', {
			method: 'POST',
			body: { targetCountryId: 'japan', kind: 'sabotage' },
			token: player.token,
		});
		expect(again.status).toBe(409);
	});
});

describe('commodities and industry', () => {
	it('lists every commodity with a price and a production figure', async () => {
		const player = await join('Trader', 'saudi-arabia');
		const response = await api('/api/trade', { token: player.token });

		expect(response.status).toBe(200);
		// Every commodity in the world reaches the board, including the crops and
		// the goods the factories make.
		expect(response.body.commodities).toHaveLength(COMMODITIES.length);
		expect(response.body.commodities.map((row: any) => row.id)).toEqual(
			expect.arrayContaining(['oil', 'rice', 'barley', 'feed', 'malt']),
		);
		const oil = response.body.commodities.find((row: any) => row.id === 'oil');
		expect(oil.worldPrice).toBeGreaterThan(0);
		expect(oil.production).toBeGreaterThan(0);
		expect(oil.lastPrice).toBeNull();
		expect(response.body.requests).toEqual([]);
	});

	it('holds a buy order in escrow until somebody sells to it', async () => {
		const player = await join('Broker', 'saudi-arabia');
		await freezeIncome(player.id);
		const instant = await api('/api/trade', {
			method: 'POST',
			body: { commodityId: 'oil', quantity: 10, kind: 'buy' },
			token: player.token,
		});
		expect(instant.status).toBe(404);

		const before = await api('/api/me', { token: player.token });
		const order = await api('/api/trade/orders', {
			method: 'POST',
			body: { commodityId: 'oil', side: 'buy', quantity: 10, price: 80 },
			token: player.token,
		});
		expect(order.status).toBe(201);
		expect(order.body.order.remaining).toBe(10);
		expect(order.body.holding).toBe(0);

		const after = await api('/api/me', { token: player.token });
		expect((before.body.money as number) - (after.body.money as number)).toBe(800);

		const market = await api('/api/trade', { token: player.token });
		expect(market.body.escrow).toBe(800);
		expect(market.body.orders[0].price).toBe(80);
	});

	it('builds a production line and reports it', async () => {
		const player = await join('Maker', 'iran');
		const line = await api('/api/production', {
			method: 'POST',
			body: { itemId: 'missile_1' },
			token: player.token,
		});
		expect(line.status).toBe(201);
		expect(line.body.ratePerDay).toBe(6);

		const view = await api('/api/industry', { token: player.token });
		expect(view.body.lines).toHaveLength(1);
		expect(view.body.lines[0].itemId).toBe('missile_1');

		const rejected = await api('/api/production', {
			method: 'POST',
			body: { itemId: 'mine_gold' },
			token: player.token,
		});
		expect(rejected.status).toBe(400);
	});

	it('starts a research programme once', async () => {
		const player = await join('Scientist', 'iran');
		const started = await api('/api/research', {
			method: 'POST',
			body: { techId: 'missile-guidance' },
			token: player.token,
		});
		expect(started.status).toBe(201);
		expect(started.body.progressPct).toBe(0);

		const duplicate = await api('/api/research', {
			method: 'POST',
			body: { techId: 'missile-guidance' },
			token: player.token,
		});
		expect(duplicate.status).toBe(409);

		const view = await api('/api/research', { token: player.token });
		expect(view.body.techs.find((tech: any) => tech.id === 'missile-guidance').progressPct).toBe(0);
	});
});

describe('geography', () => {
	it('measures the great-circle distance between two capitals', async () => {
		const player = await join('Navigator', 'iran');
		const response = await api('/api/geo/iran/japan', { token: player.token });

		expect(response.status).toBe(200);
		expect(response.body.distanceKm).toBeGreaterThan(6_500);
		expect(response.body.distanceKm).toBeLessThan(8_500);
	});
});

describe('economy integration', () => {
	it('counts export income and the law bonus in the daily numbers', async () => {
		const player = await join('Exporter', 'saudi-arabia');
		await buy(player.token, 'mine_oil', 1);
		const before = await api('/api/me', { token: player.token });

		await api('/api/laws', { method: 'POST', body: { lawId: 'deregulation' }, token: player.token });
		const after = await api('/api/me', { token: player.token });

		expect(before.body.exportPerDay).toBeGreaterThan(0);
		expect(after.body.taxPerDay).toBeGreaterThan(0);
		expect(after.body.laws.active).toContain('deregulation');
	});
});
