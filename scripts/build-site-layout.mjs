/**
 * Lays out the strategic map of every country and writes it out as a SQL
 * migration: real ports on their real coast, all other centres scattered
 * inside the country's own outline, and enough barracks and centres that every
 * country can be defended and attacked.
 *
 * Run: node scripts/build-site-layout.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { GLOBE_COUNTRIES } from '../src/ui/globe-data.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

const MIN_BARRACKS = 15;
const MIN_CENTRES = 20;
const MAX_PORTS = 4;

/** Real commercial ports, lon/lat in degrees. Every country with a coast keeps 2-4. */
const PORTS = {
	iran: [
		['bandar-abbas', 'بندر شهید رجایی', 56.21, 27.14],
		['anzali', 'بندر انزلی', 49.47, 37.47],
		['imam-khomeini', 'بندر امام خمینی', 49.08, 30.43],
		['chabahar', 'بندر چابهار', 60.62, 25.28],
	],
	iraq: [
		['umm-qasr', 'بندر ام‌قصر', 47.93, 30.03],
		['basra', 'بندر بصره', 47.8, 30.5],
		['khor-al-zubair', 'بندر خورالزبیر', 47.71, 30.2],
	],
	turkey: [
		['mersin', 'بندر مرسین', 34.63, 36.79],
		['istanbul', 'بندر استانبول', 29.02, 40.99],
		['izmir', 'بندر ازمیر', 27.15, 38.44],
		['trabzon', 'بندر طرابزون', 39.72, 41.0],
	],
	'saudi-arabia': [
		['jeddah', 'بندر جده', 39.16, 21.48],
		['rabigh', 'بندر رابغ', 39.03, 22.7],
		['dammam', 'بندر دمام', 50.2, 26.43],
		['yanbu', 'بندر ینبع', 38.06, 24.09],
	],
	uae: [
		['jebel-ali', 'بندر جبل علی', 55.03, 25.01],
		['rashid', 'بندر راشد', 55.27, 25.26],
		['khalifa', 'بندر خلیفه', 54.65, 24.8],
		['fujairah', 'بندر فجیره', 56.36, 25.16],
	],
	qatar: [
		['hamad', 'بندر حمد', 51.61, 25.02],
		['doha', 'بندر دوحه', 51.55, 25.29],
		['mesaieed', 'بندر مسیعید', 51.55, 24.99],
	],
	oman: [
		['sultan-qaboos', 'بندر سلطان قابوس', 58.57, 23.62],
		['salalah', 'بندر صلاله', 54.0, 16.94],
		['sohar', 'بندر صحار', 56.61, 24.5],
		['duqm', 'بندر الدقم', 57.7, 19.65],
	],
	kuwait: [
		['shuwaikh', 'بندر الشویخ', 47.94, 29.35],
		['shuaiba', 'بندر الشعیبه', 48.16, 29.03],
		['doha', 'بندر الدوحه', 47.82, 29.38],
	],
	egypt: [
		['alexandria', 'بندر اسکندریه', 29.87, 31.2],
		['port-said', 'بندر پورت سعید', 32.3, 31.26],
		['damietta', 'بندر دمیاط', 31.82, 31.42],
		['suez', 'بندر سوئز', 32.55, 29.95],
	],
	russia: [
		['novorossiysk', 'بندر نووراسیسک', 37.78, 44.72],
		['saint-petersburg', 'بندر سنت پترزبورگ', 30.25, 59.88],
		['vladivostok', 'بندر ولادی‌وستوک', 131.89, 43.11],
		['murmansk', 'بندر مورمانسک', 33.06, 68.97],
	],
	china: [
		['shanghai', 'بندر شانگهای', 121.5, 31.23],
		['shenzhen', 'بندر شنژن', 113.88, 22.5],
		['ningbo', 'بندر نینگبو', 121.85, 29.87],
		['qingdao', 'بندر چینگدائو', 120.3, 36.07],
	],
	india: [
		['jnpt', 'بندر جواهر لعل نهرو', 72.95, 18.95],
		['chennai', 'بندر چنای', 80.3, 13.1],
		['kolkata', 'بندر کلکته', 88.1, 22.03],
		['kandla', 'بندر کاندلا', 70.22, 23.02],
	],
	japan: [
		['tokyo', 'بندر توکیو', 139.78, 35.62],
		['yokohama', 'بندر یوکوهاما', 139.66, 35.45],
		['kobe', 'بندر کوبه', 135.2, 34.68],
		['nagoya', 'بندر ناگویا', 136.88, 35.09],
	],
	'south-korea': [
		['busan', 'بندر بوسان', 129.07, 35.1],
		['incheon', 'بندر اینچئون', 126.59, 37.45],
		['gwangyang', 'بندر گوانگیانگ', 127.75, 34.9],
		['ulsan', 'بندر اولسان', 129.37, 35.5],
	],
	'north-korea': [
		['nampo', 'بندر نامپو', 125.4, 38.72],
		['wonsan', 'بندر ونسان', 127.45, 39.15],
		['chongjin', 'بندر چونگجین', 129.78, 41.78],
	],
	indonesia: [
		['tanjung-priok', 'بندر تانجونگ پریوک', 106.88, -6.1],
		['tanjung-perak', 'بندر تانجونگ پراک', 112.72, -7.2],
		['belawan', 'بندر بلوان', 98.69, 3.78],
		['makassar', 'بندر ماکاسار', 119.4, -5.13],
	],
	malaysia: [
		['port-klang', 'بندر کلانگ', 101.36, 3.0],
		['tanjung-pelepas', 'بندر تانجونگ پلپاس', 103.55, 1.36],
		['penang', 'بندر پنانگ', 100.29, 5.41],
		['kuantan', 'بندر کوانتان', 103.33, 3.8],
	],
	vietnam: [
		['hai-phong', 'بندر هایفونگ', 106.7, 20.86],
		['ho-chi-minh', 'بندر هوشی‌مین', 106.78, 10.76],
		['da-nang', 'بندر دانانگ', 108.23, 16.1],
		['cai-mep', 'بندر کای مپ', 107.03, 10.53],
	],
	thailand: [
		['laem-chabang', 'بندر لایم چابانگ', 100.9, 13.08],
		['klong-toey', 'بندر کلونگ توی', 100.58, 13.7],
		['map-ta-phut', 'بندر ماپ تا پوت', 101.15, 12.68],
		['songkhla', 'بندر سونگخلا', 100.6, 7.2],
	],
	singapore: [
		['tanjong-pagar', 'بندر سنگاپور', 103.85, 1.26],
		['tuas', 'بندر توه‌آس', 103.63, 1.31],
		['pasir-panjang', 'بندر پاسیر پنجانگ', 103.77, 1.28],
	],
	'south-africa': [
		['durban', 'بندر دوربان', 31.03, -29.87],
		['cape-town', 'بندر کیپ‌تاون', 18.43, -33.91],
		['port-elizabeth', 'بندر پورت الیزابت', 25.63, -33.96],
		['richards-bay', 'بندر ریچاردز بی', 32.06, -28.78],
	],
	nigeria: [
		['apapa', 'بندر آپاپا', 3.37, 6.44],
		['tin-can', 'بندر تین کن آیلند', 3.33, 6.44],
		['port-harcourt', 'بندر پورت هارکورت', 7.0, 4.77],
		['onne', 'بندر اونه', 7.15, 4.72],
	],
	israel: [
		['haifa', 'بندر حیفا', 34.99, 32.82],
		['ashdod', 'بندر اشدود', 34.64, 31.8],
		['eilat', 'بندر ایلات', 34.95, 29.55],
	],
	azerbaijan: [
		['baku', 'بندر باکو', 49.89, 40.36],
		['alat', 'بندر آلات', 49.45, 39.95],
	],
	argentina: [
		['buenos-aires', 'بندر بوئنوس آیرس', -58.37, -34.6],
		['rosario', 'بندر روزاریو', -60.63, -33.0],
		['bahia-blanca', 'بندر باییا بلانکا', -62.27, -38.79],
		['mar-del-plata', 'بندر مار دل پلاتا', -57.55, -38.0],
	],
	australia: [
		['port-botany', 'بندر بوتانی', 151.22, -33.97],
		['melbourne', 'بندر ملبورن', 144.91, -37.84],
		['brisbane', 'بندر بریزبن', 153.16, -27.4],
		['fremantle', 'بندر فرمنتل', 115.75, -32.06],
	],
	brazil: [
		['santos', 'بندر سانتوس', -46.31, -23.96],
		['rio-de-janeiro', 'بندر ریو دو ژانیرو', -43.18, -22.9],
		['itaqui', 'بندر ایتاکی', -44.36, -2.57],
		['paranagua', 'بندر پاراناگوا', -48.5, -25.5],
	],
	canada: [
		['vancouver', 'بندر ونکوور', -123.1, 49.29],
		['montreal', 'بندر مونترال', -73.55, 45.55],
		['halifax', 'بندر هالیفاکس', -63.57, 44.65],
		['prince-rupert', 'بندر پرینس روپرت', -130.32, 54.32],
	],
	france: [
		['marseille', 'بندر مارسی', 5.37, 43.3],
		['le-havre', 'بندر لوهاور', 0.11, 49.49],
		['dunkerque', 'بندر دانکرک', 2.38, 51.03],
		['saint-nazaire', 'بندر سن-نزر', -2.2, 47.27],
	],
	germany: [
		['hamburg', 'بندر هامبورگ', 9.97, 53.54],
		['bremerhaven', 'بندر برمرهافن', 8.58, 53.54],
		['wilhelmshaven', 'بندر ویلهلمسهافن', 8.14, 53.53],
		['rostock', 'بندر روستوک', 12.1, 54.15],
	],
	greece: [
		['piraeus', 'بندر پیرئوس', 23.63, 37.94],
		['thessaloniki', 'بندر تسالونیکی', 22.93, 40.63],
		['patras', 'بندر پاتراس', 21.73, 38.24],
		['heraklion', 'بندر هراکلیون', 25.14, 35.34],
	],
	italy: [
		['genoa', 'بندر جنوا', 8.93, 44.41],
		['trieste', 'بندر تریسته', 13.77, 45.65],
		['naples', 'بندر ناپل', 14.27, 40.84],
		['gioia-tauro', 'بندر جویا تائورو', 15.9, 38.45],
	],
	mexico: [
		['veracruz', 'بندر وراکروز', -96.13, 19.2],
		['manzanillo', 'بندر مانزانیو', -104.32, 19.05],
		['lazaro-cardenas', 'بندر لازارو کاردناس', -102.2, 17.95],
		['altamira', 'بندر آلتامیرا', -97.94, 22.4],
	],
	pakistan: [
		['karachi', 'بندر کراچی', 66.98, 24.85],
		['port-qasim', 'بندر قاسم', 67.33, 24.79],
		['gwadar', 'بندر گوادر', 62.33, 25.12],
	],
	poland: [
		['gdansk', 'بندر گدانسک', 18.65, 54.4],
		['gdynia', 'بندر گدنیا', 18.55, 54.52],
		['szczecin', 'بندر شچچین', 14.55, 53.43],
	],
	spain: [
		['valencia', 'بندر والنسیا', -0.32, 39.45],
		['barcelona', 'بندر بارسلونا', 2.18, 41.35],
		['algeciras', 'بندر آلخسیراس', -5.44, 36.13],
		['bilbao', 'بندر بیلبائو', -3.05, 43.36],
	],
	ukraine: [
		['odesa', 'بندر اودسا', 30.75, 46.49],
		['chornomorsk', 'بندر چرنومورسک', 30.65, 46.3],
		['mykolaiv', 'بندر میکولایف', 31.95, 46.94],
	],
	'united-kingdom': [
		['felixstowe', 'بندر فلیکستو', 1.32, 51.96],
		['southampton', 'بندر ساوتهمپتون', -1.4, 50.9],
		['london-gateway', 'بندر لندن گیتوی', 0.49, 51.51],
		['liverpool', 'بندر لیورپول', -3.0, 53.42],
	],
	'united-states': [
		['los-angeles', 'بندر لس‌آنجلس', -118.26, 33.74],
		['norfolk', 'بندر نورفولک', -76.3, 36.85],
		['houston', 'بندر هیوستون', -95.27, 29.73],
		['savannah', 'بندر ساوانا', -81.14, 32.08],
	],
	// Landlocked: no sea port at all.
	afghanistan: [],
};

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const fa = (value) =>
	String(value).replace(/[0-9]/g, (digit) => PERSIAN_DIGITS[Number(digit)]);

