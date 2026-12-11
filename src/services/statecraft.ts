/**
 * Statecraft. The chamber writes the laws a country lives under, the blocs drag
 * allies into other people's wars, the blackmail desk names a price and takes it
 * in money or crude, the cyber command fights without a uniform — and the globe
 * itself decides how much of an army survives the march.
 */

import {
	BLOC_BETRAYAL_STANDING,
	BLOC_FOUND_COST,
	BLOC_MAX_MEMBERS,
	BLOC_JOIN_MIN_TRUST,
	CYBER_COOLDOWN_SECONDS,
	CYBER_EXPOSURE_CHANCE,
	CYBER_EXPOSURE_STANDING,
	CYBER_OPERATION_COST,
	CYBER_SABOTAGE_INTEGRITY,
	LAW_ANGER_SEATS,
	LAW_HISTORY_LIMIT,
	LAW_VOTE_THRESHOLD,
	LOGISTICS_FULL_PENALTY_KM,
	LOGISTICS_MAX_PENALTY_PCT,
	DEMAND_MAX_OIL_PER_DAY,
	DEMAND_MAX_PER_DAY,
	DEMAND_WINDOW_SECONDS,
	SECONDS_PER_DAY,
	DEMAND_MAX_DAYS,
	DEMAND_MISSED_STANDING,
} from '../config';
import { findCountry, findPlayer, type PlayerRow } from '../db';
import { badRequest, conflict, insufficientFunds, notFound } from '../http/errors';
import { declareWar } from './combat';
import { changeWorldStanding, relationOf, setAtWar, setTrust } from './diplomacy';
import { peopleOf } from './people';
import { capitalProfile, profileOfCountry, type CountryProfile } from './profiles';

function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

export type Ideology = 'liberal' | 'conservative' | 'nationalist' | 'religious' | 'technocrat';

export interface LawEffects {
	/** Percentage points off the tax take. */
	taxPct?: number;
	/** Percentage points on national income. */
	incomePct?: number;
	/** Percentage points on the manpower a country can raise. */
	manpowerPct?: number;
	/** Percentage points on research speed. */
	researchPct?: number;
	/** Points of happiness the law gives or takes every day. */
	happiness?: number;
}

export interface LawDefinition {
	id: string;
	titleFa: string;
	descFa: string;
	/** Share of the treasury the campaign costs, in percent of national income per day. */
	costPct: number;
	/** How the country feels about it, from -1 (furious) to 1 (delighted). */
	appeal: number;
	/** Extra pull on one wing of the chamber. */
	support: Partial<Record<Ideology, number>>;
	/** Paid once, the day it passes. */
	once?: LawEffects;
	/** Paid every day it stays in force. */
	daily?: LawEffects;
}

export const LAWS: LawDefinition[] = [
	{
		id: 'tax-cut',
		titleFa: 'کاهش مالیات',
		descFa: 'مالیات را کم می‌کند؛ مردم خوشحال، خزانه خالی‌تر.',
		costPct: 1.5,
		appeal: 0.45,
		support: { conservative: 0.3, liberal: 0.1, nationalist: -0.1 },
		once: { happiness: 6 },
		daily: { incomePct: 6, taxPct: -14 },
	},
	{
		id: 'fiscal-discipline',
		titleFa: 'انضباط مالی',
		descFa: 'خرج را می‌بندد و بدهی را پایین می‌آورد، ولی سفره‌ها کوچک می‌شود.',
		costPct: 0.5,
		appeal: -0.2,
		support: { conservative: 0.45, technocrat: 0.35, liberal: -0.2 },
		once: { happiness: -4 },
		daily: { incomePct: 4, taxPct: 8 },
	},
	{
		id: 'education',
		titleFa: 'سرمایه‌گذاری آموزشی',
		descFa: 'مدرسه و دانشگاه؛ فردا بازار کار می‌سازد، امروز خزانه را می‌خورد.',
		costPct: 2,
		appeal: 0.5,
		support: { liberal: 0.4, technocrat: 0.3, religious: -0.15 },
		once: { happiness: 3 },
		daily: { researchPct: 20, incomePct: 3 },
	},
	{
		id: 'healthcare',
		titleFa: 'بیمه همگانی سلامت',
		descFa: 'درمان برای همه؛ مردمی که می‌مانند، سربازی که زنده می‌ماند.',
		costPct: 2.2,
		appeal: 0.55,
		support: { liberal: 0.45, religious: 0.1, conservative: -0.1 },
		once: { happiness: 8 },
		daily: { manpowerPct: 6, happiness: 1 },
	},
	{
		id: 'conscription',
		titleFa: 'خدمت اجباری',
		descFa: 'هر جوان یک سرباز؛ ارتش بزرگ، ملتِ ناراضی.',
		costPct: 1.8,
		appeal: -0.35,
		support: { nationalist: 0.5, conservative: 0.25, liberal: -0.5 },
		once: { happiness: -7 },
		daily: { manpowerPct: 22, happiness: -1 },
	},
	{
		id: 'labor-reform',
		titleFa: 'اصلاح قانون کار',
		descFa: 'بازار کار را آزاد می‌کند؛ تولید بالا می‌رود، امنیت شغلی پایین.',
		costPct: 1,
		appeal: 0.05,
		support: { conservative: 0.4, technocrat: 0.2, liberal: -0.2 },
		once: { happiness: -3 },
		daily: { incomePct: 8, taxPct: 3 },
	},
	{
		id: 'green-energy',
		titleFa: 'انرژی پاک',
		descFa: 'نیروگاه‌های تجدیدپذیر؛ سرمایه‌بر، ولی وابستگی به نفت را می‌شکند.',
		costPct: 2.5,
		appeal: 0.25,
		support: { liberal: 0.35, technocrat: 0.2, nationalist: -0.25 },
		once: { happiness: 2 },
		daily: { incomePct: 5, researchPct: 8 },
	},
	{
		id: 'deregulation',
		titleFa: 'مقررات‌زدایی',
		descFa: 'اقتصاد را رها می‌کند تا بتازد؛ آلودگی و بی‌عدالتی هم می‌آید.',
		costPct: 0.4,
		appeal: -0.1,
		support: { conservative: 0.55, nationalist: 0.2, technocrat: 0.25, liberal: -0.35 },
		once: { happiness: -2 },
		daily: { incomePct: 12, taxPct: -3, happiness: -1 },
	},
	{
		id: 'press-freedom',
		titleFa: 'آزادی مطبوعات',
		descFa: 'رسانه مستقل؛ اعتماد مردم بالا، رسوایی دولت هم بالا.',
		costPct: 0.6,
		appeal: 0.35,
		support: { liberal: 0.5, technocrat: 0.1, conservative: -0.3 },
		once: { happiness: 5 },
		daily: { happiness: 1, taxPct: -2 },
	},
	{
		id: 'surveillance',
		titleFa: 'نظارت گسترده',
		descFa: 'دوربین و شنود؛ شورش خاموش می‌شود، اعتماد مردم هم.',
		costPct: 1.2,
		appeal: -0.4,
		support: { nationalist: 0.45, conservative: 0.3, liberal: -0.6 },
		once: { happiness: -9 },
		daily: { manpowerPct: 3, taxPct: 4, happiness: -1 },
	},
];

