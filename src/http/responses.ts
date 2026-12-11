import { ApiError, isMissingSchema } from './errors';
import { latinDigitsDeep } from '../latin-digits';

const CORS_HEADERS: Record<string, string> = {
	'Access-Control-Allow-Origin': '*',
	'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
	'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key',
	'Access-Control-Max-Age': '86400',
};

export function withCors(response: Response): Response {
	const headers = new Headers(response.headers);
	for (const [key, value] of Object.entries(CORS_HEADERS)) headers.set(key, value);
	return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function json(data: unknown, init: ResponseInit = {}): Response {
	const headers = new Headers(init.headers);
	headers.set('Content-Type', 'application/json; charset=utf-8');
	headers.set('Cache-Control', 'no-store');
	return new Response(JSON.stringify(latinDigitsDeep(data)), { ...init, headers });
}

export function noContent(): Response {
	return new Response(null, { status: 204 });
}

export function errorResponse(error: unknown): Response {
	if (error instanceof ApiError) {
		return json(
			{
				error: {
					code: error.code,
					message: error.message,
					...(error.details === undefined ? {} : { details: error.details }),
				},
			},
			{ status: error.status },
		);
	}
	console.error('Unhandled error', error);
	if (isMissingSchema(error)) {
		return json(
			{
				error: {
					code: 'db_not_migrated',
					message: 'دیتابیس بازی به‌روز نشده است؛ مهاجرت‌های D1 را اجرا کن (npx wrangler d1 migrations apply world-war --remote)',
				},
			},
			{ status: 503 },
		);
	}
	return json({ error: { code: 'internal_error', message: 'Something went wrong on the server' } }, { status: 500 });
}
