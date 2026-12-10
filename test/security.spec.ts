import { describe, expect, it } from 'vitest';
import { api, join, useFreshDatabase } from './helpers';
import { SELF } from 'cloudflare:test';

useFreshDatabase();

describe('security', () => {
	it('serves the game page with a nonce CSP and no unsafe inline script', async () => {
		const response = await SELF.fetch('https://example.com/');
		expect(response.status).toBe(200);
		const policy = response.headers.get('content-security-policy') || '';
		expect(policy).not.toContain("script-src 'self' 'unsafe-inline'");
		const nonce = /'nonce-([0-9a-f]{32})'/.exec(policy)?.[1];
		expect(nonce).toBeTruthy();

		const html = await response.text();
		expect(html).toContain(`<script nonce="${nonce}">`);
		expect(response.headers.get('x-content-type-options')).toBe('nosniff');
		expect(response.headers.get('x-frame-options')).toBe('DENY');
	});

	it('refuses a body far bigger than any endpoint needs', async () => {
		const player = await join('Big', 'iran');
		const huge = 'x'.repeat(400 * 1024);
		const response = await api('/api/events/respond', { method: 'POST', token: player.token, body: { note: huge } });
		expect(response.status).toBe(413);
	});

	it('rejects a bad token without saying whether the player exists', async () => {
		const missing = await api('/api/me');
		expect(missing.status).toBe(401);
		const wrong = await api('/api/me', { token: 'ww_notatoken' });
		expect(wrong.status).toBe(401);
		expect(wrong.body.error.code).toBe(missing.body.error.code);
		// Neither answer may echo the token back or name a player.
		expect(JSON.stringify(wrong.body)).not.toContain('ww_notatoken');
		expect(JSON.stringify(wrong.body)).not.toContain('notatoken');
	});
});
