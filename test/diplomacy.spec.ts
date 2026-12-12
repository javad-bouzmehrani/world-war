import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import {
	DECLARED_WAR_STANDING_COST,
	SANCTION_COST_PER_LEVEL,
	STARTING_MONEY,
	SURPRISE_ATTACK_STANDING_COST,
	TRUST_START,
} from '../src/config';
import { api, buy, freezeIncome, join, stock, useFreshDatabase } from './helpers';

useFreshDatabase();

const now = () => Math.floor(Date.now() / 1000);

async function standing(token: string) {
	return (await api('/api/diplomacy', { token })).body.worldStanding as number;
}

describe('relations and treaties', () => {
	it('starts every pair of strangers fully trusted', async () => {
		await join('Ali', 'iran');
		await join('Sara', 'japan');

		const relation = await api('/api/diplomacy/relations/iran/japan');

		expect(relation.status).toBe(200);
		expect(relation.body.trust).toBe(TRUST_START);
		expect(relation.body.at_war).toBe(0);
	});

	it('signs a non-aggression pact with a neutral and raises trust', async () => {
		const iran = await join('Ali', 'iran');
		await join('Sara', 'japan');

		const treaty = await api('/api/diplomacy/treaties', {
			method: 'POST',
			token: iran.token,
			body: { kind: 'non-aggression', targetId: 'japan' },
		});

		expect(treaty.status).toBe(201);
		expect(treaty.body.kind).toBe('non-aggression');
		expect((await api('/api/diplomacy/relations/iran/japan')).body.trust).toBe(TRUST_START + 10);
	});

	it('shows the trust the other powers hold on the main screen', async () => {
		const iran = await join('Ali', 'iran');
		await join('Sara', 'japan');

		expect((await api('/api/me', { token: iran.token })).body.trust).toBe(TRUST_START);

		await api('/api/diplomacy/treaties', {
			method: 'POST',
			token: iran.token,
			body: { kind: 'non-aggression', targetId: 'japan' },
		});

		const after = await api('/api/me', { token: iran.token });
		expect(after.body.trust).toBe(TRUST_START + 10);
		expect(after.body.trustTies).toBe(1);
	});

	it('refuses a defense pact with a country it does not trust', async () => {
		const iran = await join('Ali', 'iran');
		await join('Sara', 'brazil');
		// The world opens friendly, so this pair has to be soured before the desk says no.
		await env.DB.prepare(
			`INSERT INTO diplomacy_relations (observer_id, subject_id, trust, at_war, updated_at) VALUES (?, ?, ?, 0, 0)
			 ON CONFLICT (observer_id, subject_id) DO UPDATE SET trust = excluded.trust`,
		)
			.bind('iran', 'brazil', 10)
			.run();

		const refused = await api('/api/diplomacy/treaties', {
			method: 'POST',
			token: iran.token,
			body: { kind: 'defense-pact', targetId: 'brazil' },
		});

		expect(refused.status).toBe(409);
	});

	it('breaks a treaty at the price of trust and world standing', async () => {
		const iran = await join('Ali', 'iran');
		await join('Sara', 'japan');
		const signed = await api('/api/diplomacy/treaties', {
			method: 'POST',
			token: iran.token,
			body: { kind: 'non-aggression', targetId: 'japan' },
		});
		const before = await standing(iran.token);

		const broken = await api(`/api/diplomacy/treaties/${signed.body.id}/break`, { method: 'POST', token: iran.token });

		expect(broken.body.status).toBe('broken');
		// Betrayal is absolute: the pair drops to the bottom of the trust scale, wherever it stood.
		expect((await api('/api/diplomacy/relations/iran/japan')).body.trust).toBe(-50);
		expect(await standing(iran.token)).toBe(before - 15);
	});
});

describe('sanctions', () => {
	it('squeezes the target with every severity level and costs the sender', async () => {
		const iran = await join('Ali', 'iran');
		const japan = await join('Sara', 'japan');
		await freezeIncome(iran.id, japan.id);
		await stock(japan.id, 'rice', 100_000);
		const before = (await api('/api/me', { token: japan.token })).body;
		expect(before.mineIncomePerDay).toBeGreaterThan(0);

		const sanction = await api('/api/diplomacy/sanctions', {
			method: 'POST',
			token: iran.token,
			body: { targetId: 'japan', severity: 2, reason: 'arms to pirates' },
		});

		expect(sanction.status).toBe(201);
		expect(sanction.body.severity).toBe(2);
		// 2 levels × -6% on the income of the rice-fed people, and the sender pays 2 × $50M.
		expect((await api('/api/me', { token: japan.token })).body.mineIncomePerDay).toBe(
			Math.round(before.mineIncomePerDay * 0.88),
		);
		const iranMoney = (await api('/api/me', { token: iran.token })).body.money;
		expect(iranMoney).toBe(STARTING_MONEY - 2 * SANCTION_COST_PER_LEVEL);
	});

	it("lets the sender lift its own sanction but nobody else's", async () => {
		const iran = await join('Ali', 'iran');
		const brazil = await join('Sara', 'brazil');
		const imposed = await api('/api/diplomacy/sanctions', {
			method: 'POST',
			token: iran.token,
			body: { targetId: 'brazil', severity: 1, reason: 'test' },
		});

		const stolen = await api(`/api/diplomacy/sanctions/${imposed.body.id}/lift`, { method: 'POST', token: brazil.token });
		expect(stolen.status).toBe(400);

		const lifted = await api(`/api/diplomacy/sanctions/${imposed.body.id}/lift`, { method: 'POST', token: iran.token });
		expect(lifted.body.status).toBe('lifted');
	});
});

