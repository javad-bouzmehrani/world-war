/**
 * The borders between parts are drawn here, one list per country: each line
 * leaves the coast at `from` and comes back at `to`, so no two countries are cut
 * the same way and no rule decides the angle, the height or the size of the parts.
 * `bend` bows the line sideways and `wave` gives it the small turns a drawn border
 * has; both are fractions of the cut's own length, so a long border and a short one
 * look alike in character without one of them swinging wider than its country.
 * The endpoints are approximate — they are pulled onto the country's own coast
 * before cutting — so a line can be written from the map instead of from the data.
 */
export type Cut = {
	from: readonly [number, number];
	to: readonly [number, number];
	/** Sideways bow at the middle of the line, as a fraction of its length. */
	bend?: number;
	/** Waviness, as a fraction of the line's length. */
	wave?: number;
	/** How many turns the wave makes. */
	turns?: number;
};

export const COUNTRY_CUTS: Readonly<Record<string, readonly Cut[]>> = {
	// The desert west against the east, down the middle of the plateau.
	iran: [{ from: [52.6, 39.6], to: [53.4, 26.9], bend: 0.05, wave: 0.04, turns: 1.3 }],
	// Anatolia: the Black Sea coast down to the Mediterranean, bowed west.
	turkey: [{ from: [35.2, 42.0], to: [36.3, 36.0], bend: -0.06, wave: 0.035, turns: 1.2 }],
	// The peninsula split along the escarpment, from the Red Sea to the Gulf.
	'saudi-arabia': [{ from: [38.2, 24.2], to: [50.2, 27.0], bend: 0.05, wave: 0.03, turns: 1.0 }],
	// Upper and Lower Egypt, from the Libyan border to the Red Sea.
	egypt: [{ from: [25.2, 29.2], to: [33.6, 27.6], bend: -0.05, wave: 0.03, turns: 1.1 }],
	// European Russia, west Siberia, east Siberia, and the far east.
	russia: [
		{ from: [60.0, 70.5], to: [58.5, 50.6], bend: 0.04, wave: 0.025, turns: 1.4 },
		{ from: [100.0, 76.0], to: [98.0, 50.2], bend: -0.05, wave: 0.03, turns: 1.2 },
		{ from: [140.0, 72.0], to: [136.0, 48.4], bend: 0.05, wave: 0.03, turns: 1.3 }
	],
	// East of the Mississippi, the mountain west, and the Pacific slope.
	'united-states': [
		{ from: [-97.5, 48.9], to: [-97.4, 25.9], bend: 0.03, wave: 0.025, turns: 1.2 },
		{ from: [-117.0, 49.0], to: [-111.0, 31.4], bend: -0.05, wave: 0.03, turns: 1.1 }
	],
	// The east down the Manitoba line, then the west between coast and prairie.
	canada: [
		{ from: [-102.0, 49.0], to: [-95.0, 69.0], bend: 0.04, wave: 0.025, turns: 1.1 },
		{ from: [-130.0, 63.0], to: [-95.0, 52.0], bend: 0.05, wave: 0.03, turns: 1.2 }
	],
	// The north against the centre and south, from the Pacific to the Gulf.
	mexico: [{ from: [-106.0, 24.0], to: [-97.0, 21.0], bend: 0.02, wave: 0.02, turns: 1.0 }],
	brazil: [
		{ from: [-70.0, -4.2], to: [-35.0, -5.2], bend: -0.04, wave: 0.025, turns: 1.3 },
		{ from: [-55.0, -20.0], to: [-39.0, -16.0], bend: 0.05, wave: 0.03, turns: 1.1 }
	],
	// Patagonia under the Pampas, from the Andes to the Atlantic.
	argentina: [{ from: [-70.4, -33.0], to: [-57.6, -36.6], bend: 0.04, wave: 0.025, turns: 1.0 }],
	// The west against the east, then the east across the Yangtze.
	china: [
		{ from: [96.0, 45.0], to: [104.0, 23.2], bend: -0.05, wave: 0.025, turns: 1.3 },
		{ from: [105.0, 32.0], to: [122.0, 32.4], bend: 0.03, wave: 0.025, turns: 1.1 }
	],
	// The western half against the eastern, drawn down the Deccan.
	india: [{ from: [77.0, 32.4], to: [77.6, 8.2], bend: 0.04, wave: 0.03, turns: 1.2 }],
	// From Karachi to Kashmir, the Indus plain against the plateau.
	pakistan: [{ from: [66.6, 24.9], to: [74.0, 34.4], bend: -0.02, wave: 0.012, turns: 1.1 }],
	// The west third, then the north-east coast against the south-east.
	australia: [
		{ from: [129.0, -14.2], to: [129.0, -31.5], bend: 0.05, wave: 0.03, turns: 1.2 },
		{ from: [147.0, -19.0], to: [144.0, -37.4], bend: -0.04, wave: 0.025, turns: 1.1 }
	],
	// Sumatra and Java with the west of Borneo, against Sulawesi and Papua.
	indonesia: [{ from: [117.0, 6.0], to: [117.0, -9.0], bend: 0.03, wave: 0.02, turns: 1.0 }],
	// The Cape against the high veld and the east coast.
	'south-africa': [{ from: [20.0, -34.6], to: [32.4, -26.0], bend: 0.05, wave: 0.03, turns: 1.0 }],
	// The south against the north, from the Benin border to Lake Chad.
	nigeria: [{ from: [4.5, 8.0], to: [13.6, 9.6], bend: -0.04, wave: 0.03, turns: 1.1 }],
	// From the Gulf of Aqaba up the Jordan valley to the Syrian border.
	palestine: [{ from: [37.4, 29.3], to: [39.6, 36.2], bend: 0.04, wave: 0.025, turns: 1.1 }]
};
