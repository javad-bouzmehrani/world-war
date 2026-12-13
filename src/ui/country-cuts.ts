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
	// Kola to the south Urals, the Kara Sea up to the Amur, then the far east: three
	// long cuts, then the bands that shrink what they leave behind, coast to tundra.
	russia: [
		{ from: [30.5, 69.4], to: [60.0, 51.2], bend: 0.06, wave: 0.035, turns: 1.4 },
		{ from: [64.0, 72.5], to: [110.0, 50.2], bend: -0.07, wave: 0.04, turns: 1.25 },
		{ from: [116.0, 73.8], to: [152.0, 59.2], bend: 0.06, wave: 0.04, turns: 1.2 },
		{ from: [30.0, 66.0], to: [40.0, 50.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [44.0, 67.0], to: [56.0, 50.0], bend: -0.05, wave: 0.03, turns: 1.15 },
		{ from: [66.0, 70.0], to: [80.0, 51.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [78.0, 72.0], to: [92.0, 50.0], bend: -0.04, wave: 0.03, turns: 1.1 },
		{ from: [90.0, 73.0], to: [104.0, 50.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [102.0, 73.0], to: [116.0, 50.0], bend: -0.05, wave: 0.03, turns: 1.1 },
		{ from: [124.0, 73.0], to: [136.0, 48.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [138.0, 72.0], to: [150.0, 50.0], bend: -0.04, wave: 0.03, turns: 1.1 },
		{ from: [150.0, 70.0], to: [162.0, 52.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [162.0, 70.0], to: [172.0, 60.0], bend: -0.04, wave: 0.03, turns: 1.1 },
		{ from: [36.0, 62.0], to: [52.0, 52.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [56.0, 68.0], to: [68.0, 50.0], bend: -0.04, wave: 0.03, turns: 1.15 },
		{ from: [74.0, 70.0], to: [84.0, 50.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [114.0, 70.0], to: [124.0, 50.0], bend: -0.05, wave: 0.03, turns: 1.1 }
	],
	// The Rockies, the plains, the Mississippi and the east, the mountain west off the
	// south, and one line through Alaska so the north-west is not a single tile.
	'united-states': [
		{ from: [-116.0, 48.5], to: [-108.0, 31.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [-104.0, 49.0], to: [-99.0, 26.0], bend: -0.05, wave: 0.03, turns: 1.15 },
		{ from: [-91.0, 47.0], to: [-87.0, 30.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [-120.0, 41.0], to: [-76.0, 34.0], bend: 0.06, wave: 0.035, turns: 1.2 },
		{ from: [-86.0, 45.0], to: [-80.0, 30.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [-166.0, 70.0], to: [-140.0, 56.0], bend: -0.05, wave: 0.03, turns: 1.1 }
	],
	// The Pacific coast up to the prairies, Ontario and Quebec, the Maritimes, and a
	// long line along the shield that leaves the north cut in strips.
	canada: [
		{ from: [-128.0, 60.0], to: [-120.0, 49.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [-114.0, 61.0], to: [-104.0, 49.0], bend: -0.05, wave: 0.03, turns: 1.15 },
		{ from: [-104.0, 62.0], to: [-88.0, 50.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [-90.0, 63.0], to: [-78.0, 47.0], bend: -0.04, wave: 0.03, turns: 1.1 },
		{ from: [-76.0, 60.0], to: [-64.0, 45.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [-122.0, 54.0], to: [-68.0, 50.0], bend: 0.06, wave: 0.035, turns: 1.2 },
		{ from: [-118.0, 55.0], to: [-108.0, 50.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [-96.0, 61.0], to: [-88.0, 50.0], bend: -0.04, wave: 0.03, turns: 1.1 },
		{ from: [-84.0, 58.0], to: [-76.0, 47.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [-72.0, 62.0], to: [-64.0, 50.0], bend: 0.04, wave: 0.03, turns: 1.1 }
	],
	// Baja to the Yucatan, the north against the length of the country.
	mexico: [{ from: [-110.0, 31.0], to: [-96.0, 17.0], bend: 0.05, wave: 0.03, turns: 1.15 }],
	// The mouth of the Amazon to the Plata, the north-east off the sertao, the
	// Amazon basin cut twice more, corner to corner.
	brazil: [
		{ from: [-52.0, -2.0], to: [-40.0, -18.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [-48.0, -6.0], to: [-56.0, -30.0], bend: -0.04, wave: 0.03, turns: 1.1 },
		{ from: [-66.0, 2.0], to: [-56.0, -14.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [-62.0, -6.0], to: [-46.0, -18.0], bend: -0.05, wave: 0.03, turns: 1.1 },
		{ from: [-44.0, 0.0], to: [-36.0, -14.0], bend: -0.04, wave: 0.03, turns: 1.1 },
		{ from: [-46.0, -2.0], to: [-38.0, -16.0], bend: 0.04, wave: 0.03, turns: 1.1 }
	],
	// The Andes corner down to the Atlantic: Patagonia under the Pampas.
	argentina: [
		{ from: [-68.0, -22.0], to: [-58.0, -38.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [-72.0, -42.0], to: [-64.0, -50.0], bend: -0.05, wave: 0.03, turns: 1.1 },
		{ from: [-70.0, -32.0], to: [-60.0, -44.0], bend: 0.05, wave: 0.03, turns: 1.1 }
	],
	// Kashgar to the Tibetan border, then the lines down through the plateau and the
	// plains: the west, the centre, the coast, and the north off the south.
	china: [
		{ from: [74.0, 40.0], to: [88.0, 30.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [88.0, 48.0], to: [96.0, 28.0], bend: -0.05, wave: 0.03, turns: 1.15 },
		{ from: [100.0, 50.0], to: [104.0, 24.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [112.0, 50.0], to: [112.0, 22.0], bend: -0.04, wave: 0.03, turns: 1.1 },
		{ from: [122.0, 50.0], to: [118.0, 25.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [96.0, 45.0], to: [122.0, 42.0], bend: 0.05, wave: 0.03, turns: 1.2 },
		{ from: [80.0, 44.0], to: [84.0, 30.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [104.0, 46.0], to: [108.0, 30.0], bend: -0.04, wave: 0.03, turns: 1.1 },
		{ from: [92.0, 46.0], to: [96.0, 30.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [82.0, 44.0], to: [90.0, 32.0], bend: -0.04, wave: 0.03, turns: 1.1 }
	],
	// Gujarat to the north-east frontier, the Deccan split corner to corner, then the
	// Ganges plain off the plateau and the north-west off the centre.
	india: [
		{ from: [72.0, 24.0], to: [80.0, 10.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [80.0, 28.0], to: [88.0, 18.0], bend: -0.05, wave: 0.03, turns: 1.1 },
		{ from: [88.0, 26.0], to: [92.0, 20.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [76.0, 28.0], to: [84.0, 22.0], bend: 0.04, wave: 0.03, turns: 1.1 }
	],
	// The south-west corner to Cape York, the south-east off the centre, then the
	// west and the great desert cut apart on their own diagonals.
	australia: [
		{ from: [114.0, -22.0], to: [130.0, -32.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [122.0, -18.0], to: [140.0, -28.0], bend: -0.05, wave: 0.03, turns: 1.1 },
		{ from: [130.0, -12.0], to: [146.0, -24.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [138.0, -18.0], to: [150.0, -34.0], bend: -0.05, wave: 0.03, turns: 1.1 },
		{ from: [116.0, -20.0], to: [126.0, -33.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [128.0, -24.0], to: [138.0, -34.0], bend: -0.05, wave: 0.03, turns: 1.1 }
	],
	// Sumatra's north down to Papua: the archipelago split along its own length.
	indonesia: [{ from: [104.0, 6.0], to: [120.0, -10.0], bend: 0.05, wave: 0.03, turns: 1.1 }],
	// The south-west coast up to the Mocambique border, the Cape off the high veld.
	'south-africa': [{ from: [17.0, -29.5], to: [32.8, -27.5], bend: 0.05, wave: 0.035, turns: 1.1 }],
	// Gaza up the Jordan valley to the Syrian border.
	palestine: [{ from: [34.4, 31.3], to: [35.7, 33.2], bend: 0.04, wave: 0.025, turns: 1.1 }]
};
