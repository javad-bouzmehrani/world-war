import { SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { latinDigits, latinDigitsDeep } from '../src/latin-digits';
import { api, useFreshDatabase } from './helpers';

useFreshDatabase();

describe('latin digits', () => {
	it('maps both Persian and Arabic-Indic digits onto 0-9', () => {
		expect(latinDigits('فاتح-۱۱۰ و ٢٠٢٦')).toBe('فاتح-110 و 2026');
		expect(latinDigits('هیچ رقمی نیست')).toBe('هیچ رقمی نیست');
	});

	it('walks every string inside a payload and leaves the rest alone', () => {
		expect(latinDigitsDeep({ a: ['۲', 3], b: { c: '۴٪' } })).toEqual({ a: ['2', 3], b: { c: '4٪' } });
	});

	it('ships the game page with no Persian digit left in it', async () => {
		const page = await SELF.fetch('https://game.test/');
		expect(page.status).toBe(200);
		expect(await page.text()).not.toMatch(/[۰-۹٠-٩]/);
	});

	it('writes catalogue names with latin digits', async () => {
		const shop = await api('/api/shop');
		const fateh = shop.body.items.find((item: { id: string }) => item.id === 'missile_1');
		expect(fateh.nameFa).toBe('فاتح-110');
	});
});
