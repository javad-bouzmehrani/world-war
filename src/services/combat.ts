import {
	ALLIANCE_VOLLEY_SHARE_BP,
	ASSET_HEALTH_MAX,
	ATTACK_COOLDOWN_SECONDS,
	BATTERY_LOSS_DAMAGE_SHARE,
	DEFAULT_MISSILE_SPEED_KMPS,
	MASS_CASUALTY_SHARE,
	MOOD_PER_WRECKED_ASSET,
	MAX_MISSILES_PER_ATTACK,
	MISSILE_MAX_FLIGHT_SECONDS,
	MISSILE_FLIGHT_SPEEDUP,
	MISSILE_MIN_FLIGHT_SECONDS,
	SILO_BUSTER_ITEM_ID,
	getItem,
} from '../config';
import { findCountry, findPlayer, listInventory, type CountryRow, type MissileLaunch, type PlayerRow } from '../db';
import { allyInterceptors, allianceMates, betrayAlliance, sameAlliance } from './alliance';
import { badRequest, forbidden, notFound, tooManyRequests } from '../http/errors';
import {
	ATTACK_STANDING_COST,
	DECLARED_WAR_STANDING_COST,
	SURPRISE_ATTACK_STANDING_COST,
	SURPRISE_TRUST_COST,
	WAR_DECLARATION_NOTICE_SECONDS,
	TRUST_HOSTILE_THRESHOLD,
	TRUST_START,
} from '../config';
import { NEUTRAL_EFFECTS, applyPct } from './country-effects';
import { changeWorldStanding, relationOf, setAtWar, setTrust } from './diplomacy';
import { declarationFor } from './declarations';
import { accrueIncome, projectedIntegrity } from './economy';
import { countryPoint, greatCircleKm, type GeoPoint } from './logistics';
import { activeNews, newsEffectsFor, spawnNews } from './news';
import {
	addCivilianDeaths,
	recordAtrocity,
	strikeTargets,
	validateStrikeTargets,
	warEffectsFor,
	type StrikeHit,
	type StrikeTargetInput,
} from './war';
import { recordWarLosses } from './people';
import { dropMood } from './mood';
import { settleCountryLoss } from './players';
import { profileOfCountry } from './profiles';
import { radarAnswer } from './radar';

export interface IncomingMissile {
	tier: number;
	damage: number;
	/** Which shop item this airframe is; a bunker buster is counted, not summed into damage. */
	itemId?: string;
}

export interface DefenseUnit {
	tier: number;
	capacity: number;
	quantity: number;
}

export interface TankUnit {
	armor: number;
	quantity: number;
}

export interface AttackResolution {
	incoming: number;
	intercepted: number;
	rawDamage: number;
	armorAbsorbed: number;
	damage: number;
	tanksLost: number;
	/** The missiles that got through the batteries and the armour. */
	surviving: IncomingMissile[];
}

/**
 * Combat is fully server-side and deterministic: strongest missiles are aimed at
 * the best defense first, every defense unit stops up to its capacity of missiles
 * of its own tier or lower, and tanks then absorb whatever gets through.
 */
export function resolveAttack(missiles: IncomingMissile[], defenses: DefenseUnit[], tanks: TankUnit[]): AttackResolution {
	const pool = [...missiles].sort((a, b) => b.tier - a.tier);
	let intercepted = 0;

	for (const defense of [...defenses].sort((a, b) => b.tier - a.tier)) {
		for (let unit = 0; unit < defense.quantity; unit++) {
			for (let slot = 0; slot < defense.capacity; slot++) {
				const index = pool.findIndex((missile) => missile.tier <= defense.tier);
				if (index === -1) break;
				pool.splice(index, 1);
				intercepted++;
			}
		}
	}

	const rawDamage = pool.reduce((total, missile) => total + missile.damage, 0);
	let remaining = rawDamage;
	let armorAbsorbed = 0;
	let tanksLost = 0;

	for (const tank of [...tanks].sort((a, b) => b.armor - a.armor)) {
		for (let unit = 0; unit < tank.quantity && remaining > 0; unit++) {
			const absorbed = Math.min(remaining, tank.armor);
			remaining -= absorbed;
			armorAbsorbed += absorbed;
			tanksLost++;
		}
	}

	return {
		incoming: missiles.length,
		intercepted,
		rawDamage,
		armorAbsorbed,
		damage: remaining,
		tanksLost,
		surviving: pool,
	};
}

export interface AttackRequest {
	countryId: string;
	missiles: MissileLaunch[];
	/** True to declare war first: honest, and cheaper in world standing. */
	declared?: boolean;
	/** Optional: the refineries, power plants, ports, airports and barracks to aim at. */
	targets?: StrikeTargetInput[];
}