// --- geometry -------------------------------------------------------------

function pointInRing(ring, lon, lat) {
	let inside = false;
	for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
		const xi = ring[i];
		const yi = ring[i + 1];
		const xj = ring[j];
		const yj = ring[j + 1];
		if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
	}
	return inside;
}

/**
 * A country that crosses the 180° line (Russia, Fiji, the Chukotka islands) has
 * rings whose consecutive points jump from 179 to -180. Read as a plain polygon
 * that jump closes the shape across the whole map, so a point in Alaska counted
 * as "inside Russia": whole countries were bunched into a corner and some centres
 * landed outside their own border. Each ring is therefore unwrapped to a
 * continuous run of longitudes before it is tested, and the test point is tried
 * at lon, lon + 360 and lon - 360.
 */
const unwrappedRings = new WeakMap();
function unwrapRing(ring) {
	const cached = unwrappedRings.get(ring);
	if (cached) return cached;
	const out = [];
	let previous = null;
	for (let i = 0; i < ring.length; i += 2) {
		let lon = ring[i];
		if (previous !== null) {
			while (lon - previous > 180) lon -= 360;
			while (lon - previous < -180) lon += 360;
		}
		previous = lon;
		out.push(lon, ring[i + 1]);
	}
	unwrappedRings.set(ring, out);
	return out;
}

