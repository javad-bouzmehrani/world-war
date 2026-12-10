/**
 * Real war. A country is not one health bar any more: it is provinces, and the
 * provinces hold what an air campaign aims at — refineries, power plants, ports,
 * airports, barracks and the seat of government. Missiles break those and kill
 * the people around them; only soldiers on the ground can take a province, and
 * only a country whose every province has fallen changes hands that way.
 */

import {
	ASSET_DAMAGE_PER_MISSILE,
	ASSET_HEALTH_MAX,
	FLOOD_CASUALTY_SHARE,
	FLOOD_MOOD_POINTS,
	SILO_BUSTER_HITS,
	ATROCITY_SANCTION_SEVERITY,
	ATROCITY_SHARE,
	ATROCITY_STANDING_COST,
	CAPITAL_DEFENCE_BONUS,
	COHESION_FLOOR,
	COHESION_MAX,
	COUNTRY_MAX_INTEGRITY,
	GARRISON_READINESS,
	INFRA_BARRACKS_DEFENCE_PCT,
	INFRA_CAPITAL_EXTRA_CASUALTY_PCT,
	INFRA_PORT_INTERCEPTION_PCT,
	INFRA_POWER_HAPPINESS,
	INFRA_POWER_TAX_PCT,
	INFRA_REFINERY_INCOME_PCT,
	INFRA_REPAIR_COST_PER_POINT,
	INFRA_REPAIR_MAX_POINTS,
	INVASION_LOSS_SHARE,
	INVASION_MIN_TROOPS,
	INVASION_STANDING_COST,
	INVASION_WIN_RATIO,
	MANPOWER_SHARE,
	SURPRISE_INVASION_STANDING_COST,
	TANK_ASSAULT_TROOPS,
	TRIBUTE_DAILY_BP,
	TRUST_HOSTILE_THRESHOLD,
	URBAN_COMBAT_CASUALTY_SHARE,
	WAR_CRIME_SHARE,
	WAR_CRIME_STANDING_COST,
	WAR_WEARINESS_HAPPINESS,
} from '../config';
import { findCountry, listInventory, type PlayerRow } from '../db';
import { badRequest, conflict, insufficientFunds, notFound } from '../http/errors';
import { researchBonus } from './industry';
import { distanceKm, defendAllies, logisticsMultiplier } from './statecraft';
import { allyTankSupport, betrayAlliance, takeTankSupport } from './alliance';
import { changeWorldStanding, relationOf, setAtWar, setTrust } from './diplomacy';
import { declarationFor } from './declarations';
import { spawnNews } from './news';
import { mobilization, peopleOf } from './people';
import { profileOfCountry, type CountryProfile } from './profiles';

import type { AssetKind } from './asset-kinds';

export type { AssetKind } from './asset-kinds';
export { ASSET_KINDS, ASSET_LABELS } from './asset-kinds';

export interface ProvinceRow {
	country_id: string;
	id: string;
	name_fa: string;
	share_bp: number;
	weight: number;
	is_capital: number;
	occupied_by: string | null;
	occupied_at: number | null;
}

export interface AssetRow {
	country_id: string;
	id: string;
	province_id: string;
	kind: AssetKind;
	name_fa: string;
	health: number;
	hits: number;
	destroyed_at: number | null;
	repaired_at: number | null;
}

export interface AssetView {
	id: string;
	kind: AssetKind;
	nameFa: string;
	health: number;
	destroyed: boolean;
}

export interface ProvinceView {
	id: string;
	nameFa: string;
	isCapital: boolean;
	weight: number;
	/** People living in the province right now. */
	population: number;
	/** Soldiers who would defend it today, barracks included. */
	garrison: number;
	occupiedBy: string | null;
	occupiedByName: string | null;
	assets: AssetView[];
}

export interface WarEffects {
	/** Change to income from mines, in per cent (negative when a refinery burns). */
	mineIncomePct: number;
	taxPct: number;
	happiness: number;
	/** Change to the share of incoming missiles the batteries shoot down. */
	interceptionPct: number;
	/** Change to the strength of the province garrisons. */
	defencePct: number;
	/** Extra civilians killed per strike, in per cent. */
	civilianPct: number;
	damagedAssets: number;
}

export const NO_WAR_EFFECTS: WarEffects = {
	mineIncomePct: 0,
	taxPct: 0,
	happiness: 0,
	interceptionPct: 0,
	defencePct: 0,
	civilianPct: 0,
	damagedAssets: 0,
};

function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

function averageHealth(assets: AssetRow[], kinds: AssetKind[]): number {
	const matching = assets.filter((asset) => kinds.includes(asset.kind));
	if (matching.length === 0) return ASSET_HEALTH_MAX;
	return matching.reduce((sum, asset) => sum + asset.health, 0) / matching.length;
}

function penalty(health: number, pct: number): number {
	return -Math.round(((ASSET_HEALTH_MAX - health) / ASSET_HEALTH_MAX) * pct);
}

export async function provincesOf(db: D1Database, countryId: string): Promise<ProvinceRow[]> {
	const { results } = await db
		.prepare('SELECT * FROM country_provinces WHERE country_id = ? ORDER BY is_capital DESC, share_bp DESC')
		.bind(countryId)
		.all<ProvinceRow>();
	return results;
}