const LAWS_BY_ID = new Map(LAWS.map((law) => [law.id, law]));

export function lawDefinition(id: string): LawDefinition | undefined {
	return LAWS_BY_ID.get(id);
}

export interface PartyView {
	id: Ideology;
	nameFa: string;
	seats: number;
}

/** A hunger for change moves seats from the government benches to the angry wings. */
export function partiesOf(regime: string, happiness: number): PartyView[] {
	const anger = clamp((50 - happiness) / 50, 0, 1);
	const shift = Math.round(LAW_ANGER_SEATS * anger);
	const democratic = regime === 'democracy' || regime === 'republic';
	const seats = democratic
		? [
				{ id: 'liberal' as Ideology, nameFa: 'لیبرال‌ها', seats: Math.max(2, 44 - shift) },
				{ id: 'conservative' as Ideology, nameFa: 'محافظه‌کاران', seats: 32 + Math.round(shift * 0.5) },
				{ id: 'nationalist' as Ideology, nameFa: 'ملی‌گراها', seats: 12 + Math.round(shift * 0.5) },
				{ id: 'technocrat' as Ideology, nameFa: 'تکنوکرات‌ها', seats: 12 },
			]
		: [
				{ id: 'conservative' as Ideology, nameFa: 'محافظه‌کاران', seats: 48 + Math.round(shift * 0.4) },
				{ id: 'religious' as Ideology, nameFa: 'روحانیون', seats: 22 },
				{ id: 'nationalist' as Ideology, nameFa: 'ملی‌گراها', seats: 18 + Math.round(shift * 0.6) },
				{ id: 'technocrat' as Ideology, nameFa: 'تکنوکرات‌ها', seats: Math.max(2, 12 - shift) },
			];
	const total = seats.reduce((sum, party) => sum + party.seats, 0);
	return seats.map((party) => ({ ...party, seats: Math.round((party.seats / total) * 100) }));
}

export interface VoteCount {
	for: number;
	against: number;
	abstain: number;
	parties: { id: Ideology; nameFa: string; seats: number; vote: 'for' | 'against' }[];
}

/** Each bench votes its ideology, adjusted by how the country feels right now. */
export function votesOf(law: LawDefinition, parties: PartyView[], happiness: number, regime: string): VoteCount {
	const democratic = regime === 'democracy' || regime === 'republic';
	const mood = clamp((happiness - 50) / 100, -0.3, 0.3);
	const rows = parties.map((party) => {
		const pull = law.support[party.id] ?? 0;
		// An unhappy nation punishes the government benches and rewards the opposition.
		const moodWeight = democratic && (party.id === 'liberal' || party.id === 'conservative') ? -mood : mood * 0.5;
		const score = law.appeal + pull + moodWeight;
		return { ...party, vote: (score > 0 ? 'for' : 'against') as 'for' | 'against' };
	});
	const yes = rows.filter((row) => row.vote === 'for').reduce((sum, row) => sum + row.seats, 0);
	return { for: yes, against: 100 - yes, abstain: 0, parties: rows };
}

export interface LawView {
	id: string;
	lawId: string;
	titleFa: string;
	descFa: string;
	status: 'voting' | 'passed' | 'failed' | 'repealed';
	votesFor: number;
	votesAgainst: number;
	createdAt: number;
	decidedAt: number | null;
}

export interface Parliament {
	countryId: string;
	countryName: string;
	regime: string;
	happiness: number;
	seatsTotal: number;
	parties: PartyView[];
	laws: LawView[];
	/** Laws this chamber can still put to the vote. */
	catalogue: { id: string; titleFa: string; descFa: string; costPct: number; appeal: number }[];
}

