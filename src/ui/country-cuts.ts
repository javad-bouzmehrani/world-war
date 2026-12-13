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
	// Iran split into two natural bands: tourism belt and main plateau, diagonal cut
	iran: [
		{ from: [48.6, 30.2], to: [61.2, 36.6], bend: 0.08, wave: 0.05, turns: 1.15 },
		{ from: [50.0, 35.0], to: [65.0, 25.0], bend: 0.07, wave: 0.04, turns: 1.2 }
	],
	// Saudi Arabia: three natural divisions across the country
	'saudi-arabia': [
		{ from: [34.9, 29.4], to: [55.5, 22.1], bend: 0.06, wave: 0.045, turns: 1.1 },
		{ from: [30.0, 25.7], to: [42.1, 19.8], bend: 0.07, wave: 0.045, turns: 1.35 }
	],
	// Indonesia: two main bands from Sumatra through Java to Papua
	'indonesia': [
		{ from: [104.0, 6.0], to: [118.0, -8.0], bend: 0.05, wave: 0.03, turns: 1.2 },
		{ from: [114.0, -12.0], to: [122.0, -14.0], bend: 0.08, wave: 0.055, turns: 1.2 }
	],
	// South Africa: two parts divided by the interior plateau
	'south-africa': [{ from: [17.0, -29.5], to: [32.8, -27.5], bend: 0.05, wave: 0.035, turns: 1.1 }],
	// Algeria: three natural bands running north to south
	'algeria': [
		{ from: [3.1, 24.9], to: [11.3, 21.3], bend: 0.05, wave: 0.03, turns: 1.2 },
		{ from: [4.0, 9.1], to: [12.6, 4.9], bend: 0.05, wave: 0.035, turns: 1.15 }
	],
	// Brazil: three coastal basins separated by the interior highlands
	brazil: [
		{ from: [-52.0, -2.0], to: [-40.0, -18.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [-66.0, 2.0], to: [-56.0, -14.0], bend: 0.04, wave: 0.03, turns: 1.1 }
	],
	// Mexico: three horizontal bands
	mexico: [
		{ from: [-110.0, 31.0], to: [-96.2, 23.4], bend: 0.055, wave: 0.045, turns: 1.2 },
		{ from: [-100.0, 19.3], to: [-92.4, 17.3], bend: 0.05, wave: 0.04, turns: 1.25 }
	],
	// Myanmar: three natural divisions
	'myanmar': [
		{ from: [96.2, 28.4], to: [104.0, 23.7], bend: 0.065, wave: 0.055, turns: 1.25 },
		{ from: [98.8, 20.6], to: [104.8, 16.9], bend: 0.07, wave: 0.05, turns: 1.3 },
		{ from: [76.4, 18.4], to: [83.3, 14.7], bend: 0.055, wave: 0.045, turns: 1.2 }
	],
	// Argentina: three bands from Andes to Atlantic
	'argentina': [
		{ from: [-73.0, -31.5], to: [-67.8, -38.5], bend: 0.055, wave: 0.04, turns: 1.25 },
		{ from: [-72.1, -44.5], to: [-67.9, -49.5], bend: 0.065, wave: 0.045, turns: 1.3 },
		{ from: [-70.5, -21.8], to: [-64.8, -26.7], bend: 0.05, wave: 0.04, turns: 1.25 }
	],
	// Nigeria: three natural divisions
	'nigeria': [
		{ from: [8.5, 9.9], to: [15.2, 8.9], bend: 0.065, wave: 0.05, turns: 1.2 },
		{ from: [9.8, 6.1], to: [14.1, 5.1], bend: 0.07, wave: 0.055, turns: 1.25 }
	],
	// Libya: four divisions across the small desert country
	'libya': [
		{ from: [11.3, 28.9], to: [18.7, 27.3], bend: 0.06, wave: 0.045, turns: 1.2 },
		{ from: [12.9, 21.1], to: [19.7, 20.3], bend: 0.055, wave: 0.04, turns: 1.25 },
		{ from: [13.1, 13.3], to: [21.2, 12.1], bend: 0.065, wave: 0.05, turns: 1.2 }
	],
	// Mali: four parts across the central Sahel
	'mali': [
		{ from: [-3.4, 17.9], to: [7.9, 16.1], bend: 0.055, wave: 0.04, turns: 1.2 },
		{ from: [-0.5, 11.3], to: [9.1, 10.1], bend: 0.06, wave: 0.045, turns: 1.25 },
		{ from: [1.3, 5.5], to: [12.5, 4.1], bend: 0.065, wave: 0.05, turns: 1.2 },
		{ from: [-8.9, -13.9], to: [4.7, -15.5], bend: 0.055, wave: 0.04, turns: 1.25 }
	],
	// Afghanistan: four natural regions across the mountainous country
	'afghanistan': [
		{ from: [69.4, 35.8], to: [76.8, 32.9], bend: 0.06, wave: 0.045, turns: 1.2 },
		{ from: [66.1, 28.3], to: [73.5, 26.1], bend: 0.065, wave: 0.05, turns: 1.25 },
		{ from: [62.9, 23.5], to: [72.8, 21.6], bend: 0.06, wave: 0.045, turns: 1.2 },
		{ from: [60.8, -11.3], to: [70.2, -13.7], bend: 0.055, wave: 0.04, turns: 1.25 }
	],
	// Chad: five parts across Central Africa
	'chad': [
		{ from: [24.1, 18.1], to: [32.5, 17.3], bend: 0.06, wave: 0.045, turns: 1.2 },
		{ from: [22.1, 14.3], to: [30.4, 13.1], bend: 0.065, wave: 0.05, turns: 1.25 },
		{ from: [21.5, 10.5], to: [29.4, 9.3], bend: 0.055, wave: 0.045, turns: 1.2 },
		{ from: [21.2, 4.8], to: [28.5, -2.0], bend: 0.055, wave: 0.04, turns: 1.25 }
	],
	// Namibia: four parts from coast to desert
	'namibia': [
		{ from: [16.0, -22.0], to: [18.5, -23.9], bend: 0.05, wave: 0.04, turns: 1.25 },
		{ from: [17.0, -16.0], to: [19.5, -17.2], bend: 0.055, wave: 0.045, turns: 1.2 },
		{ from: [17.5, -10.0], to: [20.0, -11.4], bend: 0.06, wave: 0.05, turns: 1.25 }
	],
	// United States: simplified western division plus existing Alaska cut
	'united-states': [
		{ from: [-116.0, 48.5], to: [-108.0, 31.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [-104.0, 49.0], to: [-99.0, 26.0], bend: -0.05, wave: 0.03, turns: 1.15 },
		{ from: [-91.0, 47.0], to: [-87.0, 30.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [-120.0, 41.0], to: [-76.0, 34.0], bend: 0.06, wave: 0.035, turns: 1.2 }
	],
	// Russia and China maintain their existing complex cuts for large shapes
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
	china: [
		{ from: [74.0, 40.0], to: [88.0, 30.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [88.0, 48.0], to: [96.0, 28.0], bend: -0.05, wave: 0.03, turns: 1.15 },
		{ from: [100.0, 50.0], to: [104.0, 24.0], bend: 0.04, wave: 0.03, turns: 1.1 },
		{ from: [112.0, 50.0], to: [112.0, 22.0], bend: -0.04, wave: 0.03, turns: 1.1 },
		{ from: [96.0, 45.0], to: [122.0, 42.0], bend: 0.05, wave: 0.03, turns: 1.2 },
		{ from: [80.0, 44.0], to: [84.0, 30.0], bend: 0.04, wave: 0.03, turns: 1.1 }
	],
	// India: existing Deccan and Ganges cuts maintain natural boundaries
	india: [
		{ from: [72.0, 24.0], to: [80.0, 10.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [76.0, 28.0], to: [84.0, 22.0], bend: 0.04, wave: 0.03, turns: 1.1 }
	],
	// Australia: existing three cuts
	australia: [
		{ from: [114.0, -22.0], to: [130.0, -32.0], bend: 0.05, wave: 0.03, turns: 1.1 },
		{ from: [122.0, -18.0], to: [140.0, -28.0], bend: -0.05, wave: 0.03, turns: 1.1 },
		{ from: [138.0, -18.0], to: [150.0, -34.0], bend: -0.05, wave: 0.03, turns: 1.1 }
	],
	// Palestine: single small territory
	palestine: [{ from: [34.4, 31.3], to: [35.7, 33.2], bend: 0.04, wave: 0.025, turns: 1.1 }]
};