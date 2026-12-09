/**
 * The commodity exchange, as a board of requests. One player asks to buy or to
 * sell, at a price they name (usually around the world quote, sometimes above
 * or below it); the request sits in the open until somebody else accepts it.
 * Accepting is what strikes the deal: the cargo leaves the seller's country at
 * once, and the money is paid out when it lands.
 */

import {
	CARGO_MODE_BY_ID,
	CARGO_MODES,
	COMMODITY_ORDERS_MAX,
	COMMODITY_ORDER_MAX_QTY,
	COMMODITY_TRADE_FEE_PCT,
	EXCHANGE_LIMIT_MAX_RATIO,
	EXCHANGE_LIMIT_MIN_RATIO,
	EXCHANGE_TAPE_LIMIT,
} from '../config';
import type { PlayerRow } from '../db';
import { badRequest, conflict, insufficientFunds, notFound } from '../http/errors';
import { COMMODITY_BY_ID, commodityMarket } from './industry';
import { type CargoMode, countryPoint, estimateLegs, facilityProblem, openShipment, quoteCargo } from './logistics';

export interface OrderRow {
	id: string;
	player_id: string;
	country_id: string;
	commodity_id: string;
	side: 'buy' | 'sell';
	price: number;
	quantity: number;
	remaining: number;
	escrow: number;
	mode: CargoMode;
	/** Every route the requester will accept; the other side picks one. */
	modes: string | null;
	status: 'open' | 'partial' | 'filled' | 'cancelled';
	created_at: number;
	updated_at: number;
}

export interface ModeOptionView {
	id: CargoMode;
	nameFa: string;
	ok: boolean;
	reasonFa: string | null;
	freight: number;
}

export interface OrderView {
	id: string;
	commodityId: string;
	commodityFa: string;
	side: 'buy' | 'sell';
	price: number;
	quantity: number;
	remaining: number;
	filled: number;
	escrow: number;
	mode: CargoMode;
	modes: CargoMode[];
	/** For somebody else's request: which of its routes can actually carry the load. */
	options?: ModeOptionView[];
	status: string;
	createdAt: number;
	countryId: string;
	countryFa: string;
	playerName: string;
	mine: boolean;
}

export interface FillView {
	tradeId: string;
	quantity: number;
	unitPrice: number;
	total: number;
	fee: number;
	freight: number;
	mode: CargoMode;
	from: string;
	to: string;
	arriveAt: number;
	/** Which side the player who asked for this result was on. */
	side: 'buy' | 'sell' | null;
}

export interface QuoteView {
	id: string;
	nameFa: string;
	worldPrice: number;
	changePct: number;
	supply: number;
	demand: number;
	lastPrice: number | null;
	lastTradeAt: number | null;
	holding: number;
	production: number;
}

export interface TradeView {
	id: string;
	commodityId: string;
	commodityFa: string;
	quantity: number;
	unitPrice: number;
	total: number;
	fee: number;
	freight: number;
	side: 'buy' | 'sell' | null;
	counterparty: string;
	from: string;
	to: string;
	arriveAt: number;
	createdAt: number;
	status: 'transit' | 'arrived';
}

export interface ModeView {
	id: CargoMode;
	nameFa: string;
	capacity: number;
	hours: number;
	freightPct: number;
	freightFarPct: number;
	minFreight: number;
}

export interface MarketView {
	now: number;
	feePct: number;
	money: number;
	escrow: number;
	ordersMax: number;
	quantities: { max: number };
	modes: ModeView[];
	commodities: QuoteView[];
	requests: OrderView[];
	orders: OrderView[];
	trades: TradeView[];
	tape: TradeView[];
}

interface NamedOrderRow extends OrderRow {
	player_name: string | null;
	country_fa: string | null;
}

function parseModes(row: { mode: CargoMode; modes?: string | null }): CargoMode[] {
	const raw = (row.modes ?? '')
		.split(',')
		.map((item) => item.trim())
		.filter((item): item is CargoMode => CARGO_MODE_BY_ID.has(item as CargoMode));
	return raw.length ? raw : [row.mode];
}

