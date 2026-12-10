import { appShell } from './app-html';
import { APP_CSS } from './app-css';
import { APP_JS } from './app-js';
import { BASE_CSS } from './base-css';

/** The game page: one document, no external requests beyond the API. */
export function renderAppPage(nonce = ''): string {
	return appShell(BASE_CSS + '\n' + APP_CSS, APP_JS, nonce);
}