/** A surprise attack is a strike on a country you were at peace with. */
async function isSurpriseAttack(db: D1Database, attackerCountryId: string, targetId: string): Promise<boolean> {
	const row = await db
		.prepare('SELECT at_war, trust FROM diplomacy_relations WHERE observer_id = ? AND subject_id = ?')
		.bind(attackerCountryId, targetId)
		.first<{ at_war: number; trust: number }>();
	return !row || row.at_war === 0;
}

/** Declaring war makes the state of war official before the first missile flies. */
export async function declareWar(
	db: D1Database,
	player: PlayerRow,
	attackerCountryId: string,
	targetId: string,
	now: number,
	options: { penaliseTrust?: boolean } = {},
): Promise<void> {
	await relationOf(db, attackerCountryId, targetId, now);
	await setAtWar(db, attackerCountryId, targetId, true, now);
	await db.prepare('UPDATE countries SET war_with = ? WHERE id = ?').bind(targetId, attackerCountryId).run();
	await db.prepare('UPDATE countries SET war_with = ? WHERE id = ?').bind(attackerCountryId, targetId).run();
	// Treaties with the target die the moment war is declared.
	await db
		.prepare("UPDATE diplomacy_treaties SET status = 'broken', broken_at = ?, broken_by = ? WHERE status = 'active' AND ((a_id = ? AND b_id = ?) OR (a_id = ? AND b_id = ?))")
		.bind(now, attackerCountryId, attackerCountryId, targetId, targetId, attackerCountryId)
		.run();
	// A formal declaration is honest: it costs no trust. Only a sneak attack does.
	if (options.penaliseTrust !== false) await setTrust(db, attackerCountryId, targetId, TRUST_HOSTILE_THRESHOLD, now);
}

/** Takes trust away from a relation, never below the floor. */
export async function shrinkTrust(db: D1Database, aId: string, bId: string, points: number, now: number): Promise<void> {
	const row = await db
		.prepare('SELECT trust FROM diplomacy_relations WHERE observer_id = ? AND subject_id = ?')
		.bind(aId, bId)
		.first<{ trust: number }>();
	await setTrust(db, aId, bId, (row?.trust ?? TRUST_START) - Math.abs(points), now);
}

export interface BattleOutcome {
	id: string;
	at: number;
	country: { id: string; name: string; nameFa: string };
	defenderId: string | null;
	incoming: number;
	intercepted: number;
	rawDamage: number;
	armorAbsorbed: number;
	damage: number;
	tanksLost: number;
	integrityBefore: number;
	integrityAfter: number;
	captured: boolean;
	/** Civilians killed by the strike. */
	civilianLosses: number;
	/** Soldiers killed with the tanks and batteries that burned. */
	militaryLosses: number;
	people: { population: number; happiness: number };
	/** True when the attacker struck a country they were at peace with. */
	surprise: boolean;
	ownerIdAfter: string;
	/** True when that was the defender's last country, so they left the game. */
	defenderEliminated: boolean;
	/** What the strike broke, when targets were named. */
	targets: StrikeHit[];
	/** What an early warning radar bought on its own to meet this salvo. */
	radar: { units: number; spent: number; itemId: string } | null;
}

/** One airframe in a salvo, with the damage it was rolled for at launch. */
interface SalvoEntry {
	itemId: string;
	tier: number;
	damage: number;
}

interface StrikePayload {
	launches: MissileLaunch[];
	salvo: SalvoEntry[];
}

interface StrikeRow {
	id: string;
	attacker_id: string;
	defender_id: string | null;
	attacker_country: string;
	target_country: string;
	missiles_json: string;
	targets_json: string | null;
	surprise: number;
	launched_at: number;
	arrive_at: number;
	distance_km: number;
	speed_kmps: number;
	resolved_at: number | null;
	battle_id: string | null;
	damage: number | null;
	ally_volley: number | null;
}

/** What the launch endpoint returns: a salvo that is still in the air. */
export interface StrikeLaunch {
	id: string;
	launchedAt: number;
	arriveAt: number;
	flightSeconds: number;
	distanceKm: number;
	speedKmPerSec: number;
	country: { id: string; name: string; nameFa: string };
	missiles: { itemId: string; name: string; nameFa: string; quantity: number; speedKmPerSec: number }[];
	surprise: boolean;
}

/**
 * A strike leaves the silo the moment it is ordered, and lands later: the
 * flight time is the real great-circle distance to the target divided by the
 * speed of the slowest airframe in the salvo. Missiles are spent at launch,
 * and the damage waits for the impact.
 */
export interface StrikeOptions {
	/** A salvo the alliance fires in a member's defence: it skips the cooldown. */
	allyVolley?: boolean;
}

