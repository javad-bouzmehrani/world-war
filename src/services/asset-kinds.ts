/**
 * The thirteen kinds of strategic site a country owns, and how each is named.
 * This module is a leaf on purpose: the war, infrastructure and industry
 * services all need these names without importing one another.
 */
export type AssetKind =
	| 'refinery'
	| 'power-plant'
	| 'port'
	| 'airport'
	| 'barracks'
	| 'capital'
	| 'water'
	| 'telecom'
	| 'hospital'
	| 'university'
	| 'factory'
	| 'dam'
	| 'rail'
	/** Not a map site: a hidden missile silo, only named on a strike report. */
	| 'silo';

export const ASSET_KINDS: AssetKind[] = [
	'refinery',
	'power-plant',
	'port',
	'airport',
	'barracks',
	'capital',
	'water',
	'telecom',
	'hospital',
	'university',
	'factory',
	'dam',
	'rail',
	'silo',
];

/** How a site is named on the war map. */
export const ASSET_LABELS: Record<AssetKind, string> = {
	refinery: 'پالایشگاه',
	'power-plant': 'نیروگاه',
	port: 'بندر',
	airport: 'فرودگاه',
	barracks: 'پادگان',
	capital: 'مرکز حکومت',
	water: 'تصفیه‌خانه آب',
	telecom: 'مرکز مخابرات',
	hospital: 'بیمارستان',
	university: 'دانشگاه',
	factory: 'کارخانه',
	dam: 'سد',
	rail: 'ایستگاه راه‌آهن',
	silo: 'انبار موشکی',
};
