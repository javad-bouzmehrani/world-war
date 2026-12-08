import { SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';

const WEIGHTS = ['iransansx-light.woff', 'iransansx-regular.woff', 'iransansx-bold.woff'];

describe('fonts', () => {
	it('serves the bundled IranSansX weights as immutable woff', async () => {
		for (const file of WEIGHTS) {
			const response = await SELF.fetch(`https://world-war.test/fonts/${file}`);
			expect(response.status).toBe(200);
			expect(response.headers.get('Content-Type')).toBe('font/woff');
			expect(response.headers.get('Cache-Control')).toContain('immutable');

			const bytes = new Uint8Array(await response.arrayBuffer());
			expect(bytes.byteLength).toBeGreaterThan(20000);
			expect(String.fromCharCode(...bytes.subarray(0, 4))).toBe('wOFF');
		}
	});

	it('rejects a font that is not bundled', async () => {
		const response = await SELF.fetch('https://world-war.test/fonts/iransansx-black.woff');
		expect(response.status).toBe(404);
	});

	it('declares the face and preloads the body weight in both shells', async () => {
		for (const path of ['/', '/admin']) {
			const response = await SELF.fetch(`https://world-war.test${path}`);
			expect(response.status).toBe(200);

			const html = await response.text();
			expect(html).toContain("font-family:'IRANSansX'");
			expect(html).toContain('href="/fonts/iransansx-regular.woff"');
		}
	});
});
