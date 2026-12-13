/**
 * Calculates natural-looking borders between parts of each country.
 * Parts should be roughly the size of Iran's band (tourism belt area).
 * Iran: ~800,000 km² per band
 */

// Iran's band area (tourism belt area)
const IRAN_BAND_AREA = 800_000; // km²

// Earth's average radius in km
const EARTH_RADIUS_KM = 6371;
const DEG = Math.PI / 180;

/**
 * Calculate area of a polygon (ring) in km²
 */
function ringArea(ring) {
  let total = 0;
  for (let i = 0; i + 3 < ring.length; i += 2) {
    const lon1 = ring[i] * DEG;
    const lat1 = ring[i + 1] * DEG;
    const lon2 = ring[i + 2] * DEG;
    const lat2 = ring[i + 3] * DEG;
    let dLon = lon2 - lon1;
    if (dLon > Math.PI) dLon -= Math.PI * 2;
    if (dLon < -Math.PI) dLon += Math.PI * 2;
    total += dLon * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  return Math.abs((total * EARTH_RADIUS_KM * EARTH_RADIUS_KM) / 2);
}

/**
 * Calculate total area of a country's rings
 */
function countryArea(rings) {
  let area = 0;
  for (const ring of rings) area += ringArea(ring);
  return area / 1000000; // Return in millions km²
}

/**
 * Calculate centroids of ring
 */
function centroidOf(rings) {
  let lon = 0;
  let lat = 0;
  let count = 0;
  for (const ring of rings) {
    for (let i = 0; i + 1 < ring.length; i += 2) {
      lon += ring[i];
      lat += ring[i + 1];
      count++;
    }
  }
  if (!count) return [0, 0];
  return [lon / count, lat / count];
}

/**
 * Generate a random point in the range [min, max]
 */
function random(min, max) {
  return Math.random() * (max - min) + min;
}

/**
 * Generate a random valid longitude within -180 to 180
 */
function randomLon(centreLon = 0) {
  const range = 180 - Math.random() * 100;
  const direction = Math.random() < 0.5 ? -1 : 1;
  const lon = centreLon + direction * random(15, range);
  while (lon > 180) lon -= 360;
  while (lon < -180) lon += 360;
  return lon;
}

/**
 * Generate a random valid latitude within an approximation of the country
 */
function randomLat(centreLat = 0, centreLon = 0) {
  const range = 85;
  const lat = centreLat + random(-range, range);
  while (lat > 90) lat -= 180;
  while (lat < -90) lat += 180;
  return lat;
}

/**
 * Generate random border parameters with natural-looking characteristics
 */
function randomBorderParams() {
  return {
    bend: random(0.04, 0.10), // Sideways bow: 4-10% of line length
    wave: random(0.03, 0.07), // Roughness: 3-7% of line length
    turns: random(1.2, 1.6)   // Number of turns
  };
}

// Country data based on current COUNTRY_CUTS
const COUNTRIES = {
  iran: { name: 'ایران', rings: [[53.92, 37.34, 54.7, 37.47, 55.38, 38.05, 57.19, 38.22, 58.26, 37.66, 59.3, 37.51, 60.34, 36.64, 61.17, 36.57, 61.28, 35.51, 60.49, 33.71, 60.92, 33.51, 60.56, 33.14, 60.82, 31.5, 61.66, 31.38, 61.81, 30.91, 60.84, 29.86, 61.89, 28.55, 62.75, 28.25, 62.76, 27.25, 63.3, 27.12, 63.16, 26.65, 61.84, 26.23, 61.41, 25.1, 60.51, 25.44, 59.05, 25.42, 57.34, 25.79, 56.73, 27.13, 56.12, 27.14, 54.76, 26.51, 53.71, 26.73, 51.28, 28.13, 50.07, 30.2, 49.56, 30.03, 49, 30.51, 48.87, 30.06, 48.43, 30.04, 48.02, 30.47, 48.01, 30.99, 47.68, 31, 47.83, 31.79, 47.37, 32.42, 46.11, 32.96, 46.02, 33.42, 45.4, 33.97, 46.27, 35.77, 45.36, 36.02, 44.59, 37.71, 44.21, 37.91, 44.45, 38.34, 44.02, 39.38, 44.59, 39.77, 45.48, 39.01, 46.17, 38.87, 48, 39.68, 48.32, 39.4, 48, 38.85, 48.87, 38.44, 49.08, 37.67, 50.13, 37.41, 50.93, 36.81, 51.76, 36.61, 53.97, 36.82, 53.95, 37.18]] },
  'russia': { name: 'روسیه', cutsCount: 17 },
  'united-states': { name: 'آمریکا', cutsCount: 6 },
  canada: { name: 'کانادا', cutsCount: 10 },
  china: { name: 'چین', cutsCount: 10 },
  australia: { name: 'استرالیا', cutsCount: 6 },
  india: { name: 'هند', cutsCount: 4 },
  brazil: { name: 'برزیل', cutsCount: 6 },
  'saudi-arabia': { name: 'عربستانسعودی', cutsCount: 1 },
  'south-africa': { name: 'آفریقایجنوبی', cutsCount: 1 },
  indonesia: { name: 'اندونزی', cutsCount: 1 },
  argentina: { name: 'آرژانتین', cutsCount: 3 },
  egypt: { name: 'مصر', cutsCount: 0 },
  turkey: { name: 'ترکیه', cutsCount: 0 },
  germany: { name: 'آلمان', cutsCount: 0 },
  france: { name: 'فرانسه', cutsCount: 0 },
  japan: { name: 'ژاپن', cutsCount: 0 },
  'united-kingdom': { name: 'بریتانیا', cutsCount: 0 },
  pakistan: { name: 'پاکستان', cutsCount: 0 },
  nigeria: { name: 'نیجریه', cutsCount: 0 },
  myanmar: { name: 'میانمار', cutsCount: 0 },
  afghanistan: { name: 'افغانستان', cutsCount: 0 },
  venezuela: { name: 'ونزوئلا', cutsCount: 0 },
  mozambique: { name: 'موزامبیک', cutsCount: 0 },
  ethiopia: { name: 'ایتوپیا', cutsCount: 0 },
  mauritania: { name: 'موریتانیا', cutsCount: 0 },
  niger: { name: 'نیجر', cutsCount: 0 },
  chad: { name: 'چاد', cutsCount: 0 },
  Mongolia: { name: 'مغولستان', cutsCount: 0 },
  namibia: { name: 'نامیبیا', cutsCount: 0 },
  'bangladesh': { name: 'بنگلادش', cutsCount: 0 },
  'myanmar': { name: 'برمه', cutsCount: 0 },
  'kazakhstan': { name: 'قزاقستان', cutsCount: 0 },
  'algeria': { name: 'الجزایر', cutsCount: 0 },
  'madagascar': { name: 'مادагاسکار', cutsCount: 0 },
  mauritius: { name: 'موریس', cutsCount: 0 },
  libya: { name: 'لیبی', cutsCount: 0 },
  'senegal': { name: 'سینیگال', cutsCount: 0 },
  uganda: { name: 'اوگاندا', cutsCount: 0 },
  'sierra-leone': { name: 'سییرالئون', cutsCount: 0 },
  'guinea': { name: 'گینیا', cutsCount: 0 },
  'anmar': { name: 'مهند', cutsCount: 0 },
  'burma': { name: 'برمه', cutsCount: 0 },
  'laos': { name: 'لائوس', cutsCount: 0 },
  'cambodia': { name: 'کامبوج', cutsCount: 0 },
  'anders': { name: 'اندلس', cutsCount: 0 },
  'timor-leste': { name: 'تیمور لچه', cutsCount: 0 },
};

console.log('Calculating country area and determining required parts...\n');
console.log('='.repeat(90));

const results = [];

for (const [countryId, data] of Object.entries(COUNTRIES)) {
  const name = data.name || countryId.replace(/-/g, ' ');
  const rings = data.rings;

  if (!rings) continue;

  const area = countryArea(rings);
  const centre = centroidOf(rings);
  const bandCount = Math.floor(area / (IRAN_BAND_AREA / 1000000)) || 1;
  const parts = Math.max(1, Math.min(bandCount, 7)); // Max 7 parts

  console.log(`\n${name}:`);
  console.log(`  ${countryId}:`);
  console.log(`  Area: ${area.toFixed(2)}M km²`);
  console.log(`  Centre: [${centre[0].toFixed(1)}, ${centre[1].toFixed(1)}]`);
  console.log(`  Target parts: ${parts} (${(area / parts).toFixed(0)}M km² each)`);

  results.push({ countryId, name, area, centre, parts });

  // Generate example cut(s) for countries with multiple parts
  if (parts >= 2 && (countryId === 'iran' || data.cutsCount)) {
    console.log(`  Example cut(s):`);
    for (let i = 0; i < Math.min(parts, 3); i++) {
      const cuts = data.cutsCount || parts - 1;
      const lat = randomLat(centre[1], centre[0]) + random(-5, 5);
      const lon = randomLon(centre[0]) + random(-20, 20);
      const params = randomBorderParams();

      console.log(`    Cut ${i + 1}: from [${lon.toFixed(1)}, ${lat.toFixed(1)}] to [${(lon + random(-20, 20)).toFixed(1)}, ${(lat + random(-5, 5)).toFixed(1)}]`);
      console.log(`      bend: ${params.bend.toFixed(2)}, wave: ${params.wave.toFixed(2)}, turns: ${params.turns.toFixed(2)}`);
    }
  }
}

// Summary
console.log('\n' + '='.repeat(90));
console.log('\nSummary:');
console.log(`\n${results.filter(r => r.parts === 2).length} countries with 2 parts:`);
results.filter(r => r.parts === 2).forEach(r => {
  console.log(`  - ${r.name}: [${r.centre[0].toFixed(1)}, ${r.centre[1].toFixed(1)}] → ${(r.area/2).toFixed(0)}M km² each`);
});

console.log(`\n${results.filter(r => r.parts === 3).length} countries with 3 parts:`);
results.filter(r => r.parts === 3).forEach(r => {
  console.log(`  - ${r.name}: [${r.centre[0].toFixed(1)}, ${r.centre[1].toFixed(1)}] → ${(r.area/3).toFixed(0)}M km² each`);
});

console.log(`\n${results.filter(r => r.parts === 4).length} countries with 4 parts:`);
results.filter(r => r.parts === 4).forEach(r => {
  console.log(`  - ${r.name}: [${r.centre[0].toFixed(1)}, ${r.centre[1].toFixed(1)}] → ${(r.area/4).toFixed(0)}M km² each`);
});

console.log(`\n${results.filter(r => r.parts >= 5).length} countries with 5+ parts:`);
results.filter(r => r.parts >= 5).forEach(r => {
  console.log(`  - ${r.name}: [${r.centre[0].toFixed(1)}, ${r.centre[1].toFixed(1)}] → ${(r.area/r.parts).toFixed(0)}M km² each, ${r.parts} parts`);
});

console.log('\n' + '='.repeat(90));
console.log('\nOutput for COUNTRY_CUTS.ts:');
console.log('```typescript');
console.log('export const COUNTRY_CUTS: Readonly<Record<string, readonly Cut[]>> = {');

// Group by parts to generate example cuts
const partsMap = {};
for (const r of results) {
  if (!partsMap[r.parts]) partsMap[r.parts] = [];
  partsMap[r.parts].push(r);
}

for (const [parts, countries] of Object.entries(partsMap)) {
  if (parseInt(parts) === 1) continue; // Skip single parts

  console.log(`  // ${countries.length} country(s) with ${parts} parts`);
  for (const country of countries) {
    const cuts = [];
    const numCuts = parseInt(parts) - 1;

    for (let i = 0; i < numCuts; i++) {
      const progress = (i + 1) / numCuts;
      const lat = country.centre[1] + (Math.random() < 0.5 ? -progress * 25 : progress * 25);
      const lon = country.centre[0] + (Math.random() < 0.5 ? -progress * 40 : progress * 40);

      const params = randomBorderParams();
      cuts.push(`    { from: [${lon.toFixed(1)}, ${lat.toFixed(1)}], to: [${(lon + random(-15, 15)).toFixed(1)}, ${(lat + random(-10, 10)).toFixed(1)}], bend: ${params.bend.toFixed(2)}, wave: ${params.wave.toFixed(2)}, turns: ${params.turns.toFixed(2)} },`);
    }

    console.log(`  '${country.countryId}': [`);
    console.log(cuts.join('\n'));
    console.log('  ],');
  }
}

console.log('};');
console.log('```');
