/**
 * The World Bank: a credit line of ninety days of a country's income, lent at a
 * daily interest that climbs as the line is used up, and repaid oldest loan
 * first. Borrowing prints money, so it is also what feeds inflation.
 */

import {
	LOAN_INCOME_DAYS,
	LOAN_LIMIT_CAP,
	LOAN_MAX_RATE_BP_PER_DAY,
	LOAN_MIN_AMOUNT,
	LOAN_MIN_RATE_BP_PER_DAY,
	LOAN_RATE_RISE_BP,
	LOAN_TERM_DAYS,
	SECONDS_PER_DAY,
} from '../config';
import type { PlayerRow } from '../db';
import { badRequest, insufficientFunds } from '../http/errors';
import { printMoney } from './market';

export interface LoanRow {
	id: string;
	player_id: string;
	principal: number;
	balance: number;
	rate_bp_per_day: number;
	taken_at: number;
	due_at: number;
	repaid_at: number | null;
}

export interface LoanStatus {
	debt: number;
	creditLimit: number;
	available: number;
	rateBpPerDay: number;
	minAmount: number;
	loans: { id: string; principal: number; balance: number; rateBpPerDay: number; takenAt: number; dueAt: number }[];
}

/** How much the bank will lend: ninety days of what the country earns, capped. */
export function creditLimitFor(incomePerDay: number): number {
	return Math.min(LOAN_LIMIT_CAP, Math.max(0, Math.round(incomePerDay * LOAN_INCOME_DAYS)));
}

/** Dearer money the deeper the country is into its line. */
export function loanRateBp(debt: number, creditLimit: number): number {
	if (debt <= 0) return LOAN_MIN_RATE_BP_PER_DAY;
	const share = creditLimit > 0 ? Math.min(1, debt / creditLimit) : 1;
	return Math.round(LOAN_MIN_RATE_BP_PER_DAY + LOAN_RATE_RISE_BP * share);
}

/** A day of interest on the outstanding balance, in dollars. */
export function dailyInterest(debt: number, creditLimit: number): number {
	if (debt <= 0) return 0;
	return Math.round((debt * loanRateBp(debt, creditLimit)) / 10_000);
}

export async function loanStatus(db: D1Database, debt: number, incomePerDay: number): Promise<LoanStatus> {
	const creditLimit = creditLimitFor(incomePerDay);
	const { results } = await db
		.prepare('SELECT * FROM loans WHERE repaid_at IS NULL AND balance > 0 ORDER BY taken_at')
		.all<LoanRow>();
	return {
		debt,
		creditLimit,
		available: Math.max(0, creditLimit - debt),
		rateBpPerDay: loanRateBp(debt, creditLimit),
		minAmount: LOAN_MIN_AMOUNT,
		loans: results.map((row) => ({
			id: row.id,
			principal: row.principal,
			balance: row.balance,
			rateBpPerDay: row.rate_bp_per_day,
			takenAt: row.taken_at,
			dueAt: row.due_at,
		})),
	};
}

export async function takeLoan(
	db: D1Database,
	player: PlayerRow,
	amount: number,
	now: number,
	incomePerDay: number,
): Promise<LoanStatus & { money: number }> {
	const status = await loanStatus(db, player.debt, incomePerDay);
	if (amount < LOAN_MIN_AMOUNT) throw badRequest(`The smallest loan is $${LOAN_MIN_AMOUNT}`, { code: 'loan_too_small' });
	if (amount > status.available) {
		throw badRequest('The World Bank will not lend more than the credit line', {
			code: 'credit_limit',
			available: status.available,
		});
	}

	const rate = status.rateBpPerDay;
	await db.batch([
		db
			.prepare('UPDATE players SET money = money + ?, debt = debt + ? WHERE id = ?')
			.bind(amount, amount, player.id),
		db
			.prepare('INSERT INTO loans (id, player_id, principal, balance, rate_bp_per_day, taken_at, due_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
			.bind(crypto.randomUUID(), player.id, amount, amount, rate, now, now + LOAN_TERM_DAYS * SECONDS_PER_DAY),
	]);
	await printMoney(db, amount);

	return { ...(await loanStatus(db, player.debt + amount, incomePerDay)), money: player.money + amount };
}

export async function repayLoan(
	db: D1Database,
	player: PlayerRow,
	amount: number,
	now: number,
	incomePerDay: number,
): Promise<LoanStatus & { money: number; repaid: number }> {
	if (amount <= 0) throw badRequest('Repay a positive amount', { code: 'invalid_amount' });
	if (amount > player.money) throw insufficientFunds('Not enough money to repay that much');

	const repaid = Math.min(amount, player.debt);
	await db
		.prepare('UPDATE players SET money = money - ?, debt = debt - ? WHERE id = ?')
		.bind(repaid, repaid, player.id);

	const { results: loans } = await db
		.prepare('SELECT * FROM loans WHERE player_id = ? AND repaid_at IS NULL AND balance > 0 ORDER BY taken_at')
		.bind(player.id)
		.all<LoanRow>();
	let left = repaid;
	const statements = [];
	for (const loan of loans) {
		if (left <= 0) break;
		const take = Math.min(left, loan.balance);
		left -= take;
		const balance = loan.balance - take;
		statements.push(
			db
				.prepare('UPDATE loans SET balance = ?, repaid_at = ? WHERE id = ?')
				.bind(balance, balance === 0 ? now : null, loan.id),
		);
	}
	if (statements.length > 0) await db.batch(statements);

	const debt = Math.max(0, player.debt - repaid);
	return { ...(await loanStatus(db, debt, incomePerDay)), money: player.money - repaid, repaid };
}
