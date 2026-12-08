import { findCountry, type ReferralRow } from '../db';
import { conflict, notFound } from '../http/errors';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;

function randomCode(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
	let code = '';
	for (const byte of bytes) code += ALPHABET[byte % ALPHABET.length];
	return code;
}

export interface ReferralView {
	code: string;
	countryId: string;
	countryName: string;
	countryNameFa: string;
	countryFlag: string;
	note: string | null;
	createdAt: number;
	usedBy: string | null;
	usedAt: number | null;
	link: string;
}

function toView(row: ReferralRow & { country_name: string; country_name_fa: string; country_flag: string }): ReferralView {
	return {
		code: row.code,
		countryId: row.country_id,
		countryName: row.country_name,
		countryNameFa: row.country_name_fa,
		countryFlag: row.country_flag,
		note: row.note,
		createdAt: row.created_at,
		usedBy: row.used_by,
		usedAt: row.used_at,
		link: `/?ref=${row.code}`,
	};
}

/**
 * A code is the invite of one country: the admin makes it, sends it to a friend,
 * and that friend joins with it exactly once.
 */
export async function createReferralCode(
	db: D1Database,
	input: { countryId: string; note: string | null },
	now: number,
): Promise<ReferralView> {
	const country = await findCountry(db, input.countryId);
	if (!country) throw notFound('Country not found');
	if (country.owner_id) throw conflict('This country already has an owner');

	for (let attempt = 0; attempt < 5; attempt++) {
		const code = randomCode();
		const existing = await db.prepare('SELECT code FROM referral_codes WHERE code = ?').bind(code).first();
		if (existing) continue;

		await db
			.prepare('INSERT INTO referral_codes (code, country_id, note, created_at) VALUES (?, ?, ?, ?)')
			.bind(code, country.id, input.note, now)
			.run();

		return toView({
			code,
			country_id: country.id,
			note: input.note,
			created_at: now,
			used_by: null,
			used_at: null,
			country_name: country.name,
			country_name_fa: country.name_fa,
			country_flag: country.flag,
		});
	}

	throw conflict('Could not generate a unique code, try again');
}

export async function listReferralCodes(db: D1Database): Promise<ReferralView[]> {
	const { results } = await db
		.prepare(
			`SELECT r.*, c.name AS country_name, c.name_fa AS country_name_fa, c.flag AS country_flag
			 FROM referral_codes r JOIN countries c ON c.id = r.country_id
			 ORDER BY r.created_at DESC`,
		)
		.all<ReferralRow & { country_name: string; country_name_fa: string; country_flag: string }>();
	return results.map(toView);
}
