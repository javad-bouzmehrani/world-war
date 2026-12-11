/**
 * Errors the API answers with on purpose. Anything else is a bug and becomes a
 * generic 500, so internal details never reach a client.
 */
export class ApiError extends Error {
	constructor(
		readonly status: number,
		readonly code: string,
		message: string,
		readonly details?: unknown,
	) {
		super(message);
		this.name = 'ApiError';
	}
}

export const badRequest = (message: string, details?: unknown) => new ApiError(400, 'bad_request', message, details);

export const unauthorized = (message = 'Missing or invalid credentials') => new ApiError(401, 'unauthorized', message);

export const forbidden = (message = 'You cannot do that') => new ApiError(403, 'forbidden', message);

export const notFound = (message = 'Not found') => new ApiError(404, 'not_found', message);

export const conflict = (message: string, details?: unknown) => new ApiError(409, 'conflict', message, details);

export const tooManyRequests = (message: string, details?: unknown) => new ApiError(429, 'too_many_requests', message, details);

export const insufficientFunds = (message = 'Not enough money') => new ApiError(402, 'insufficient_funds', message);

/**
 * D1 says a table or column the code expects is not there: the deploy is newer
 * than the database. Worth its own answer, because "run the migration" is the
 * whole fix and a blank 500 hides it.
 */
export function isMissingSchema(error: unknown): boolean {
	const text = error instanceof Error ? error.message : String(error);
	return /no such (table|column)/i.test(text);
}
