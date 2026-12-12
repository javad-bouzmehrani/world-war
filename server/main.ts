import './polyfill';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import worker from '../src/index';
import { NodeD1 } from './d1';

/**
 * Runs the game as a plain Node process on any Linux box (a VPS, RAW, Oracle,
 * a laptop) instead of on Cloudflare's worker runtime. The worker code itself
 * is untouched: this file supplies the two things the platform used to give it
 * — a D1-shaped database over a local SQLite file, and the once-a-minute tick.
 */

const root = process.cwd();
const dataDir = process.env.DATA_DIR ? resolve(process.env.DATA_DIR) : join(root, 'data');
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '0.0.0.0';

if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });

const db = new NodeD1(join(dataDir, 'world.db'));
applyMigrations(db, join(root, 'migrations'));

const env = { DB: db } as unknown as Env;
const ctx = {
	waitUntil(promise: Promise<unknown>): void {
		Promise.resolve(promise).catch((error) => console.error('waitUntil failed', error));
	},
	passThroughOnException(): void {},
} as unknown as ExecutionContext;

async function readBody(req: IncomingMessage): Promise<Buffer | undefined> {
	const chunks: Buffer[] = [];
	for await (const chunk of req) chunks.push(chunk as Buffer);
	if (!chunks.length) return undefined;
	return Buffer.concat(chunks);
}

function toHeaders(req: IncomingMessage): Headers {
	const headers = new Headers();
	for (const [name, value] of Object.entries(req.headers)) {
		if (value === undefined) continue;
		headers.set(name, Array.isArray(value) ? value.join(', ') : value);
	}
	return headers;
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
	try {
		const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
		const method = req.method ?? 'GET';
		const body = method === 'GET' || method === 'HEAD' ? undefined : await readBody(req);
		const request = new Request(url, { method, headers: toHeaders(req), body: body as BodyInit | undefined });
		const response = await worker.fetch(request, env, ctx);
		res.statusCode = response.status;
		for (const [name, value] of response.headers) {
			if (name.toLowerCase() === 'set-cookie') continue;
			res.setHeader(name, value);
		}
		const cookies = response.headers.getSetCookie?.() ?? [];
		if (cookies.length) res.setHeader('set-cookie', cookies);
		res.end(Buffer.from(await response.arrayBuffer()));
	} catch (error) {
		console.error('request failed', error);
		res.statusCode = 500;
		res.end('server error');
	}
}

const server = createServer((req, res) => {
	void handle(req, res);
});

// The world moves on by itself every minute, exactly as the cron trigger did.
const ticker = setInterval(() => {
	worker.scheduled({ scheduledTime: Date.now(), cron: '* * * * *', noRetry() {} } as unknown as ScheduledController, env, ctx);
}, 60_000);

function shutdown(): void {
	clearInterval(ticker);
	server.close(() => {
		db.close();
		process.exit(0);
	});
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(port, host, () => {
	console.log(`world-war on http://${host}:${port} (data: ${dataDir})`);
});

/**
 * Applies every migration once, in file order, and records what it applied so
 * a restart never replays an ALTER TABLE.
 */
function applyMigrations(database: NodeD1, dir: string): void {
	database.exec('CREATE TABLE IF NOT EXISTS _node_migrations (name TEXT PRIMARY KEY, at INTEGER NOT NULL)');
	const applied = new Set(
		(database.db.prepare('SELECT name FROM _node_migrations').all() as { name: string }[]).map((row) => row.name),
	);
	const files = readdirSync(dir).filter((file) => file.endsWith('.sql')).sort();
	let count = 0;
	for (const file of files) {
		if (applied.has(file)) continue;
		const sql = readFileSync(join(dir, file), 'utf8');
		database.db.exec('BEGIN');
		try {
			database.db.exec(sql);
			database.db.prepare('INSERT INTO _node_migrations (name, at) VALUES (?, ?)').run(file, Date.now());
			database.db.exec('COMMIT');
			count += 1;
		} catch (error) {
			database.db.exec('ROLLBACK');
			throw new Error(`migration ${file} failed: ${(error as Error).message}`);
		}
	}
	if (count) console.log(`applied ${count} migration(s)`);
}