export async function assetsOf(db: D1Database, countryId: string): Promise<AssetRow[]> {
	const { results } = await db
		.prepare('SELECT * FROM country_assets WHERE country_id = ? ORDER BY province_id, kind')
		.bind(countryId)
		.all<AssetRow>();
	return results;
}

/** The population of a country right now, live people first, the sheet second. */
async function populationOf(db: D1Database, countryId: string): Promise<number> {
	const row = await db
		.prepare('SELECT population FROM country_people WHERE country_id = ?')
		.bind(countryId)
		.first<{ population: number }>();
	if (row) return row.population;
	const profile = await db
		.prepare('SELECT population FROM country_profiles WHERE country_id = ?')
		.bind(countryId)
		.first<{ population: number }>();
	return profile?.population ?? 0;
}

/** Soldiers defending one province: its own adults, dug in behind the barracks. */
export function garrisonOf(population: number, isCapital: boolean, barracksHealth: number): number {
	const underArms = population * MANPOWER_SHARE * GARRISON_READINESS;
	const barracksFactor = 1 - ((ASSET_HEALTH_MAX - barracksHealth) / ASSET_HEALTH_MAX) * (INFRA_BARRACKS_DEFENCE_PCT / 100);
	const capitalFactor = isCapital ? 1 + CAPITAL_DEFENCE_BONUS : 1;
	return Math.max(1, Math.round(underArms * barracksFactor * capitalFactor));
}

/** What the rubble of a country does to its economy, its mood and its defence. */
export function effectsFromAssets(assets: AssetRow[]): WarEffects {
	const refinery = averageHealth(assets, ['refinery']);
	const power = averageHealth(assets, ['power-plant']);
	const ports = averageHealth(assets, ['port', 'airport']);
	const barracks = averageHealth(assets, ['barracks']);
	const capital = averageHealth(assets, ['capital']);
	const damagedAssets = assets.filter((asset) => asset.health < ASSET_HEALTH_MAX).length;
	return {
		mineIncomePct: penalty(refinery, INFRA_REFINERY_INCOME_PCT),
		taxPct: penalty(power, INFRA_POWER_TAX_PCT),
		happiness: penalty(power, INFRA_POWER_HAPPINESS),
		interceptionPct: penalty(ports, INFRA_PORT_INTERCEPTION_PCT),
		defencePct: penalty(barracks, INFRA_BARRACKS_DEFENCE_PCT),
		civilianPct: Math.round(((ASSET_HEALTH_MAX - capital) / ASSET_HEALTH_MAX) * INFRA_CAPITAL_EXTRA_CASUALTY_PCT),
		damagedAssets,
	};
}

export async function warEffectsFor(db: D1Database, countryId: string): Promise<WarEffects> {
	return effectsFromAssets(await assetsOf(db, countryId));
}

async function occupierNames(db: D1Database, rows: ProvinceRow[]): Promise<Map<string, string>> {
	const ids = [...new Set(rows.map((row) => row.occupied_by).filter((id): id is string => Boolean(id)))];
	if (ids.length === 0) return new Map();
	const placeholders = ids.map(() => '?').join(', ');
	const { results } = await db
		.prepare(`SELECT id, name FROM players WHERE id IN (${placeholders})`)
		.bind(...ids)
		.all<{ id: string; name: string }>();
	return new Map(results.map((row) => [row.id, row.name]));
}

export async function provinceViews(db: D1Database, countryId: string): Promise<ProvinceView[]> {
	const [provinces, assets, population] = await Promise.all([
		provincesOf(db, countryId),
		assetsOf(db, countryId),
		populationOf(db, countryId),
	]);
	const names = await occupierNames(db, provinces);
	return provinces.map((province) => {
		const own = assets.filter((asset) => asset.province_id === province.id);
		const barracks = own.find((asset) => asset.kind === 'barracks');
		const people = Math.round((population * province.share_bp) / 10_000);
		return {
			id: province.id,
			nameFa: province.name_fa,
			isCapital: province.is_capital === 1,
			weight: province.weight,
			population: people,
			garrison: garrisonOf(people, province.is_capital === 1, barracks?.health ?? ASSET_HEALTH_MAX),
			occupiedBy: province.occupied_by,
			occupiedByName: province.occupied_by ? (names.get(province.occupied_by) ?? null) : null,
			assets: own.map((asset) => ({
				id: asset.id,
				kind: asset.kind,
				nameFa: asset.name_fa,
				health: asset.health,
				destroyed: asset.health <= 0,
			})),
		};
	});
}

export interface StrikeTargetInput {
	assetId?: string;
	provinceId?: string;
	kind?: string;
	/** Aim at a hidden silo instead of a named asset; needs the radar satellite to even know it is there. */
	siloId?: string;
}

export interface StrikeHit {
	assetId: string;
	kind: AssetKind;
	nameFa: string;
	/** Empty for a silo: it is not a province site. */
	provinceId: string | null;
	healthBefore: number;
	healthAfter: number;
	destroyed: boolean;
}