interface LawRow {
	id: string;
	country_id: string;
	kind: string;
	title_fa: string;
	effects_json: string;
	status: LawView['status'];
	votes_for: number;
	votes_against: number;
	created_at: number;
	decided_at: number | null;
}

function toLawView(row: LawRow): LawView {
	const law = LAWS_BY_ID.get(row.kind);
	return {
		id: row.id,
		lawId: row.kind,
		titleFa: row.title_fa || (law?.titleFa ?? row.kind),
		descFa: law?.descFa ?? '',
		status: row.status,
		votesFor: row.votes_for,
		votesAgainst: row.votes_against,
		createdAt: row.created_at,
		decidedAt: row.decided_at,
	};
}

export async function parliamentOf(
	db: D1Database,
	countryId: string,
	happiness = 55,
	now = 0,
): Promise<Parliament> {
	const profile = await profileOfCountry(db, countryId);
	if (!profile) throw notFound('Country not found');
	const people = await peopleOf(db, profile, now);
	const parties = partiesOf(profile.regime, people.happiness);
	const { results } = await db
		.prepare('SELECT * FROM laws WHERE country_id = ? ORDER BY created_at DESC, id LIMIT ?')
		.bind(countryId, LAW_HISTORY_LIMIT)
		.all<LawRow>();
	const active = new Set(results.filter((row) => row.status === 'passed').map((row) => row.kind));
	const country = await db
		.prepare('SELECT name_fa FROM countries WHERE id = ?')
		.bind(countryId)
		.first<{ name_fa: string }>();
	return {
		countryId,
		countryName: country?.name_fa ?? countryId,
		regime: profile.regime,
		happiness: people.happiness,
		seatsTotal: 100,
		parties,
		laws: results.map(toLawView),
		catalogue: LAWS.filter((law) => !active.has(law.id)).map((law) => ({
			id: law.id,
			titleFa: law.titleFa,
			descFa: law.descFa,
			costPct: law.costPct,
			appeal: law.appeal,
		})),
	};
}

export interface LawResult {
	passed: boolean;
	votes: VoteCount;
	law: LawView;
	cost: number;
	messageFa: string;
}

