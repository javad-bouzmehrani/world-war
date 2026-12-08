import { ATTACK_COOLDOWN_SECONDS, BATTERY_LOSS_DAMAGE_SHARE, MASS_CASUALTY_SHARE, MAX_MISSILES_PER_ATTACK, getItem } from '../config';
import { findCountry, listInventory, type CountryRow, type MissileLaunch, type PlayerRow } from '../db';
import { badRequest, forbidden, notFound, tooManyRequests } from '../http/errors';
import {
	ATTACK_STANDING_COST,
	DECLARED_WAR_STANDING_COST,
	SURPRISE_ATTACK_STANDING_COST,
	TRUST_HOSTILE_THRESHOLD,
} from '../config';
import { NEUTRAL_EFFECTS, applyPct, captureThreshold } from './country-effects';
import { changeWorldStanding, relationOf, setAtWar, setTrust } from './diplomacy';
import { accrueIncome, projectedIntegrity } from './economy';
import { activeNews, newsEffectsFor, spawnNews } from './news';
import { addCivilianDeaths, recordAtrocity, strikeTargets, warEffectsFor, type StrikeHit, type StrikeTargetInput } from './war';
import { recordWarLosses } from './people';
import { settleCountryLoss } from './players';
import { profileOfCountry } from './profiles';

export interface IncomingMissile {
	tier: number;
	damage: number;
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
export async function declareWar(db: D1Database, player: PlayerRow, attackerCountryId: string, targetId: string, now: number): Promise<void> {
	await relationOf(db, attackerCountryId, targetId, now);
	await setAtWar(db, attackerCountryId, targetId, true, now);
	await db.prepare('UPDATE countries SET war_with = ? WHERE id = ?').bind(targetId, attackerCountryId).run();
	await db.prepare('UPDATE countries SET war_with = ? WHERE id = ?').bind(attackerCountryId, targetId).run();
	// Treaties with the target die the moment war is declared.
	await db
		.prepare("UPDATE diplomacy_treaties SET status = 'broken', broken_at = ?, broken_by = ? WHERE status = 'active' AND ((a_id = ? AND b_id = ?) OR (a_id = ? AND b_id = ?))")
		.bind(now, attackerCountryId, attackerCountryId, targetId, targetId, attackerCountryId)
		.run();
	await setTrust(db, attackerCountryId, targetId, TRUST_HOSTILE_THRESHOLD, now);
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
}

export async function launchAttack(
	db: D1Database,
	attackerInput: PlayerRow,
	request: AttackRequest,
	now: number,
): Promise<BattleOutcome> {
	const { player: attacker, effects: attackerEffects, news: attackerNews } = await accrueIncome(db, attackerInput, now);
	const cooldownSeconds = Math.round(applyPct(ATTACK_COOLDOWN_SECONDS, attackerEffects.cooldownPct));

	if (attacker.last_attack_at !== null) {
		const since = now - attacker.last_attack_at;
		if (since < cooldownSeconds) {
			throw tooManyRequests('Attack cooldown is still running', { retryAfterSeconds: cooldownSeconds - since });
		}
	}

	const country = await findCountry(db, request.countryId);
	if (!country) throw notFound('Country not found');
	if (country.owner_id === attacker.id) throw forbidden('You cannot attack a country you own');
	const defenderId = country.owner_id;

	// Diplomacy decides how the world reads this strike. An attack on a country
	// at war with you is war; a strike on a neutral with no declaration is a
	// surprise attack, and the world remembers it.
	const attackerCountry = attacker.capital_country_id;
	const surprise = request.declared === true ? false : attackerCountry ? await isSurpriseAttack(db, attackerCountry, country.id) : true;

	if (attackerCountry && defenderId) {
		if (request.declared === true) {
			await declareWar(db, attacker, attackerCountry, country.id, now);
			await changeWorldStanding(db, attacker.id, -DECLARED_WAR_STANDING_COST, now);
		} else if (surprise) {
			// The world remembers a sneak attack longer than the war itself.
			await changeWorldStanding(db, attacker.id, -SURPRISE_ATTACK_STANDING_COST, now);
		} else {
			await changeWorldStanding(db, attacker.id, -ATTACK_STANDING_COST, now);
		}
	}
	const wasSurprise = surprise;

	const available = new Map((await listInventory(db, attacker.id)).map((row) => [row.itemId, row.quantity]));
	const missiles: IncomingMissile[] = [];

	for (const launch of request.missiles) {
		const item = getItem(launch.itemId);
		if (!item || item.kind !== 'missile') throw badRequest(`\`${launch.itemId}\` is not a missile`, { field: 'missiles' });
		const owned = available.get(launch.itemId) ?? 0;
		if (launch.quantity > owned) {
			throw badRequest(`You only have ${owned} of ${item.name}`, { field: 'missiles', itemId: launch.itemId, owned });
		}
		for (let i = 0; i < launch.quantity; i++) {
			const damage = applyPct(applyPct(item.damage ?? 0, attackerEffects.damagePct), attackerNews.damagePct ?? 0);
			missiles.push({ tier: item.tier ?? 1, damage });
		}
	}

	if (missiles.length === 0) throw badRequest('Send at least one missile');
	if (missiles.length > MAX_MISSILES_PER_ATTACK) {
		throw badRequest(`At most ${MAX_MISSILES_PER_ATTACK} missiles can be sent in one attack`);
	}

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

	const resolution = resolveAttack(missiles, defenses, tanks);
	const integrityBefore = projectedIntegrity(country, now, defenderEffects.regenPct);
	const integrityAfter = Math.max(0, integrityBefore - resolution.damage);
	const captured = integrityAfter <= captureThreshold(country.max_integrity, defenderEffects);
	// A captured country changes hands at full integrity: that is the number the
	// report shows and the number the battle row keeps.
	const finalIntegrity = captured ? country.max_integrity : integrityAfter;
	const battleId = crypto.randomUUID();

	const statements: D1PreparedStatement[] = request.missiles.map((launch) =>
		db
			.prepare('UPDATE inventory SET quantity = quantity - ? WHERE player_id = ? AND item_id = ?')
			.bind(launch.quantity, attacker.id, launch.itemId),
	);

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
	const strike = await strikeTargets(db, {
		countryId: country.id,
		targets: request.targets ?? [],
		missiles: resolution.surviving,
		now,
	});
	const civilianLosses = losses.civilianDeaths + strike.civilianDeaths;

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

	statements.push(
		db
			.prepare('UPDATE players SET last_attack_at = ?, attacks_won = attacks_won + ? WHERE id = ?')
			.bind(now, captured ? 1 : 0, attacker.id),
	);

	if (captured && defenderId) {
		statements.push(db.prepare('UPDATE players SET attacks_lost = attacks_lost + 1 WHERE id = ?').bind(defenderId));
	}

	statements.push(
		db
			.prepare(
				`INSERT INTO battles (id, attacker_id, defender_id, country_id, created_at, missiles_json, intercepted,
				 raw_damage, damage, tanks_lost, captured, integrity_after, civilian_losses, military_losses, surprise, targets_json)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.bind(
				battleId,
				attacker.id,
				defenderId,
				country.id,
				now,
				JSON.stringify(request.missiles),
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
			),
	);

	await db.batch(statements);

	// People killed around the targets are buried after the strike, in the same country.
	if (defenderProfile && strike.civilianDeaths > 0) {
		await addCivilianDeaths(db, country.id, strike.civilianDeaths, now);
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
	};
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
			        b.country_id, c.name AS country_name, b.intercepted, b.damage, b.tanks_lost, b.captured, b.integrity_after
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
	}));
}

export type { CountryRow };
