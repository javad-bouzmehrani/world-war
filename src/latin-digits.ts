/**
 * Every number the game shows is written with Latin digits. Copy in the
 * catalogue and in error messages is authored in Persian, where digits drift
 * between the Persian (۰-۹) and Arabic-Indic (٠-٩) forms; this maps both onto
 * 0-9 at the two places where text leaves the server.
 */

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function latinDigits(text: string): string {
	let out = '';
	for (const char of text) {
		const persian = PERSIAN_DIGITS.indexOf(char);
		if (persian >= 0) {
			out += String(persian);
			continue;
		}
		const arabic = ARABIC_DIGITS.indexOf(char);
		out += arabic >= 0 ? String(arabic) : char;
	}
	return out;
}

/** The same mapping, applied to every string value inside a JSON payload. */
export function latinDigitsDeep(value: unknown): unknown {
	if (typeof value === 'string') return latinDigits(value);
	if (Array.isArray(value)) return value.map(latinDigitsDeep);
	if (value && typeof value === 'object') {
		const out: Record<string, unknown> = {};
		for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
			out[key] = latinDigitsDeep(item);
		}
		return out;
	}
	return value;
}
