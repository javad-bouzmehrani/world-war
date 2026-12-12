import { APP_JS_CORE } from './app-js-core';
import { APP_JS_GLOBE } from './app-js-globe';

/**
 * The whole client: state, the join gate and the globe, concatenated into one
 * IIFE. Two fragments only — there is one page, so there is one script.
 */
export const APP_JS =
	String.raw`
(function () {
'use strict';
` +
	APP_JS_CORE +
	APP_JS_GLOBE +
	String.raw`
})();
`;