/** The government whips the votes; a chamber that says no says no. */
export async function proposeLaw(
	db: D1Database,
	player: PlayerRow,
	input: { lawId: unknown; countryId?: unknown },
	now: number,
): Promise<LawResult> {
	const countryId = typeof input.countryId === 'string' ? input.countryId : player.capital_country_id;
	if (!countryId) throw badRequest('Join a country first');
	const profile = await profileOfCountry(db, countryId);
	if (!profile) throw notFound('Country not found');
	const lawId = String(input.lawId ?? '');
	const law = LAWS_BY_ID.get(lawId);
	if (!law) throw badRequest(`Unknown law: ${lawId}`);

	const people = await peopleOf(db, profile, now);
	const parties = partiesOf(profile.regime, people.happiness);
	const votes = votesOf(law, parties, people.happiness, profile.regime);
	const cost = Math.round(law.costPct * 20_000_000);
	if (player.money < cost) throw insufficientFunds('The campaign costs more than the treasury holds');

	const passed = votes.for >= LAW_VOTE_THRESHOLD;
	const id = crypto.randomUUID();
	await db
		.prepare(
			`INSERT INTO laws (id, country_id, kind, title_fa, effects_json, status, votes_for, votes_against, proposed_by, created_at, decided_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			id,
			countryId,
			law.id,
			law.titleFa,
			JSON.stringify(law.daily ?? {}),
			passed ? 'passed' : 'failed',
			votes.for,
			votes.against,
			player.id,
			now,
			now,
		)
		.run();

	await db.prepare('UPDATE players SET money = MAX(0, money - ?) WHERE id = ?').bind(cost, player.id).run();

	if (passed) {
		await db
			.prepare("UPDATE laws SET status = 'repealed' WHERE country_id = ? AND kind = ? AND status = 'passed' AND id <> ?")
			.bind(countryId, law.id, id)
			.run();
		const happiness = law.once?.happiness ?? 0;
		if (happiness) {
			await db
				.prepare('UPDATE country_people SET happiness = MAX(0, MIN(100, happiness + ?)) WHERE country_id = ?')
				.bind(happiness, countryId)
				.run();
		}
	}

	return {
		passed,
		votes,
		law: toLawView({
			id,
			country_id: countryId,
			kind: law.id,
			title_fa: law.titleFa,
			effects_json: JSON.stringify(law.daily ?? {}),
			status: passed ? 'passed' : 'failed',
			votes_for: votes.for,
			votes_against: votes.against,
			created_at: now,
			decided_at: now,
		}),
		cost,
		messageFa: passed
			? `«${law.titleFa}» با ${votes.for} رأی تصویب شد.`
			: `«${law.titleFa}» با ${votes.for} رأی مخالف در برابر ${votes.against} رأی موافق رد شد.`,
	};
}

export interface LawBonus {
	taxPct: number;
	incomePct: number;
	manpowerPct: number;
	researchPct: number;
	happiness: number;
	active: string[];
}

/** What the laws on the books do to the daily numbers. */
export async function lawBonus(db: D1Database, countryId: string): Promise<LawBonus> {
	const { results } = await db
		.prepare("SELECT kind, effects_json FROM laws WHERE country_id = ? AND status = 'passed'")
		.bind(countryId)
		.all<{ kind: string; effects_json: string }>();
	const bonus: LawBonus = { taxPct: 0, incomePct: 0, manpowerPct: 0, researchPct: 0, happiness: 0, active: [] };
	for (const row of results) {
		const law = LAWS_BY_ID.get(row.kind);
		if (!law?.daily) continue;
		bonus.active.push(law.id);
		bonus.taxPct += law.daily.taxPct ?? 0;
		bonus.incomePct += law.daily.incomePct ?? 0;
		bonus.manpowerPct += law.daily.manpowerPct ?? 0;
		bonus.researchPct += law.daily.researchPct ?? 0;
		bonus.happiness += law.daily.happiness ?? 0;
	}
	return bonus;
}

export { clamp };

// ------------------------------------------------------------------ alliances

export type BlocKind = 'defense' | 'economic';

export interface BlocMemberView {
	playerId: string;
	name: string;
	countryId: string | null;
	countryName: string | null;
}

export interface BlocView {
	id: string;
	nameFa: string;
	kind: BlocKind;
	founderId: string;
	createdAt: number;
	members: BlocMemberView[];
}

interface BlocRow {
	id: string;
	name_fa: string;
	kind: BlocKind;
	founder_id: string;
	created_at: number;
}

interface MemberRow {
	bloc_id: string;
	player_id: string;
	name: string;
	country_id: string | null;
	country_name: string | null;
}

const MEMBER_SQL = `SELECT m.bloc_id, m.player_id, p.name, c.id AS country_id, c.name_fa AS country_name
	FROM bloc_members m
	JOIN players p ON p.id = m.player_id
	LEFT JOIN countries c ON c.owner_id = p.id`;

/** Every alliance on the board, with the flags in it. */
export async function blocsView(db: D1Database): Promise<BlocView[]> {
	const { results: blocs } = await db
		.prepare('SELECT * FROM blocs ORDER BY created_at ASC, id ASC')
		.all<BlocRow>();
	const { results: members } = await db.prepare(MEMBER_SQL).all<MemberRow>();
	return blocs.map((bloc) => ({
		id: bloc.id,
		nameFa: bloc.name_fa,
		kind: bloc.kind,
		founderId: bloc.founder_id,
		createdAt: bloc.created_at,
		members: members
			.filter((member) => member.bloc_id === bloc.id)
			.map((member) => ({
				playerId: member.player_id,
				name: member.name,
				countryId: member.country_id,
				countryName: member.country_name,
			})),
	}));
}

/** Founding a bloc costs a real treasury, and the founder is its first member. */
export async function createBloc(
	db: D1Database,
	player: PlayerRow,
	input: { nameFa: unknown; kind: unknown },
	now: number,
): Promise<BlocView> {
	const nameFa = String(input.nameFa ?? '').trim();
	if (nameFa.length < 2 || nameFa.length > 40) throw badRequest('The name must be 2 to 40 characters');
	// One kind of pact and one only: an alliance that fights for its members.
	const kind = String(input.kind ?? 'defense');
	if (kind !== 'defense') throw badRequest('An alliance is a defensive pact; there is no other kind');
	if (player.money < BLOC_FOUND_COST) throw insufficientFunds(`Founding a bloc costs ${BLOC_FOUND_COST}`);
	const mine = await db
		.prepare('SELECT b.id FROM bloc_members m JOIN blocs b ON b.id = m.bloc_id WHERE m.player_id = ?')
		.bind(player.id)
		.first<{ id: string }>();
	if (mine) throw conflict('Leave your current bloc first');

	const id = crypto.randomUUID();
	await db
		.prepare('INSERT INTO blocs (id, name_fa, kind, founder_id, created_at) VALUES (?, ?, ?, ?, ?)')
		.bind(id, nameFa, kind, player.id, now)
		.run();
	await db
		.prepare('INSERT INTO bloc_members (bloc_id, player_id, joined_at) VALUES (?, ?, ?)')
		.bind(id, player.id, now)
		.run();
	await db.prepare('UPDATE players SET money = MAX(0, money - ?) WHERE id = ?').bind(BLOC_FOUND_COST, player.id).run();

	return {
		id,
		nameFa,
		kind,
		founderId: player.id,
		createdAt: now,
		members: [{ playerId: player.id, name: player.name, countryId: player.capital_country_id, countryName: null }],
	};
}

export async function joinBloc(db: D1Database, player: PlayerRow, blocId: string, now: number): Promise<BlocView> {
	const bloc = await db.prepare('SELECT * FROM blocs WHERE id = ?').bind(blocId).first<BlocRow>();
	if (!bloc) throw notFound('Bloc not found');
	const { count } = (await db
		.prepare('SELECT COUNT(*) AS count FROM bloc_members WHERE bloc_id = ?')
		.bind(blocId)
		.first<{ count: number }>()) ?? { count: 0 };
	if (count >= BLOC_MAX_MEMBERS) throw conflict('This bloc is full');
	const mine = await db
		.prepare('SELECT bloc_id FROM bloc_members WHERE player_id = ?')
		.bind(player.id)
		.first<{ bloc_id: string }>();
	if (mine?.bloc_id === blocId) throw conflict('You are already a member');
	if (mine) throw conflict('Leave your current bloc first');
	if (!player.capital_country_id) throw badRequest('Join a country first');
	// An alliance is built on trust: every flag already in it must trust the
	// newcomer enough to put its own sky in its hands.
	const { results: members } = await db.prepare(`${MEMBER_SQL} WHERE m.bloc_id = ?`).bind(blocId).all<MemberRow>();
	const shortOf: string[] = [];
	for (const member of members) {
		if (!member.country_id) continue;
		const relation = await relationOf(db, member.country_id, player.capital_country_id, now);
		if (relation.trust < BLOC_JOIN_MIN_TRUST) shortOf.push(member.country_name ?? member.country_id);
	}
	if (shortOf.length > 0) {
		throw conflict(`اعتماد لازم برای پیوستن ${BLOC_JOIN_MIN_TRUST} است؛ هنوز با ${shortOf.join('، ')} به آن نرسیده‌ای`, {
			field: 'trust',
		});
	}
	await db
		.prepare('INSERT INTO bloc_members (bloc_id, player_id, joined_at) VALUES (?, ?, ?)')
		.bind(blocId, player.id, now)
		.run();
	const view = (await blocsView(db)).find((item) => item.id === blocId);
	if (!view) throw notFound('Bloc not found');
	return view;
}

/** Walking out is allowed — and the rest of the world notices. */
export async function leaveBloc(
	db: D1Database,
	player: PlayerRow,
	blocId: string,
	now: number,
): Promise<{ left: boolean; standing: number | null }> {
	const mine = await db
		.prepare('SELECT bloc_id FROM bloc_members WHERE player_id = ? AND bloc_id = ?')
		.bind(player.id, blocId)
		.first<{ bloc_id: string }>();
	if (!mine) throw notFound('You are not in this bloc');
	await db.prepare('DELETE FROM bloc_members WHERE player_id = ? AND bloc_id = ?').bind(player.id, blocId).run();
	const { count } = (await db
		.prepare('SELECT COUNT(*) AS count FROM bloc_members WHERE bloc_id = ?')
		.bind(blocId)
		.first<{ count: number }>()) ?? { count: 1 };
	if ((count ?? 0) === 0) {
		await db.prepare('DELETE FROM blocs WHERE id = ?').bind(blocId).run();
	}
	const standing = await changeWorldStanding(db, player.id, -BLOC_BETRAYAL_STANDING, now);
	return { left: true, standing };
}

/**
 * The pact fires: every other member of the defender's defensive bloc is now at
 * war with the aggressor. Returns the allies who answered the call.
 */
export async function defendAllies(
	db: D1Database,
	attackerCountryId: string,
	targetCountryId: string,
	now: number,
): Promise<BlocMemberView[]> {
	const attacker = await db
		.prepare('SELECT owner_id FROM countries WHERE id = ?')
		.bind(attackerCountryId)
		.first<{ owner_id: string | null }>();
	const target = await db
		.prepare('SELECT owner_id FROM countries WHERE id = ?')
		.bind(targetCountryId)
		.first<{ owner_id: string | null }>();
	if (!target?.owner_id || target.owner_id === attacker?.owner_id) return [];
	const bloc = await db
		.prepare(
			`SELECT b.id, b.kind FROM blocs b
			 JOIN bloc_members m ON m.bloc_id = b.id
			 WHERE m.player_id = ? LIMIT 1`,
		)
		.bind(target.owner_id)
		.first<{ id: string; kind: BlocKind }>();
	if (!bloc || bloc.kind !== 'defense') return [];
	const { results } = await db
		.prepare(`${MEMBER_SQL} WHERE m.bloc_id = ? AND m.player_id <> ?`)
		.bind(bloc.id, target.owner_id)
		.all<MemberRow>();
	const answered: BlocMemberView[] = [];
	for (const member of results) {
		if (!member.country_id) continue;
		await relationOf(db, member.country_id, attackerCountryId, now);
		await setAtWar(db, member.country_id, attackerCountryId, true, now);
		await setTrust(db, member.country_id, attackerCountryId, -60, now);
		answered.push({
			playerId: member.player_id,
			name: member.name,
			countryId: member.country_id,
			countryName: member.country_name,
		});
	}
	if (answered.length > 0 && attacker?.owner_id) {
		await changeWorldStanding(db, attacker.owner_id, -3, now);
	}
	return answered;
}

export async function blocOf(db: D1Database, playerId: string): Promise<BlocRow | null> {
	return db
		.prepare('SELECT b.* FROM blocs b JOIN bloc_members m ON m.bloc_id = b.id WHERE m.player_id = ?')
		.bind(playerId)
		.first<BlocRow>();
}

// ------------------------------------------------------------------ blackmail

export interface DemandTerms {
	/** Money the target pays every day, in treasury units. */
	moneyPerDay?: number;
	/** Crude the target hands over every day, in warehouse units. */
	oilPerDay?: number;
	/** How many daily payments the demand covers. */
	days?: number;
}

export interface DemandView {
	id: string;
	fromPlayer: string;
	fromName: string;
	fromCountryId: string;
	toPlayer: string;
	toName: string;
	toCountryId: string;
	terms: DemandTerms;
	status: 'demanded' | 'paid' | 'refused' | 'expired';
	createdAt: number;
	expiresAt: number;
}

interface DemandRow {
	id: string;
	from_player: string;
	to_player: string;
	country_id: string;
	terms_json: string;
	status: DemandView['status'];
	created_at: number;
	expires_at: number;
}

function parseDemand(value: string): DemandTerms {
	try {
		return JSON.parse(value) as DemandTerms;
	} catch {
		return {};
	}
}

function sanitiseDemand(raw: unknown): DemandTerms {
	const source = (raw ?? {}) as Record<string, unknown>;
	const number = (value: unknown): number => {
		const parsed = Number(value);
		return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
	};
	return {
		moneyPerDay: Math.min(DEMAND_MAX_PER_DAY, number(source.moneyPerDay)),
		oilPerDay: Math.min(DEMAND_MAX_OIL_PER_DAY, number(source.oilPerDay)),
		days: Math.min(DEMAND_MAX_DAYS, number(source.days)),
	};
}

async function demandView(db: D1Database, row: DemandRow): Promise<DemandView> {
	const from = await findPlayer(db, row.from_player);
	const to = await findPlayer(db, row.to_player);
	return {
		id: row.id,
		fromPlayer: row.from_player,
		fromName: from?.name ?? row.from_player,
		fromCountryId: row.country_id,
		toPlayer: row.to_player,
		toName: to?.name ?? row.to_player,
		toCountryId: to?.capital_country_id ?? '',
		terms: parseDemand(row.terms_json),
		status: row.status,
		createdAt: row.created_at,
		expiresAt: row.expires_at,
	};
}

export interface DemandDesk {
	demands: DemandView[];
	demandsToMe: DemandView[];
}

/** Both sides of the shakedown: what I demanded, and what was demanded of me. */
export async function demandDesk(db: D1Database, player: PlayerRow, now: number): Promise<DemandDesk> {
	await db
		.prepare("UPDATE blackmail_demands SET status = 'expired' WHERE status = 'demanded' AND expires_at <= ?")
		.bind(now)
		.run();
	const mine = await db
		.prepare('SELECT * FROM blackmail_demands WHERE from_player = ? ORDER BY created_at DESC LIMIT 20')
		.bind(player.id)
		.all<DemandRow>();
	const theirs = await db
		.prepare("SELECT * FROM blackmail_demands WHERE to_player = ? AND status = 'demanded' ORDER BY created_at DESC LIMIT 20")
		.bind(player.id)
		.all<DemandRow>();
	return {
		demands: await Promise.all(mine.results.map((row) => demandView(db, row))),
		demandsToMe: await Promise.all(theirs.results.map((row) => demandView(db, row))),
	};
}

/**
 * Naming the price. A demand is not an offer: the target either starts paying
 * every day, in money or in crude, or the two countries go to war and the
 * declaration was public, so the first strike is not a surprise one.
 */
export async function makeDemand(
	db: D1Database,
	player: PlayerRow,
	input: { toPlayerId: unknown; terms?: unknown },
	now: number,
): Promise<DemandView> {
	const toPlayerId = String(input.toPlayerId ?? '');
	if (!toPlayerId) throw badRequest('Say who the demand is for');
	if (toPlayerId === player.id) throw badRequest('You cannot blackmail yourself');
	const countryId = player.capital_country_id;
	if (!countryId) throw badRequest('Join a country first');
	const target = await findPlayer(db, toPlayerId);
	if (!target) throw notFound('Player not found');
	if (!target.capital_country_id) throw badRequest('The target has no country');

	const terms = sanitiseDemand(input.terms);
	if ((terms.moneyPerDay ?? 0) <= 0 && (terms.oilPerDay ?? 0) <= 0) {
		throw badRequest('Name a price: money or oil, at least one');
	}
	if ((terms.days ?? 0) <= 0) throw badRequest('Say for how many days the payments run');

	const id = crypto.randomUUID();
	const expiresAt = now + DEMAND_WINDOW_SECONDS;
	const row: DemandRow = {
		id,
		from_player: player.id,
		to_player: toPlayerId,
		country_id: countryId,
		terms_json: JSON.stringify(terms),
		status: 'demanded',
		created_at: now,
		expires_at: expiresAt,
	};
	await db
		.prepare(
			`INSERT INTO blackmail_demands (id, from_player, to_player, country_id, terms_json, status, created_at, expires_at)
			 VALUES (?, ?, ?, ?, ?, 'demanded', ?, ?)`,
		)
		.bind(id, player.id, toPlayerId, countryId, row.terms_json, now, expiresAt)
		.run();
	return demandView(db, row);
}

export interface DemandAnswer {
	paid: boolean;
	terms: DemandTerms;
}

/** The target's answer: pay, and the daily transfers begin; refuse, and it is war. */
export async function answerDemand(
	db: D1Database,
	player: PlayerRow,
	demandId: string,
	answer: 'pay' | 'refuse',
	now: number,
): Promise<DemandAnswer> {
	const row = await db.prepare('SELECT * FROM blackmail_demands WHERE id = ?').bind(demandId).first<DemandRow>();
	if (!row) throw notFound('Demand not found');
	if (row.to_player !== player.id) throw conflict('This demand is not addressed to you');
	if (row.status !== 'demanded') throw conflict('This demand was already answered');
	if (row.expires_at <= now) {
		await db.prepare("UPDATE blackmail_demands SET status = 'expired' WHERE id = ?").bind(demandId).run();
		throw conflict('This demand has expired');
	}
	const terms = parseDemand(row.terms_json);
	const blackmailer = await findPlayer(db, row.from_player);
	if (!blackmailer) throw notFound('The blackmailer is gone');
	const myCountry = player.capital_country_id;
	const theirCountry = blackmailer.capital_country_id;
	if (!myCountry || !theirCountry) throw badRequest('A shakedown needs two capitals');

	await db
		.prepare('UPDATE blackmail_demands SET status = ? WHERE id = ?')
		.bind(answer === 'pay' ? 'paid' : 'refused', demandId)
		.run();

	if (answer === 'pay') {
		const days = terms.days ?? 0;
		const rows: { perDay: number; commodity: string | null }[] = [];
		if ((terms.moneyPerDay ?? 0) > 0) rows.push({ perDay: terms.moneyPerDay ?? 0, commodity: null });
		if ((terms.oilPerDay ?? 0) > 0) rows.push({ perDay: terms.oilPerDay ?? 0, commodity: 'oil' });
		for (const line of rows) {
			await db
				.prepare(
					`INSERT INTO tribute_obligations (id, payer_id, receiver_id, country_id, per_day, remaining_days, created_at, commodity_id)
					 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
				)
				.bind(crypto.randomUUID(), player.id, blackmailer.id, row.country_id, line.perDay, days, now, line.commodity)
				.run();
		}
		return { paid: true, terms };
	}

	await declareWar(db, blackmailer, theirCountry, myCountry, now, { penaliseTrust: false });
	return { paid: false, terms };
}

