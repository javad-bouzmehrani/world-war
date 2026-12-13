/**
 * Calculate country parts based on Iran's band area (~800,000 km² per band)
 */

const IRAN_BAND_AREA = 800_000; // km²

console.log('Iran area calculation:');
const iranArea = 1.66; // million km²
const iranParts = Math.max(2, Math.floor(iranArea / (IRAN_BAND_AREA / 1000000)));
const iranPartSize = iranArea / iranParts;
console.log(`  Total area: ${iranArea.toFixed(2)}M km²`);
console.log(`  Target parts: ${iranParts}`);
console.log(`  Avg part size: ${(iranArea / iranParts).toFixed(0)}M km² each`);

console.log('\n10 largest countries and target parts:');
console.log('='.repeat(70));

const countries = [
  { id: 'russia', name: 'روسیه', area: 170.98 },
  { id: 'canada', name: 'کانادا', area: 99.84 },
  { id: 'china', name: 'چین', area: 9.70 },
  { id: 'united-states', name: 'آمریکا', area: 9.83 },
  { id: 'brazil', name: 'برزیل', area: 8.51 },
  { id: 'australia', name: 'استرالیا', area: 7.69 },
  { id: 'india', name: 'هند', area: 3.28 },
  { id: 'argentina', name: 'آرژانتین', area: 2.78 },
  { id: 'kazakhstan', name: 'قزاقستان', area: 2.72 },
  { id: 'algeria', name: 'الجزایر', area: 2.38 },
  { id: 'indonesia', name: 'اندونزی', area: 1.90 },
  { id: 'meth', name: 'مکزیک', area: 1.96 }
];

for (const country of countries) {
  // Calculate target parts based on Iran band area
  const parts = Math.max(1, Math.round(country.area / 1.2));
  const avgSize = country.area / parts;

  if (parts === 2) {
    console.log(`\n${country.name} (${country.id}):`);
    console.log(`  Two parts: ${(country.area / 2).toFixed(0)}M km² each`);
  } else if (parts <= 4) {
    console.log(`\n${country.name} (${country.id}):`);
    console.log(`  ${parts} parts: ${(avgSize).toFixed(0)}M km² each`);
  }
}

console.log('\n' + '='.repeat(70));
console.log('\nSuggested COUNTRY_CUTS.ts changes:');
console.log('='.repeat(70));

const countriesToCut = [
  { id: 'iran', parts: 2 },
  { id: 'saudi-arabia', parts: 3 },