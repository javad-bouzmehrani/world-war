import { describe, expect, it } from 'vitest';
import { decodeRing, encodeRing } from '../src/ui/ring-codec';
import { GLOBE_PROVINCES } from '../src/ui/province-data';

describe('the ring codec', () => {
	it('round-trips a ring to the exact same degrees', () => {
		const ring = [-58.2, -32.45, -58.15, -33.05, 116.52, 4.4, 0, 0, -0.01, 0.01, -122.71, 45.52];
		expect(decodeRing(encodeRing(ring))).toEqual(ring);
	});

	it('encodes every province ring losslessly', () => {
		let rings = 0;
		let encodedChars = 0;
		for (const countryId of Object.keys(GLOBE_PROVINCES)) {
			for (const province of GLOBE_PROVINCES[countryId]) {
				for (const ring of province.rings) {
					const back = decodeRing(encodeRing(ring));
					expect(back.length).toBe(ring.length);
					for (let i = 0; i < ring.length; i++) expect(back[i]).toBeCloseTo(ring[i], 9);
					rings++;
					encodedChars += encodeRing(ring).length;
				}
			}
		}
		// The point of the codec: the wire form stays a fraction of plain JSON.
		expect(encodedChars).toBeLessThan(300_000);
		expect(rings).toBeGreaterThan(1000);
	});
});
