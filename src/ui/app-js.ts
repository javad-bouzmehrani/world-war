import { APP_JS_ACTIONS } from './app-js-actions';
import { APP_JS_CHAT } from './app-js-chat';
import { APP_JS_CORE } from './app-js-core';
import { APP_JS_GLOBE } from './app-js-globe';
import { APP_JS_ROOMS } from './app-js-rooms';
import { APP_JS_VIEWS } from './app-js-views';

/** One browser script, assembled from six readable fragments. */
export const APP_JS =
	'(function () {\n\t"use strict";\n' + APP_JS_CORE + APP_JS_GLOBE + APP_JS_VIEWS + APP_JS_ROOMS + APP_JS_CHAT + APP_JS_ACTIONS + '})();\n';