export interface StrikeOutcome {
	hits: StrikeHit[];
	destroyed: number;
	civilianDeaths: number;
	/** Dams that broke in this strike: the flood kills downstream and angers the country. */
	flood: { dams: string[]; deaths: number; moodPoints: number } | null;
}

/**
 * What the missiles that got through actually hit. Each missile is aimed at one
 * of the named targets, in order, and takes a bite out of it. A destroyed
 * refinery or power plant keeps hurting long after the smoke clears.
 */
/** The named targets have to exist (and still stand) before the salvo leaves. */
export async function validateStrikeTargets(
	db: D1Database,
	countryId: string,
	targets: StrikeTargetInput[],
	attackerId?: string,
): Promise<void> {
	if (targets.length === 0) return;
	const siloTargets = targets.filter((target) => target.siloId);
	if (siloTargets.length > 0) {
		// A silo is buried on purpose: only a radar satellite finds it, so only
		// the eye in the sky can put a bunker buster on one.
		if (attackerId) {
			const eye = await db
				.prepare("SELECT bought_at FROM satellites WHERE player_id = ? AND kind = 'radar-imaging'")
				.bind(attackerId)
				.first<{ bought_at: number }>();
			if (!eye) {
				throw badRequest('You cannot see that silo: it takes a radar satellite to find one', { field: 'targets' });
			}
		}
		for (const target of siloTargets) {
			const silo = await db
				.prepare('SELECT id FROM missile_silos WHERE id = ? AND country_id = ?')
				.bind(target.siloId, countryId)
				.first<{ id: string }>();
			if (!silo) throw badRequest('No standing target matches what you aimed at', { field: 'targets' });
		}
		if (siloTargets.length === targets.length) return;
	}
	const assets = await assetsOf(db, countryId);
	for (const target of targets) {
		if (target.siloId) continue;
		const match = assets.find((asset) => {
			if (target.assetId && asset.id !== target.assetId) return false;
			if (target.provinceId && asset.province_id !== target.provinceId) return false;
			if (target.kind && asset.kind !== target.kind) return false;
			return asset.health > 0;
		});
		if (!match) throw badRequest('No standing target matches what you aimed at', { field: 'targets' });
	}
}

export async function strikeTargets(
	db: D1Database,
	input: {
		countryId: string;
		targets: StrikeTargetInput[];
		missiles: { damage: number }[];
		busters?: number;
		now: number;
	},
): Promise<StrikeOutcome> {
	if (input.targets.length === 0 || input.missiles.length === 0) {
		return { hits: [], destroyed: 0, civilianDeaths: 0, flood: null };
	}
	// A silo is not on the asset sheet: a salvo aimed at one is judged by how
	// many bunker busters reached it, not by ordinary damage.
	const siloTarget = input.targets.find((target) => target.siloId);
	if (siloTarget?.siloId) {
		return strikeSilo(db, input.countryId, siloTarget.siloId, input.busters ?? 0);
	}
	const assets = await assetsOf(db, input.countryId);
	const chosen: AssetRow[] = [];
	for (const target of input.targets) {
		const match = assets.find((asset) => {
			if (target.assetId && asset.id !== target.assetId) return false;
			if (target.provinceId && asset.province_id !== target.provinceId) return false;
			if (target.kind && asset.kind !== target.kind) return false;
			return asset.health > 0;
		});
		if (match && !chosen.some((asset) => asset.id === match.id)) chosen.push(match);
	}
	if (chosen.length === 0) throw badRequest('No standing target matches what you aimed at', { field: 'targets' });

	const before = new Map(chosen.map((asset) => [asset.id, asset.health]));
	input.missiles.forEach((missile, index) => {
		const asset = chosen[index % chosen.length];
		if (!asset) return;
		asset.health = clamp(asset.health - Math.max(1, Math.round(missile.damage / ASSET_DAMAGE_PER_MISSILE)), 0, ASSET_HEALTH_MAX);
		asset.hits += 1;
	});

	const statements = chosen.map((asset) =>
		db
			.prepare(
				`UPDATE country_assets SET health = ?, hits = ?, destroyed_at = CASE WHEN ? = 0 THEN ? ELSE destroyed_at END
				 WHERE country_id = ? AND id = ?`,
			)
			.bind(asset.health, asset.hits, asset.health, input.now, input.countryId, asset.id),
	);
	if (statements.length > 0) await db.batch(statements);

	const hits: StrikeHit[] = chosen.map((asset) => ({
		assetId: asset.id,
		kind: asset.kind,
		nameFa: asset.name_fa,
		provinceId: asset.province_id,
		healthBefore: before.get(asset.id) ?? ASSET_HEALTH_MAX,
		healthAfter: asset.health,
		destroyed: asset.health <= 0,
	}));

	const destroyed = hits.filter((hit) => hit.destroyed).length;
	const ruinedCapital = hits.some((hit) => hit.kind === 'capital' && hit.healthAfter < hit.healthBefore);
	const population = await populationOf(db, input.countryId);
	// A dam is not just a building: break it and the water takes the villages
	// downstream. Only a dam that was standing and is now rubble floods.
	const brokenDams = hits.filter((hit) => hit.kind === 'dam' && hit.healthBefore > 0 && hit.healthAfter === 0);
	const floodDeaths = Math.round(population * FLOOD_CASUALTY_SHARE * brokenDams.length);
	const civilianDeaths = Math.round(population * 0.0002 * (destroyed + (ruinedCapital ? 1 : 0))) + floodDeaths;

	return {
		hits,
		destroyed,
		civilianDeaths,
		flood:
			brokenDams.length > 0
				? {
						dams: brokenDams.map((hit) => hit.nameFa),
						deaths: floodDeaths,
						moodPoints: FLOOD_MOOD_POINTS * brokenDams.length,
					}
				: null,
	};
}