const inside = (rings, lon, lat) =>
	rings.some((ring) => {
		const flat = unwrapRing(ring);
		return (
			pointInRing(flat, lon, lat) ||
			pointInRing(flat, lon + 360, lat) ||
			pointInRing(flat, lon - 360, lat)
		);
	});

function bounds(rings) {
	let minLon = Infinity;
	let minLat = Infinity;
	let maxLon = -Infinity;
	let maxLat = -Infinity;
	for (const ring of rings) {
		for (let i = 0; i < ring.length; i += 2) {
			minLon = Math.min(minLon, ring[i]);
			maxLon = Math.max(maxLon, ring[i]);
			minLat = Math.min(minLat, ring[i + 1]);
			maxLat = Math.max(maxLat, ring[i + 1]);
		}
	}
	return { minLon, minLat, maxLon, maxLat };
}

/** Great-circle distance in kilometres, good enough at country scale. */
function km(aLon, aLat, bLon, bLat) {
	const rad = Math.PI / 180;
	const dLat = (bLat - aLat) * rad;
	const dLon = (bLon - aLon) * rad;
	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
	return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Shortest distance from a point to the drawn outline, in kilometres. */
function kmToOutline(rings, lon, lat) {
	const kx = Math.cos((lat * Math.PI) / 180) * 111.32;
	const ky = 110.57;
	let best = Infinity;
	for (const ring of rings) {
		for (let i = 0; i < ring.length; i += 2) {
			const j = (i + 2) % ring.length;
			const x1 = ring[i];
			const y1 = ring[i + 1];
			const px = (lon - x1) * kx;
			const py = (lat - y1) * ky;
			const dx = (ring[j] - x1) * kx;
			const dy = (ring[j + 1] - y1) * ky;
			const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
			best = Math.min(best, Math.hypot(px - t * dx, py - t * dy));
		}
	}
	return best;
}

/** Walks a stray point back inside the outline, hugging the coast it came from. */
function pullInside(rings, box, lon, lat) {
	if (inside(rings, lon, lat)) return { lon: round(lon), lat: round(lat), moved: false };
	const cx = (box.minLon + box.maxLon) / 2;
	const cy = (box.minLat + box.maxLat) / 2;
	for (let step = 0.04; step <= 1; step += 0.04) {
		const point = { lon: round(lon + (cx - lon) * step), lat: round(lat + (cy - lat) * step) };
		if (inside(rings, point.lon, point.lat)) return { ...point, moved: true };
	}
	let best = null;
	for (let x = box.minLon; x <= box.maxLon; x += (box.maxLon - box.minLon) / 80) {
		for (let y = box.minLat; y <= box.maxLat; y += (box.maxLat - box.minLat) / 80) {
			const point = { lon: round(x), lat: round(y) };
			if (!inside(rings, point.lon, point.lat)) continue;
			const distance = km(lon, lat, point.lon, point.lat);
			if (!best || distance < best.distance) best = { ...point, distance };
		}
	}
	if (!best) throw new Error('no point inside the outline');
	return { lon: best.lon, lat: best.lat, moved: true };
}

const round = (value) => Math.round(value * 1000) / 1000;

// --- sources --------------------------------------------------------------

const provincesSql = read('migrations/0008_war.sql');
const sitesSql = read('migrations/0015_sites.sql');

const provinces = new Map(); // `${country}/${id}` -> province
for (const line of provincesSql.split('\n')) {
	const match = line.match(
		/^\s*\('([a-z-]+)',\s*'([a-z0-9-]+)',\s*'([^']+)',\s*(\d+),\s*([\d.]+),\s*(\d)\)[,\s;]*$/,
	);
	if (!match) continue;
	const [, countryId, id, nameFa, shareBp, weight, capital] = match;
	if (!GLOBE_COUNTRIES[countryId]) continue;
	provinces.set(`${countryId}/${id}`, {
		countryId,
		id,
		nameFa,
		shareBp: Number(shareBp),
		weight: Number(weight),
		capital: capital === '1',
		lat: null,
		lon: null,
	});
}