/** The routes a request accepts: an explicit list, or the single `mode` older clients send. */
function requestedModes(input: { modes?: unknown; mode?: unknown }): CargoMode[] {
	if (input.modes == null && input.mode == null) return ['sea'];
	const raw = Array.isArray(input.modes) ? input.modes : [input.modes == null ? input.mode : input.modes];
	const modes: CargoMode[] = [];
	for (const item of raw) {
		if (item === undefined || item === null || item === '') continue;
		const id = String(item) as CargoMode;
		if (!CARGO_MODE_BY_ID.has(id)) throw badRequest(`Unknown transport: ${String(item)}`);
		if (!modes.includes(id)) modes.push(id);
	}
	if (!modes.length) throw badRequest('دست‌کم یک روش حمل را انتخاب کن: دریا، زمین یا هوا.');
	return modes;
}

function toOrderView(row: NamedOrderRow | OrderRow, playerId: string): OrderView {
	const named = row as NamedOrderRow;
	const commodity = COMMODITY_BY_ID.get(row.commodity_id);
	return {
		id: row.id,
		commodityId: row.commodity_id,
		commodityFa: commodity?.nameFa ?? row.commodity_id,
		side: row.side,
		price: row.price,
		quantity: row.quantity,
		remaining: row.remaining,
		filled: row.quantity - row.remaining,
		escrow: row.escrow,
		mode: row.mode,
		modes: parseModes(row),
		status: row.status,
		createdAt: row.created_at,
		countryId: row.country_id,
		countryFa: named.country_fa ?? row.country_id,
		playerName: named.player_name ?? '—',
		mine: row.player_id === playerId,
	};
}

/** What the exchange calls a fair starting price: the world's own quote. */
async function referencePrice(db: D1Database, commodityId: string): Promise<number> {
	const row = await db
		.prepare('SELECT price FROM commodity_state WHERE id = ?')
		.bind(commodityId)
		.first<{ price: number }>();
	return row?.price ?? COMMODITY_BY_ID.get(commodityId)?.basePrice ?? 1;
}

export interface PlaceOrderInput {
	commodityId: unknown;
	side: unknown;
	quantity: unknown;
	price: unknown;
	mode?: unknown;
	modes?: unknown;
}

export interface PlaceOrderResult {
	order: OrderView;
	money: number;
	holding: number;
}

