/**
 * The commodity exchange. Nobody sells to "the world" any more: every unit that
 * changes hands needs a player on the other side. A sell order locks the goods in
 * the warehouse, a buy order locks the money in escrow, and when the two cross,
 * the trade is struck, a cargo ship, convoy or freighter is dispatched by the
 * seller's chosen route, and the money is paid out when it lands.
 */

import {
	CARGO_MODE_BY_ID,
	CARGO_MODES,
	COMMODITY_ORDERS_MAX,
	COMMODITY_ORDER_MAX_QTY,
	COMMODITY_TRADE_FEE_PCT,
	EXCHANGE_BOOK_LEVELS,
	EXCHANGE_LIMIT_MAX_RATIO,
	EXCHANGE_LIMIT_MIN_RATIO,
	EXCHANGE_TAPE_LIMIT,
} from '../config';
import type { PlayerRow } from '../db';
import { badRequest, conflict, insufficientFunds, notFound } from '../http/errors';
import { COMMODITY_BY_ID, commodityMarket } from './industry';
import { type CargoMode, openShipment, quoteCargo } from './logistics';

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
	status: 'open' | 'partial' | 'filled' | 'cancelled';
	created_at: number;
	updated_at: number;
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
	status: string;
	createdAt: number;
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
	buyerId: string;
	sellerId: string;
	/** Which side the player who asked for this result was on. */
	side: 'buy' | 'sell' | null;
}

export interface BookLevel {
	price: number;
	quantity: number;
	orders: number;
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
	bestBid: number | null;
	bestAsk: number | null;
	bidVolume: number;
	askVolume: number;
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
	books: Record<string, { bids: BookLevel[]; asks: BookLevel[] }>;
	orders: OrderView[];
	trades: TradeView[];
	tape: TradeView[];
}

function toOrderView(row: OrderRow): OrderView {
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
		status: row.status,
		createdAt: row.created_at,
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
}

export interface PlaceOrderResult {
	order: OrderView;
	fills: FillView[];
	money: number;
	holding: number;
}

/** Files an order, holds what it promises, then lets it meet the other side. */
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
	if (quantity > COMMODITY_ORDER_MAX_QTY) throw badRequest(`در یک سفارش بیشتر از ${COMMODITY_ORDER_MAX_QTY} واحد نمی‌شود.`);

	const price = Math.floor(Number(input.price ?? 0));
	if (!Number.isFinite(price) || price < 1) throw badRequest('قیمت باید دست‌کم ۱ دلار باشد.');
	const reference = await referencePrice(db, commodityId);
	if (price < Math.floor(reference * EXCHANGE_LIMIT_MIN_RATIO) || price > Math.ceil(reference * EXCHANGE_LIMIT_MAX_RATIO)) {
		throw badRequest(
			`قیمت باید بین ${Math.floor(reference * EXCHANGE_LIMIT_MIN_RATIO)} و ${Math.ceil(reference * EXCHANGE_LIMIT_MAX_RATIO)} دلار (پیرامون نرخ جهانی) باشد.`,
		);
	}

	const modeId = String(input.mode ?? 'sea') as CargoMode;
	if (side === 'sell' && !CARGO_MODE_BY_ID.has(modeId)) throw badRequest(`Unknown transport: ${modeId}`);
	const mode: CargoMode = side === 'sell' ? modeId : 'sea';

	const open = await db
		.prepare("SELECT COUNT(*) AS n FROM commodity_orders WHERE player_id = ? AND status IN ('open', 'partial')")
		.bind(player.id)
		.first<{ n: number }>();
	if ((open?.n ?? 0) >= COMMODITY_ORDERS_MAX) {
		throw conflict(`هم‌زمان بیشتر از ${COMMODITY_ORDERS_MAX} سفارش باز نمی‌شود؛ یکی را لغو کن.`);
	}

	const id = crypto.randomUUID();
	let escrow = 0;

	if (side === 'buy') {
		const cost = price * quantity;
		if (player.money < cost) throw insufficientFunds('پول این سفارش را نداری.');
		const paid = await db
			.prepare('UPDATE players SET money = money - ? WHERE id = ? AND money >= ?')
			.bind(cost, player.id, cost)
			.run();
		if (!paid.meta.changes) throw insufficientFunds('پول این سفارش را نداری.');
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
				escrow, mode, status, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
		)
		.bind(id, player.id, countryId, commodityId, side, price, quantity, quantity, escrow, mode, now, now)
		.run();

	const crossed = await matchCommodity(db, commodityId, now);
	const fills = crossed.map((fill) => ({
		...fill,
		side: (fill.buyerId === player.id ? 'buy' : fill.sellerId === player.id ? 'sell' : null) as FillView['side'],
	}));

	const row = await db.prepare('SELECT * FROM commodity_orders WHERE id = ?').bind(id).first<OrderRow>();
	const money = await db.prepare('SELECT money FROM players WHERE id = ?').bind(player.id).first<{ money: number }>();
	const holding = await db
		.prepare('SELECT quantity FROM commodity_holdings WHERE player_id = ? AND commodity_id = ?')
		.bind(player.id, commodityId)
		.first<{ quantity: number }>();

	return {
		order: toOrderView(row as OrderRow),
		fills,
		money: money?.money ?? 0,
		holding: holding?.quantity ?? 0,
	};
}

