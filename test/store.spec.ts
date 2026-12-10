import { describe, expect, it } from 'vitest';
import { appShell } from '../src/ui/app-html';
import { APP_JS_VIEWS } from '../src/ui/app-js-views';

describe('the warehouse panel', () => {
	it('ships a store tile and its panel', () => {
		const html = appShell('', '');
		expect(html).toContain('id="tab-store"');
		expect(html).toContain('id="panel-store"');
	});

	it('waits for the catalogue before it names the missiles', () => {
		// Without the shop the panel cannot name a warhead and falls back to the
		// bare "موشک" row, so a returning player must trigger the fetch.
		expect(APP_JS_VIEWS).toContain("if (tab === 'store') return !!state.me && !!state.shop;");
		expect(APP_JS_VIEWS).toContain("else if (tab === 'store') job = Promise.all([fetchMe(), fetchShop()]);");
	});
});