/** Files a request on the board and holds what it promises until somebody takes it. */
export async function placeOrder(
	db: D1Database,
	player: PlayerRow,
	input: PlaceOrderInput,
	now: number,
): Promise<PlaceOrderResult> {
	const countryId = player.capital_country_id;
	if (!countryId) throw conflict('برای تجارت اول باید کشور داشته باشی.');
	const commodityId = String(input.commodityId ?? '');
	const commodity = COMMODITY_BY_ID.get(commodityId);
	if (!commodity) throw badRequest(`Unknown commodity: ${commodityId}`);
	const side = String(input.side ?? '');
	if (side !== 'buy' && side !== 'sell') throw badRequest('`side` must be "buy" or "sell"');

	const quantity = Math.floor(Number(input.quantity ?? 0));
	if (!Number.isFinite(quantity) || quantity < 1) throw badRequest('تعداد باید دست‌کم ۱ باشد.');
	if (quantity > COMMODITY_ORDER_MAX_QTY) throw badRequest(`در یک درخواست بیشتر از ${COMMODITY_ORDER_MAX_QTY} واحد نمی‌شود.`);

	const price = Math.floor(Number(input.price ?? 0));
	if (!Number.isFinite(price) || price < 1) throw badRequest('قیمت باید دست‌کم ۱ دلار باشد.');
	const reference = await referencePrice(db, commodityId);
	if (price < Math.floor(reference * EXCHANGE_LIMIT_MIN_RATIO) || price > Math.ceil(reference * EXCHANGE_LIMIT_MAX_RATIO)) {
		throw badRequest(
			`قیمت باید بین ${Math.floor(reference * EXCHANGE_LIMIT_MIN_RATIO)} و ${Math.ceil(reference * EXCHANGE_LIMIT_MAX_RATIO)} دلار (پیرامون نرخ جهانی) باشد.`,
		);
	}

	const modes = requestedModes(input);
	const mode: CargoMode = modes[0];

	const open = await db
		.prepare("SELECT COUNT(*) AS n FROM commodity_orders WHERE player_id = ? AND status IN ('open', 'partial')")
		.bind(player.id)
		.first<{ n: number }>();
	if ((open?.n ?? 0) >= COMMODITY_ORDERS_MAX) {
		throw conflict(`هم‌زمان بیشتر از ${COMMODITY_ORDERS_MAX} درخواست باز نمی‌شود؛ یکی را لغو کن.`);
	}

	const id = crypto.randomUUID();
	let escrow = 0;

	if (side === 'buy') {
		const cost = price * quantity;
		if (player.money < cost) throw insufficientFunds('پول این درخواست را نداری.');
		const paid = await db
			.prepare('UPDATE players SET money = money - ? WHERE id = ? AND money >= ?')
			.bind(cost, player.id, cost)
			.run();
		if (!paid.meta.changes) throw insufficientFunds('پول این درخواست را نداری.');
		escrow = cost;
	} else {
		const taken = await db
			.prepare(
				'UPDATE commodity_holdings SET quantity = quantity - ? WHERE player_id = ? AND commodity_id = ? AND quantity >= ?',
			)
			.bind(quantity, player.id, commodityId, quantity)
			.run();
		if (!taken.meta.changes) throw conflict('این مقدار کالا در انبار نداری.');
	}

	await db
		.prepare(
			`INSERT INTO commodity_orders (id, player_id, country_id, commodity_id, side, price, quantity, remaining,
				escrow, mode, modes, status, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
		)
		.bind(id, player.id, countryId, commodityId, side, price, quantity, quantity, escrow, mode, modes.join(','), now, now)
		.run();

	const row = await namedOrder(db, id);
	const money = await db.prepare('SELECT money FROM players WHERE id = ?').bind(player.id).first<{ money: number }>();
	const holding = await db
		.prepare('SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = ?')
		.bind(player.id, commodityId)
		.first<{ quantity: number }>();

	return {
		order: toOrderView(row as NamedOrderRow, player.id),
		money: money?.money ?? 0,
		holding: holding?.quantity ?? 0,
	};
}

async function namedOrder(db: D1Database, id: string): Promise<NamedOrderRow | null> {
	return db
		.prepare(
			`SELECT o.*, p.name AS player_name, c.name_fa AS country_fa
			 FROM commodity_orders o
			 LEFT JOIN players p ON p.id = o.player_id
			 LEFT JOIN countries c ON c.id = o.country_id
			 WHERE o.id = ?`,
		)
		.bind(id)
		.first<NamedOrderRow>();
}

export interface AcceptInput {
	quantity?: unknown;
	mode?: unknown;
}

export interface AcceptResult {
	order: OrderView;
	fills: FillView[];
	money: number;
	holding: number;
}

/**
 * Takes a request off the board: the accepter is the buyer of a sell request
 * and the seller of a buy request. Cargo is dispatched per hold capacity, so a
 * big acceptance sails in several ships.
 */
export async function acceptOrder(
	db: D1Database,
	player: PlayerRow,
	orderId: string,
	input: AcceptInput,
	now: number,
): Promise<AcceptResult> {
	const order = await db.prepare('SELECT * FROM commodity_orders WHERE id = ?').bind(orderId).first<OrderRow>();
	if (!order) throw notFound('این درخواست پیدا نشد.');
	if (order.player_id === player.id) throw conflict('درخواست خودت را نمی‌توانی قبول کنی.');
	if (order.status !== 'open' && order.status !== 'partial') throw conflict('این درخواست دیگر باز نیست.');
	const countryId = player.capital_country_id;
	if (!countryId) throw conflict('برای تجارت اول باید کشور داشته باشی.');

	const asked = input.quantity === undefined ? order.remaining : Math.floor(Number(input.quantity));
	if (!Number.isFinite(asked) || asked < 1) throw badRequest('تعداد باید دست‌کم ۱ باشد.');
	const quantity = Math.min(asked, order.remaining);

	const commodity = COMMODITY_BY_ID.get(order.commodity_id);
	if (!commodity) throw badRequest(`Unknown commodity: ${order.commodity_id}`);

	const selling = order.side === 'sell';
	const unitPrice = order.price;
	const value = unitPrice * quantity;
	const sellerId = selling ? order.player_id : player.id;
	const buyerId = selling ? player.id : order.player_id;
	const from = selling ? order.country_id : countryId;
	const to = selling ? countryId : order.country_id;

	const allowed = parseModes(order);
	const choice = input.mode == null ? allowed[0] : (String(input.mode) as CargoMode);
	if (!allowed.includes(choice)) {
		throw badRequest('درخواست‌دهنده این روش حمل را نگفته؛ یکی از گزینه‌های اعلام‌شده را انتخاب کن.');
	}
	const mode: CargoMode = choice;
	const spec = CARGO_MODE_BY_ID.get(mode)!;

	const quote = await quoteCargo(db, from, to, mode, value);
	if (!quote || !quote.leg.available) {
		throw conflict(`با ${spec.nameFa} نمی‌شود این بار را رساند؛ وسیلهٔ دیگری را انتخاب کن.`);
	}

	if (selling) {
		const paid = await db
			.prepare('UPDATE players SET money = money - ? WHERE id = ? AND money >= ?')
			.bind(value, player.id, value)
			.run();
		if (!paid.meta.changes) throw insufficientFunds('پول این معامله را نداری.');
	} else {
		const taken = await db
			.prepare(
				'UPDATE commodity_holdings SET quantity = quantity - ? WHERE player_id = ? AND commodity_id = ? AND quantity >= ?',
			)
			.bind(quantity, player.id, order.commodity_id, quantity)
			.run();
		if (!taken.meta.changes) throw conflict('این مقدار کالا در انبار نداری.');
	}

	const fills: FillView[] = [];
	let left = quantity;
	let guard = 0;
	while (left > 0 && guard++ < 100) {
		const chunk = Math.min(left, spec.capacity);
		const chunkValue = unitPrice * chunk;
		const freight = Math.round((quote.leg.freight * chunk) / quantity);
		const fee = Math.round((chunkValue * COMMODITY_TRADE_FEE_PCT) / 100);
		const tradeId = crypto.randomUUID();
		const shipment = await openShipment(db, {
			sellerId,
			buyerId,
			tradeId,
			from,
			to,
			commodityId: order.commodity_id,
			quantity: chunk,
			mode,
			unitPrice,
			freight,
			fee,
			distanceKm: quote.leg.distanceKm,
			seconds: quote.leg.seconds,
			now,
		});
		await db
			.prepare(
				`INSERT INTO commodity_trades (id, commodity_id, buyer_id, seller_id, buy_order_id, sell_order_id,
					quantity, unit_price, total, fee, freight, shipment_id, arrive_at, created_at)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.bind(
				tradeId,
				order.commodity_id,
				buyerId,
				sellerId,
				selling ? '' : order.id,
				selling ? order.id : '',
				chunk,
				unitPrice,
				chunkValue,
				fee,
				freight,
				shipment.id,
				shipment.arriveAt,
				now,
			)
			.run();
		fills.push({
			tradeId,
			quantity: chunk,
			unitPrice,
			total: chunkValue,
			fee,
			freight,
			mode,
			from,
			to,
			arriveAt: shipment.arriveAt,
			side: selling ? 'buy' : 'sell',
		});
		left -= chunk;
	}

	const refund = order.price * quantity - value;
	await db.batch([
		db
			.prepare(
				`UPDATE commodity_orders SET remaining = remaining - ?, escrow = escrow - ?,
					status = CASE WHEN remaining - ? <= 0 THEN 'filled' ELSE 'partial' END, updated_at = ?
				 WHERE id = ?`,
			)
			.bind(quantity, order.side === 'buy' ? order.price * quantity : 0, quantity, now, order.id),
		...(order.side === 'buy' && refund
			? [db.prepare('UPDATE players SET money = money + ? WHERE id = ?').bind(refund, order.player_id)]
			: []),
		db
			.prepare('UPDATE commodity_state SET last_price = ?, last_trade_at = ? WHERE id = ?')
			.bind(unitPrice, now, order.commodity_id),
	]);

	const after = await namedOrder(db, order.id);
	const money = await db.prepare('SELECT money FROM players WHERE id = ?').bind(player.id).first<{ money: number }>();
	const holding = await db
		.prepare('SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = ?')
		.bind(player.id, order.commodity_id)
		.first<{ quantity: number }>();

	return {
		order: toOrderView(after as NamedOrderRow, player.id),
		fills,
		money: money?.money ?? 0,
		holding: holding?.quantity ?? 0,
	};
}

