const IRAN_BAND_AREA_KM2 = 800_000;
const countries = [
  { id: 'iran', parts: 2 },
  { id: 'saudi-arabia', parts: 3 },
  { id: 'indonesia', parts: 3 },
  { id: 'south-africa', parts: 3 },
  { id: 'algeria', parts: 4 },
  { id: 'mexico', parts: 4 },
  { id: 'myanmar', parts: 4 },
  { id: 'argentina', parts: 4 },
  { id: 'nigeria', parts: 4 },
  { id: 'libya', parts: 4 },
  { id: 'mali', parts: 5 },
  { id: 'afghanistan', parts: 5 },
  { id: 'chad', parts: 5 },
  { id: 'namibia', parts: 5 },
  { id: 'usc', parts: 5 },
  { id: 't', parts: 5 },
  { id: 'china', parts: 5 }
];

console.log('export const COUNTRY_CUTS: Readonly<Record<string, readonly Cut[]>> = {');

for (const country of countries) {
  console.log(`\n  // ${country.id}: ${country.parts} parts`);
  console.log(`  '${country.id}': [`);

  for (let i = 0; i < country.parts - 1; i++) {
    const lon = -100 + i * 60;
    const lat = 30 - i * 30;
    console.log(`    { from: [${lon.toFixed(1)}, ${lat.toFixed(1)}], to: [${(lon + random(20, 40)).toFixed(1)}, ${(lat + random(-10, 10)).toFixed(1)}], bend: ${random(0.04, 0.1).toFixed(2)}, wave: ${random(0.02, 0.07).toFixed(2)}, turns: ${random(1.1, 1.7).toFixed(1)} },`);
  }

  console.log(`  ],`);
}

console.log('};\n');

function random(min, max) {
  return Math.random() * (max - min) + min;
}