/**
 * Crosses the book for one commodity: best bid first, cheapest ask first, and
 * only pairs that can actually be shipped. A trade is struck at the price of
 * whichever order was already resting, which is what an exchange does.
 */
export async function matchCommodity(db: D1Database, commodityId: string, now: number): Promise<FillView[]> {
	const { results } = await db
		.prepare(
			`SELECT * FROM commodity_orders
			 WHERE commodity_id = ? AND status IN ('open', 'partial') AND remaining > 0`,
		)
		.bind(commodityId)
		.all<OrderRow>();

	const buys = results
		.filter((row) => row.side === 'buy')
		.sort((a, b) => b.price - a.price || a.created_at - b.created_at);
	const sells = results
		.filter((row) => row.side === 'sell')
		.sort((a, b) => a.price - b.price || a.created_at - b.created_at);

	const fills: FillView[] = [];
	const refused = new Set<string>();
	let guard = 0;

	while (guard++ < 200) {
		let buy: OrderRow | null = null;
		let sell: OrderRow | null = null;
		search: for (const bid of buys) {
			if (bid.remaining <= 0) continue;
			for (const ask of sells) {
				if (ask.remaining <= 0) continue;
				if (ask.price > bid.price) break;
				if (ask.player_id === bid.player_id) continue;
				if (refused.has(`${bid.id}|${ask.id}`)) continue;
				buy = bid;
				sell = ask;
				break search;
			}
		}
		if (!buy || !sell) break;

		const modeId: CargoMode = CARGO_MODE_BY_ID.has(sell.mode) ? sell.mode : 'sea';
		const mode = CARGO_MODE_BY_ID.get(modeId)!;
		const quantity = Math.min(buy.remaining, sell.remaining, mode.capacity);
		const unitPrice = sell.created_at <= buy.created_at ? sell.price : buy.price;
		const value = unitPrice * quantity;

		const quote = await quoteCargo(db, sell.country_id, buy.country_id, modeId, value);
		if (!quote || !quote.leg.available) {
			// This seller cannot reach this buyer by the route they chose.
			refused.add(`${buy.id}|${sell.id}`);
			continue;
		}

		const freight = quote.leg.freight;
		const fee = Math.round((value * COMMODITY_TRADE_FEE_PCT) / 100);
		const refund = (buy.price - unitPrice) * quantity;
		const tradeId = crypto.randomUUID();

		const shipment = await openShipment(db, {
			sellerId: sell.player_id,
			buyerId: buy.player_id,
			tradeId,
			from: sell.country_id,
			to: buy.country_id,
			commodityId,
			quantity,
			mode: modeId,
			unitPrice,
			freight,
			fee,
			distanceKm: quote.leg.distanceKm,
			seconds: quote.leg.seconds,
			now,
		});

		await db.batch([
			db.prepare('UPDATE players SET money = money + ? WHERE id = ?').bind(refund, buy.player_id),
			db
				.prepare(
					`UPDATE commodity_orders SET remaining = remaining - ?, escrow = escrow - ?,
						status = CASE WHEN remaining - ? <= 0 THEN 'filled' ELSE 'partial' END, updated_at = ?
					 WHERE id = ?`,
				)
				.bind(quantity, buy.price * quantity, quantity, now, buy.id),
			db
				.prepare(
					`UPDATE commodity_orders SET remaining = remaining - ?,
						status = CASE WHEN remaining - ? <= 0 THEN 'filled' ELSE 'partial' END, updated_at = ?
					 WHERE id = ?`,
				)
				.bind(quantity, quantity, now, sell.id),
			db
				.prepare(
					`INSERT INTO commodity_trades (id, commodity_id, buyer_id, seller_id, buy_order_id, sell_order_id,
						quantity, unit_price, total, fee, freight, shipment_id, arrive_at, created_at)
					 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
				)
				.bind(
					tradeId,
					commodityId,
					buy.player_id,
					sell.player_id,
					buy.id,
					sell.id,
					quantity,
					unitPrice,
					value,
					fee,
					freight,
					shipment.id,
					shipment.arriveAt,
					now,
				),
			db
				.prepare('UPDATE commodity_state SET last_price = ?, last_trade_at = ? WHERE id = ?')
				.bind(unitPrice, now, commodityId),
		]);

		buy.remaining -= quantity;
		buy.escrow -= buy.price * quantity;
		sell.remaining -= quantity;
		fills.push({
			tradeId,
			quantity,
			unitPrice,
			total: value,
			fee,
			freight,
			mode: modeId,
			from: sell.country_id,
			to: buy.country_id,
			arriveAt: shipment.arriveAt,
			buyerId: buy.player_id,
			sellerId: sell.player_id,
			side: null,
		});
	}

	return fills;
}

/** Takes an order off the book and hands back whatever it was holding. */
export async function cancelOrder(db: D1Database, player: PlayerRow, orderId: string, now: number): Promise<OrderView> {
	const row = await db.prepare('SELECT * FROM commodity_orders WHERE id = ?').bind(orderId).first<OrderRow>();
	if (!row || row.player_id !== player.id) throw notFound('این سفارش مال تو نیست.');
	if (row.status !== 'open' && row.status !== 'partial') throw conflict('این سفارش دیگر باز نیست.');

	await db.batch([
		db
			.prepare("UPDATE commodity_orders SET status = 'cancelled', updated_at = ? WHERE id = ?")
			.bind(now, row.id),
		row.side === 'buy'
			? db.prepare('UPDATE players SET money = money + ? WHERE id = ?').bind(row.escrow, player.id)
			: db
					.prepare(
						`INSERT INTO commodity_holdings (player_id, commodity_id, quantity, avg_price) VALUES (?, ?, ?, 0)
						 ON CONFLICT (player_id, commodity_id) DO UPDATE SET quantity = quantity + excluded.quantity`,
					)
					.bind(player.id, row.commodity_id, row.remaining),
	]);
	if (row.side === 'buy') {
		await db.prepare('UPDATE commodity_orders SET escrow = 0 WHERE id = ?').bind(row.id).run();
	}

	const after = await db.prepare('SELECT * FROM commodity_orders WHERE id = ?').bind(row.id).first<OrderRow>();
	return toOrderView(after as OrderRow);
}

export async function marketView(db: D1Database, player: PlayerRow, now: number): Promise<MarketView> {
	const { results: states } = await db
		.prepare('SELECT id, price, last_price, last_trade_at FROM commodity_state')
		.all<{ id: string; price: number; last_price: number | null; last_trade_at: number | null }>();

	const { results: holdings } = await db
		.prepare('SELECT commodity_id, quantity FROM commodity_holdings WHERE player_id = ?')
		.bind(player.id)
		.all<{ commodity_id: string; quantity: number }>();

	const { results: levels } = await db
		.prepare(
			`SELECT commodity_id, side, price, SUM(remaining) AS quantity, COUNT(*) AS orders
			 FROM commodity_orders
			 WHERE status IN ('open', 'partial') AND remaining > 0
			 GROUP BY commodity_id, side, price`,
		)
		.all<{ commodity_id: string; side: 'buy' | 'sell'; price: number; quantity: number; orders: number }>();

	const books: Record<string, { bids: BookLevel[]; asks: BookLevel[] }> = {};
	const bestBid = new Map<string, number>();
	const bestAsk = new Map<string, number>();
	const bidVolume = new Map<string, number>();
	const askVolume = new Map<string, number>();
	for (const level of levels) {
		const book = books[level.commodity_id] ?? (books[level.commodity_id] = { bids: [], asks: [] });
		const entry = { price: level.price, quantity: level.quantity, orders: level.orders };
		if (level.side === 'buy') {
			book.bids.push(entry);
			bestBid.set(level.commodity_id, Math.max(bestBid.get(level.commodity_id) ?? 0, level.price));
			bidVolume.set(level.commodity_id, (bidVolume.get(level.commodity_id) ?? 0) + level.quantity);
		} else {
			book.asks.push(entry);
			bestAsk.set(level.commodity_id, Math.min(bestAsk.get(level.commodity_id) ?? Infinity, level.price));
			askVolume.set(level.commodity_id, (askVolume.get(level.commodity_id) ?? 0) + level.quantity);
		}
	}
	for (const book of Object.values(books)) {
		book.bids.sort((a, b) => b.price - a.price);
		book.asks.sort((a, b) => a.price - b.price);
		book.bids = book.bids.slice(0, EXCHANGE_BOOK_LEVELS);
		book.asks = book.asks.slice(0, EXCHANGE_BOOK_LEVELS);
	}

	const { results: orderRows } = await db
		.prepare(
			`SELECT * FROM commodity_orders WHERE player_id = ? AND status IN ('open', 'partial')
			 ORDER BY created_at DESC`,
		)
		.bind(player.id)
		.all<OrderRow>();

	const escrow = orderRows.filter((row) => row.side === 'buy').reduce((sum, row) => sum + row.escrow, 0);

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
			bestBid: bestBid.get(row.id) ?? null,
			bestAsk: bestAsk.get(row.id) ?? null,
			bidVolume: bidVolume.get(row.id) ?? 0,
			askVolume: askVolume.get(row.id) ?? 0,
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
		books,
		orders: orderRows.map(toOrderView),
		trades: myTrades,
		tape,
	};
}