/** Takes a request off the board and hands back whatever it was holding. */
export async function cancelOrder(db: D1Database, player: PlayerRow, orderId: string, now: number): Promise<OrderView> {
	const row = await db.prepare('SELECT * FROM commodity_orders WHERE id = ?').bind(orderId).first<OrderRow>();
	if (!row || row.player_id !== player.id) throw notFound('این درخواست مال تو نیست.');
	if (row.status !== 'open' && row.status !== 'partial') throw conflict('این درخواست دیگر باز نیست.');

	await db.batch([
		db.prepare("UPDATE commodity_orders SET status = 'cancelled', escrow = 0, updated_at = ? WHERE id = ?").bind(now, row.id),
		row.side === 'buy'
			? db.prepare('UPDATE players SET money = money + ? WHERE id = ?').bind(row.escrow, player.id)
			: db
					.prepare(
						`INSERT INTO commodity_holdings (player_id, commodity_id, quantity, avg_price) VALUES (?, ?, ?, 0)
						 ON CONFLICT (player_id, commodity_id) DO UPDATE SET quantity = quantity + excluded.quantity`,
					)
					.bind(player.id, row.commodity_id, row.remaining),
	]);

	const after = await namedOrder(db, row.id);
	return toOrderView(after as NamedOrderRow, player.id);
}

