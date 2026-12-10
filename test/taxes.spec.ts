import { describe, expect, it } from 'vitest';
import { TAX_RATE_MAX_CENTS, TAX_UNHAPPINESS_PER_CENT } from '../src/config';
import { api, join, useFreshDatabase } from './helpers';

useFreshDatabase();

interface Preview {
	cents: number;
	savedCents: number;
	maxCents: number;
	population: number;
	taxPerDay: number;
	taxPerDayNow: number;
	deltaPerDay: number;
	moodNow: number;
	moodAfter: number;
	moodDrop: number;
	moodPerCent: number;
	bracket: { id: string; labelFa: string };
	brackets: { id: string; fromCents: number; toCents: number }[];
}

describe('the tax desk', () => {
	it('shows the take and the mood for a rate before it is saved', async () => {
		const player = await join('taxman', 'iran');

		const preview = await api('/api/policy/tax?cents=40', { token: player.token });
		expect(preview.status).toBe(200);
		const body = preview.body as Preview;

		expect(body.cents).toBe(40);
		expect(body.maxCents).toBe(TAX_RATE_MAX_CENTS);
		expect(body.population).toBeGreaterThan(0);
		expect(body.taxPerDay).toBeGreaterThan(body.taxPerDayNow);
		expect(body.deltaPerDay).toBe(body.taxPerDay - body.taxPerDayNow);
		expect(body.moodAfter).toBeLessThan(body.moodNow);
		expect(body.moodDrop).toBe(body.moodNow - body.moodAfter);
		expect(body.moodDrop).toBeGreaterThan(0);
		expect(body.moodPerCent).toBe(TAX_UNHAPPINESS_PER_CENT);
	});

	it('costs more mood at every step up and nothing at zero', async () => {
		const player = await join('taxman-2', 'brazil');

		const low = (await api('/api/policy/tax?cents=10', { token: player.token })).body as Preview;
		const high = (await api('/api/policy/tax?cents=80', { token: player.token })).body as Preview;
		expect(high.moodDrop).toBeGreaterThan(low.moodDrop);
		expect(high.taxPerDay).toBeGreaterThan(low.taxPerDay);

		// A middle rate has to be a real trade-off, not a cliff: money up, mood
		// down but still standing.
		const middle = (await api('/api/policy/tax?cents=40', { token: player.token })).body as Preview;
		expect(middle.moodAfter).toBeGreaterThan(0);
		expect(middle.moodAfter).toBeLessThan(middle.moodNow);

		const none = (await api('/api/policy/tax?cents=0', { token: player.token })).body as Preview;
		expect(none.moodDrop).toBeLessThanOrEqual(0);
		expect(none.taxPerDay).toBe(0);
	});

	it('names the bracket the rate falls in', async () => {
		const player = await join('taxman-3', 'japan');

		const brackets = ((await api('/api/policy/tax?cents=0', { token: player.token })).body as Preview).brackets;
		expect(brackets.length).toBeGreaterThanOrEqual(4);
		for (let i = 1; i < brackets.length; i++) {
			expect(brackets[i]!.fromCents).toBe(brackets[i - 1]!.toCents);
		}
		expect(brackets[0]!.fromCents).toBe(0);
		expect(brackets[brackets.length - 1]!.toCents).toBe(TAX_RATE_MAX_CENTS);

		const light = (await api('/api/policy/tax?cents=5', { token: player.token })).body as Preview;
		const crushing = (await api('/api/policy/tax?cents=90', { token: player.token })).body as Preview;
		expect(light.bracket.id).not.toBe(crushing.bracket.id);
	});

	it('saves the rate and leaves the books untouched until then', async () => {
		const player = await join('taxman-4', 'spain');

		await api('/api/policy/tax?cents=70', { token: player.token });
		const before = (await api('/api/me', { token: player.token })).body as { taxRateCents: number };
		expect(before.taxRateCents).not.toBe(70);

		const saved = await api('/api/policy/tax', { method: 'POST', token: player.token, body: { cents: 70 } });
		expect(saved.status).toBe(200);
		expect(saved.body.taxRateCents).toBe(70);
		const preview = saved.body.preview as Preview;
		expect(preview.savedCents).toBe(70);
		expect(preview.deltaPerDay).toBe(0);

		const after = (await api('/api/me', { token: player.token })).body as { taxRateCents: number };
		expect(after.taxRateCents).toBe(70);

		const view = await api('/api/policy/tax', { token: player.token });
		expect((view.body as Preview).cents).toBe(70);
	});

	it('rejects a rate past the ceiling', async () => {
		const player = await join('taxman-5', 'egypt');
		const response = await api('/api/policy/tax', {
			method: 'POST',
			token: player.token,
			body: { cents: TAX_RATE_MAX_CENTS + 1 },
		});
		expect(response.status).toBe(400);
	});
});
