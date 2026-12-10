/**
 * Delta + varint codec for province rings. Coordinates are already quantized to
 * 0.01°, so a ring becomes a chain of signed deltas in hundredths of a degree;
 * each delta packs into a base-64 varint (sign in bit 0, magnitude shifted).
 * A decoder is inlined in the client (app-js-globe); keep both sides in step.
 */

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-';

/** Encodes one flat [lon, lat, ...] ring; the first pair is absolute, the rest deltas. */
export function encodeRing(ring: readonly number[]): string {
	let out = '';
	let prevLon = 0;
	let prevLat = 0;
	for (let i = 0; i < ring.length; i += 2) {
		const lon = Math.round(ring[i] * 100);
		const lat = Math.round(ring[i + 1] * 100);
		const values = [lon - prevLon, lat - prevLat];
		for (const raw of values) {
			let v = raw < 0 ? -raw * 2 + 1 : raw * 2;
			do {
				let nibble = v & 31;
				v = Math.floor(v / 32);
				if (v > 0) nibble |= 32;
				out += ALPHA[nibble];
			} while (v > 0);
		}
		prevLon = lon;
		prevLat = lat;
	}
	return out;
}

/** Decodes a string produced by encodeRing back to a flat ring of degrees. */
export function decodeRing(encoded: string): number[] {
	const ring: number[] = [];
	let prevLon = 0;
	let prevLat = 0;
	let i = 0;
	while (i < encoded.length) {
		const values: number[] = [];
		for (let k = 0; k < 2; k++) {
			let v = 0;
			let shift = 0;
			for (;;) {
				const nibble = ALPHA.indexOf(encoded[i++]);
				if (nibble < 0) throw new Error('bad ring character');
				v += (nibble & 31) * Math.pow(2, shift);
				if ((nibble & 32) === 0) break;
				shift += 5;
			}
			const mag = Math.floor(v / 2);
			values.push(v % 2 === 1 ? -mag : mag);
		}
		prevLon += values[0];
		prevLat += values[1];
		ring.push(prevLon / 100, prevLat / 100);
	}
	return ring;
}
