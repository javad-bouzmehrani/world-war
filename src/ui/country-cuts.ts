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
 *
 * A line cuts every part it crosses, so an old line keeps dividing the pieces a newer
 * line made: the lists below are read in order, and each line splits whatever is still
 * whole where it passes. They are laid out to leave parts the size of one half of Iran
 * (about 800 thousand km²) — small enough that taking a continent is a campaign, large
 * enough that every part can still be tapped on a globe. A country smaller than that
 * has no line and stays in one piece.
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
	// The Jordan border down to the Empty Quarter: the peninsula cut on the diagonal.
	'saudi-arabia': [{ from: [34.9, 29.4], to: [55.5, 22.1], bend: 0.06, wave: 0.045, turns: 1.1 }],
	// Twenty-one slants, no two on the same bearing: each cuts across what the last
	// left whole, from the Baltic and the Black Sea to Kamchatka.
	russia: [
		{ from: [174.3, 37.2], to: [207.3, 77.7], bend: -0.02, wave: 0.032, turns: 2.2 },
		{ from: [16.3, 85.3], to: [41.3, 37.2], bend: -0.02, wave: 0.041, turns: 1.5 },
		{ from: [125.1, 37.2], to: [206.9, 85.3], bend: 0.04, wave: 0.04, turns: 1.6 },
		{ from: [19.9, 85.3], to: [64.9, 37.2], bend: -0.04, wave: 0.038, turns: 1.4 },
		{ from: [133.3, 37.2], to: [168.9, 85.3], bend: 0.06, wave: 0.038, turns: 1.8 },
		{ from: [38.1, 85.3], to: [67.7, 37.2], bend: -0.01, wave: 0.045, turns: 1.5 },
		{ from: [83.8, 37.2], to: [159.5, 85.3], bend: -0.03, wave: 0.043, turns: 1.4 },
		{ from: [47.4, 85.3], to: [107.9, 37.2], bend: 0.01, wave: 0.039, turns: 1.9 },
		{ from: [80.1, 37.2], to: [106.7, 85.3], bend: -0.03, wave: 0.037, turns: 1.7 },
		{ from: [76.3, 85.3], to: [103.4, 37.2], bend: -0.06, wave: 0.039, turns: 1.6 },
		{ from: [47.0, 37.2], to: [150.3, 85.3], bend: -0.05, wave: 0.047, turns: 1.8 },
		{ from: [88.8, 85.3], to: [143.4, 37.2], bend: 0.07, wave: 0.045, turns: 1.4 },
		{ from: [58.1, 37.2], to: [95.8, 85.3], bend: 0.04, wave: 0.042, turns: 1.8 },
		{ from: [113.1, 85.3], to: [141.8, 37.2], bend: 0.01, wave: 0.042, turns: 1.8 },
		{ from: [13.2, 37.2], to: [76.9, 85.3], bend: -0.07, wave: 0.046, turns: 1.8 },
		{ from: [122.5, 85.3], to: [186.7, 37.2], bend: -0.03, wave: 0.043, turns: 1.7 },
		{ from: [33.3, 37.2], to: [70.5, 85.3], bend: -0.07, wave: 0.048, turns: 2.1 },
		{ from: [144.4, 85.3], to: [166.1, 37.2], bend: 0.07, wave: 0.048, turns: 2.0 },
		{ from: [2.6, 45.7], to: [58.1, 85.3], bend: -0.08, wave: 0.045, turns: 1.7 },
		{ from: [151.9, 85.3], to: [202.2, 37.2], bend: 0.06, wave: 0.033, turns: 1.4 },
		{ from: [7.4, 37.2], to: [41.6, 85.3], bend: -0.03, wave: 0.048, turns: 1.4 }
	],
	// The Rockies, the plains, the Mississippi and the east, the mountain west off the
	// south, and one line through Alaska so the north-west is not a single tile.
	'united-states': [
		{ from: [-129.2, 76.0], to: [-102.1, 20.5], bend: -0.06, wave: 0.04, turns: 1.5 },
		{ from: [-121.5, 51.4], to: [-62.0, 24.9], bend: -0.01, wave: 0.042, turns: 1.4 },
		{ from: [-141.4, 73.6], to: [-118.9, 27.5], bend: -0.02, wave: 0.049, turns: 1.7 },
		{ from: [-120.8, 31.2], to: [-76.2, 51.0], bend: -0.04, wave: 0.032, turns: 2.0 },
		{ from: [-117.7, 51.4], to: [-83.6, 22.7], bend: -0.01, wave: 0.038, turns: 1.9 },
		{ from: [-97.9, 31.4], to: [-69.8, 48.9], bend: -0.01, wave: 0.041, turns: 1.6 }
	],
	// The Pacific coast up to the prairies, Ontario and Quebec, the Maritimes, and a
	// long line along the shield that leaves the north cut in strips.
	canada: [
		{ from: [-71.6, 37.5], to: [-43.8, 67.9], bend: 0.04, wave: 0.047, turns: 1.7 },
		{ from: [-117.6, 87.2], to: [-94.1, 37.5], bend: -0.07, wave: 0.034, turns: 2.1 },
		{ from: [-120.3, 37.5], to: [-43.8, 78.9], bend: 0.08, wave: 0.036, turns: 1.8 },
		{ from: [-104.0, 87.2], to: [-52.2, 37.5], bend: -0.03, wave: 0.046, turns: 1.9 },
		{ from: [-106.4, 37.5], to: [-74.3, 87.2], bend: -0.01, wave: 0.036, turns: 1.7 },
		{ from: [-98.5, 87.2], to: [-71.0, 37.5], bend: 0.02, wave: 0.042, turns: 1.9 },
		{ from: [-137.1, 37.5], to: [-68.3, 87.2], bend: 0.03, wave: 0.039, turns: 1.4 },
		{ from: [-75.0, 87.2], to: [-43.8, 52.3], bend: 0, wave: 0.036, turns: 1.8 },
		{ from: [-139.6, 37.5], to: [-106.7, 87.2], bend: -0.02, wave: 0.045, turns: 1.5 }
	],
	// Kashgar to the Tibetan border, then the lines down through the plateau and the
	// plains: the west, the centre, the coast, and the north off the south.
	china: [
		{ from: [92.5, 14.7], to: [129.4, 57.1], bend: -0.03, wave: 0.04, turns: 1.9 },
		{ from: [70.4, 57.1], to: [107.7, 14.7], bend: -0.05, wave: 0.05, turns: 1.5 },
		{ from: [113.2, 14.7], to: [134.3, 57.1], bend: -0.03, wave: 0.048, turns: 1.6 },
		{ from: [67.5, 51.0], to: [139.6, 14.7], bend: 0.05, wave: 0.033, turns: 2.2 },
		{ from: [104.0, 14.7], to: [140.9, 41.7], bend: 0.08, wave: 0.038, turns: 1.7 },
		{ from: [99.3, 57.1], to: [122.4, 14.7], bend: 0.06, wave: 0.045, turns: 2.1 },
		{ from: [89.3, 14.7], to: [107.6, 57.1], bend: 0, wave: 0.046, turns: 1.4 },
		{ from: [105.0, 57.1], to: [140.9, 37.5], bend: 0.05, wave: 0.047, turns: 1.8 },
		{ from: [67.5, 27.8], to: [103.6, 57.1], bend: 0.06, wave: 0.034, turns: 2.0 }
	],
	// Baja to the Yucatan, the north against the length of the country.
	mexico: [
		{ from: [-91.6, 12.7], to: [-83.8, 25.6], bend: -0.05, wave: 0.043, turns: 2.2 },
		{ from: [-109.6, 34.5], to: [-99.5, 12.7], bend: -0.07, wave: 0.034, turns: 1.5 },
		{ from: [-120.2, 30.3], to: [-111.4, 34.5], bend: -0.05, wave: 0.04, turns: 1.8 }
	],
	// The mouth of the Amazon to the Plata, the north-east off the sertao, the
	// Amazon basin cut twice more, corner to corner.
	brazil: [
		{ from: [-77.9, 4.8], to: [-30.9, -34.7], bend: -0.07, wave: 0.039, turns: 2.0 },
		{ from: [-77.0, -27.3], to: [-41.2, -4.9], bend: -0.04, wave: 0.038, turns: 1.6 },
		{ from: [-57.6, -7.2], to: [-43.5, -36.2], bend: 0, wave: 0.042, turns: 1.4 },
		{ from: [-51.0, -5.4], to: [-33.3, -25.0], bend: 0.06, wave: 0.038, turns: 1.7 },
		{ from: [-64.9, -17.7], to: [-59.3, -0.5], bend: 0.06, wave: 0.049, turns: 2.0 }
	],
	// The Andes corner down to the Atlantic: Patagonia under the Pampas.
	argentina: [
		{ from: [-67.5, -58.4], to: [-51.7, -34.2], bend: 0.05, wave: 0.035, turns: 1.9 },
		{ from: [-75.6, -18.9], to: [-60.8, -58.4], bend: 0.05, wave: 0.041, turns: 1.7 },
		{ from: [-75.6, -40.4], to: [-51.7, -23.2], bend: -0.04, wave: 0.038, turns: 1.9 }
	],
	// Gujarat to the north-east frontier, the Deccan split corner to corner, then the
	// Ganges plain off the plateau and the north-west off the centre.
	india: [
		{ from: [65.2, 32.0], to: [100.2, 10.2], bend: -0.03, wave: 0.041, turns: 1.4 },
		{ from: [75.2, 17.9], to: [98.1, 37.1], bend: -0.01, wave: 0.038, turns: 1.7 }
	],
	// The south-west corner to Cape York, the south-east off the centre, then the
	// west and the great desert cut apart on their own diagonals.
	australia: [
		{ from: [154.6, -46.9], to: [157.7, -44.8], bend: 0.02, wave: 0.034, turns: 1.5 },
		{ from: [109.1, -7.9], to: [132.8, -46.9], bend: 0.04, wave: 0.041, turns: 1.5 },
		{ from: [132.7, -46.9], to: [153.6, -7.5], bend: 0.03, wave: 0.045, turns: 1.5 },
		{ from: [109.1, -12.2], to: [157.7, -38.1], bend: -0.03, wave: 0.047, turns: 1.4 },
		{ from: [109.1, -37.7], to: [142.6, -7.5], bend: 0.01, wave: 0.047, turns: 1.8 },
		{ from: [120.6, -7.5], to: [142.2, -46.9], bend: -0.08, wave: 0.036, turns: 1.6 },
		{ from: [109.2, -46.9], to: [122.6, -7.5], bend: 0.06, wave: 0.035, turns: 1.9 }
	],
	// Sumatra's north down to Papua: the archipelago split along its own length.
	indonesia: [{ from: [90.7, -10.3], to: [117.1, 7.0], bend: 0.07, wave: 0.045, turns: 2.1 }],
	// The south-west coast up to the Mocambique border, the Cape off the high veld.
	'south-africa': [
		{ from: [18.5, -36.0], to: [30.3, -20.9], bend: -0.02, wave: 0.045, turns: 1.5 },
		{ from: [31.9, -20.9], to: [34.5, -25.6], bend: -0.08, wave: 0.046, turns: 1.7 }
	],
	// Gaza up the Jordan valley to the Syrian border.
	palestine: [{ from: [34.4, 31.3], to: [35.7, 33.2], bend: 0.04, wave: 0.025, turns: 1.1 }]
};