/** Burn up to `count` missiles of every kind from one player's inventory. */
async function burnMissiles(db: D1Database, playerId: string, count: number): Promise<void> {
	if (count <= 0) return;
	const { results } = await db
		.prepare(
			`SELECT item_id, quantity FROM inventory
			 WHERE player_id = ? AND item_id LIKE 'missile_%' ORDER BY item_id`,
		)
		.bind(playerId)
		.all<{ item_id: string; quantity: number }>();
	let left = count;
	for (const row of results) {
		if (left <= 0) break;
		const take = Math.min(row.quantity, left);
		await db
			.prepare('UPDATE inventory SET quantity = quantity - ? WHERE player_id = ? AND item_id = ?')
			.bind(take, playerId, row.item_id)
			.run();
		left -= take;
	}
}

/**
 * A bunker-buster salvo against one hidden silo. Ordinary missiles do nothing
 * against hardened concrete: only `busters` counts, and it takes
 * SILO_BUSTER_HITS of them in this one salvo to crack the lid. A silo that
 * breaks takes every airframe parked inside with it.
 */
async function strikeSilo(
	db: D1Database,
	countryId: string,
	siloId: string,
	busters: number,
): Promise<StrikeOutcome> {
	const silo = await db
		.prepare('SELECT id, player_id, capacity FROM missile_silos WHERE id = ? AND country_id = ?')
		.bind(siloId, countryId)
		.first<{ id: string; player_id: string; capacity: number }>();
	if (!silo) throw badRequest('No standing target matches what you aimed at', { field: 'targets' });

	if (busters < SILO_BUSTER_HITS) {
		return {
			hits: [
				{
					assetId: silo.id,
					kind: 'silo',
					nameFa: 'انبار موشکی',
					provinceId: null,
					healthBefore: SILO_BUSTER_HITS,
					healthAfter: SILO_BUSTER_HITS - busters,
					destroyed: false,
				},
			],
			destroyed: 0,
			civilianDeaths: 0,
			flood: null,
		};
	}

	// The lid is off: every airframe parked inside burns with the silo.
	await burnMissiles(db, silo.player_id, silo.capacity);
	await db.prepare('DELETE FROM missile_silos WHERE id = ? AND country_id = ?').bind(silo.id, countryId).run();

	return {
		hits: [
			{
				assetId: silo.id,
				kind: 'silo',
				nameFa: 'انبار موشکی',
				provinceId: null,
				healthBefore: SILO_BUSTER_HITS,
				healthAfter: 0,
				destroyed: true,
			},
		],
		destroyed: 1,
		civilianDeaths: 0,
		flood: null,
	};
}

export interface InvasionResult {
	id: string;
	at: number;
	country: { id: string; name: string; nameFa: string };
	province: { id: string; nameFa: string };
	won: boolean;
	attackerTroops: number;
	defenderGarrison: number;
	attackerPower: number;
	defenderPower: number;
	/** The defender's cohesion when the attack landed: 75 at its worst, 100 at its best. */
	defenderCohesion: number;
	tanks: number;
	tanksLost: number;
	attackerLosses: number;
	defenderLosses: number;
	civilianLosses: number;
	occupied: boolean;
	countryCaptured: boolean;
	/** How far the army marched, in kilometres. */
	distanceKm: number | null;
	/** How much of its punch the march cost, as a multiplier. */
	logistics: number;
	/** Allies of the defender who joined the war because of a pact. */
	allies: { playerId: string; name: string; countryName: string | null }[];
}