export interface TributeRun {
	paidMoney: number;
	paidOil: number;
	missedMoney: number;
	missedOil: number;
}

/** Daily blackmail payments: money and crude leave the payer, land on the demander. */
export async function payTributes(db: D1Database, player: PlayerRow, now: number): Promise<TributeRun> {
	const due = await db
		.prepare(
			`SELECT * FROM tribute_obligations
			 WHERE (payer_id = ? OR receiver_id = ?) AND remaining_days > 0 AND created_at + ? <= ?`,
		)
		.bind(player.id, player.id, SECONDS_PER_DAY, now)
		.all<{
			id: string;
			payer_id: string;
			receiver_id: string;
			per_day: number;
			remaining_days: number;
			created_at: number;
			commodity_id: string | null;
		}>();
	const run: TributeRun = { paidMoney: 0, paidOil: 0, missedMoney: 0, missedOil: 0 };
	for (const row of due.results) {
		if (row.payer_id === player.id) {
			if (row.commodity_id) {
				const held = await db
					.prepare('SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = ?')
					.bind(player.id, row.commodity_id)
					.first<{ quantity: number }>();
				const have = held?.quantity ?? 0;
				const amount = Math.min(row.per_day, have);
				if (amount < row.per_day) {
					run.missedOil += row.per_day - amount;
					await changeWorldStanding(db, player.id, -DEMAND_MISSED_STANDING, now);
				}
				if (amount > 0) {
					await db
						.prepare('UPDATE commodity_holdings SET quantity = quantity - ? WHERE player_id = ? AND commodity_id = ?')
						.bind(amount, player.id, row.commodity_id)
						.run();
					await db
						.prepare(
							`INSERT INTO commodity_holdings (player_id, commodity_id, quantity) VALUES (?, ?, ?)
							 ON CONFLICT(player_id, commodity_id) DO UPDATE SET quantity = quantity + ?`,
						)
						.bind(row.receiver_id, row.commodity_id, amount, amount)
						.run();
					run.paidOil += amount;
				}
			} else {
				const amount = Math.min(row.per_day, player.money);
				if (amount < row.per_day) {
					run.missedMoney += row.per_day - amount;
					await changeWorldStanding(db, player.id, -DEMAND_MISSED_STANDING, now);
				}
				if (amount > 0) {
					await db.prepare('UPDATE players SET money = MAX(0, money - ?) WHERE id = ?').bind(amount, player.id).run();
					await db.prepare('UPDATE players SET money = money + ? WHERE id = ?').bind(amount, row.receiver_id).run();
					run.paidMoney += amount;
					player.money -= amount;
				}
			}
		}
		await db
			.prepare('UPDATE tribute_obligations SET remaining_days = remaining_days - 1, created_at = created_at + ? WHERE id = ?')
			.bind(SECONDS_PER_DAY, row.id)
			.run();
	}
	return run;
}