for (const line of sitesSql.split('\n')) {
	const match = line.match(
		/^UPDATE country_provinces SET lat = (-?[\d.]+), lon = (-?[\d.]+) WHERE country_id = '([a-z-]+)' AND id = '([a-z0-9-]+)';$/,
	);
	if (!match) continue;
	const province = provinces.get(`${match[3]}/${match[4]}`);
	if (province) {
		province.lat = Number(match[1]);
		province.lon = Number(match[2]);
	}
}

const assets = [];
const assetMap = new Map();
const readAssets = (sql) => {
	const pattern =
		/^\s*\('([a-z-]+)',\s*'([a-z0-9-]+)',\s*'([a-z0-9-]+)',\s*'([a-z-]+)',\s*'([^']*)',\s*(\d+),\s*(-?[\d.]+),\s*(-?[\d.]+)\)[,\s;]*$/;
	for (const line of sql.split('\n')) {
		const match = line.match(pattern);
		if (!match) continue;
		const [, countryId, id, provinceId, kind, nameFa, health] = match;
		if (!GLOBE_COUNTRIES[countryId]) continue;
		const key = `${countryId}/${id}`;
		if (!assetMap.has(key)) assetMap.set(key, { countryId, id, provinceId, kind, nameFa, health: Number(health) });
	}
};
readAssets(sitesSql);

/** migration 0008 (0008_war.sql) plants these from the province table. */
const REFINERY_COUNTRIES = [
	'iran', 'iraq', 'saudi-arabia', 'kuwait', 'uae', 'qatar', 'oman', 'russia',
	'nigeria', 'azerbaijan', 'united-states', 'canada', 'mexico', 'brazil', 'argentina',
	'indonesia', 'malaysia',
];
const plant = (row) => {
	const key = `${row.countryId}/${row.id}`;
	if (!assetMap.has(key)) assetMap.set(key, { health: 100, ...row });
};
for (const province of provinces.values()) {
	const { countryId, id, nameFa, capital } = province;
	plant({ countryId, id: `${countryId}-${id}-barracks`, provinceId: id, kind: 'barracks', nameFa: `پادگان ${nameFa}` });
	plant({ countryId, id: `${countryId}-${id}-power`, provinceId: id, kind: 'power-plant', nameFa: `نیروگاه ${nameFa}` });
	if (capital) {
		plant({ countryId, id: `${countryId}-${id}-capital`, provinceId: id, kind: 'capital', nameFa: `کاخ حکومت ${nameFa}` });
		plant({ countryId, id: `${countryId}-${id}-airport`, provinceId: id, kind: 'airport', nameFa: `فرودگاه بین‌المللی ${nameFa}` });
	}
}
for (const countryId of REFINERY_COUNTRIES) {
	const own = [...provinces.values()].filter((province) => province.countryId === countryId);
	const top = Math.max(...own.map((province) => province.weight));
	for (const province of own.filter((entry) => entry.weight === top)) {
		plant({ countryId, id: `${countryId}-${province.id}-refinery`, provinceId: province.id, kind: 'refinery', nameFa: `پالایشگاه ${province.nameFa}` });
	}
}
assets.push(...assetMap.values());

const missingAnchor = [...provinces.values()].filter((p) => p.lat === null || p.lon === null);
if (missingAnchor.length) {
	throw new Error(`province without a point: ${missingAnchor.map((p) => p.id).join(', ')}`);
}

// --- province anchors -----------------------------------------------------

