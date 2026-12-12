/**
 * The bundled fonts are emitted as base64 and decoded with Uint8Array.fromBase64,
 * which the worker runtime provides and Node does not. Same bytes, same result.
 */
const target = Uint8Array as unknown as { fromBase64?: (text: string) => Uint8Array };
if (typeof target.fromBase64 !== 'function') {
	target.fromBase64 = (text: string): Uint8Array => {
		const buffer = Buffer.from(text, 'base64');
		return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
	};
}

/**
 * The globe route caches its payload with the Cache API, which the worker
 * runtime provides. Here it is an in-process map with the same semantics.
 */
type Cached = { body: ArrayBuffer; status: number; headers: [string, string][] };

const store = new Map<string, Cached>();

function keyOf(request: RequestInfo | URL): string {
	if (typeof request === 'string') return request;
	if (request instanceof URL) return request.toString();
	return (request as Request).url;
}

const cache = {
	async match(request: RequestInfo | URL): Promise<Response | undefined> {
		const hit = store.get(keyOf(request));
		if (!hit) return undefined;
		return new Response(hit.body.slice(0), { status: hit.status, headers: hit.headers });
	},
	async put(request: RequestInfo | URL, response: Response): Promise<void> {
		const clone = response.clone();
		store.set(keyOf(request), {
			body: await clone.arrayBuffer(),
			status: clone.status,
			headers: [...clone.headers],
		});
	},
	async delete(request: RequestInfo | URL): Promise<boolean> {
		return store.delete(keyOf(request));
	},
};

if (typeof (globalThis as { caches?: unknown }).caches === 'undefined') {
	(globalThis as { caches?: unknown }).caches = { default: cache };
}
