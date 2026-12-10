import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { runWorldTick } from '../src/services/tick';
import { api, buy, freezeIncome, join, landStrikes, useFreshDatabase } from './helpers';

useFreshDatabase();

/** Trust is written straight into the relations table: the desk's own paths are tested elsewhere. */
async function trust(a: string, b: string, value: number): Promise<void> {
	for (const [from, to] of [
		[a, b],
		[b, a],
	]) {
		await env.DB.prepare(
			`INSERT INTO diplomacy_relations (observer_id, subject_id, trust, at_war, updated_at) VALUES (?, ?, ?, 0, 0)
			 ON CONFLICT (observer_id, subject_id) DO UPDATE SET trust = excluded.trust`,
		)
			.bind(from, to, value)
			.run();
	}
}

async function foundBloc(token: string, nameFa = 'اتحاد خلیج'): Promise<string> {
	const bloc = await api('/api/blocs', { method: 'POST', body: { nameFa, kind: 'defense' }, token });
	expect(bloc.status).toBe(201);
	return bloc.body.id as string;
}

async function missilesOf(token: string, itemId: string): Promise<number> {
	const me = await api('/api/me', { token });
	const row = (me.body.inventory ?? []).find((entry: { itemId: string }) => entry.itemId === itemId);
	return row?.quantity ?? 0;
}

describe('who may join', () => {
	it('turns away a country the members do not trust enough', async () => {
		const founder = await join('Bonyan', 'iran');
		const stranger = await join('Gharib', 'japan');
		await freezeIncome(founder.id, stranger.id);
		const blocId = await foundBloc(founder.token);

		await trust('iran', 'japan', 79);
		const refused = await api(`/api/blocs/${blocId}/join`, { method: 'POST', token: stranger.token });
		expect(refused.status).toBe(409);
		expect(JSON.stringify(refused.body)).toContain('اعتماد');

		await trust('iran', 'japan', 80);
		const taken = await api(`/api/blocs/${blocId}/join`, { method: 'POST', token: stranger.token });
		expect(taken.status).toBe(200);
		expect(taken.body.members).toHaveLength(2);
	});

	it('holds at most eight flags', async () => {
		const founder = await join('Sarvar', 'iran');
		const blocId = await foundBloc(founder.token);
		const others = ['japan', 'iraq', 'germany', 'france', 'china', 'brazil', 'egypt'];
		const joinedSoFar = ['iran'];
		for (const countryId of others) {
			const member = await join(`Member ${countryId}`, countryId);
			await freezeIncome(member.id);
			// Every flag already inside must trust the newcomer.
			for (const inside of joinedSoFar) await trust(inside, countryId, 90);
			const joined = await api(`/api/blocs/${blocId}/join`, { method: 'POST', token: member.token });
			expect(joined.status).toBe(200);
			joinedSoFar.push(countryId);
		}
		const ninth = await join('Ninth', 'turkey');
		await freezeIncome(ninth.id);
		for (const inside of joinedSoFar) await trust(inside, 'turkey', 90);
		const full = await api(`/api/blocs/${blocId}/join`, { method: 'POST', token: ninth.token });
		expect(full.status).toBe(409);
	});
});