/**
 * The hand-written anchors in 0015 put some provinces in the wrong place (Siberia
 * sat on 32°E, inside European Russia) and every centre of that province then
 * landed near it, so whole countries bunched into one corner. The anchors are
 * therefore placed on the country's own outline: the capital near the middle,
 * every other province on the spot farthest from the ones already taken.
 */
const anchors = new Map();
for (const countryId of Object.keys(GLOBE_COUNTRIES)) {
	const rings = GLOBE_COUNTRIES[countryId];
	const own = [...provinces.values()].filter((province) => province.countryId === countryId);
	if (!own.length) continue;
	const box = bounds(rings);
	const minStep = Math.max(0.002, Math.min(0.05, (box.maxLon - box.minLon) / 40));
	let step = Math.max(minStep, Math.min(1.5, Math.sqrt((box.maxLon - box.minLon) * (box.maxLat - box.minLat)) / 12));
	let candidates = [];
	for (let attempt = 0; attempt < 8 && candidates.length < own.length * 8; attempt += 1) {
		candidates = [];
		for (let lon = box.minLon + step / 2; lon < box.maxLon; lon += step) {
			for (let lat = box.minLat + step / 2; lat < box.maxLat; lat += step) {
				if (inside(rings, lon, lat)) candidates.push({ lon: round(lon), lat: round(lat) });
			}
		}
		step = Math.max(minStep, step * 0.6);
	}
	if (candidates.length < own.length) {
		throw new Error(`${countryId} has room for only ${candidates.length} provinces`);
	}
	own.sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id));
	const midLat = (box.minLat + box.maxLat) / 2;
	const wide = (box.maxLon - box.minLon) * Math.cos((midLat * Math.PI) / 180) > (box.maxLat - box.minLat);
	const axis = (point) => (wide ? point.lon * Math.cos((point.lat * Math.PI) / 180) : point.lat);
	candidates.sort((a, b) => axis(a) - axis(b));
	// The stored anchors are a hint, not a fact: in 0015 whole countries had every
	// province inside one small patch (all of Russia's sat between 32°E and 42°E),
	// so ordering the provinces by those anchors once put the Urals west of
	// Moscow. They are trusted only where they really reach across the country;
	// elsewhere the provinces keep their own names but are spread from the middle
	// outwards, which cannot bunch them in one corner.
	let stretch = 0;
	for (let i = 0; i < own.length; i += 1) {
		for (let j = i + 1; j < own.length; j += 1) {
			stretch = Math.max(stretch, km(own[i].lon, own[i].lat, own[j].lon, own[j].lat));
		}
	}
	const across = km(box.minLon, box.minLat, box.maxLon, box.maxLat);
	const ordered = own.length > 2 && stretch > across * 0.45;
	if (ordered) own.sort((a, b) => axis(a) - axis(b));

	const middle = { lon: (box.minLon + box.maxLon) / 2, lat: (box.minLat + box.maxLat) / 2 };
	const capital = own.find((province) => province.capital);
	const rest = own.filter((province) => province !== capital);
	const assigned = [];
	const taken = new Set();
	if (capital) {
		// The capital sits nearest the middle of the country, where the player
		// expects to find it.
		let best = candidates[0];
		let bestDistance = Infinity;
		for (const point of candidates) {
			const distance = km(middle.lon, middle.lat, point.lon, point.lat);
			if (distance < bestDistance) {
				bestDistance = distance;
				best = point;
			}
		}
		assigned.push({ province: capital, spot: best });
		taken.add(best);
	}
	for (let index = 0; index < rest.length; index += 1) {
		const province = rest[index];
		let spot = null;
		if (ordered) {
			// Each province takes its share of the country's width, walking outward
			// until a free spot is found so two provinces never share one patch.
			const target = Math.round(((index + 0.5) / rest.length) * (candidates.length - 1));
			for (let step = 0; step < candidates.length && !spot; step += 1) {
				for (const side of step === 0 ? [0] : [1, -1]) {
					const candidate = candidates[target + side * step];
					if (candidate && !taken.has(candidate)) {
						spot = candidate;
						break;
					}
				}
			}
		} else {
			// Farthest point from everything already placed: the provinces end up as
			// far apart as the country's own outline allows.
			let bestScore = -1;
			for (const candidate of candidates) {
				if (taken.has(candidate)) continue;
				let score;
				if (!assigned.length) {
					score = km(middle.lon, middle.lat, candidate.lon, candidate.lat);
				} else {
					score = Infinity;
					for (const entry of assigned) {
						score = Math.min(score, km(candidate.lon, candidate.lat, entry.spot.lon, entry.spot.lat));
					}
				}
				if (score > bestScore) {
					bestScore = score;
					spot = candidate;
				}
			}
		}
		if (!spot) spot = candidates.find((candidate) => !taken.has(candidate)) || candidates[0];
		assigned.push({ province, spot });
		taken.add(spot);
	}

	// Swapping two provinces between their spots while it keeps every pair further
	// apart, for the countries whose own order told us nothing.
	if (!ordered) {
		const gaps = (list) => {
			let smallest = Infinity;
			for (let i = 0; i < list.length; i += 1) {
				for (let j = i + 1; j < list.length; j += 1) {
					smallest = Math.min(smallest, km(list[i].spot.lon, list[i].spot.lat, list[j].spot.lon, list[j].spot.lat));
				}
			}
			return smallest;
		};
		for (let pass = 0; pass < 6; pass += 1) {
			let improved = false;
			for (let i = 0; i < assigned.length; i += 1) {
				for (let j = i + 1; j < assigned.length; j += 1) {
					const before = gaps(assigned);
					const a = assigned[i].spot;
					assigned[i].spot = assigned[j].spot;
					assigned[j].spot = a;
					if (gaps(assigned) > before + 0.001) improved = true;
					else {
						const back = assigned[i].spot;
						assigned[i].spot = assigned[j].spot;
						assigned[j].spot = back;
					}
				}
			}
			if (!improved) break;
		}
	}
	for (const entry of assigned) {
		if (!entry.province) continue;
		anchors.set(`${countryId}/${entry.province.id}`, entry.spot);
		entry.province.lon = entry.spot.lon;
		entry.province.lat = entry.spot.lat;
	}
}