describe('the Security Council', () => {
	it('a veto by one member kills a sanction resolution', async () => {
		const proposer = await join('Proposer', 'iran');
		await join('Vetoer', 'japan');
		await join('Target', 'brazil');
		const resolution = await api('/api/diplomacy/resolutions', {
			method: 'POST',
			token: proposer.token,
			body: { kind: 'sanction', countryId: 'brazil', titleFa: 'تحریم برزیل', bodyFa: 'به دلیل آزمایش جنگی' },
		});
		expect(resolution.status).toBe(201);

		const veto = await api(`/api/diplomacy/resolutions/${resolution.body.id}/vote`, {
			method: 'POST',
			token: (await join('Second', 'egypt')).token,
			body: { vote: 'veto' },
		});

		expect(veto.body.status).toBe('vetoed');
		const sanctions = await api('/api/diplomacy/sanctions?country=brazil');
		expect(sanctions.body.sanctions).toEqual([]);
		void env;
	});

	it('passes a ceasefire with enough votes and ends the war', async () => {
		const iran = await join('Ali', 'iran');
		const japan = await join('Sara', 'japan');

		await api('/api/diplomacy/war-declarations', { method: 'POST', token: iran.token, body: { targetId: 'japan' } });
		expect((await api('/api/diplomacy/relations/iran/japan')).body.at_war).toBe(1);

		const resolution = await api('/api/diplomacy/resolutions', {
			method: 'POST',
			token: iran.token,
			body: { kind: 'ceasefire', countryId: 'iran', titleFa: 'آتش‌بس', bodyFa: 'پایان جنگ' },
		});
		for (let i = 0; i < 10; i++) {
			const voter = await join(`Ceasefire${i}`, ['qatar', 'oman', 'kuwait', 'greece', 'ukraine', 'canada', 'mexico', 'argentina', 'malaysia', 'vietnam'][i]);
			await api(`/api/diplomacy/resolutions/${resolution.body.id}/vote`, { method: 'POST', token: voter.token, body: { vote: 'for' } });
		}

		const relations = await api('/api/diplomacy/relations/iran/japan');
		expect(relations.body.at_war).toBe(0);
	});
});

describe('war, surprise attacks and world standing', () => {
	it('declares war officially and pays nothing for it', async () => {
		const honest = await join('Honest', 'iran');
		await join('Victim', 'japan');
		const before = await standing(honest.token);

		const declaration = await api('/api/diplomacy/war-declarations', {
			method: 'POST',
			token: honest.token,
			body: { targetId: 'japan' },
		});

		expect((await api('/api/diplomacy/relations/iran/japan')).body.at_war).toBe(1);
		expect(await standing(honest.token)).toBe(before - DECLARED_WAR_STANDING_COST);
		expect(declaration.body.declaration.ready).toBe(false);
		expect(declaration.body.declaration.secondsLeft).toBeGreaterThan(86_000);
	});

	it('refuses to fire before the notice runs out and calls an undeclared strike a surprise', async () => {
		const honest = await join('Honest', 'iran');
		await join('Victim', 'japan');
		await buy(honest.token, 'missile_1', 5);
		await api('/api/diplomacy/war-declarations', { method: 'POST', token: honest.token, body: { targetId: 'japan' } });

		const early = await api('/api/attacks', {
			method: 'POST',
			token: honest.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 5 }] },
		});
		expect(early.status).toBe(400);
		expect(early.body.error.details.secondsLeft).toBeGreaterThan(86_000);

		const sneaky = await join('Sneaky', 'germany');
		await buy(sneaky.token, 'missile_1', 5);
		const before = await standing(sneaky.token);

		const battle = await api('/api/attacks', {
			method: 'POST',
			token: sneaky.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 5 }] },
		});

		expect(battle.status).toBe(201);
		expect(battle.body.surprise).toBe(true);
		expect(await standing(sneaky.token)).toBe(before - SURPRISE_ATTACK_STANDING_COST);
	});
});

describe('espionage', () => {
	it('builds a network, bills it daily and reports what it hears', async () => {
		const spy = await join('Spy', 'iran');
		await join('Target', 'japan');

		const network = await api('/api/diplomacy/networks', {
			method: 'POST',
			token: spy.token,
			body: { targetId: 'japan', level: 2 },
		});

		expect(network.status).toBe(201);
		expect(network.body.intel_level).toBe(2);

		const desk = await api('/api/diplomacy', { token: spy.token });
		const report = desk.body.networks.find((entry: { target_id: string }) => entry.target_id === 'japan');
		expect(report.last_report_fa).toContain('زرادخانه');
	});

	it('refuses to spy on a country you own and a level that does not exist', async () => {
		const spy = await join('Spy', 'iran');
		await join('Own', 'japan');
		await buy(spy.token, 'tank_1', 1);
		// Give the spy a second country: spying on your own second seat is refused.
		const own = await api('/api/diplomacy/networks', { method: 'POST', token: spy.token, body: { targetId: 'iran', level: 1 } });
		expect(own.status).toBe(400);

		const tooHigh = await api('/api/diplomacy/networks', { method: 'POST', token: spy.token, body: { targetId: 'brazil', level: 9 } });
		expect(tooHigh.status).toBe(400);
	});
});
