import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

/**
 * A D1-shaped database over node:sqlite, so the worker code runs unchanged on
 * a plain Linux box instead of only on Cloudflare. It covers the slice of the
 * D1 API this project uses: prepare/bind/all/first/run, batch and exec.
 */

export interface D1Result<T = unknown> {
	results: T[];
	success: true;
	meta: { changes: number; last_row_id: number; duration: number };
}

function toValue(value: unknown): SQLInputValue {
	if (value === undefined || value === null) return null;
	if (typeof value === 'boolean') return value ? 1 : 0;
	if (typeof value === 'number' || typeof value === 'bigint' || typeof value === 'string') return value;
	if (value instanceof Uint8Array) return value;
	if (value instanceof ArrayBuffer) return new Uint8Array(value);
	throw new TypeError(`unsupported SQL value: ${typeof value}`);
}

export class NodeD1Statement {
	private params: unknown[] = [];

	constructor(private readonly db: DatabaseSync, private readonly sql: string) {}

	bind(...params: unknown[]): NodeD1Statement {
		const next = new NodeD1Statement(this.db, this.sql);
		next.params = params;
		return next;
	}

	async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
		const started = Date.now();
		const rows = this.db.prepare(this.sql).all(...this.params.map(toValue)) as T[];
		return { results: rows, success: true, meta: { changes: 0, last_row_id: 0, duration: Date.now() - started } };
	}

	async first<T = Record<string, unknown>>(column?: string): Promise<T | null> {
		const row = this.db.prepare(this.sql).get(...this.params.map(toValue)) as Record<string, unknown> | undefined;
		if (row === undefined) return null;
		if (column) return (row[column] as T) ?? null;
		return row as T;
	}

	async run<T = unknown>(): Promise<D1Result<T>> {
		const started = Date.now();
		const info = this.db.prepare(this.sql).run(...this.params.map(toValue));
		return {
			results: [] as T[],
			success: true,
			meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid), duration: Date.now() - started },
		};
	}
}

export class NodeD1 {
	readonly db: DatabaseSync;

	constructor(path: string) {
		this.db = new DatabaseSync(path);
		this.db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
	}

	prepare(sql: string): NodeD1Statement {
		return new NodeD1Statement(this.db, sql);
	}

	async batch<T = unknown>(statements: NodeD1Statement[]): Promise<D1Result<T>[]> {
		const out: D1Result<T>[] = [];
		for (const statement of statements) out.push(await statement.all<T>());
		return out;
	}

	async exec(sql: string): Promise<{ count: number; duration: number }> {
		const started = Date.now();
		this.db.exec(sql);
		return { count: 0, duration: Date.now() - started };
	}

	close(): void {
		this.db.close();
	}
}