function newId(prefix: string, now: number): string {
	return `${prefix}_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Take a country's soldiers out of its people and add the dead to its graves. */
async function bury(
	db: D1Database,
	profile: CountryProfile,
	input: { soldiers: number; civilians: number; now: number },
): Promise<void> {
	const dead = input.soldiers + input.civilians;
	if (dead <= 0) return;
	const row = await peopleOf(db, profile, input.now);
	const population = Math.max(1, row.population - dead);
	const share = dead / Math.max(1, row.population);
	const happiness = clamp(row.happiness - Math.round(share * 400), 0, 100);
	await db
		.prepare('UPDATE country_people SET population = ?, happiness = ?, casualties = casualties + ? WHERE country_id = ?')
		.bind(population, happiness, dead, profile.countryId)
		.run();
}

function tankCount(inventory: { itemId: string; quantity: number }[]): number {
	return inventory.filter((entry) => entry.itemId.startsWith('tank')).reduce((sum, entry) => sum + entry.quantity, 0);
}

/**
 * Ground war. Nothing changes hands from the air: a province falls when soldiers
 * walk in and the garrison cannot hold. The attacker brings troops from its own
 * people and tanks from its depots; the defender fights with its garrison, its
 * barracks and whatever armour it still has in the country.
 */
/**
 * National cohesion: whether a country still holds together. It comes from how
 * its people feel, and it never drops below the floor — a hated state still has
 * an army, it just fights for a country that has stopped caring.
 */
export async function cohesionOf(db: D1Database, profile: CountryProfile, now: number): Promise<number> {
	const people = await peopleOf(db, profile, now);
	return clamp(
		Math.round(COHESION_FLOOR + (people.happiness / 100) * (COHESION_MAX - COHESION_FLOOR)),
		COHESION_FLOOR,
		COHESION_MAX,
	);
}

export async function invade(
	db: D1Database,
	player: PlayerRow,
	input: { countryId: string; provinceId: string; tanks: number; troops: number },
	now: number,
): Promise<InvasionResult> {
	const country = await findCountry(db, input.countryId);
	if (!country) throw notFound('Country not found');
	if (country.owner_id === player.id) throw badRequest('You already hold this country', { field: 'countryId' });

	const own = await db
		.prepare('SELECT id, name FROM countries WHERE owner_id = ? ORDER BY id')
		.bind(player.id)
		.all<{ id: string; name: string }>();
	if (own.results.length === 0) throw badRequest('You hold no country to invade from', { field: 'countryId' });
	const home = own.results[0];
	if (!home) throw badRequest('You hold no country to invade from', { field: 'countryId' });

	const province = await db
		.prepare('SELECT * FROM country_provinces WHERE country_id = ? AND id = ?')
		.bind(input.countryId, input.provinceId)
		.first<ProvinceRow>();
	if (!province) throw notFound('Province not found');
	if (province.occupied_by === player.id) throw conflict('Your troops already hold this province');

	const troops = Math.trunc(input.troops);
	const tanks = Math.trunc(input.tanks);
	if (troops < INVASION_MIN_TROOPS) {
		throw badRequest(`A ground attack needs at least ${INVASION_MIN_TROOPS.toLocaleString('en-US')} soldiers`, { field: 'troops' });
	}
	if (tanks < 1) throw badRequest('A ground attack needs at least one tank', { field: 'tanks' });

	const homeProfile = await profileOfCountry(db, home.id);
	if (!homeProfile) throw notFound('Home country not found');
	const homePeople = await peopleOf(db, homeProfile, now);
	const manpower = mobilization(homePeople.population);
	if (troops > manpower) {
		throw badRequest(`Your country can call up ${manpower.toLocaleString('en-US')} soldiers`, { field: 'troops' });
	}

	const inventory = await listInventory(db, player.id);
	const availableTanks = tankCount(inventory);

	// Honest war needs a public declaration and a day's notice; marching in
	// without one is a surprise invasion.
	const declaration = await declarationFor(db, home.id, input.countryId, now);
	if (declaration && !declaration.ready) {
		throw badRequest(`اعلام جنگ ثبت شده؛ ${declaration.secondsLeft} ثانیه تا پایان مهلت ۲۴ ساعته مانده.`, {
			field: 'declared',
			secondsLeft: declaration.secondsLeft,
			readyAt: declaration.readyAt,
		});
	}
	if (tanks > availableTanks) {
		throw badRequest(`You have ${availableTanks} tanks to send`, { field: 'tanks' });
	}

	const population = await populationOf(db, input.countryId);
	const provincePeople = Math.round((population * province.share_bp) / 10_000);
	const assets = await assetsOf(db, input.countryId);
	const barracks = assets.find((asset) => asset.kind === 'barracks' && asset.province_id === province.id);
	const garrison = garrisonOf(provincePeople, province.is_capital === 1, barracks?.health ?? ASSET_HEALTH_MAX);

	const defenderProfile = await profileOfCountry(db, input.countryId);
	const defenderTanks = country.owner_id
		? tankCount(await listInventory(db, country.owner_id))
		: 0;
	// The alliance puts tanks in front of a member being invaded, and firing on
	// a member costs the attacker its own flag before the first shot lands.
	const support = await allyTankSupport(db, input.countryId, home.id);
	await betrayAlliance(db, home.id, input.countryId, now);
	const attackerPower0 = troops + tanks * TANK_ASSAULT_TROOPS;
	// An army that marches ten thousand kilometres arrives with less of everything.
	const km = await distanceKm(db, home.id, input.countryId);
	const attackerResearch = await researchBonus(db, player.id);
	const logistics =
		km === null
			? 1
			: 1 - (1 - logisticsMultiplier(km)) * (1 - attackerResearch.logisticsPct / 100);
	const attackerPower = Math.round(attackerPower0 * logistics);
	const defenderResearch = country.owner_id ? await researchBonus(db, country.owner_id) : null;
	const armor = 1 + (defenderResearch?.armorPct ?? 0) / 100;
	// A country that has stopped believing in itself defends with less: at the
	// floor it fights at three quarters strength, at full cohesion with everything.
	const cohesion = defenderProfile ? await cohesionOf(db, defenderProfile, now) : COHESION_MAX;
	const defenderPower = Math.round((garrison + (defenderTanks + support.units) * TANK_ASSAULT_TROOPS * armor) * (cohesion / 100));
	const ratio = attackerPower / Math.max(1, attackerPower + defenderPower);
	const won = ratio >= INVASION_WIN_RATIO;

	const attackerLosses = clamp(Math.round(troops * INVASION_LOSS_SHARE * (1 - ratio) * 2), 0, troops);
	const tanksLost = clamp(Math.round(tanks * (1 - ratio) * (won ? 0.6 : 1)), 0, tanks);
	const defenderLosses = Math.round(garrison * (won ? 0.7 : 0.35));
	const civilianLosses = Math.round(provincePeople * URBAN_COMBAT_CASUALTY_SHARE * (won ? 1.3 : 1));

	const relation = await relationOf(db, home.id, input.countryId, now);
	const surprise = !declaration && relation.at_war !== 1;
	const standingCost = surprise ? SURPRISE_INVASION_STANDING_COST : INVASION_STANDING_COST;

	await bury(db, homeProfile, { soldiers: attackerLosses, civilians: 0, now });
	if (defenderProfile) {
		await bury(db, defenderProfile, { soldiers: defenderLosses, civilians: civilianLosses, now });
	}

	const id = newId('inv', now);
	let occupied = false;
	let countryCaptured = false;

	if (won) {
		await db
			.prepare('UPDATE country_provinces SET occupied_by = ?, occupied_at = ? WHERE country_id = ? AND id = ?')
			.bind(player.id, now, input.countryId, province.id)
			.run();
		occupied = true;

		const { results: held } = await db
			.prepare('SELECT COUNT(*) AS total, SUM(CASE WHEN occupied_by = ? THEN 1 ELSE 0 END) AS ours FROM country_provinces WHERE country_id = ?')
			.bind(player.id, input.countryId)
			.all<{ total: number; ours: number }>();
		const total = held[0]?.total ?? 0;
		const ours = held[0]?.ours ?? 0;
		if (total > 0 && ours >= total) {
			countryCaptured = true;
			await db
				.prepare('UPDATE countries SET owner_id = ?, integrity = ?, max_integrity = MAX(max_integrity, ?), integrity_at = ? WHERE id = ?')
				.bind(player.id, COUNTRY_MAX_INTEGRITY, COUNTRY_MAX_INTEGRITY, now, input.countryId)
				.run();
			await db
				.prepare('UPDATE country_provinces SET occupied_by = NULL, occupied_at = NULL WHERE country_id = ?')
				.bind(input.countryId)
				.run();
			await db.prepare('UPDATE players SET attacks_won = attacks_won + 1 WHERE id = ?').bind(player.id).run();
			if (country.owner_id) {
				await db.prepare('UPDATE players SET attacks_lost = attacks_lost + 1 WHERE id = ?').bind(country.owner_id).run();
			}
			await spawnNews(db, { templateId: 'war-economy', now, countryId: input.countryId, severity: 3 });
		}
	}

	if (tanksLost > 0) {
		const tankItem = inventory.find((entry) => entry.itemId.startsWith('tank'));
		if (tankItem) {
			await db
				.prepare('UPDATE inventory SET quantity = MAX(0, quantity - ?) WHERE player_id = ? AND item_id = ?')
				.bind(tanksLost, player.id, tankItem.itemId)
				.run();
		}
	}

	// The allies' tanks fought in this battle, so they are spent from their depots.
	await takeTankSupport(db, support);

	await db
		.prepare(
			`INSERT INTO invasions (id, attacker_id, defender_id, country_id, province_id, troops, tanks, tanks_lost,
			 garrison, won, attacker_losses, defender_losses, civilian_losses, captured, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			id,
			player.id,
			country.owner_id,
			input.countryId,
			province.id,
			troops,
			tanks,
			tanksLost,
			garrison,
			won ? 1 : 0,
			attackerLosses,
			defenderLosses,
			civilianLosses,
			countryCaptured ? 1 : 0,
			now,
		)
		.run();

	await setAtWar(db, home.id, input.countryId, true, now);
	await setTrust(db, home.id, input.countryId, TRUST_HOSTILE_THRESHOLD, now);
	await changeWorldStanding(db, player.id, -standingCost, now);
	// A defensive pact is not decoration: the allies enter the war the same day.
	const allies = await defendAllies(db, home.id, input.countryId, now);
	if (defenderProfile) {
		await recordAtrocity(db, {
			attackerId: player.id,
			countryId: input.countryId,
			civilianDeaths: civilianLosses,
			population,
			now,
		});
	}

	return {
		id,
		at: now,
		country: { id: country.id, name: country.name, nameFa: country.name_fa },
		province: { id: province.id, nameFa: province.name_fa },
		won,
		attackerTroops: troops,
		defenderGarrison: garrison,
		attackerPower,
		defenderPower,
		defenderCohesion: cohesion,
		tanks,
		tanksLost,
		attackerLosses,
		defenderLosses,
		civilianLosses,
		occupied,
		countryCaptured,
		distanceKm: km,
		logistics,
		allies: allies.map((ally) => ({ playerId: ally.playerId, name: ally.name, countryName: ally.countryName })),
	};
}