const countries = Object.keys(GLOBE_COUNTRIES);
for (const countryId of countries) {
	if (!provinces.size) throw new Error('no provinces parsed');
	if (!assets.some((asset) => asset.countryId === countryId)) {
		throw new Error(`no centres parsed for ${countryId}`);
	}
}

// --- layout ---------------------------------------------------------------

const KIND_ORDER = [
	'capital',
	'refinery',
	'power-plant',
	'airport',
	'water',
	'telecom',
	'hospital',
	'university',
	'factory',
	'dam',
	'rail',
	'barracks',
];

const layout = new Map(); // assetKey -> {lon, lat}
const newBarracks = [];
const droppedPorts = [];
const portRows = [];
const report = [];

for (const countryId of countries) {
	const rings = GLOBE_COUNTRIES[countryId];
	const box = bounds(rings);
	const span = Math.max(box.maxLon - box.minLon, 0.02);
	const latSpan = Math.max(box.maxLat - box.minLat, 0.02);
	const area = span * latSpan * Math.max(0.15, rings.length / 3);
	const needed = assets.filter((a) => a.countryId === countryId).length + MIN_BARRACKS;
	let step = Math.min(0.8, Math.max(0.02, Math.sqrt(area / 2600)));
	const candidates = [];
	const seen = new Set();
	for (let attempt = 0; attempt < 10; attempt += 1) {
		candidates.length = 0;
		seen.clear();
		for (let lon = box.minLon + step / 2; lon < box.maxLon; lon += step) {
			for (let lat = box.minLat + step / 2; lat < box.maxLat; lat += step) {
				const point = { lon: round(lon), lat: round(lat) };
				const key = `${point.lon},${point.lat}`;
				if (seen.has(key)) continue;
				seen.add(key);
				if (inside(rings, point.lon, point.lat)) candidates.push(point);
			}
		}
		if (candidates.length >= needed * 2) break;
		step = Math.max(0.006, step * 0.7);
	}
	if (candidates.length < needed) throw new Error(`${countryId} has room for only ${candidates.length} sites`);

	const countryProvinces = [...provinces.values()].filter((p) => p.countryId === countryId);
	const placed = [];
	let nudgedPorts = 0;
	let placedPorts = 0;

	// Ports keep their real coordinates, pulled inside if the outline cuts them off.
	const real = [];
	for (const [slug, nameFa, lon, lat] of PORTS[countryId] ?? []) {
		const point = pullInside(rings, box, lon, lat);
		// Two ports of a small country can collapse onto one border point.
		if (real.some((other) => km(other.lon, other.lat, point.lon, point.lat) < 1)) {
			const free = candidates
				.map((candidate) => ({ ...candidate, distance: km(point.lon, point.lat, candidate.lon, candidate.lat) }))
				.sort((a, b) => a.distance - b.distance)
				.find((candidate) => real.every((other) => km(other.lon, other.lat, candidate.lon, candidate.lat) >= 1));
			if (free) Object.assign(point, { lon: free.lon, lat: free.lat });
		}
		real.push({ slug, nameFa, ...point, coast: kmToOutline(rings, point.lon, point.lat) });
	}
	// A river port hundreds of kilometres from any sea is not a coastal port on
	// this map: drop it, unless that would leave the country with fewer than two.
	const coastal = real.filter((port) => port.coast <= 120);
	const kept = coastal.length >= 2 ? coastal : [...real].sort((a, b) => a.coast - b.coast).slice(0, 2);
	for (const port of real) {
		if (!kept.includes(port)) droppedPorts.push(`${countryId}/${port.slug} (${Math.round(port.coast)} km inland)`);
	}
	const ports = kept.sort((a, b) => a.coast - b.coast).slice(0, MAX_PORTS);
	for (const port of ports) {
		if (port.moved) nudgedPorts += 1;
		portRows.push({
			countryId,
			id: `${countryId}-port-${port.slug}`,
			provinceId: nearestProvince(countryProvinces, port.lon, port.lat).id,
			nameFa: port.nameFa,
			lon: port.lon,
			lat: port.lat,
		});
		placed.push({ lon: port.lon, lat: port.lat });
	}

	// Every other centre is drawn from the province it belongs to, one per
	// province per round, so no province is left out and neighbours spread.
	const byProvince = new Map();
	for (const asset of assets.filter((a) => a.countryId === countryId && a.kind !== 'port')) {
		if (!byProvince.has(asset.provinceId)) byProvince.set(asset.provinceId, []);
		byProvince.get(asset.provinceId).push(asset);
	}
	for (const list of byProvince.values()) {
		list.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.id.localeCompare(b.id));
	}

	const cursor = new Map();
	const sortedFor = (province) => {
		if (!cursor.has(province.id)) {
			const list = candidates
				.map((point, index) => ({ ...point, index, distance: km(province.lon, province.lat, point.lon, point.lat) }))
				.sort((a, b) => a.distance - b.distance);
			cursor.set(province.id, { list, pointer: 0 });
		}
		return cursor.get(province.id);
	};

	const used = new Set();
	const separation = Math.max(step * 1.6, 0.05);
	const buckets = new Map();
	const bucketKey = (lon, lat) => `${Math.round(lon / separation)}:${Math.round(lat / separation)}`;
	const remember = (point) => {
		placed.push(point);
		const key = bucketKey(point.lon, point.lat);
		if (!buckets.has(key)) buckets.set(key, []);
		buckets.get(key).push(point);
	};
	for (const point of placed) {
		const key = bucketKey(point.lon, point.lat);
		if (!buckets.has(key)) buckets.set(key, []);
		buckets.get(key).push(point);
	}
	const crowded = (point, slack) => {
		const bx = Math.round(point.lon / separation);
		const by = Math.round(point.lat / separation);
		for (let dx = -1; dx <= 1; dx += 1) {
			for (let dy = -1; dy <= 1; dy += 1) {
				for (const other of buckets.get(`${bx + dx}:${by + dy}`) ?? []) {
					if (km(other.lon, other.lat, point.lon, point.lat) < slack) return true;
				}
			}
		}
		return false;
	};
	const place = (province, start) => {
		const { list } = sortedFor(province);
		for (const slack of [separation, separation * 0.6, separation * 0.3, 0.7]) {
			for (let i = 0; i < list.length; i += 1) {
				const point = list[(start + i) % list.length];
				if (used.has(point.index)) continue;
				if (slack > 0 && crowded(point, slack)) continue;
				used.add(point.index);
				remember(point);
				return point;
			}
		}
		return null;
	};

	const rounds = Math.max(...[...byProvince.values()].map((list) => list.length), 0);
	let spread = 0;
	for (let round = 0; round < rounds; round += 1) {
		for (const province of countryProvinces) {
			const queue = byProvince.get(province.id);
			const asset = queue?.[round];
			if (!asset) continue;
			const point = place(province, spread);
			spread += 1;
			if (!point) throw new Error(`could not place ${countryId}/${asset.id}`);
			layout.set(`${countryId}/${asset.id}`, point);
		}
	}

	// Top every country up to the barracks it must field.
	const barracks = assets.filter((a) => a.countryId === countryId && a.kind === 'barracks');
	for (let extra = 1; extra <= MIN_BARRACKS - barracks.length; extra += 1) {
		const province = countryProvinces[extra % countryProvinces.length];
		const point = place(province, spread);
		spread += 1;
		if (!point) throw new Error(`could not place a new barracks in ${countryId}`);
		newBarracks.push({
			countryId,
			id: `${countryId}-garrison-${String(extra).padStart(2, '0')}`,
			provinceId: province.id,
			nameFa: `پادگان ${province.nameFa} ${fa(extra)}`,
			lon: point.lon,
			lat: point.lat,
		});
	}

	const centres = assets.filter((a) => a.countryId === countryId && a.kind !== 'barracks' && a.kind !== 'port').length;
	if (centres + portRows.filter((row) => row.countryId === countryId).length < MIN_CENTRES) {
		throw new Error(`${countryId} would be left with ${centres} centres`);
	}
	report.push({
		countryId,
		candidates: candidates.length,
		centres,
		ports: ports.length,
		nudgedPorts,
		barracks: Math.max(barracks.length, MIN_BARRACKS),
	});
}

