import { ADMIN_CSS } from './admin-css';
import { adminShell } from './admin-html';
import { ADMIN_JS } from './admin-js';
import { BASE_CSS } from './base-css';

/** The owner panel page served at /admin. */
export function renderAdminPage(nonce = ''): string {
	return adminShell(BASE_CSS + '\n' + ADMIN_CSS, ADMIN_JS, nonce);
}