export interface TributeView {
	id: string;
	payerId: string;
	receiverId: string;
	perDay: number;
	commodityId: string | null;
	remainingDays: number;
}

export async function tributesOf(db: D1Database, player: PlayerRow): Promise<TributeView[]> {
	const { results } = await db
		.prepare(
			'SELECT * FROM tribute_obligations WHERE (payer_id = ? OR receiver_id = ?) AND remaining_days > 0 ORDER BY created_at DESC',
		)
		.bind(player.id, player.id)
		.all<{ id: string; payer_id: string; receiver_id: string; per_day: number; remaining_days: number; commodity_id: string | null }>();
	return results.map((row) => ({
		id: row.id,
		payerId: row.payer_id,
		receiverId: row.receiver_id,
		perDay: row.per_day,
		commodityId: row.commodity_id,
		remainingDays: row.remaining_days,
	}));
}

// ---------------------------------------------------------------------- cyber

export const CYBER_KINDS = {
	sabotage: { titleFa: 'خرابکاری صنعتی', chance: 0.7 },
	propaganda: { titleFa: 'عملیات روانی', chance: 0.85 },
	election: { titleFa: 'دخالت در انتخابات', chance: 0.6 },
} as const;

export type CyberKind = keyof typeof CYBER_KINDS;

export interface CyberResult {
	kind: CyberKind;
	success: boolean;
	exposed: boolean;
	cost: number;
	effectFa: string;
	standing: number;
}

