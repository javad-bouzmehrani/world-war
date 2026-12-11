import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [
		cloudflareTest({
			wrangler: { configPath: './wrangler.jsonc' },
			miniflare: {
				bindings: {
					ADMIN_TOKEN: 'test-admin-token',
					GOOGLE_CLIENT_ID: 'test-client-id.apps.googleusercontent.com',
					GOOGLE_CLIENT_SECRET: 'test-client-secret',
				},
			},
		}),
	],
	test: {
		testTimeout: 20000,
	},
});