export interface AtrocityResult {
	kind: 'massacre' | 'atrocity';
	civilianDeaths: number;
	shareBp: number;
	standing: number;
	sanctioned: boolean;
}

/**
 * The world counts the dead. A single action that kills a large share of a
 * nation is a war crime; one that kills twice that share brings sanctions from
 * the Security Council on top of the standing the attacker burns.
 */
export async function recordAtrocity(
	db: D1Database,
	input: { attackerId: string; countryId: string; civilianDeaths: number; population: number; now: number },
): Promise<AtrocityResult | null> {
	if (input.civilianDeaths <= 0 || input.population <= 0) return null;
	const shareBp = Math.round((input.civilianDeaths / input.population) * 10_000);
	if (shareBp < Math.round(WAR_CRIME_SHARE * 10_000)) return null;

	const kind: 'massacre' | 'atrocity' = shareBp >= Math.round(ATROCITY_SHARE * 10_000) ? 'atrocity' : 'massacre';
	const cost = kind === 'atrocity' ? ATROCITY_STANDING_COST : WAR_CRIME_STANDING_COST;
	const standing = await changeWorldStanding(db, input.attackerId, -cost, input.now);

	await db
		.prepare(
			`INSERT INTO war_crimes (id, attacker_id, country_id, kind, civilian_deaths, share_bp, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(newId('wc', input.now), input.attackerId, input.countryId, kind, input.civilianDeaths, shareBp, input.now)
		.run();

	// The government's own people sicken of the war it is fighting.
	const attacker = await db
		.prepare('SELECT capital_country_id FROM players WHERE id = ?')
		.bind(input.attackerId)
		.first<{ capital_country_id: string | null }>();
	if (attacker?.capital_country_id) {
		await db
			.prepare('UPDATE country_people SET happiness = MAX(0, happiness - ?) WHERE country_id = ?')
			.bind(WAR_WEARINESS_HAPPINESS, attacker.capital_country_id)
			.run();
	}

	let sanctioned = false;
	if (kind === 'atrocity') {
		const existing = await db
			.prepare(
				`SELECT id FROM diplomacy_sanctions WHERE country_id = ? AND imposed_by = 'security-council' AND status = 'active'`,
			)
			.bind(input.countryId)
			.first<{ id: string }>();
		if (!existing) {
			await db
				.prepare(
					`INSERT INTO diplomacy_sanctions (id, country_id, imposed_by, severity, reason, status, created_at)
					 VALUES (?, ?, 'security-council', ?, ?, 'active', ?)`,
				)
				.bind(
					newId('san', input.now),
					input.countryId,
					ATROCITY_SANCTION_SEVERITY,
					`Security Council: war crimes against the people of ${input.countryId}`,
					input.now,
				)
				.run();
			sanctioned = true;
		}
	}

	await spawnNews(db, { templateId: 'mass-casualties', now: input.now, countryId: input.countryId, severity: kind === 'atrocity' ? 3 : 2 });

	return { kind, civilianDeaths: input.civilianDeaths, shareBp, standing, sanctioned };
}

export interface TributeStatus {
	/** Dollars the occupied provinces pay the occupier every day. */
	perDay: number;
	provinces: { countryId: string; provinceId: string; nameFa: string; perDay: number }[];
}

/** What the land an army sits on pays it every day, as a share of what it makes. */
export async function tributeOf(db: D1Database, playerId: string): Promise<TributeStatus> {
	const { results } = await db
		.prepare(
			`SELECT p.country_id, p.id, p.name_fa, p.share_bp,
				COALESCE(cp.population, pr.population) AS population, pr.gdp_per_capita
			 FROM country_provinces p
			 LEFT JOIN country_people cp ON cp.country_id = p.country_id
			 LEFT JOIN country_profiles pr ON pr.country_id = p.country_id
			 WHERE p.occupied_by = ?
			 ORDER BY p.country_id, p.share_bp DESC`,
		)
		.bind(playerId)
		.all<{ country_id: string; id: string; name_fa: string; share_bp: number; population: number | null; gdp_per_capita: number | null }>();

	const provinces = results.map((row) => {
		const people = Math.round(((row.population ?? 0) * row.share_bp) / 10_000);
		const wealth = people * (row.gdp_per_capita ?? 0);
		return {
			countryId: row.country_id,
			provinceId: row.id,
			nameFa: row.name_fa,
			perDay: Math.round((wealth * TRIBUTE_DAILY_BP) / 10_000),
		};
	});
	return { perDay: provinces.reduce((sum, row) => sum + row.perDay, 0), provinces };
}

export interface RepairResult {
	assetId: string;
	nameFa: string;
	healthBefore: number;
	healthAfter: number;
	points: number;
	cost: number;
	money: number;
}

/** Rebuild what the missiles broke: money now, health back now, up to a limit. */
export async function repairAsset(
	db: D1Database,
	player: PlayerRow,
	input: { assetId: string; points?: number },
	now: number,
): Promise<RepairResult> {
	const asset = await db
		.prepare(
			`SELECT a.* FROM country_assets a JOIN countries c ON c.id = a.country_id WHERE a.id = ? AND c.owner_id = ?`,
		)
		.bind(input.assetId, player.id)
		.first<AssetRow>();
	if (!asset) throw notFound('No such damaged asset in a country you hold');
	if (asset.health >= ASSET_HEALTH_MAX) throw conflict('This asset is already at full health');

	const wanted = Math.max(1, Math.trunc(input.points ?? INFRA_REPAIR_MAX_POINTS));
	const points = Math.min(wanted, INFRA_REPAIR_MAX_POINTS, ASSET_HEALTH_MAX - asset.health);
	const cost = points * INFRA_REPAIR_COST_PER_POINT;
	if (player.money < cost) {
		throw insufficientFunds(`Repairing ${points} points costs $${cost.toLocaleString('en-US')} and you have $${player.money.toLocaleString('en-US')}`);
	}

	const health = asset.health + points;
	await db.batch([
		db.prepare('UPDATE country_assets SET health = ?, repaired_at = ? WHERE country_id = ? AND id = ?').bind(health, now, asset.country_id, asset.id),
		db.prepare('UPDATE players SET money = money - ? WHERE id = ?').bind(cost, player.id),
	]);

	return {
		assetId: asset.id,
		nameFa: asset.name_fa,
		healthBefore: asset.health,
		healthAfter: health,
		points,
		cost,
		money: player.money - cost,
	};
}

export interface InvasionRow {
	id: string;
	attacker_id: string;
	defender_id: string | null;
	country_id: string;
	province_id: string;
	troops: number;
	tanks: number;
	tanks_lost: number;
	garrison: number;
	won: number;
	attacker_losses: number;
	defender_losses: number;
	civilian_losses: number;
	captured: number;
	created_at: number;
}

export interface WarState {
	provinces: { countryId: string; countryName: string; nameFa: string; provinces: ProvinceView[] }[];
	occupied: { countryId: string; countryName: string; provinceId: string; nameFa: string; since: number | null; garrison: number }[];
	tribute: TributeStatus;
	crimes: { kind: string; countryId: string; civilianDeaths: number; shareBp: number; at: number }[];
	invasions: InvasionRow[];
}

/** Everything a commander needs to see about the war it is fighting today. */
export async function warStateOf(db: D1Database, player: PlayerRow, now: number): Promise<WarState> {
	const { results: own } = await db
		.prepare('SELECT id, name, name_fa FROM countries WHERE owner_id = ? ORDER BY id')
		.bind(player.id)
		.all<{ id: string; name: string; name_fa: string }>();
	const provinces = await Promise.all(
		own.map(async (country) => ({
			countryId: country.id,
			countryName: country.name_fa || country.name,
			nameFa: country.name_fa || country.name,
			provinces: await provinceViews(db, country.id),
		})),
	);

	const { results: occupiedRows } = await db
		.prepare(
			`SELECT p.country_id, p.id, p.name_fa, p.occupied_at, c.name_fa AS country_name
			 FROM country_provinces p JOIN countries c ON c.id = p.country_id
			 WHERE p.occupied_by = ? ORDER BY p.occupied_at DESC`,
		)
		.bind(player.id)
		.all<{ country_id: string; id: string; name_fa: string; occupied_at: number | null; country_name: string }>();
	const occupied = await Promise.all(
		occupiedRows.map(async (row) => {
			const views = await provinceViews(db, row.country_id);
			const view = views.find((province) => province.id === row.id);
			return {
				countryId: row.country_id,
				countryName: row.country_name,
				provinceId: row.id,
				nameFa: row.name_fa,
				since: row.occupied_at,
				garrison: view?.garrison ?? 0,
			};
		}),
	);

	const tribute = await tributeOf(db, player.id);

	const { results: crimes } = await db
		.prepare(
			`SELECT kind, country_id, civilian_deaths, share_bp, created_at FROM war_crimes
			 WHERE attacker_id = ? ORDER BY created_at DESC LIMIT 20`,
		)
		.bind(player.id)
		.all<{ kind: string; country_id: string; civilian_deaths: number; share_bp: number; created_at: number }>();

	const { results: invasions } = await db
		.prepare(
			`SELECT * FROM invasions WHERE attacker_id = ? OR defender_id = ? ORDER BY created_at DESC LIMIT 20`,
		)
		.bind(player.id, player.id)
		.all<InvasionRow>();

	return {
		provinces,
		occupied,
		tribute,
		crimes: crimes.map((row) => ({
			kind: row.kind,
			countryId: row.country_id,
			civilianDeaths: row.civilian_deaths,
			shareBp: row.share_bp,
			at: row.created_at,
		})),
		invasions,
	};
}

/** Civilians killed away from the battlefield, e.g. around a refinery that was hit. */
export async function addCivilianDeaths(db: D1Database, countryId: string, deaths: number, now: number): Promise<void> {
	if (deaths <= 0) return;
	await db
		.prepare(
			`UPDATE country_people SET population = MAX(1, population - ?), casualties = casualties + ?,
			 happiness = MAX(0, happiness - ?) WHERE country_id = ?`,
		)
		.bind(deaths, deaths, Math.min(10, Math.round(deaths / 1000)), countryId)
		.run();
}

/** The seat of a player's government, for the routes that need a home country. */
export { clamp as clampWarValue };
