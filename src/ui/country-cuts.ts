/**
 * The borders between parts are drawn here, one list per country: each line
 * leaves the coast at `from` and comes back at `to`, so no two countries are cut
 * the same way and no rule decides the angle, the height or the size of the parts.
 * The lines are written diagonally across each country, corner to corner, because a
 * border that runs north-south or east-west reads as a grid drawn on the planet.
 * `bend` bows the line sideways and `wave` gives it the turns, the straight stretches
 * and the small kinks a line drawn by hand has; both are fractions of the cut's own
 * length, so a long border and a short one look alike in character without one of
 * them swinging wider than its country. The endpoints are approximate — they are
 * pulled onto the country's own coast before cutting — so a line can be written from
 * the map instead of from the data.
 */
export type Cut = {
	from: readonly [number, number];
	to: readonly [number, number];
	/** Sideways bow at the middle of the line, as a fraction of its length. */
	bend?: number;
	/** Roughness, as a fraction of the line's length. */
	wave?: number;
	/** How many turns the roughness makes along the line. */
	turns?: number;
};

export const COUNTRY_CUTS: Readonly<Record<string, readonly Cut[]>> = {
	// The north-west corner to the Makran coast: the plateau split on the diagonal.
	iran: [{ from: [48.6, 30.2], to: [61.2, 36.6], bend: 0.08, wave: 0.05, turns: 1.15 }],
	// The Aegean corner up to the far end of the Black Sea coast, south-west to north-east.
	turkey: [{ from: [30.5, 36.5], to: [41.3, 41.2], bend: -0.07, wave: 0.05, turns: 1.25 }],
	// The Jordan border down to the Empty Quarter: the peninsula cut on the diagonal.
	'saudi-arabia': [{ from: [34.9, 29.4], to: [55.5, 22.1], bend: 0.06, wave: 0.045, turns: 1.1 }],
	// Siwa to the Red Sea, north-west to south-east, the Nile valley on one side.
	egypt: [{ from: [26.2, 31.5], to: [33.6, 22.4], bend: -0.06, wave: 0.045, turns: 1.2 }],
	// Kola to the south Urals, the Kara Sea up to the Amur, then the far east.
	russia: [
		{ from: [30.5, 69.4], to: [60.0, 51.2], bend: 0.06, wave: 0.035, turns: 1.4 },
		{ from: [64.0, 72.5], to: [110.0, 50.2], bend: -0.07, wave: 0.04, turns: 1.25 },
		{ from: [116.0, 73.8], to: [152.0, 59.2], bend: 0.06, wave: 0.04, turns: 1.2 }
	],
	// The Pacific coast to Florida, then the mountain west off the southern half.
	'united-states': [
		{ from: [-124.4, 47.6], to: [-80.6, 25.6], bend: 0.05, wave: 0.035, turns: 1.2 },
		{ from: [-104.0, 49.0], to: [-119.0, 31.6], bend: -0.06, wave: 0.04, turns: 1.1 }
	],
	// The Yukon down to Newfoundland, then the prairie line across the west.
	canada: [
		{ from: [-139.0, 67.0], to: [-63.0, 48.0], bend: 0.05, wave: 0.03, turns: 1.15 },
		{ from: [-118.0, 52.0], to: [-62.0, 44.0], bend: 0.06, wave: 0.035, turns: 1.2 }
	],
	// Baja to the Yucatan, the north against the length of the country.
	mexico: [{ from: [-112.0, 32.5], to: [-88.0, 18.5], bend: 0.05, wave: 0.03, turns: 1.1 }],
	// The Amazon mouth to the north-east coast, then the south off the Atlantic side.
	brazil: [
		{ from: [-70.0, 2.0], to: [-40.0, -24.0], bend: -0.05, wave: 0.035, turns: 1.3 },
		{ from: [-57.0, -30.0], to: [-38.5, -12.5], bend: 0.06, wave: 0.04, turns: 1.2 }
	],
	// The Andes corner down to the Atlantic: Patagonia under the Pampas.
	argentina: [{ from: [-70.2, -33.5], to: [-57.8, -30.0], bend: 0.06, wave: 0.03, turns: 1.1 }],
	// Cashmere to the east coast, then the northern half off the rest.
	china: [
		{ from: [80.0, 45.0], to: [121.0, 30.0], bend: -0.06, wave: 0.035, turns: 1.25 },
		{ from: [88.0, 49.0], to: [120.0, 40.0], bend: 0.05, wave: 0.03, turns: 1.1 }
	],
	// Gujarat to the north-east frontier, the Deccan split corner to corner.
	india: [{ from: [72.8, 21.0], to: [95.0, 27.0], bend: 0.06, wave: 0.04, turns: 1.2 }],
	// The Makran coast up to Kashmir, the Indus plain against the plateau.
	pakistan: [{ from: [61.6, 25.0], to: [76.5, 35.2], bend: -0.03, wave: 0.022, turns: 1.15 }],
	// The south-west corner to Cape York, then the south-east off the centre.
	australia: [
		{ from: [114.0, -34.0], to: [146.0, -19.0], bend: 0.05, wave: 0.035, turns: 1.2 },
		{ from: [122.0, -16.0], to: [141.0, -31.0], bend: -0.05, wave: 0.035, turns: 1.15 }
	],
	// Sumatra's north down to Papua: the archipelago split along its own length.
	indonesia: [{ from: [96.0, 4.5], to: [140.0, -4.0], bend: 0.05, wave: 0.03, turns: 1.1 }],
	// The south-west coast up to the Mocambique border, the Cape off the high veld.
	'south-africa': [{ from: [17.0, -29.5], to: [32.8, -27.5], bend: 0.05, wave: 0.035, turns: 1.1 }],
	// The Benin coast up to Lake Chad, the delta from the Sahel.
	nigeria: [{ from: [3.4, 6.4], to: [14.6, 12.5], bend: -0.04, wave: 0.03, turns: 1.1 }],
	// Gaza up the Jordan valley to the Syrian border.
	palestine: [{ from: [34.4, 31.3], to: [35.7, 33.2], bend: 0.04, wave: 0.025, turns: 1.1 }]
};