/**
 * The routes a request names that can actually carry the load between the two
 * countries, with the reason when one cannot — so the accepter is only offered
 * choices that will go through.
 */
async function routeOptions(
	db: D1Database,
	row: OrderRow,
	myCountry: string | null,
	myPoint: Awaited<ReturnType<typeof countryPoint>>,
	pointOf: (countryId: string) => Promise<Awaited<ReturnType<typeof countryPoint>>>,
): Promise<ModeOptionView[]> {
	const modes = parseModes(row);
	const named = (reasonFa: string | null, ok = false) =>
		modes.map((id) => ({
			id,
			nameFa: CARGO_MODE_BY_ID.get(id)?.nameFa ?? id,
			ok: ok && reasonFa === null,
			reasonFa,
			freight: 0,
		}));
	if (!myCountry || !myPoint) return named('برای تجارت اول باید کشور داشته باشی.');
	const selling = row.side === 'sell';
	const from = selling ? row.country_id : myCountry;
	const to = selling ? myCountry : row.country_id;
	const fromPoint = selling ? await pointOf(row.country_id) : myPoint;
	const toPoint = selling ? myPoint : await pointOf(row.country_id);
	if (!fromPoint || !toPoint) return named('مسیر این بار روی نقشه پیدا نشد.');
	const legs = estimateLegs(from, to, fromPoint, toPoint, row.price * row.remaining);
	return Promise.all(
		modes.map(async (id) => {
			const leg = legs.find((item) => item.mode === id);
			const closed = await facilityProblem(db, from, to, id);
			return {
				id,
				nameFa: CARGO_MODE_BY_ID.get(id)?.nameFa ?? id,
				ok: !!leg && leg.available && !closed,
				reasonFa: closed ?? (leg ? leg.reasonFa : 'این روش حمل در بازی نیست.'),
				freight: leg ? leg.freight : 0,
			};
		}),
	);
}

