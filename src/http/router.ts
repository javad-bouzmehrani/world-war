import { ApiError } from './errors';
import { errorResponse, withCors } from './responses';

export interface RequestContext {
	request: Request;
	env: Env;
	executionCtx: ExecutionContext;
	url: URL;
	params: Record<string, string>;
	/** Parsed JSON body, undefined when the request had no body. */
	body: unknown;
}

export type RouteHandler = (c: RequestContext) => Promise<Response> | Response;

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

interface Route {
	method: HttpMethod;
	segments: string[];
	handler: RouteHandler;
}

const BODYLESS_METHODS = new Set(['GET', 'DELETE']);

/** No endpoint needs more than a small JSON body; a big one is a cheap memory attack. */
const MAX_BODY_BYTES = 256 * 1024;

function tooLarge(): ApiError {
	return new ApiError(413, 'payload_too_large', 'Request body is larger than 256 KB');
}

function matchRoute(route: Route, segments: string[]): Record<string, string> | null {
	if (route.segments.length !== segments.length) return null;
	const params: Record<string, string> = {};
	for (let i = 0; i < segments.length; i++) {
		const expected = route.segments[i];
		const actual = segments[i];
		if (expected.startsWith(':')) {
			params[expected.slice(1)] = decodeURIComponent(actual);
			continue;
		}
		if (expected !== actual) return null;
	}
	return params;
}

async function readBody(request: Request): Promise<unknown> {
	if (BODYLESS_METHODS.has(request.method)) return undefined;
	const declared = Number(request.headers.get('content-length') || 0);
	if (declared > MAX_BODY_BYTES) throw tooLarge();
	const text = await request.text();
	if (text.length > MAX_BODY_BYTES) throw tooLarge();
	if (!text.trim()) return undefined;
	try {
		return JSON.parse(text);
	} catch {
		throw new ApiError(400, 'invalid_json', 'Request body must be valid JSON');
	}
}

export class Router {
	private readonly routes: Route[] = [];

	get(path: string, handler: RouteHandler): this {
		return this.add('GET', path, handler);
	}

	post(path: string, handler: RouteHandler): this {
		return this.add('POST', path, handler);
	}

	patch(path: string, handler: RouteHandler): this {
		return this.add('PATCH', path, handler);
	}

	delete(path: string, handler: RouteHandler): this {
		return this.add('DELETE', path, handler);
	}

	private add(method: HttpMethod, path: string, handler: RouteHandler): this {
		this.routes.push({ method, segments: path.split('/').filter(Boolean), handler });
		return this;
	}

	async handle(request: Request, env: Env, executionCtx: ExecutionContext): Promise<Response> {
		if (request.method === 'OPTIONS') return withCors(new Response(null, { status: 204 }));

		const url = new URL(request.url);
		const segments = url.pathname.split('/').filter(Boolean);

		try {
			const body = await readBody(request);
			for (const route of this.routes) {
				if (route.method !== request.method) continue;
				const params = matchRoute(route, segments);
				if (!params) continue;
				const response = await route.handler({ request, env, executionCtx, url, params, body });
				return withCors(response);
			}
			throw new ApiError(404, 'not_found', `No route for ${request.method} ${url.pathname}`);
		} catch (error) {
			return withCors(errorResponse(error));
		}
	}
}