export async function launchAttack(
	db: D1Database,
	attackerInput: PlayerRow,
	request: AttackRequest,
	now: number,
	options: StrikeOptions = {},
): Promise<StrikeLaunch> {
	const { player: attacker, effects: attackerEffects, news: attackerNews } = await accrueIncome(db, attackerInput, now);
	const cooldownSeconds = Math.round(applyPct(ATTACK_COOLDOWN_SECONDS, attackerEffects.cooldownPct));

	if (attacker.last_attack_at !== null && !options.allyVolley) {
		const since = now - attacker.last_attack_at;
		if (since < cooldownSeconds) {
			throw tooManyRequests('Attack cooldown is still running', { retryAfterSeconds: cooldownSeconds - since });
		}
	}

	const country = await findCountry(db, request.countryId);
	if (!country) throw notFound('Country not found');
	if (country.owner_id === attacker.id) throw forbidden('You cannot attack a country you own');
	const defenderId = country.owner_id;

	// A formal declaration starts a one-day clock; until it runs out nobody may
	// fire. Firing without a declaration is a surprise attack.
	const attackerCountry = attacker.capital_country_id;
	if (!attackerCountry) throw badRequest('Choose a country before launching missiles');
	const declaration = await declarationFor(db, attackerCountry, country.id, now);
	if (!declaration && request.declared === true) {
		throw badRequest('اول اعلام جنگ رسمی بفرست؛ حمله ۲۴ ساعت بعد از اعلام آزاد می‌شود.', {
			field: 'declared',
			noticeSeconds: WAR_DECLARATION_NOTICE_SECONDS,
		});
	}
	if (declaration && !declaration.ready) {
		throw badRequest(`اعلام جنگ ثبت شده؛ ${declaration.secondsLeft} ثانیه تا پایان مهلت ۲۴ ساعته مانده.`, {
			field: 'declared',
			secondsLeft: declaration.secondsLeft,
			readyAt: declaration.readyAt,
		});
	}
	const surprise = !declaration && (await isSurpriseAttack(db, attackerCountry, country.id));

	if (defenderId) {
		if (declaration) {
			// Honest war: the declaration already made it official and free.
			await declareWar(db, attacker, attackerCountry, country.id, now, { penaliseTrust: false });
			await changeWorldStanding(db, attacker.id, -DECLARED_WAR_STANDING_COST, now);
		} else if (surprise) {
			// The world remembers a sneak attack longer than the war itself, and so
			// does the country that was hit — unless it was an ally, which is billed
			// as betrayal instead.
			await changeWorldStanding(db, attacker.id, -SURPRISE_ATTACK_STANDING_COST, now);
			if (!(await sameAlliance(db, attackerCountry, country.id))) {
				await shrinkTrust(db, attackerCountry, country.id, SURPRISE_TRUST_COST, now);
			}
		} else {
			await changeWorldStanding(db, attacker.id, -ATTACK_STANDING_COST, now);
		}
	}

	const available = new Map((await listInventory(db, attacker.id)).map((row) => [row.itemId, row.quantity]));
	const salvo: SalvoEntry[] = [];
	const missiles: StrikeLaunch['missiles'] = [];

	for (const launch of request.missiles) {
		const item = getItem(launch.itemId);
		if (!item || item.kind !== 'missile') throw badRequest(`\`${launch.itemId}\` is not a missile`, { field: 'missiles' });
		const owned = available.get(launch.itemId) ?? 0;
		if (launch.quantity > owned) {
			throw badRequest(`You only have ${owned} of ${item.name}`, { field: 'missiles', itemId: launch.itemId, owned });
		}
		for (let i = 0; i < launch.quantity; i++) {
			const damage = applyPct(applyPct(item.damage ?? 0, attackerEffects.damagePct), attackerNews.damagePct ?? 0);
			salvo.push({ itemId: launch.itemId, tier: item.tier ?? 1, damage });
		}
		missiles.push({
			itemId: launch.itemId,
			name: item.name,
			nameFa: item.nameFa,
			quantity: launch.quantity,
			speedKmPerSec: item.speedKmPerSec ?? DEFAULT_MISSILE_SPEED_KMPS,
		});
	}

	if (salvo.length === 0) throw badRequest('Send at least one missile');
	if (salvo.length > MAX_MISSILES_PER_ATTACK) {
		throw badRequest(`At most ${MAX_MISSILES_PER_ATTACK} missiles can be sent in one attack`);
	}
	await validateStrikeTargets(db, country.id, request.targets ?? [], attackerInput.id);

	// The salvo flies together, so the slowest airframe sets the arrival time.
	const speedKmPerSec = Math.min(...missiles.map((entry) => entry.speedKmPerSec));
	const from = await countryPoint(db, attackerCountry);
	const to = await countryPoint(db, country.id);
	const distanceKm = from && to ? Math.max(1, greatCircleKm(from, to)) : 6_000;
	const flightSeconds = Math.min(
		MISSILE_MAX_FLIGHT_SECONDS,
		Math.max(MISSILE_MIN_FLIGHT_SECONDS, Math.round(distanceKm / (speedKmPerSec * MISSILE_FLIGHT_SPEEDUP))),
	);
	const arriveAt = now + flightSeconds;
	const id = crypto.randomUUID();
	// Firing on a member of your own alliance ends your membership on the spot.
	await betrayAlliance(db, attackerCountry, country.id, now);
	const payload: StrikePayload = {
		launches: request.missiles.map((launch) => ({ itemId: launch.itemId, quantity: launch.quantity })),
		salvo,
	};

	const statements: D1PreparedStatement[] = request.missiles.map((launch) =>
		db
			.prepare('UPDATE inventory SET quantity = quantity - ? WHERE player_id = ? AND item_id = ?')
			.bind(launch.quantity, attacker.id, launch.itemId),
	);
	statements.push(
		db
			.prepare(
				`INSERT INTO missile_strikes (id, attacker_id, defender_id, attacker_country, target_country, missiles_json,
				 targets_json, surprise, launched_at, arrive_at, distance_km, speed_kmps, ally_volley)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.bind(
				id,
				attacker.id,
				defenderId,
				attackerCountry,
				country.id,
				JSON.stringify(payload),
				request.targets && request.targets.length > 0 ? JSON.stringify(request.targets) : null,
				surprise ? 1 : 0,
				now,
				arriveAt,
				distanceKm,
				speedKmPerSec,
				options.allyVolley ? 1 : 0,
			),
	);
	// The cooldown starts with the launch, not with the impact.
	statements.push(db.prepare('UPDATE players SET last_attack_at = ? WHERE id = ?').bind(now, attacker.id));
	await db.batch(statements);

	return {
		id,
		launchedAt: now,
		arriveAt,
		flightSeconds,
		distanceKm,
		speedKmPerSec,
		country: { id: country.id, name: country.name, nameFa: country.name_fa },
		missiles,
		surprise,
	};
}

/**
 * The impact of a strike that has arrived: the same barrage the game always
 * resolved, only now it runs when the missiles get there. Returns null when
 * the target has already changed hands, so an old salvo does not bomb its own
 * new owner.
 */
async function resolveStrikeRow(db: D1Database, row: StrikeRow, now: number): Promise<BattleOutcome | null> {
	const country = await findCountry(db, row.target_country);
	if (!country) return null;
	const attacker = { id: row.attacker_id };
	if (country.owner_id === attacker.id) return null;

	const payload = JSON.parse(row.missiles_json) as StrikePayload;
	const missiles: IncomingMissile[] = payload.salvo.map((entry) => ({ itemId: entry.itemId, tier: entry.tier, damage: entry.damage }));
	const defenderId = country.owner_id ?? row.defender_id;
	const wasSurprise = row.surprise === 1;
	const targets = (row.targets_json ? JSON.parse(row.targets_json) : []) as NonNullable<AttackRequest['targets']>;

	const defenderInventory = defenderId ? await listInventory(db, defenderId) : [];
	// The country being hit defends with its own sheet: its land, its army, its traits,
	// and whatever the news of that country has done to its readiness.
	const defenderProfile = await profileOfCountry(db, country.id);
	const defenderEffects = defenderProfile?.effects ?? NEUTRAL_EFFECTS;
	const defenderNews = newsEffectsFor(await activeNews(db, now), country.id);
	// A country whose ports and airports are rubble cannot bring in the parts that
	// keep its batteries working.
	const defenderWar = await warEffectsFor(db, country.id);

	const defenses: DefenseUnit[] = [];
	const tanks: TankUnit[] = [];
	for (const entry of defenderInventory) {
		const item = getItem(entry.itemId);
		if (!item) continue;
		if (item.kind === 'defense' && item.capacity) {
			defenses.push({
				tier: item.tier ?? 1,
				capacity: applyPct(
					applyPct(applyPct(item.capacity, defenderEffects.interceptPct), defenderNews.interceptPct ?? 0),
					defenderWar.interceptionPct,
				),
				quantity: entry.quantity,
			});
		}
		if (item.kind === 'tank' && item.armor) {
			tanks.push({ armor: applyPct(item.armor, defenderEffects.armorPct), quantity: entry.quantity });
		}
	}

	// The alliance covers its own sky: a salvo crossing a member's land is met by
	// that member's batteries before it ever reaches the target.
	const from = await countryPoint(db, row.attacker_country);
	const to = await countryPoint(db, country.id);
	const path = from && to ? pathSamples(from, to) : [];
	const batteries = await allyInterceptors(db, country.id, row.attacker_country, path);
	for (const battery of batteries) {
		defenses.push({ tier: battery.tier, capacity: battery.capacity, quantity: battery.quantity });
	}

	// The dish sees the salvo while it is still far out, and buys the batteries it
	// was told to buy — out of the owner's pocket, never past their balance.
	const radar = defenderId ? await radarAnswer(db, defenderId, path, missiles.length, now) : null;
	if (radar) {
		// The batteries are real stock now, so a battery lost in this battle is
		// taken off the same shelf as any other.
		const shelf = defenderInventory.find((entry) => entry.itemId === radar.itemId);
		if (shelf) shelf.quantity += radar.quantity;
		else defenderInventory.push({ itemId: radar.itemId, quantity: radar.quantity });
		defenses.push({
			tier: radar.tier,
			capacity: applyPct(
				applyPct(applyPct(radar.capacity, defenderEffects.interceptPct), defenderNews.interceptPct ?? 0),
				defenderWar.interceptionPct,
			),
			quantity: radar.quantity,
		});
	}

	const resolution = resolveAttack(missiles, defenses, tanks);
	// Missiles no longer take a country: they wreck what it runs on and sicken its
	// people. Only a ground offensive can take a province away, so integrity is
	// reported as it stands and nothing changes hands from the air.
	const integrityBefore = projectedIntegrity(country, now, defenderEffects.regenPct);
	const integrityAfter = integrityBefore;
	const captured = false;
	const finalIntegrity = integrityAfter;
	const battleId = crypto.randomUUID();
	const statements: D1PreparedStatement[] = [];

	let tanksToRemove = resolution.tanksLost;
	const tankRows = defenderInventory
		.map((entry) => ({ entry, item: getItem(entry.itemId) }))
		.filter((row) => row.item?.kind === 'tank' && row.item.armor)
		.map((row) => ({ itemId: row.entry.itemId, armor: row.item?.armor ?? 0, quantity: row.entry.quantity }))
		.sort((a, b) => b.armor - a.armor);

	let tanksLost = 0;
	if (defenderId) {
		for (const tankRow of tankRows) {
			if (tanksToRemove === 0) break;
			const lost = Math.min(tanksToRemove, tankRow.quantity);
			statements.push(
				db
					.prepare('UPDATE inventory SET quantity = quantity - ? WHERE player_id = ? AND item_id = ?')
					.bind(lost, defenderId, tankRow.itemId),
			);
			tanksToRemove -= lost;
			tanksLost += lost;
		}
	}

	// Air defenses are crews and radar, not concrete: a heavy enough hit destroys
	// part of them, and a captured country loses the garrison that held it.
	const totalDefenses = defenses.reduce((sum, unit) => sum + unit.quantity, 0);
	const damageShare = Math.min(1, resolution.damage / Math.max(1, country.max_integrity));
	let defensesToRemove = captured
		? totalDefenses
		: Math.min(
				totalDefenses,
				Math.max(
					damageShare >= BATTERY_LOSS_DAMAGE_SHARE ? 1 : 0,
					Math.round(totalDefenses * damageShare),
				),
			);
	let defensesLost = 0;
	if (defenderId && defensesToRemove > 0) {
		const batteryRows = defenderInventory
			.map((entry) => ({ entry, item: getItem(entry.itemId) }))
			.filter((row) => row.item?.kind === 'defense' && row.item.capacity)
			.map((row) => ({ itemId: row.entry.itemId, tier: row.item?.tier ?? 1, quantity: row.entry.quantity }))
			.sort((a, b) => a.tier - b.tier);
		for (const battery of batteryRows) {
			if (defensesToRemove === 0) break;
			const lost = Math.min(defensesToRemove, battery.quantity);
			statements.push(
				db
					.prepare('UPDATE inventory SET quantity = quantity - ? WHERE player_id = ? AND item_id = ?')
					.bind(lost, defenderId, battery.itemId),
			);
			defensesToRemove -= lost;
			defensesLost += lost;
		}
	}

	// The people pay for the war too: civilians under the strikes, and the crews
	// of every tank and battery that burned.
	const losses = defenderProfile
		? await recordWarLosses(db, {
				profile: defenderProfile,
				damage: resolution.damage,
				maxIntegrity: country.max_integrity,
				tanksLost,
				defensesLost,
				now,
			})
		: { civilianDeaths: 0, soldierDeaths: 0, happiness: 0, population: 0 };

	// What the missiles that got through actually hit, when the strike named targets.
	// Rubble on the ground keeps hurting the country long after the smoke clears.
	// A salvo aimed at a silo is judged by how many bunker busters survived the
	// defenses, not by ordinary damage.
	const bustersThrough = resolution.surviving.filter((missile) => missile.itemId === SILO_BUSTER_ITEM_ID).length;
	const strike = await strikeTargets(db, {
		countryId: country.id,
		targets,
		missiles: resolution.surviving,
		busters: bustersThrough,
		now,
	});
	const civilianLosses = losses.civilianDeaths + strike.civilianDeaths;

	// What the missiles hit is what people start living without: a dark grid, a
	// dry refinery, a closed port. That unrest is what makes the country's own
	// army answer to a smaller power when the ground offensive finally comes.
	if (strike.hits.length > 0) {
		const wrecked = strike.hits.reduce((sum, hit) => sum + Math.max(0, hit.healthBefore - hit.healthAfter), 0);
		if (wrecked > 0) await dropMood(db, country.id, (wrecked / ASSET_HEALTH_MAX) * MOOD_PER_WRECKED_ASSET, now);
	}

	statements.push(
		captured
			? db
					.prepare('UPDATE countries SET owner_id = ?, integrity = max_integrity, integrity_at = ? WHERE id = ?')
					.bind(attacker.id, now, country.id)
			: db.prepare('UPDATE countries SET integrity = ?, integrity_at = ? WHERE id = ?').bind(integrityAfter, now, country.id),
	);

	// Whoever held land in a country that just changed hands answers to the new flag.
	if (captured) {
		statements.push(
			db.prepare('UPDATE country_provinces SET occupied_by = NULL, occupied_at = NULL WHERE country_id = ?').bind(country.id),
		);
	}

	statements.push(db.prepare('UPDATE players SET attacks_won = attacks_won + ? WHERE id = ?').bind(captured ? 1 : 0, attacker.id));

	if (captured && defenderId) {
		statements.push(db.prepare('UPDATE players SET attacks_lost = attacks_lost + 1 WHERE id = ?').bind(defenderId));
	}

	statements.push(
		db
			.prepare(
				`INSERT INTO battles (id, attacker_id, defender_id, country_id, created_at, missiles_json, intercepted,
				 raw_damage, damage, tanks_lost, captured, integrity_after, civilian_losses, military_losses, surprise, targets_json,
				 radar_units, radar_spent)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.bind(
				battleId,
				attacker.id,
				defenderId,
				country.id,
				now,
				JSON.stringify(payload.launches),
				resolution.intercepted,
				resolution.rawDamage,
				resolution.damage,
				resolution.tanksLost,
				captured ? 1 : 0,
				finalIntegrity,
				civilianLosses,
				losses.soldierDeaths,
				wasSurprise ? 1 : 0,
				strike.hits.length > 0 ? JSON.stringify(strike.hits) : null,
				radar?.units ?? 0,
				radar?.spent ?? 0,
			),
	);

	await db.batch(statements);

	// People killed around the targets are buried after the strike, in the same country.
	if (defenderProfile && strike.civilianDeaths > 0) {
		await addCivilianDeaths(db, country.id, strike.civilianDeaths, now);
	}

	// A dam that breaks is a second disaster: the water takes the villages
	// downstream, and the country blames whoever was meant to protect it.
	if (defenderProfile && strike.flood) {
		await dropMood(db, country.id, strike.flood.moodPoints, now);
		await spawnNews(db, { templateId: 'flood', countryId: country.id, severity: 2, now });
	}

	// A strike that kills a large share of a nation costs standing, and twice that
	// share brings the Security Council in.
	if (defenderProfile && civilianLosses > 0) {
		await recordAtrocity(db, {
			attackerId: attacker.id,
			countryId: country.id,
			civilianDeaths: civilianLosses,
			population: losses.population || defenderProfile.population,
			now,
		});
	}

	// A player whose last country has fallen is out of the game for good.
	const defenderEliminated = captured && defenderId ? await settleCountryLoss(db, defenderId) : false;
	if (captured) {
		// Taking a country is itself the story: war economy, rationing, a new flag.
		await spawnNews(db, { templateId: 'war-economy', countryId: country.id, severity: 2, now });
	}
	// A strike that kills a slice of the country's people becomes the story everyone tells.
	const massCasualties = Math.round(losses.population * MASS_CASUALTY_SHARE);
	if (massCasualties > 0 && losses.civilianDeaths >= massCasualties) {
		await spawnNews(db, { templateId: 'mass-casualties', countryId: country.id, severity: 2, now });
	}

	// The alliance answers: with the strike on a member done, every other flag
	// in it sends half its silos at the country that fired. A volley of its own
	// never sets off another round.
	if (row.ally_volley !== 1 && defenderId) {
		await fireAllyVolley(db, country.id, row.attacker_id, row.attacker_country, now);
	}

	return {
		id: battleId,
		at: now,
		country: { id: country.id, name: country.name, nameFa: country.name_fa },
		defenderId,
		incoming: resolution.incoming,
		intercepted: resolution.intercepted,
		rawDamage: resolution.rawDamage,
		armorAbsorbed: resolution.armorAbsorbed,
		damage: resolution.damage,
		tanksLost: resolution.tanksLost,
		integrityBefore,
		integrityAfter: finalIntegrity,
		captured,
		civilianLosses,
		militaryLosses: losses.soldierDeaths,
		people: { population: Math.max(0, losses.population - strike.civilianDeaths), happiness: losses.happiness },
		surprise: wasSurprise,
		ownerIdAfter: captured ? attacker.id : (defenderId ?? ''),
		defenderEliminated,
		targets: strike.hits,
		radar: radar
			? { units: radar.units, spent: radar.spent, itemId: radar.itemId }
			: null,
	};
}

export interface StrikeView {
	id: string;
	own: boolean;
	incoming: boolean;
	from: { id: string; name: string; nameFa: string };
	to: { id: string; name: string; nameFa: string };
	/** Where the salvo is aimed on the map, in degrees: the named site when there is one. */
	toLat: number | null;
	toLon: number | null;
	launchedAt: number;
	arriveAt: number;
	secondsLeft: number;
	distanceKm: number;
	speedKmPerSec: number;
	missiles: { itemId: string; nameFa: string; quantity: number }[];
	resolved: boolean;
	damage: number | null;
}

/**
 * Where a salvo passes in the air, sampled along the line between the two
 * countries, so the alliance can tell whose sky it crosses.
 */
function pathSamples(from: GeoPoint, to: GeoPoint, steps = 14): GeoPoint[] {
	const points: GeoPoint[] = [];
	for (let step = 1; step < steps; step++) {
		const share = step / steps;
		points.push({ lat: from.lat + (to.lat - from.lat) * share, lon: from.lon + (to.lon - from.lon) * share });
	}
	return points;
}

/**
 * The alliance answers an attack on a member: every other flag sends half of
 * what it stores at the country that fired. An ally with empty silos simply
 * has nothing to send, and one that cannot reach is left out.
 */
async function fireAllyVolley(
	db: D1Database,
	victimCountryId: string,
	attackerId: string,
	attackerCountryId: string,
	now: number,
): Promise<number> {
	const mates = await allianceMates(db, victimCountryId);
	let fired = 0;
	for (const mate of mates) {
		if (mate.countryId === attackerCountryId || mate.playerId === attackerId) continue;
		const ally = await findPlayer(db, mate.playerId);
		if (!ally) continue;
		const inventory = await listInventory(db, ally.id);
		const missiles = inventory
			.filter((entry) => getItem(entry.itemId)?.kind === 'missile')
			.map((entry) => ({ itemId: entry.itemId, quantity: Math.floor((entry.quantity * ALLIANCE_VOLLEY_SHARE_BP) / 10000) }))
			.filter((entry) => entry.quantity > 0);
		if (missiles.length === 0) continue;
		try {
			await launchAttack(db, ally, { countryId: attackerCountryId, missiles }, now, { allyVolley: true });
			fired += 1;
		} catch {
			// An ally that cannot reach the attacker this time stays out of it.
		}
	}
	return fired;
}

/**
 * Resolves every salvo whose flight time is over. Called from the game's read
 * endpoints, so the war keeps moving while players watch the map. Each row is
 * claimed with a conditional update, so two readers never hit the same strike
 * and a landing is applied exactly once.
 */
export async function resolveDueStrikes(db: D1Database, now: number, limit = 20): Promise<BattleOutcome[]> {
	const { results } = await db
		.prepare('SELECT * FROM missile_strikes WHERE resolved_at IS NULL AND arrive_at <= ? ORDER BY arrive_at LIMIT ?')
		.bind(now, limit)
		.all<StrikeRow>();
	const outcomes: BattleOutcome[] = [];
	for (const row of results) {
		const claim = await db
			.prepare('UPDATE missile_strikes SET resolved_at = ? WHERE id = ? AND resolved_at IS NULL')
			.bind(now, row.id)
			.run();
		if (!claim.meta.changes) continue;
		const outcome = await resolveStrikeRow(db, row, now);
		if (!outcome) continue;
		await db
			.prepare('UPDATE missile_strikes SET battle_id = ?, damage = ? WHERE id = ?')
			.bind(outcome.id, outcome.damage, row.id)
			.run();
		outcomes.push(outcome);
	}
	return outcomes;
}

/**
 * Where a salvo is aimed: the point of the first named target that still exists,
 * so a strike on a port lands on that port and not on the country's middle.
 */
async function strikeAimPoint(
	db: D1Database,
	targets: StrikeTargetInput[],
	countryId: string,
): Promise<{ lat: number; lon: number } | null> {
	type Point = { lat: number | null; lon: number | null };
	for (const target of targets) {
		let row: Point | null = null;
		if (target.assetId) {
			row = await db
				.prepare('SELECT lat, lon FROM country_assets WHERE id = ? AND country_id = ?')
				.bind(target.assetId, countryId)
				.first<Point>();
		} else if (target.provinceId) {
			row = await db
				.prepare('SELECT lat, lon FROM country_provinces WHERE id = ? AND country_id = ?')
				.bind(target.provinceId, countryId)
				.first<Point>();
		} else if (target.kind) {
			row = await db
				.prepare('SELECT lat, lon FROM country_assets WHERE country_id = ? AND kind = ? AND health > 0 ORDER BY id LIMIT 1')
				.bind(countryId, target.kind)
				.first<Point>();
		}
		if (row && typeof row.lat === 'number' && typeof row.lon === 'number') {
			return { lat: row.lat, lon: row.lon };
		}
	}
	return null;
}

/**
 * The missiles the player is allowed to see: their own salvoes, the ones
 * heading at them, and — with the reconnaissance satellite — every strike in
 * the air. Landings stay on the map for five minutes.
 */
export async function listStrikes(db: D1Database, player: PlayerRow, now: number, seeAll: boolean): Promise<StrikeView[]> {
	const { results } = await db
		.prepare(
			`SELECT s.*, a.name AS attacker_name, a.capital_country_id AS attacker_capital,
			        ac.name AS from_name, ac.name_fa AS from_name_fa,
			        tc.name AS to_name, tc.name_fa AS to_name_fa
			 FROM missile_strikes s
			 JOIN players a ON a.id = s.attacker_id
			 LEFT JOIN countries ac ON ac.id = s.attacker_country
			 JOIN countries tc ON tc.id = s.target_country
			 WHERE (s.resolved_at IS NULL OR s.resolved_at > ?)
			   AND (s.attacker_id = ? OR s.target_country = ? OR ? = 1)
			 ORDER BY s.arrive_at ASC
			 LIMIT 40`,
		)
		.bind(now - 300, player.id, player.capital_country_id ?? '', seeAll ? 1 : 0)
		.all<StrikeRow & { attacker_name: string; attacker_capital: string; from_name: string; from_name_fa: string; to_name: string; to_name_fa: string }>();

	const aims = await Promise.all(
		results.map((row) =>
			strikeAimPoint(db, row.targets_json ? (JSON.parse(row.targets_json) as StrikeTargetInput[]) : [], row.target_country),
		),
	);

	return results.map((row, index) => {
		const payload = JSON.parse(row.missiles_json) as StrikePayload;
		const names = new Map<string, number>();
		for (const launch of payload.launches) names.set(launch.itemId, (names.get(launch.itemId) ?? 0) + launch.quantity);
		const aim = aims[index];
		return {
			id: row.id,
			own: row.attacker_id === player.id,
			incoming: row.target_country === player.capital_country_id,
			from: { id: row.attacker_country, name: row.from_name ?? row.attacker_country, nameFa: row.from_name_fa ?? row.attacker_country },
			to: { id: row.target_country, name: row.to_name, nameFa: row.to_name_fa },
			toLat: aim?.lat ?? null,
			toLon: aim?.lon ?? null,
			launchedAt: row.launched_at,
			arriveAt: row.arrive_at,
			secondsLeft: Math.max(0, row.arrive_at - now),
			distanceKm: row.distance_km,
			speedKmPerSec: row.speed_kmps,
			missiles: [...names.entries()].map(([itemId, quantity]) => ({
				itemId,
				nameFa: getItem(itemId)?.nameFa ?? itemId,
				quantity,
			})),
			resolved: row.resolved_at !== null,
			damage: row.damage,
		};
	});
}

export interface BattleReport {
	id: string;
	at: number;
	attackerId: string;
	attackerName: string;
	defenderId: string | null;
	defenderName: string | null;
	countryId: string;
	countryName: string;
	intercepted: number;
	damage: number;
	tanksLost: number;
	captured: boolean;
	integrityAfter: number;
}

export async function recentBattles(db: D1Database, playerId: string, limit: number): Promise<BattleReport[]> {
	const { results } = await db
		.prepare(
			`SELECT b.id, b.created_at, b.attacker_id, a.name AS attacker_name, b.defender_id, d.name AS defender_name,
			        b.country_id, c.name AS country_name, b.intercepted, b.damage, b.tanks_lost, b.captured, b.integrity_after,
			        b.radar_units, b.radar_spent
			 FROM battles b
			 JOIN players a ON a.id = b.attacker_id
			 JOIN countries c ON c.id = b.country_id
			 LEFT JOIN players d ON d.id = b.defender_id
			 WHERE b.attacker_id = ? OR b.defender_id = ?
			 ORDER BY b.created_at DESC
			 LIMIT ?`,
		)
		.bind(playerId, playerId, limit)
		.all<{
			id: string;
			created_at: number;
			attacker_id: string;
			attacker_name: string;
			defender_id: string | null;
			defender_name: string | null;
			country_id: string;
			country_name: string;
			intercepted: number;
			damage: number;
			tanks_lost: number;
			captured: number;
			integrity_after: number;
			radar_units: number;
			radar_spent: number;
		}>();

	return results.map((row) => ({
		id: row.id,
		at: row.created_at,
		attackerId: row.attacker_id,
		attackerName: row.attacker_name,
		defenderId: row.defender_id,
		defenderName: row.defender_name,
		countryId: row.country_id,
		countryName: row.country_name,
		intercepted: row.intercepted,
		damage: row.damage,
		tanksLost: row.tanks_lost,
		captured: row.captured === 1,
		integrityAfter: row.integrity_after,
		radar: row.radar_units > 0 ? { units: row.radar_units, spent: row.radar_spent } : null,
	}));
}

export type { CountryRow };