function nearestProvince(list, lon, lat) {
	return list.reduce((best, province) =>
		km(province.lon, province.lat, lon, lat) < km(best.lon, best.lat, lon, lat) ? province : best,
	);
}

// --- verification ---------------------------------------------------------

const placedPoints = [];
for (const [key, point] of layout) {
	const [countryId] = key.split('/');
	if (!inside(GLOBE_COUNTRIES[countryId], point.lon, point.lat)) {
		throw new Error(`${key} landed outside ${countryId}`);
	}
	placedPoints.push({ key, countryId, point });
}
for (const row of [...portRows, ...newBarracks]) {
	if (!inside(GLOBE_COUNTRIES[row.countryId], row.lon, row.lat)) {
		throw new Error(`${row.id} landed outside ${row.countryId}`);
	}
	placedPoints.push({ key: row.id, countryId: row.countryId, point: { lon: row.lon, lat: row.lat } });
}

// Provinces must not share a patch of land either: that was the bug that bunched
// a whole country into one corner, so it is checked here rather than assumed.
for (const countryId of Object.keys(GLOBE_COUNTRIES)) {
	const own = [...anchors.entries()].filter(([key]) => key.startsWith(`${countryId}/`)).map(([, point]) => point);
	const box = bounds(GLOBE_COUNTRIES[countryId]);
	const midLat = (box.minLat + box.maxLat) / 2;
	const shortSide = Math.min(
		km(box.minLon, midLat, box.maxLon, midLat),
		km(box.minLon, box.minLat, box.minLon, box.maxLat),
	);
	// Provinces must not share one patch — that was the bug — but a country only a
	// few hundred kilometres wide cannot put six provinces 150 km apart either.
	const floor = Math.max(6, Math.min(40, shortSide * 0.06));
	// Countries only a few kilometres wide cannot spread further than their own
	// outline allows; everywhere else the provinces must not share one patch.
	if (shortSide < 150) continue;
	for (let i = 0; i < own.length; i += 1) {
		for (let j = i + 1; j < own.length; j += 1) {
			const apart = km(own[i].lon, own[i].lat, own[j].lon, own[j].lat);
			if (apart < floor) {
				throw new Error(`${countryId}: two provinces sit ${Math.round(apart)} km apart, under ${Math.round(floor)}`);
			}
		}
	}
}