describe('an alliance that fights', () => {
	it('throws out a member that fires on its own alliance, and takes fifty trust', async () => {
		const founder = await join('Khaen', 'iran');
		const ally = await join('Moteahed', 'japan');
		await freezeIncome(founder.id, ally.id);
		const blocId = await foundBloc(founder.token);
		await trust('iran', 'japan', 90);
		await api(`/api/blocs/${blocId}/join`, { method: 'POST', token: ally.token });

		await buy(founder.token, 'missile_1', 1);
		const fired = await api('/api/attacks', {
			method: 'POST',
			token: founder.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 1 }] },
		});
		expect(fired.status).toBe(201);

		const membership = await env.DB.prepare('SELECT bloc_id FROM bloc_members WHERE player_id = ?')
			.bind(founder.id)
			.first<{ bloc_id: string }>();
		expect(membership).toBeNull();
		const relation = await env.DB.prepare("SELECT trust FROM diplomacy_relations WHERE observer_id = 'iran' AND subject_id = 'japan'")
			.first<{ trust: number }>();
		expect(relation?.trust).toBe(40);
	});

	it('grows ten points of trust for every day it stands together', async () => {
		const founder = await join('Rafigh', 'iran');
		const ally = await join('Hamraz', 'japan');
		await freezeIncome(founder.id, ally.id);
		const blocId = await foundBloc(founder.token);
		await trust('iran', 'japan', 90);
		await api(`/api/blocs/${blocId}/join`, { method: 'POST', token: ally.token });
		// The two stood close enough to sign; now start them from sixty and watch a day pass.
		await trust('iran', 'japan', 60);
		const start = await env.DB.prepare("SELECT trust FROM diplomacy_relations WHERE observer_id = 'iran' AND subject_id = 'japan'")
			.first<{ trust: number }>();
		expect(start?.trust).toBe(60);

		const created = await env.DB.prepare('SELECT created_at FROM blocs WHERE id = ?')
			.bind(blocId)
			.first<{ created_at: number }>();
		const day = (created?.created_at ?? 0) + 86_400;
		await runWorldTick(env.DB, day + 1);
		const first = await env.DB.prepare("SELECT trust FROM diplomacy_relations WHERE observer_id = 'iran' AND subject_id = 'japan'")
			.first<{ trust: number }>();
		expect(first?.trust).toBe(70);

		// A second heartbeat in the same day pays nothing more.
		await runWorldTick(env.DB, day + 2);
		const again = await env.DB.prepare("SELECT trust FROM diplomacy_relations WHERE observer_id = 'iran' AND subject_id = 'japan'")
			.first<{ trust: number }>();
		expect(again?.trust).toBe(70);
	});

	it('answers an attack on a member with half of the allies silos', async () => {
		const victim = await join('Ghorbani', 'japan');
		const ally = await join('Hami', 'germany');
		const attacker = await join('Tajavoz', 'iraq');
		await freezeIncome(victim.id, ally.id, attacker.id);
		const blocId = await foundBloc(victim.token);
		await trust('japan', 'germany', 90);
		await api(`/api/blocs/${blocId}/join`, { method: 'POST', token: ally.token });

		await buy(ally.token, 'missile_1', 10);
		await buy(attacker.token, 'missile_1', 2);
		await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'japan', missiles: [{ itemId: 'missile_1', quantity: 1 }] },
		});
		await landStrikes(victim.token);

		const volley = await env.DB.prepare("SELECT missiles_json FROM missile_strikes WHERE ally_volley = 1 AND attacker_id = ?")
			.bind(ally.id)
			.first<{ missiles_json: string }>();
		expect(volley).not.toBeNull();
		expect(JSON.parse(volley?.missiles_json ?? '{}').launches[0].quantity).toBe(5);
		expect(await missilesOf(ally.token, 'missile_1')).toBe(5);
	});

	it('meets a salvo over an allied country with that countrys batteries', async () => {
		const victim = await join('Armanshahr', 'italy');
		const shield = await join('Separ', 'turkey');
		const attacker = await join('Tondar', 'iran');
		await freezeIncome(victim.id, shield.id, attacker.id);
		const blocId = await foundBloc(victim.token);
		await trust('italy', 'turkey', 90);
		await api(`/api/blocs/${blocId}/join`, { method: 'POST', token: shield.token });
		// Granting the batteries straight into the depot keeps the test about the
		// interception and not about what a treasury can afford.
		await env.DB.prepare('INSERT INTO inventory (player_id, item_id, quantity) VALUES (?, ?, ?)')
			.bind(shield.id, 'defense_2', 15)
			.run();

		await buy(attacker.token, 'missile_1', 6);
		const fired = await api('/api/attacks', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'italy', missiles: [{ itemId: 'missile_1', quantity: 6 }] },
		});
		expect(fired.status).toBe(201);
		const report = await landStrikes(victim.token);
		const battle = (report.body.battles ?? []).at(-1);
		expect(battle.intercepted).toBeGreaterThan(0);
	});

	it('puts the allies tanks in front of an invaded member', async () => {
		const victim = await join('Dideban', 'kuwait');
		const ally = await join('Yavar', 'germany');
		const attacker = await join('Motejar', 'iran');
		await freezeIncome(victim.id, ally.id, attacker.id);
		const blocId = await foundBloc(victim.token);
		await trust('kuwait', 'germany', 90);
		await api(`/api/blocs/${blocId}/join`, { method: 'POST', token: ally.token });
		await buy(ally.token, 'tank_1', 8);
		await buy(attacker.token, 'tank_1', 2);

		const attack = await api('/api/invasions', {
			method: 'POST',
			token: attacker.token,
			body: { countryId: 'kuwait', provinceId: 'capital', tanks: 2, troops: 80_000 },
		});
		expect(attack.status).toBe(201);
		// A quarter of the ally's eight tanks went into the line.
		expect(await missilesOf(ally.token, 'tank_1')).toBe(6);
	});
});
