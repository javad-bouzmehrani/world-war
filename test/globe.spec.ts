import { SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { api, useFreshDatabase } from './helpers';

useFreshDatabase();

async function page(): Promise<string> {
	const response = await SELF.fetch('https://world-war.test/');
	expect(response.status).toBe(200);
	return response.text();
}

describe('the globe page', () => {
	it('draws into a canvas and asks the API for the shapes', async () => {
		const html = await page();
		expect(html).toContain('id="globe"');
		expect(html).toContain('/api/globe');
		expect(html).toContain('/api/world');
		expect(html).not.toContain('id="dock"');
		expect(html).not.toContain('مالیات');
		expect(html).not.toContain('کارخانه');
	});

	it('stays one page: the sheet is drawn in the same document', async () => {
		const html = await page();
		expect(html).toContain('id="sheet"');
		expect(html).toContain('id="sheet-provinces"');
	});

	it('serves the country rings and the province rings from the same place', async () => {
		const globe = await api('/api/globe');
		expect(globe.status).toBe(200);
		const countries = globe.body.countries as Record<string, number[][]>;
		const provinces = globe.body.provinces as Record<string, { name: string; rings: string[] }[]>;
		expect(Object.keys(countries).sort()).toEqual(Object.keys(provinces).sort());
	});
});