export async function marketView(db: D1Database, player: PlayerRow, now: number): Promise<MarketView> {
	const { results: states } = await db
		.prepare('SELECT id, price, last_price, last_trade_at FROM commodity_state')
		.all<{ id: string; price: number; last_price: number | null; last_trade_at: number | null }>();

	const { results: orderRows } = await db
		.prepare(
			`SELECT o.*, p.name AS player_name, c.name_fa AS country_fa
			 FROM commodity_orders o
			 LEFT JOIN players p ON p.id = o.player_id
			 LEFT JOIN countries c ON c.id = o.country_id
			 WHERE o.status IN ('open', 'partial') AND o.remaining > 0
			 ORDER BY o.created_at DESC`,
		)
		.all<NamedOrderRow>();

	const myCountry = player.capital_country_id;
	const myPoint = myCountry ? await countryPoint(db, myCountry) : null;
	const pointCache = new Map<string, Awaited<ReturnType<typeof countryPoint>>>();
	const pointOf = async (countryId: string) => {
		if (!pointCache.has(countryId)) pointCache.set(countryId, await countryPoint(db, countryId));
		return pointCache.get(countryId) ?? null;
	};
	const requests = await Promise.all(
		orderRows
			.filter((row) => row.player_id !== player.id)
			.map(async (row) => {
				const view = toOrderView(row, player.id);
				view.options = await routeOptions(db, row, myCountry, myPoint, pointOf);
				return view;
			}),
	);
	const orders = orderRows.filter((row) => row.player_id === player.id).map((row) => toOrderView(row, player.id));
	const escrow = orders.filter((row) => row.side === 'buy').reduce((sum, row) => sum + row.escrow, 0);

	const { results: tradeRows } = await db
		.prepare(
			`SELECT t.*, s.from_country, s.to_country, s.status AS shipment_status,
				seller.name AS seller_name, buyer.name AS buyer_name
			 FROM commodity_trades t
			 LEFT JOIN shipments s ON s.trade_id = t.id
			 LEFT JOIN players seller ON seller.id = t.seller_id
			 LEFT JOIN players buyer ON buyer.id = t.buyer_id
			 ORDER BY t.created_at DESC LIMIT ?`,
		)
		.bind(EXCHANGE_TAPE_LIMIT * 2)
		.all<{
			id: string;
			commodity_id: string;
			buyer_id: string;
			seller_id: string;
			quantity: number;
			unit_price: number;
			total: number;
			fee: number;
			freight: number;
			arrive_at: number;
			created_at: number;
			from_country: string | null;
			to_country: string | null;
			shipment_status: 'transit' | 'arrived' | null;
			seller_name: string | null;
			buyer_name: string | null;
		}>();

	const tapeRow = (row: (typeof tradeRows)[number]): TradeView => {
		const mine = row.buyer_id === player.id ? 'buy' : row.seller_id === player.id ? 'sell' : null;
		return {
			id: row.id,
			commodityId: row.commodity_id,
			commodityFa: COMMODITY_BY_ID.get(row.commodity_id)?.nameFa ?? row.commodity_id,
			quantity: row.quantity,
			unitPrice: row.unit_price,
			total: row.total,
			fee: row.fee,
			freight: row.freight,
			side: mine,
			counterparty: mine === 'buy' ? row.seller_name ?? '—' : row.buyer_name ?? '—',
			from: row.from_country ?? '',
			to: row.to_country ?? '',
			arriveAt: row.arrive_at,
			createdAt: row.created_at,
			status: row.shipment_status ?? 'transit',
		};
	};

	const tape = tradeRows.slice(0, EXCHANGE_TAPE_LIMIT).map(tapeRow);
	const myTrades = tradeRows
		.filter((row) => row.buyer_id === player.id || row.seller_id === player.id)
		.slice(0, EXCHANGE_TAPE_LIMIT)
		.map(tapeRow);

	const fundamentals = await commodityMarket(db, player, now);
	const quotes: QuoteView[] = fundamentals.map((row) => {
		const state = states.find((item) => item.id === row.id);
		return {
			id: row.id,
			nameFa: row.nameFa,
			worldPrice: row.price,
			changePct: row.changePct,
			supply: row.supply,
			demand: row.demand,
			lastPrice: state?.last_price ?? null,
			lastTradeAt: state?.last_trade_at ?? null,
			holding: row.holding,
			production: row.mineProduction,
		};
	});

	return {
		now,
		feePct: COMMODITY_TRADE_FEE_PCT,
		money: player.money,
		escrow,
		ordersMax: COMMODITY_ORDERS_MAX,
		quantities: { max: COMMODITY_ORDER_MAX_QTY },
		modes: CARGO_MODES.map((mode) => ({
			id: mode.id,
			nameFa: mode.nameFa,
			capacity: mode.capacity,
			hours: Math.round((8_000 / mode.speedKmPerSecond / 3_600) * 10) / 10,
			freightPct: mode.freightPct,
			freightFarPct: mode.freightFarPct,
			minFreight: mode.minFreight,
		})),
		commodities: quotes,
		requests,
		orders,
		trades: myTrades,
		tape,
	};
}
