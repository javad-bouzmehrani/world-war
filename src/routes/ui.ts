import { latinDigits } from '../latin-digits';
import type { Router } from '../http/router';
import { renderAdminPage } from '../ui/admin-page';
import { renderAppPage } from '../ui/app-page';

/**
 * Pages are rendered by the worker itself: the game, the owner panel and the
 * inline styles and scripts all ship with the same deploy as the API, so no
 * static-asset upload or second build step is needed.
 */
const SECURITY_HEADERS: Record<string, string> = {
	'Content-Type': 'text/html; charset=utf-8',
	'Cache-Control': 'public, max-age=0, must-revalidate',
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'X-Frame-Options': 'DENY',
};

/** The page's own script is whitelisted by a fresh nonce, so an injected one cannot run. */
function contentSecurity(nonce: string): string {
	return [
		"default-src 'self'",
		"img-src 'self' data:",
		"style-src 'self' 'unsafe-inline'",
		`script-src 'self' 'nonce-${nonce}'`,
		"connect-src 'self'",
		"form-action 'self'",
		"base-uri 'none'",
		"frame-ancestors 'none'",
	].join('; ');
}

function newNonce(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	let out = '';
	for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
	return out;
}

export function registerUiRoutes(router: Router): void {
	router.get('/', () => {
		const nonce = newNonce();
		return new Response(latinDigits(renderAppPage(nonce)), {
			headers: { ...SECURITY_HEADERS, 'Content-Security-Policy': contentSecurity(nonce) },
		});
	});
	router.get('/admin', () => {
		const nonce = newNonce();
		return new Response(latinDigits(renderAdminPage(nonce)), {
			headers: { ...SECURITY_HEADERS, 'Content-Security-Policy': contentSecurity(nonce) },
		});
	});
}
