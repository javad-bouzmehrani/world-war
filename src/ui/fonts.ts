/**
 * The IranSansX weights live at the repository root and are imported as data
 * modules, so one deploy carries the fonts and the worker serves them itself.
 * Names here are the public URLs under /fonts/.
 */
import boldWoff from '../../IranSansX (Bold).woff';
import lightWoff from '../../IranSansX (Light).woff';
import regularWoff from '../../IranSansX (Regular).woff';

export const FONT_FAMILY = 'IRANSansX';

export interface FontFile {
	weight: number;
	data: ArrayBuffer;
}

export const FONT_FILES: Readonly<Record<string, FontFile>> = {
	'iransansx-light.woff': { weight: 300, data: lightWoff },
	'iransansx-regular.woff': { weight: 400, data: regularWoff },
	'iransansx-bold.woff': { weight: 700, data: boldWoff },
};

/** `@font-face` blocks for the shared stylesheet. */
export const FONT_FACE_CSS = `@font-face{font-family:'${FONT_FAMILY}';font-style:normal;font-weight:300;font-display:swap;src:url('/fonts/iransansx-light.woff') format('woff')}
@font-face{font-family:'${FONT_FAMILY}';font-style:normal;font-weight:400;font-display:swap;src:url('/fonts/iransansx-regular.woff') format('woff')}
@font-face{font-family:'${FONT_FAMILY}';font-style:normal;font-weight:700;font-display:swap;src:url('/fonts/iransansx-bold.woff') format('woff')}`;

/** Preload tag for the body weight, so text is painted in the real face. */
export const FONT_PRELOAD = `<link rel="preload" href="/fonts/iransansx-regular.woff" as="font" type="font/woff" crossorigin>`;