/** Warfare without a uniform: it needs a research programme and clean hands. */
export async function cyberAttack(
	db: D1Database,
	player: PlayerRow,
	input: { targetCountryId: unknown; kind: unknown },
	now: number,
): Promise<CyberResult> {
	const kind = String(input.kind ?? '') as CyberKind;
	const spec = CYBER_KINDS[kind];
	if (!spec) throw badRequest(`Unknown cyber operation: ${String(input.kind ?? '')}`);
	const targetCountryId = String(input.targetCountryId ?? '');
	if (!targetCountryId) throw badRequest('Say which country to hit');
	if (targetCountryId === player.capital_country_id) throw badRequest('You cannot attack your own country');

	const target = await db
		.prepare('SELECT id, name_fa, owner_id FROM countries WHERE id = ?')
		.bind(targetCountryId)
		.first<{ id: string; name_fa: string; owner_id: string | null }>();
	if (!target) throw notFound('Country not found');

	const research = await db
		.prepare("SELECT completed_at FROM research WHERE player_id = ? AND tech_id = 'cyber-warfare'")
		.bind(player.id)
		.first<{ completed_at: number | null }>();
	if (research?.completed_at === null || research?.completed_at === undefined) {
		throw conflict('Research cyber-warfare first');
	}

	const last = await db
		.prepare('SELECT created_at FROM cyber_operations WHERE attacker_id = ? ORDER BY created_at DESC LIMIT 1')
		.bind(player.id)
		.first<{ created_at: number }>();
	if (last && now - last.created_at < CYBER_COOLDOWN_SECONDS) {
		throw conflict('The last operation is still too fresh; wait before the next one');
	}

	const cost = CYBER_OPERATION_COST[kind] ?? 0;
	if (player.money < cost) throw insufficientFunds(`This operation costs ${cost}`);
	await db.prepare('UPDATE players SET money = MAX(0, money - ?) WHERE id = ?').bind(cost, player.id).run();

	const success = Math.random() < spec.chance;
	const exposed = Math.random() < CYBER_EXPOSURE_CHANCE;
	let effectFa = 'عملیات بی‌نتیجه ماند.';

	if (success) {
		if (kind === 'sabotage') {
			await db
				.prepare('UPDATE countries SET integrity = MAX(0, integrity - ?) WHERE id = ?')
				.bind(CYBER_SABOTAGE_INTEGRITY, targetCountryId)
				.run();
			effectFa = `تأسیسات ${target.name_fa} آسیب دید.`;
		} else if (kind === 'propaganda') {
			await db
				.prepare('UPDATE country_people SET happiness = MAX(0, happiness - 6) WHERE country_id = ?')
				.bind(targetCountryId)
				.run();
			effectFa = `افکار عمومی ${target.name_fa} علیه دولت خودش برگشت.`;
		} else {
			if (target.owner_id) {
				await changeWorldStanding(db, target.owner_id, -6, now);
				await db
					.prepare('UPDATE players SET money = MAX(0, money - ?) WHERE id = ?')
					.bind(5_000_000, target.owner_id)
					.run();
			}
			effectFa = `دولت ${target.name_fa} در چشم جهان بی‌اعتبار شد.`;
		}
	}

	let standing = 50;
	if (exposed) standing = await changeWorldStanding(db, player.id, -CYBER_EXPOSURE_STANDING, now);

	await db
		.prepare(
			'INSERT INTO cyber_operations (id, attacker_id, target_country, kind, success, exposed, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
		)
		.bind(crypto.randomUUID(), player.id, targetCountryId, kind, success ? 1 : 0, exposed ? 1 : 0, now)
		.run();

	return {
		kind,
		success,
		exposed,
		cost,
		effectFa: exposed ? `${effectFa} ردِ عملیات پیدا شد و جهان انگشت اتهام را به سمت تو گرفت.` : effectFa,
		standing,
	};
}

