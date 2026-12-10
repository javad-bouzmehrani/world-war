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
	'Content-Security-Policy':
		"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

function html(body: string): Response {
	return new Response(latinDigits(body), { headers: SECURITY_HEADERS });
}

export function registerUiRoutes(router: Router): void {
	router.get('/', () => html(renderAppPage()));
	router.get('/admin', () => html(renderAdminPage()));
}
