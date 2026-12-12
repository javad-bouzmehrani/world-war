/**
 * The southern landmass: an invented piece of ground in the north Indian Ocean,
 * hung off Iran's Makran coast and the coast below the Strait of Hormuz, the way
 * First Strike had unnamed land with room-sized countries on it. Nobody can pick
 * it as a country — it is ground cut into three parts of about 740,000 km² each,
 * a little under half of Iran, and those parts are the unit of play.
 *
 * The outline keeps clear of real land: south of Pakistan's coast, west of
 * Saurashtra and Kerala, east of Oman.
 */
import type { ProvinceShape } from './province-data';

/** The whole landmass as one flat [lon, lat, ...] ring, for drawing the base. */
export const SOUTH_SEA_RINGS: readonly (readonly number[])[] = [
	[
		60.3, 25.15, 61.4, 25.05, 62.6, 24.2, 64.0, 23.7, 65.6, 23.2, 67.0, 22.8, 68.2, 22.1, 69.3, 21.1,
		70.3, 20.4, 71.2, 19.4, 71.6, 17.4, 72.4, 16.0, 72.9, 12.6, 73.2, 10.6, 72.0, 8.2, 69.5, 7.0,
		66.5, 6.9, 63.5, 8.0, 61.2, 9.8, 59.8, 10.8, 59.55, 11.8, 59.25, 12.6, 59.5, 17.4, 60.0, 22.4
	]
];

export const SOUTH_SEA_PROVINCES: readonly ProvinceShape[] = [
	{
		name: 'استان شمالی',
		rings: [
			[
				60.3, 25.15, 61.4, 25.05, 62.6, 24.2, 64.0, 23.7, 65.6, 23.2, 67.0, 22.8, 68.2, 22.1, 69.3,
				21.1, 70.3, 20.4, 71.2, 19.4, 71.6, 17.4, 59.5, 17.4, 60.0, 22.4
			]
		]
	},
	{
		name: 'استان میانی',
		rings: [[59.5, 17.4, 71.6, 17.4, 72.4, 16.0, 72.9, 12.6, 59.25, 12.6]]
	},
	{
		name: 'استان جنوبی',
		rings: [
			[
				59.25, 12.6, 72.9, 12.6, 73.2, 10.6, 72.0, 8.2, 69.5, 7.0, 66.5, 6.9, 63.5, 8.0, 61.2, 9.8,
				59.8, 10.8, 59.55, 11.8
			]
		]
	}
];