// ----------------------------------------------------------------- geography

export interface GeoPoint {
	countryId: string;
	lat: number;
	lon: number;
}

export async function distanceKm(db: D1Database, fromCountryId: string, toCountryId: string): Promise<number | null> {
	if (fromCountryId === toCountryId) return 0;
	const { results } = await db
		.prepare('SELECT country_id AS countryId, lat, lon FROM country_geo WHERE country_id IN (?, ?)')
		.bind(fromCountryId, toCountryId)
		.all<GeoPoint>();
	const from = results.find((point) => point.countryId === fromCountryId);
	const to = results.find((point) => point.countryId === toCountryId);
	if (!from || !to) return null;
	return haversine(from, to);
}

/** Great-circle distance, because an army marches over a ball, not a map. */
export function haversine(a: GeoPoint, b: GeoPoint): number {
	const radius = 6371;
	const toRad = (value: number) => (value * Math.PI) / 180;
	const dLat = toRad(b.lat - a.lat);
	const dLon = toRad(b.lon - a.lon);
	const lat1 = toRad(a.lat);
	const lat2 = toRad(b.lat);
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
	return Math.round(2 * radius * Math.asin(Math.sqrt(h)));
}

/** How much of an army's punch survives a march of that length. */
export function logisticsMultiplier(km: number | null): number {
	if (km === null) return 1;
	const penalty = Math.min(LOGISTICS_MAX_PENALTY_PCT, (km / LOGISTICS_FULL_PENALTY_KM) * LOGISTICS_MAX_PENALTY_PCT);
	return 1 - clamp(penalty, 0, LOGISTICS_MAX_PENALTY_PCT) / 100;
}

/** Housekeeping the economy tick runs once a day. */
export async function tickStatecraft(db: D1Database, now: number): Promise<void> {
	await db
		.prepare("UPDATE blackmail_demands SET status = 'expired' WHERE status = 'demanded' AND expires_at <= ?")
		.bind(now)
		.run();
}
