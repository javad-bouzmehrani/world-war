import { ApiError } from '../http/errors';
import type { Router } from '../http/router';
import { FONT_FILES } from '../ui/fonts';

/**
 * The IranSansX weights, served from the worker behind a long immutable cache
 * so the pages pull ~40 KB once per weight instead of on every visit.
 */
export function registerFontRoutes(router: Router): void {
	for (const [file, font] of Object.entries(FONT_FILES)) {
		router.get(`/fonts/${file}`, () => {
			if (!font.data || font.data.byteLength === 0) {
				throw new ApiError(404, 'font_missing', `Font ${file} was not bundled`);
			}
			return new Response(font.data, {
				headers: {
					'Content-Type': 'font/woff',
					'Cache-Control': 'public, max-age=31536000, immutable',
					'X-Content-Type-Options': 'nosniff',
				},
			});
		});
	}
}