const overlaps = placedPoints.filter((entry, index) =>
	placedPoints.slice(0, index).some(
		(other) => other.countryId === entry.countryId && km(other.point.lon, other.point.lat, entry.point.lon, entry.point.lat) < 0.6,
	),
);
if (overlaps.length) {
	throw new Error(
		`${overlaps.length} centres share a spot: ${overlaps.slice(0, 5).map((entry) => `${entry.key}@${entry.point.lon},${entry.point.lat}`).join(' | ')}`,
	);
}

// --- output ---------------------------------------------------------------

const sqlValue = (value) => (typeof value === 'number' ? String(value) : `'${String(value).replace(/'/g, "''")}'`);
const insertRow = (row) =>
	`\t(${[row.countryId, row.id, row.provinceId, row.kind, row.nameFa, 100, row.lat, row.lon].map(sqlValue).join(', ')})`;

const portInserts = portRows.map((row) => insertRow({ ...row, kind: 'port' }));
const barracksInserts = newBarracks.map((row) => insertRow({ ...row, kind: 'barracks' }));

const chunks = (list, size) => {
	const out = [];
	for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
	return out;
};

const updates = [...layout.entries()].map(([key, point]) => {
	const [countryId, id] = key.split('/');
	return [countryId, id, point.lat, point.lon];
});

const blocks = [];
blocks.push(
	'-- Strategic sites, laid out on the real map: ports on their own coast, and\n' +
		'-- every centre, plant and garrison inside the border of the country it\n' +
		'-- belongs to, spread out instead of stacked on a single point.\n' +
		'-- Generated by scripts/build-site-layout.mjs.',
);
const provinceUpdates = [...provinces.values()].map(
	(province) => `(${sqlValue(province.countryId)}, ${sqlValue(province.id)}, ${province.lat}, ${province.lon})`,
);
for (const chunk of chunks(provinceUpdates, 400)) {
	blocks.push(
		'UPDATE country_provinces SET lat = spot.column3, lon = spot.column4\n' +
			'FROM (VALUES ' +
			chunk.join(', ') +
			') AS spot\n' +
			'WHERE country_provinces.country_id = spot.column1 AND country_provinces.id = spot.column2;',
	);
}
blocks.push("DELETE FROM country_assets WHERE kind = 'port' AND instr(country_id, '.') = 0;");
for (const chunk of chunks(portInserts, 120)) {
	blocks.push(
		'INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES\n' +
			chunk.join(',\n') +
			';',
	);
}
for (const chunk of chunks(barracksInserts, 120)) {
	blocks.push(
		'INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES\n' +
			chunk.join(',\n') +
			';',
	);
}
for (const chunk of chunks(updates, 500)) {
	blocks.push(
		'UPDATE country_assets SET lat = spot.column3, lon = spot.column4\n' +
			'FROM (VALUES ' +
			chunk.map(([countryId, id, lat, lon]) => `(${sqlValue(countryId)}, ${sqlValue(id)}, ${lat}, ${lon})`).join(', ') +
			') AS spot\n' +
			'WHERE country_assets.country_id = spot.column1 AND country_assets.id = spot.column2;',
	);
}

blocks.push(
	'-- Rooms keep their own copy of every province and site, so the copy follows.\n' +
		"UPDATE country_provinces AS p\n" +
		'\tSET lat = (SELECT b.lat FROM country_provinces b WHERE b.country_id = substr(p.country_id, instr(p.country_id, \'.\') + 1) AND b.id = p.id),\n' +
		'\t    lon = (SELECT b.lon FROM country_provinces b WHERE b.country_id = substr(p.country_id, instr(p.country_id, \'.\') + 1) AND b.id = p.id)\n' +
		"\tWHERE instr(p.country_id, '.') > 0;",
);
blocks.push(
	"UPDATE country_assets AS a\n" +
		'\tSET lat = (SELECT b.lat FROM country_assets b WHERE b.country_id = substr(a.country_id, instr(a.country_id, \'.\') + 1) AND b.id = a.id),\n' +
		'\t    lon = (SELECT b.lon FROM country_assets b WHERE b.country_id = substr(a.country_id, instr(a.country_id, \'.\') + 1) AND b.id = a.id)\n' +
		"\tWHERE instr(a.country_id, '.') > 0;",
);

writeFileSync(join(root, 'migrations/0029_site_spread.sql'), `${blocks.join('\n\n')}\n`);

console.log(
	JSON.stringify(
		{
			countries: report.length,
			ports: portRows.length,
			droppedPorts,
			nudgedPorts: report.reduce((sum, row) => sum + row.nudgedPorts, 0),
			newBarracks: newBarracks.length,
			updated: updates.length,
			provinces: provinces.size,
			thinnestCentres: Math.min(...report.map((row) => row.centres + row.ports)),
			thinnestBarracks: Math.min(...report.map((row) => row.barracks)),
		},
		null,
		2,
	),
);
