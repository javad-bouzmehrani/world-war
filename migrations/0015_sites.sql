-- Strategic centres: a real point for every province, and the places a war
-- aims at, so a strike can name a port, a plant or a garrison.

ALTER TABLE country_provinces ADD COLUMN lat REAL;
ALTER TABLE country_provinces ADD COLUMN lon REAL;
ALTER TABLE country_assets ADD COLUMN lat REAL;
ALTER TABLE country_assets ADD COLUMN lon REAL;

UPDATE country_provinces SET lat = 34.745, lon = 68.070 WHERE country_id = 'afghanistan' AND id = 'badakhshan';
UPDATE country_provinces SET lat = 34.603, lon = 66.165 WHERE country_id = 'afghanistan' AND id = 'balkh';
UPDATE country_provinces SET lat = 34.194, lon = 62.130 WHERE country_id = 'afghanistan' AND id = 'herat';
UPDATE country_provinces SET lat = 34.519, lon = 69.268 WHERE country_id = 'afghanistan' AND id = 'kabul';
UPDATE country_provinces SET lat = 31.037, lon = 65.696 WHERE country_id = 'afghanistan' AND id = 'kandahar';
UPDATE country_provinces SET lat = 34.282, lon = 70.448 WHERE country_id = 'afghanistan' AND id = 'nangarhar';
UPDATE country_provinces SET lat = -33.331, lon = -61.360 WHERE country_id = 'argentina' AND id = 'buenos-aires';
UPDATE country_provinces SET lat = -35.240, lon = -58.682 WHERE country_id = 'argentina' AND id = 'cordoba';
UPDATE country_provinces SET lat = -34.727, lon = -68.832 WHERE country_id = 'argentina' AND id = 'mendoza';
UPDATE country_provinces SET lat = -36.400, lon = -58.389 WHERE country_id = 'argentina' AND id = 'patagonia';
UPDATE country_provinces SET lat = -26.704, lon = -53.965 WHERE country_id = 'argentina' AND id = 'santa-fe';
UPDATE country_provinces SET lat = -26.373, lon = -64.090 WHERE country_id = 'argentina' AND id = 'tucuman';
UPDATE country_provinces SET lat = -37.100, lon = 149.111 WHERE country_id = 'australia' AND id = 'canberra';
UPDATE country_provinces SET lat = -31.697, lon = 145.423 WHERE country_id = 'australia' AND id = 'new-south-wales';
UPDATE country_provinces SET lat = -22.521, lon = 144.299 WHERE country_id = 'australia' AND id = 'queensland';
UPDATE country_provinces SET lat = -32.978, lon = 148.596 WHERE country_id = 'australia' AND id = 'victoria';
UPDATE country_provinces SET lat = -25.966, lon = 126.153 WHERE country_id = 'australia' AND id = 'western-australia';
UPDATE country_provinces SET lat = 40.645, lon = 48.677 WHERE country_id = 'azerbaijan' AND id = 'baku';
UPDATE country_provinces SET lat = 39.555, lon = 48.485 WHERE country_id = 'azerbaijan' AND id = 'ganja';
UPDATE country_provinces SET lat = 41.669, lon = 46.589 WHERE country_id = 'azerbaijan' AND id = 'lankaran';
UPDATE country_provinces SET lat = 40.467, lon = 49.196 WHERE country_id = 'azerbaijan' AND id = 'nakhchivan';
UPDATE country_provinces SET lat = 41.123, lon = 47.124 WHERE country_id = 'azerbaijan' AND id = 'sheki';
UPDATE country_provinces SET lat = -4.196, lon = -64.773 WHERE country_id = 'brazil' AND id = 'amazonas';
UPDATE country_provinces SET lat = -12.477, lon = -41.708 WHERE country_id = 'brazil' AND id = 'bahia';
UPDATE country_provinces SET lat = -15.696, lon = -47.963 WHERE country_id = 'brazil' AND id = 'brasilia';
UPDATE country_provinces SET lat = -18.436, lon = -44.658 WHERE country_id = 'brazil' AND id = 'minas-gerais';
UPDATE country_provinces SET lat = -21.582, lon = -41.502 WHERE country_id = 'brazil' AND id = 'rio-de-janeiro';
UPDATE country_provinces SET lat = -22.019, lon = -48.063 WHERE country_id = 'brazil' AND id = 'sao-paulo';
UPDATE country_provinces SET lat = 55.167, lon = -114.509 WHERE country_id = 'canada' AND id = 'alberta';
UPDATE country_provinces SET lat = 54.551, lon = -123.691 WHERE country_id = 'canada' AND id = 'british-columbia';
UPDATE country_provinces SET lat = 49.989, lon = -85.724 WHERE country_id = 'canada' AND id = 'ontario';
UPDATE country_provinces SET lat = 45.456, lon = -74.134 WHERE country_id = 'canada' AND id = 'prairies';
UPDATE country_provinces SET lat = 53.865, lon = -72.091 WHERE country_id = 'canada' AND id = 'quebec';
UPDATE country_provinces SET lat = 39.216, lon = 115.530 WHERE country_id = 'china' AND id = 'beijing';
UPDATE country_provinces SET lat = 23.247, lon = 112.891 WHERE country_id = 'china' AND id = 'guangdong';
UPDATE country_provinces SET lat = 33.656, lon = 112.719 WHERE country_id = 'china' AND id = 'henan';
UPDATE country_provinces SET lat = 27.151, lon = 109.610 WHERE country_id = 'china' AND id = 'hunan';
UPDATE country_provinces SET lat = 40.688, lon = 113.466 WHERE country_id = 'china' AND id = 'manchuria';
UPDATE country_provinces SET lat = 38.008, lon = 115.304 WHERE country_id = 'china' AND id = 'shanghai';
UPDATE country_provinces SET lat = 30.751, lon = 103.179 WHERE country_id = 'china' AND id = 'sichuan';
UPDATE country_provinces SET lat = 41.084, lon = 85.165 WHERE country_id = 'china' AND id = 'xinjiang';
UPDATE country_provinces SET lat = 30.823, lon = 29.788 WHERE country_id = 'egypt' AND id = 'alexandria';
UPDATE country_provinces SET lat = 28.633, lon = 31.417 WHERE country_id = 'egypt' AND id = 'cairo';
UPDATE country_provinces SET lat = 29.628, lon = 29.339 WHERE country_id = 'egypt' AND id = 'delta';
UPDATE country_provinces SET lat = 30.790, lon = 30.087 WHERE country_id = 'egypt' AND id = 'giza';
UPDATE country_provinces SET lat = 28.108, lon = 30.221 WHERE country_id = 'egypt' AND id = 'sinai';
UPDATE country_provinces SET lat = 30.981, lon = 31.780 WHERE country_id = 'egypt' AND id = 'upper-egypt';
UPDATE country_provinces SET lat = 46.693, lon = 4.111 WHERE country_id = 'france' AND id = 'alsace';
UPDATE country_provinces SET lat = 50.700, lon = 2.358 WHERE country_id = 'france' AND id = 'auvergne-rhone-alpes';
UPDATE country_provinces SET lat = 48.726, lon = 2.693 WHERE country_id = 'france' AND id = 'brittany';
UPDATE country_provinces SET lat = 48.821, lon = 6.195 WHERE country_id = 'france' AND id = 'ile-de-france';
UPDATE country_provinces SET lat = 48.468, lon = 1.911 WHERE country_id = 'france' AND id = 'normandy';
UPDATE country_provinces SET lat = 49.011, lon = 0.089 WHERE country_id = 'france' AND id = 'nouvelle-aquitaine';
UPDATE country_provinces SET lat = 48.463, lon = 0.650 WHERE country_id = 'france' AND id = 'occitanie';
UPDATE country_provinces SET lat = 47.975, lon = 2.786 WHERE country_id = 'france' AND id = 'provence';
UPDATE country_provinces SET lat = 48.536, lon = 9.049 WHERE country_id = 'germany' AND id = 'baden-wurttemberg';
UPDATE country_provinces SET lat = 48.940, lon = 11.412 WHERE country_id = 'germany' AND id = 'bavaria';
UPDATE country_provinces SET lat = 52.499, lon = 13.407 WHERE country_id = 'germany' AND id = 'berlin';
UPDATE country_provinces SET lat = 47.845, lon = 8.900 WHERE country_id = 'germany' AND id = 'hamburg';
UPDATE country_provinces SET lat = 52.898, lon = 13.336 WHERE country_id = 'germany' AND id = 'hesse';
UPDATE country_provinces SET lat = 53.319, lon = 9.310 WHERE country_id = 'germany' AND id = 'lower-saxony';
UPDATE country_provinces SET lat = 52.499, lon = 13.203 WHERE country_id = 'germany' AND id = 'nrw';
UPDATE country_provinces SET lat = 52.063, lon = 11.512 WHERE country_id = 'germany' AND id = 'saxony';
UPDATE country_provinces SET lat = 39.370, lon = 22.849 WHERE country_id = 'greece' AND id = 'aegean';
UPDATE country_provinces SET lat = 39.370, lon = 22.849 WHERE country_id = 'greece' AND id = 'attica';
UPDATE country_provinces SET lat = 37.563, lon = 22.236 WHERE country_id = 'greece' AND id = 'crete';
UPDATE country_provinces SET lat = 38.398, lon = 21.277 WHERE country_id = 'greece' AND id = 'epirus';
UPDATE country_provinces SET lat = 38.164, lon = 23.236 WHERE country_id = 'greece' AND id = 'macedonia';
UPDATE country_provinces SET lat = 37.336, lon = 22.451 WHERE country_id = 'greece' AND id = 'peloponnese';
UPDATE country_provinces SET lat = 38.164, lon = 23.236 WHERE country_id = 'greece' AND id = 'thessaly';
UPDATE country_provinces SET lat = 28.998, lon = 75.029 WHERE country_id = 'india' AND id = 'delhi';
UPDATE country_provinces SET lat = 22.824, lon = 71.926 WHERE country_id = 'india' AND id = 'gujarat';
UPDATE country_provinces SET lat = 14.745, lon = 76.247 WHERE country_id = 'india' AND id = 'karnataka';
UPDATE country_provinces SET lat = 19.536, lon = 76.328 WHERE country_id = 'india' AND id = 'maharashtra';
UPDATE country_provinces SET lat = 26.996, lon = 75.133 WHERE country_id = 'india' AND id = 'rajasthan';
UPDATE country_provinces SET lat = 11.030, lon = 78.532 WHERE country_id = 'india' AND id = 'tamil-nadu';
UPDATE country_provinces SET lat = 27.045, lon = 80.863 WHERE country_id = 'india' AND id = 'uttar-pradesh';
UPDATE country_provinces SET lat = 23.802, lon = 87.962 WHERE country_id = 'india' AND id = 'west-bengal';
UPDATE country_provinces SET lat = -4.356, lon = 104.905 WHERE country_id = 'indonesia' AND id = 'bali';
UPDATE country_provinces SET lat = -6.305, lon = 106.741 WHERE country_id = 'indonesia' AND id = 'java';
UPDATE country_provinces SET lat = -4.875, lon = 105.012 WHERE country_id = 'indonesia' AND id = 'kalimantan';
UPDATE country_provinces SET lat = -4.566, lon = 138.714 WHERE country_id = 'indonesia' AND id = 'papua';
UPDATE country_provinces SET lat = -7.408, lon = 107.949 WHERE country_id = 'indonesia' AND id = 'sulawesi';
UPDATE country_provinces SET lat = -7.408, lon = 107.949 WHERE country_id = 'indonesia' AND id = 'sumatra';
UPDATE country_provinces SET lat = 34.977, lon = 48.301 WHERE country_id = 'iran' AND id = 'azerbaijan';
UPDATE country_provinces SET lat = 29.657, lon = 53.998 WHERE country_id = 'iran' AND id = 'fars';
UPDATE country_provinces SET lat = 35.311, lon = 50.515 WHERE country_id = 'iran' AND id = 'gilan';
UPDATE country_provinces SET lat = 32.532, lon = 51.317 WHERE country_id = 'iran' AND id = 'isfahan';
UPDATE country_provinces SET lat = 28.915, lon = 55.960 WHERE country_id = 'iran' AND id = 'kerman';
UPDATE country_provinces SET lat = 34.977, lon = 48.301 WHERE country_id = 'iran' AND id = 'khorasan';
UPDATE country_provinces SET lat = 30.953, lon = 48.159 WHERE country_id = 'iran' AND id = 'khuzestan';
UPDATE country_provinces SET lat = 34.251, lon = 49.840 WHERE country_id = 'iran' AND id = 'sistan';
UPDATE country_provinces SET lat = 35.572, lon = 51.820 WHERE country_id = 'iran' AND id = 'tehran';
UPDATE country_provinces SET lat = 32.577, lon = 41.387 WHERE country_id = 'iraq' AND id = 'baghdad';
UPDATE country_provinces SET lat = 31.851, lon = 42.882 WHERE country_id = 'iraq' AND id = 'basra';
UPDATE country_provinces SET lat = 36.028, lon = 43.112 WHERE country_id = 'iraq' AND id = 'dhi-qar';
UPDATE country_provinces SET lat = 36.092, lon = 43.881 WHERE country_id = 'iraq' AND id = 'erbil';
UPDATE country_provinces SET lat = 33.197, lon = 44.474 WHERE country_id = 'iraq' AND id = 'karbala';
UPDATE country_provinces SET lat = 36.016, lon = 42.461 WHERE country_id = 'iraq' AND id = 'nineveh';
UPDATE country_provinces SET lat = 31.565, lon = 34.820 WHERE country_id = 'israel' AND id = 'galilee';
UPDATE country_provinces SET lat = 31.565, lon = 34.820 WHERE country_id = 'israel' AND id = 'haifa';
UPDATE country_provinces SET lat = 31.972, lon = 34.970 WHERE country_id = 'israel' AND id = 'jerusalem';
UPDATE country_provinces SET lat = 31.565, lon = 34.820 WHERE country_id = 'israel' AND id = 'negev';
UPDATE country_provinces SET lat = 32.070, lon = 34.823 WHERE country_id = 'israel' AND id = 'tel-aviv';
UPDATE country_provinces SET lat = 43.265, lon = 12.220 WHERE country_id = 'italy' AND id = 'campania';
UPDATE country_provinces SET lat = 42.335, lon = 12.933 WHERE country_id = 'italy' AND id = 'emilia-romagna';
UPDATE country_provinces SET lat = 42.155, lon = 12.570 WHERE country_id = 'italy' AND id = 'lazio';
UPDATE country_provinces SET lat = 41.134, lon = 15.464 WHERE country_id = 'italy' AND id = 'lombardy';
UPDATE country_provinces SET lat = 41.134, lon = 15.464 WHERE country_id = 'italy' AND id = 'piedmont';
UPDATE country_provinces SET lat = 43.265, lon = 12.220 WHERE country_id = 'italy' AND id = 'sicily';
UPDATE country_provinces SET lat = 41.134, lon = 15.464 WHERE country_id = 'italy' AND id = 'tuscany';
UPDATE country_provinces SET lat = 43.265, lon = 12.220 WHERE country_id = 'italy' AND id = 'veneto';
UPDATE country_provinces SET lat = 35.633, lon = 138.349 WHERE country_id = 'japan' AND id = 'aichi';
UPDATE country_provinces SET lat = 43.738, lon = 143.722 WHERE country_id = 'japan' AND id = 'hokkaido';
UPDATE country_provinces SET lat = 36.572, lon = 137.739 WHERE country_id = 'japan' AND id = 'kansai';
UPDATE country_provinces SET lat = 36.572, lon = 137.739 WHERE country_id = 'japan' AND id = 'kanto';
UPDATE country_provinces SET lat = 37.601, lon = 140.766 WHERE country_id = 'japan' AND id = 'kyushu';
UPDATE country_provinces SET lat = 36.572, lon = 137.739 WHERE country_id = 'japan' AND id = 'osaka';
UPDATE country_provinces SET lat = 36.153, lon = 136.127 WHERE country_id = 'japan' AND id = 'tohoku';
UPDATE country_provinces SET lat = 37.601, lon = 140.766 WHERE country_id = 'japan' AND id = 'tokyo';
UPDATE country_provinces SET lat = 29.572, lon = 47.676 WHERE country_id = 'kuwait' AND id = 'ahmadi';
UPDATE country_provinces SET lat = 29.572, lon = 47.676 WHERE country_id = 'kuwait' AND id = 'capital';
UPDATE country_provinces SET lat = 29.572, lon = 47.676 WHERE country_id = 'kuwait' AND id = 'hawalli';
UPDATE country_provinces SET lat = 3.102, lon = 101.820 WHERE country_id = 'malaysia' AND id = 'johor';
UPDATE country_provinces SET lat = 3.142, lon = 101.697 WHERE country_id = 'malaysia' AND id = 'kuala-lumpur';
UPDATE country_provinces SET lat = 5.348, lon = 100.458 WHERE country_id = 'malaysia' AND id = 'penang';
UPDATE country_provinces SET lat = 3.102, lon = 101.820 WHERE country_id = 'malaysia' AND id = 'sabah';
UPDATE country_provinces SET lat = 2.584, lon = 113.525 WHERE country_id = 'malaysia' AND id = 'sarawak';
UPDATE country_provinces SET lat = 3.267, lon = 101.523 WHERE country_id = 'malaysia' AND id = 'selangor';
UPDATE country_provinces SET lat = 19.627, lon = -100.090 WHERE country_id = 'mexico' AND id = 'baja-california';
UPDATE country_provinces SET lat = 19.575, lon = -99.160 WHERE country_id = 'mexico' AND id = 'jalisco';
UPDATE country_provinces SET lat = 21.176, lon = -101.955 WHERE country_id = 'mexico' AND id = 'mexico-city';
UPDATE country_provinces SET lat = 25.568, lon = -99.963 WHERE country_id = 'mexico' AND id = 'nuevo-leon';
UPDATE country_provinces SET lat = 20.254, lon = -104.266 WHERE country_id = 'mexico' AND id = 'puebla';
UPDATE country_provinces SET lat = 19.456, lon = -96.974 WHERE country_id = 'mexico' AND id = 'veracruz';
UPDATE country_provinces SET lat = 23.307, lon = -99.361 WHERE country_id = 'mexico' AND id = 'yucatan';
UPDATE country_provinces SET lat = 8.114, lon = 7.007 WHERE country_id = 'nigeria' AND id = 'abuja';
UPDATE country_provinces SET lat = 10.693, lon = 7.974 WHERE country_id = 'nigeria' AND id = 'kaduna';
UPDATE country_provinces SET lat = 10.022, lon = 7.229 WHERE country_id = 'nigeria' AND id = 'kano';
UPDATE country_provinces SET lat = 7.736, lon = 8.177 WHERE country_id = 'nigeria' AND id = 'lagos';
UPDATE country_provinces SET lat = 10.778, lon = 6.249 WHERE country_id = 'nigeria' AND id = 'rivers';
UPDATE country_provinces SET lat = 39.105, lon = 125.874 WHERE country_id = 'north-korea' AND id = 'hamgyong';
UPDATE country_provinces SET lat = 39.105, lon = 125.874 WHERE country_id = 'north-korea' AND id = 'hwanghae';
UPDATE country_provinces SET lat = 39.105, lon = 125.874 WHERE country_id = 'north-korea' AND id = 'pyongan';
UPDATE country_provinces SET lat = 38.999, lon = 125.930 WHERE country_id = 'north-korea' AND id = 'pyongyang';
UPDATE country_provinces SET lat = 21.322, lon = 56.539 WHERE country_id = 'oman' AND id = 'dhofar';
UPDATE country_provinces SET lat = 21.322, lon = 56.539 WHERE country_id = 'oman' AND id = 'muscat';
UPDATE country_provinces SET lat = 21.322, lon = 56.539 WHERE country_id = 'oman' AND id = 'nizwa';
UPDATE country_provinces SET lat = 21.322, lon = 56.539 WHERE country_id = 'oman' AND id = 'sohar';
UPDATE country_provinces SET lat = 28.459, lon = 66.272 WHERE country_id = 'pakistan' AND id = 'balochistan';
UPDATE country_provinces SET lat = 33.805, lon = 73.169 WHERE country_id = 'pakistan' AND id = 'gilgit';
UPDATE country_provinces SET lat = 34.896, lon = 71.697 WHERE country_id = 'pakistan' AND id = 'islamabad';
UPDATE country_provinces SET lat = 33.539, lon = 73.539 WHERE country_id = 'pakistan' AND id = 'khyber';
UPDATE country_provinces SET lat = 34.194, lon = 72.836 WHERE country_id = 'pakistan' AND id = 'punjab';
UPDATE country_provinces SET lat = 26.024, lon = 68.767 WHERE country_id = 'pakistan' AND id = 'sindh';
UPDATE country_provinces SET lat = 53.020, lon = 21.023 WHERE country_id = 'poland' AND id = 'greater-poland';
UPDATE country_provinces SET lat = 52.256, lon = 20.123 WHERE country_id = 'poland' AND id = 'lesser-poland';
UPDATE country_provinces SET lat = 52.116, lon = 20.599 WHERE country_id = 'poland' AND id = 'lodz';
UPDATE country_provinces SET lat = 53.426, lon = 21.312 WHERE country_id = 'poland' AND id = 'lublin';
UPDATE country_provinces SET lat = 50.401, lon = 21.069 WHERE country_id = 'poland' AND id = 'mazovia';
UPDATE country_provinces SET lat = 53.421, lon = 16.809 WHERE country_id = 'poland' AND id = 'pomerania';
UPDATE country_provinces SET lat = 51.968, lon = 17.645 WHERE country_id = 'poland' AND id = 'silesia';
UPDATE country_provinces SET lat = 25.763, lon = 51.341 WHERE country_id = 'qatar' AND id = 'al-khor';
UPDATE country_provinces SET lat = 25.402, lon = 51.431 WHERE country_id = 'qatar' AND id = 'al-rayyan';
UPDATE country_provinces SET lat = 25.402, lon = 51.431 WHERE country_id = 'qatar' AND id = 'doha';
UPDATE country_provinces SET lat = 56.547, lon = 42.193 WHERE country_id = 'russia' AND id = 'central';
UPDATE country_provinces SET lat = 54.374, lon = 32.682 WHERE country_id = 'russia' AND id = 'far-east';
UPDATE country_provinces SET lat = 53.659, lon = 35.423 WHERE country_id = 'russia' AND id = 'moscow';
UPDATE country_provinces SET lat = 58.368, lon = 38.764 WHERE country_id = 'russia' AND id = 'north-caucasus';
UPDATE country_provinces SET lat = 54.374, lon = 32.682 WHERE country_id = 'russia' AND id = 'siberia';
UPDATE country_provinces SET lat = 56.996, lon = 35.487 WHERE country_id = 'russia' AND id = 'spb';
UPDATE country_provinces SET lat = 55.103, lon = 36.446 WHERE country_id = 'russia' AND id = 'tatarstan';
UPDATE country_provinces SET lat = 57.021, lon = 33.012 WHERE country_id = 'russia' AND id = 'urals';
UPDATE country_provinces SET lat = 20.105, lon = 44.505 WHERE country_id = 'saudi-arabia' AND id = 'asir';
UPDATE country_provinces SET lat = 22.884, lon = 50.049 WHERE country_id = 'saudi-arabia' AND id = 'eastern';
UPDATE country_provinces SET lat = 23.274, lon = 43.582 WHERE country_id = 'saudi-arabia' AND id = 'mecca';
UPDATE country_provinces SET lat = 24.938, lon = 47.055 WHERE country_id = 'saudi-arabia' AND id = 'medina';
UPDATE country_provinces SET lat = 24.756, lon = 46.109 WHERE country_id = 'saudi-arabia' AND id = 'qassim';
UPDATE country_provinces SET lat = 23.345, lon = 46.232 WHERE country_id = 'saudi-arabia' AND id = 'riyadh';
UPDATE country_provinces SET lat = 1.346, lon = 103.680 WHERE country_id = 'singapore' AND id = 'central';
UPDATE country_provinces SET lat = 1.346, lon = 103.680 WHERE country_id = 'singapore' AND id = 'jurong';
UPDATE country_provinces SET lat = 1.346, lon = 103.680 WHERE country_id = 'singapore' AND id = 'woodlands';
UPDATE country_provinces SET lat = -31.827, lon = 26.231 WHERE country_id = 'south-africa' AND id = 'eastern-cape';
UPDATE country_provinces SET lat = -27.682, lon = 29.994 WHERE country_id = 'south-africa' AND id = 'gauteng';
UPDATE country_provinces SET lat = -29.036, lon = 31.117 WHERE country_id = 'south-africa' AND id = 'kwazulu-natal';
UPDATE country_provinces SET lat = -23.522, lon = 29.003 WHERE country_id = 'south-africa' AND id = 'limpopo';
UPDATE country_provinces SET lat = -33.008, lon = 20.599 WHERE country_id = 'south-africa' AND id = 'western-cape';
UPDATE country_provinces SET lat = 36.743, lon = 128.976 WHERE country_id = 'south-korea' AND id = 'busan';
UPDATE country_provinces SET lat = 36.681, lon = 127.344 WHERE country_id = 'south-korea' AND id = 'chungcheong';
UPDATE country_provinces SET lat = 37.596, lon = 126.849 WHERE country_id = 'south-korea' AND id = 'gangwon';
UPDATE country_provinces SET lat = 37.738, lon = 127.842 WHERE country_id = 'south-korea' AND id = 'gyeongsang';
UPDATE country_provinces SET lat = 37.596, lon = 126.849 WHERE country_id = 'south-korea' AND id = 'incheon';
UPDATE country_provinces SET lat = 37.596, lon = 126.849 WHERE country_id = 'south-korea' AND id = 'jeolla';
UPDATE country_provinces SET lat = 35.416, lon = 128.493 WHERE country_id = 'south-korea' AND id = 'seoul';
UPDATE country_provinces SET lat = 40.820, lon = -4.631 WHERE country_id = 'spain' AND id = 'andalusia';
UPDATE country_provinces SET lat = 42.773, lon = -6.332 WHERE country_id = 'spain' AND id = 'basque';
UPDATE country_provinces SET lat = 37.205, lon = -3.934 WHERE country_id = 'spain' AND id = 'canary';
UPDATE country_provinces SET lat = 40.797, lon = -3.762 WHERE country_id = 'spain' AND id = 'castile';
UPDATE country_provinces SET lat = 39.911, lon = -2.018 WHERE country_id = 'spain' AND id = 'catalonia';
UPDATE country_provinces SET lat = 40.538, lon = -2.824 WHERE country_id = 'spain' AND id = 'galicia';
UPDATE country_provinces SET lat = 40.797, lon = -3.762 WHERE country_id = 'spain' AND id = 'madrid';
UPDATE country_provinces SET lat = 39.911, lon = -2.018 WHERE country_id = 'spain' AND id = 'valencia';
UPDATE country_provinces SET lat = 14.791, lon = 100.995 WHERE country_id = 'thailand' AND id = 'bangkok';
UPDATE country_provinces SET lat = 16.096, lon = 102.378 WHERE country_id = 'thailand' AND id = 'chiang-mai';
UPDATE country_provinces SET lat = 16.009, lon = 100.730 WHERE country_id = 'thailand' AND id = 'khon-kaen';
UPDATE country_provinces SET lat = 14.791, lon = 100.995 WHERE country_id = 'thailand' AND id = 'phuket';
UPDATE country_provinces SET lat = 6.813, lon = 100.593 WHERE country_id = 'thailand' AND id = 'songkhla';
UPDATE country_provinces SET lat = 39.411, lon = 34.570 WHERE country_id = 'turkey' AND id = 'ankara';
UPDATE country_provinces SET lat = 40.261, lon = 30.402 WHERE country_id = 'turkey' AND id = 'antalya';
UPDATE country_provinces SET lat = 39.794, lon = 32.826 WHERE country_id = 'turkey' AND id = 'diyarbakir';
UPDATE country_provinces SET lat = 37.086, lon = 37.384 WHERE country_id = 'turkey' AND id = 'gaziantep';
UPDATE country_provinces SET lat = 41.214, lon = 28.579 WHERE country_id = 'turkey' AND id = 'istanbul';
UPDATE country_provinces SET lat = 38.483, lon = 27.307 WHERE country_id = 'turkey' AND id = 'izmir';
UPDATE country_provinces SET lat = 40.848, lon = 34.923 WHERE country_id = 'turkey' AND id = 'konya';
UPDATE country_provinces SET lat = 37.128, lon = 33.163 WHERE country_id = 'turkey' AND id = 'trabzon';
UPDATE country_provinces SET lat = 24.008, lon = 54.644 WHERE country_id = 'uae' AND id = 'abu-dhabi';
UPDATE country_provinces SET lat = 24.586, lon = 54.670 WHERE country_id = 'uae' AND id = 'al-ain';
UPDATE country_provinces SET lat = 24.586, lon = 54.670 WHERE country_id = 'uae' AND id = 'dubai';
UPDATE country_provinces SET lat = 24.586, lon = 54.670 WHERE country_id = 'uae' AND id = 'sharjah';
UPDATE country_provinces SET lat = 49.904, lon = 25.812 WHERE country_id = 'ukraine' AND id = 'dnipro';
UPDATE country_provinces SET lat = 48.035, lon = 37.667 WHERE country_id = 'ukraine' AND id = 'donetsk';
UPDATE country_provinces SET lat = 50.557, lon = 29.921 WHERE country_id = 'ukraine' AND id = 'kharkiv';
UPDATE country_provinces SET lat = 47.628, lon = 30.811 WHERE country_id = 'ukraine' AND id = 'kyiv';
UPDATE country_provinces SET lat = 49.711, lon = 23.907 WHERE country_id = 'ukraine' AND id = 'lviv';
UPDATE country_provinces SET lat = 50.294, lon = 30.411 WHERE country_id = 'ukraine' AND id = 'odesa';
UPDATE country_provinces SET lat = 51.290, lon = 25.352 WHERE country_id = 'ukraine' AND id = 'zaporizhzhia';
UPDATE country_provinces SET lat = 52.407, lon = -1.119 WHERE country_id = 'united-kingdom' AND id = 'england';
UPDATE country_provinces SET lat = 51.097, lon = -1.238 WHERE country_id = 'united-kingdom' AND id = 'london';
UPDATE country_provinces SET lat = 51.896, lon = -4.788 WHERE country_id = 'united-kingdom' AND id = 'northern-ireland';
UPDATE country_provinces SET lat = 52.790, lon = -3.088 WHERE country_id = 'united-kingdom' AND id = 'scotland';
UPDATE country_provinces SET lat = 51.097, lon = -1.238 WHERE country_id = 'united-kingdom' AND id = 'wales';
UPDATE country_provinces SET lat = 37.040, lon = -119.029 WHERE country_id = 'united-states' AND id = 'california';
UPDATE country_provinces SET lat = 37.426, lon = -78.588 WHERE country_id = 'united-states' AND id = 'florida';
UPDATE country_provinces SET lat = 32.661, lon = -83.458 WHERE country_id = 'united-states' AND id = 'georgia';
UPDATE country_provinces SET lat = 38.960, lon = -86.771 WHERE country_id = 'united-states' AND id = 'illinois';
UPDATE country_provinces SET lat = 41.607, lon = -78.464 WHERE country_id = 'united-states' AND id = 'new-york';
UPDATE country_provinces SET lat = 37.672, lon = -77.220 WHERE country_id = 'united-states' AND id = 'ohio';
UPDATE country_provinces SET lat = 46.746, lon = -88.947 WHERE country_id = 'united-states' AND id = 'pennsylvania';
UPDATE country_provinces SET lat = 31.404, lon = -99.086 WHERE country_id = 'united-states' AND id = 'texas';
UPDATE country_provinces SET lat = 38.902, lon = -77.020 WHERE country_id = 'united-states' AND id = 'washington';
UPDATE country_provinces SET lat = 20.898, lon = 105.868 WHERE country_id = 'vietnam' AND id = 'can-tho';
UPDATE country_provinces SET lat = 16.106, lon = 108.099 WHERE country_id = 'vietnam' AND id = 'da-nang';
UPDATE country_provinces SET lat = 20.759, lon = 105.459 WHERE country_id = 'vietnam' AND id = 'haiphong';
UPDATE country_provinces SET lat = 20.898, lon = 105.868 WHERE country_id = 'vietnam' AND id = 'hanoi';
UPDATE country_provinces SET lat = 18.426, lon = 105.183 WHERE country_id = 'vietnam' AND id = 'ho-chi-minh';

CREATE TABLE IF NOT EXISTS country_assets_new (
	country_id TEXT NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
	id TEXT NOT NULL,
	province_id TEXT NOT NULL,
	kind TEXT NOT NULL CHECK (kind IN (
		'refinery', 'power-plant', 'port', 'airport', 'barracks', 'capital',
		'water', 'telecom', 'hospital', 'university', 'factory', 'dam', 'rail'
	)),
	name_fa TEXT NOT NULL,
	health INTEGER NOT NULL DEFAULT 100,
	hits INTEGER NOT NULL DEFAULT 0,
	destroyed_at INTEGER,
	repaired_at INTEGER,
	lat REAL,
	lon REAL,
	PRIMARY KEY (country_id, id)
);

INSERT INTO country_assets_new (country_id, id, province_id, kind, name_fa, health, hits, destroyed_at, repaired_at, lat, lon)
SELECT country_id, id, province_id, kind, name_fa, health, hits, destroyed_at, repaired_at, NULL, NULL FROM country_assets;
DROP TABLE country_assets;
ALTER TABLE country_assets_new RENAME TO country_assets;
CREATE INDEX IF NOT EXISTS idx_assets_country ON country_assets (country_id, kind);

INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES
	('afghanistan', 's2-airport-1', 'badakhshan', 'airport', 'فرودگاه بدخشان', 100, 34.903, 68.050),
	('afghanistan', 's2-airport-2', 'balkh', 'airport', 'فرودگاه بلخ', 100, 34.562, 66.011),
	('afghanistan', 's2-airport-3', 'herat', 'airport', 'فرودگاه هرات', 100, 34.046, 62.190),
	('afghanistan', 's2-power-plant-4', 'kabul', 'power-plant', 'نیروگاه کابل', 100, 34.598, 69.407),
	('afghanistan', 's2-power-plant-5', 'kandahar', 'power-plant', 'نیروگاه قندهار', 100, 31.165, 65.600),
	('afghanistan', 's2-power-plant-6', 'nangarhar', 'power-plant', 'نیروگاه ننگرهار', 100, 34.170, 70.333),
	('afghanistan', 's2-refinery-7', 'badakhshan', 'refinery', 'پالایشگاه بدخشان', 100, 34.646, 68.196),
	('afghanistan', 's2-refinery-8', 'balkh', 'refinery', 'پالایشگاه بلخ', 100, 34.741, 66.247),
	('afghanistan', 's2-port-9', 'badakhshan', 'port', 'بندر بدخشان', 100, 34.949, 69.555),
	('afghanistan', 's2-port-10', 'badakhshan', 'port', 'بندر بدخشان', 100, 36.057, 69.773),
	('afghanistan', 's2-water-11', 'herat', 'water', 'تصفیه‌خانه آب هرات', 100, 34.170, 62.288),
	('afghanistan', 's2-water-12', 'kabul', 'water', 'تصفیه‌خانه آب کابل', 100, 34.679, 69.271),
	('afghanistan', 's2-telecom-13', 'kandahar', 'telecom', 'مرکز مخابرات قندهار', 100, 31.020, 65.537),
	('afghanistan', 's2-telecom-14', 'nangarhar', 'telecom', 'مرکز مخابرات ننگرهار', 100, 34.127, 70.485),
	('afghanistan', 's2-hospital-15', 'badakhshan', 'hospital', 'بیمارستان بدخشان', 100, 34.802, 68.220),
	('afghanistan', 's2-hospital-16', 'balkh', 'hospital', 'بیمارستان بلخ', 100, 34.744, 66.089),
	('afghanistan', 's2-university-17', 'herat', 'university', 'دانشگاه هرات', 100, 34.100, 62.000),
	('afghanistan', 's2-university-18', 'kabul', 'university', 'دانشگاه کابل', 100, 34.403, 69.377),
	('afghanistan', 's2-factory-19', 'kandahar', 'factory', 'کارخانه قندهار', 100, 31.161, 65.798),
	('afghanistan', 's2-factory-20', 'nangarhar', 'factory', 'کارخانه ننگرهار', 100, 34.367, 70.312),
	('afghanistan', 's2-dam-21', 'badakhshan', 'dam', 'سد بدخشان', 100, 34.599, 68.004),
	('afghanistan', 's2-rail-22', 'balkh', 'rail', 'ایستگاه راه‌آهن بلخ', 100, 34.556, 66.318),
	('afghanistan', 's2-barracks-23', 'herat', 'barracks', 'پادگان هرات', 100, 34.264, 62.060),
	('afghanistan', 's2-barracks-24', 'kabul', 'barracks', 'پادگان کابل', 100, 34.589, 69.198),
	('afghanistan', 's2-barracks-25', 'kandahar', 'barracks', 'پادگان قندهار', 100, 31.107, 65.626),
	('afghanistan', 's2-barracks-26', 'nangarhar', 'barracks', 'پادگان ننگرهار', 100, 34.352, 70.378),
	('argentina', 's2-airport-1', 'buenos-aires', 'airport', 'فرودگاه بوئنوس آیرس', 100, -33.172, -61.381),
	('argentina', 's2-airport-2', 'cordoba', 'airport', 'فرودگاه کوردوبا', 100, -35.281, -58.836),
	('argentina', 's2-airport-3', 'mendoza', 'airport', 'فرودگاه مندوزا', 100, -34.876, -68.772),
	('argentina', 's2-power-plant-4', 'patagonia', 'power-plant', 'نیروگاه پاتاگونیا', 100, -36.321, -58.250),
	('argentina', 's2-power-plant-5', 'santa-fe', 'power-plant', 'نیروگاه سانتافه', 100, -26.577, -54.062),
	('argentina', 's2-power-plant-6', 'tucuman', 'power-plant', 'نیروگاه توکومان', 100, -26.485, -64.205),
	('argentina', 's2-refinery-7', 'buenos-aires', 'refinery', 'پالایشگاه بوئنوس آیرس', 100, -33.430, -61.234),
	('argentina', 's2-refinery-8', 'cordoba', 'refinery', 'پالایشگاه کوردوبا', 100, -35.102, -58.600),
	('argentina', 's2-port-9', 'buenos-aires', 'port', 'بندر بوئنوس آیرس', 100, -34.698, -59.260),
	('argentina', 's2-port-10', 'buenos-aires', 'port', 'بندر بوئنوس آیرس', 100, -36.004, -57.646),
	('argentina', 's2-water-11', 'mendoza', 'water', 'تصفیه‌خانه آب مندوزا', 100, -34.751, -68.674),
	('argentina', 's2-water-12', 'patagonia', 'water', 'تصفیه‌خانه آب پاتاگونیا', 100, -36.240, -58.386),
	('argentina', 's2-telecom-13', 'santa-fe', 'telecom', 'مرکز مخابرات سانتافه', 100, -26.722, -54.124),
	('argentina', 's2-telecom-14', 'tucuman', 'telecom', 'مرکز مخابرات توکومان', 100, -26.529, -64.053),
	('argentina', 's2-hospital-15', 'buenos-aires', 'hospital', 'بیمارستان بوئنوس آیرس', 100, -33.273, -61.211),
	('argentina', 's2-hospital-16', 'cordoba', 'hospital', 'بیمارستان کوردوبا', 100, -35.099, -58.758),
	('argentina', 's2-university-17', 'mendoza', 'university', 'دانشگاه مندوزا', 100, -34.821, -68.962),
	('argentina', 's2-university-18', 'patagonia', 'university', 'دانشگاه پاتاگونیا', 100, -36.517, -58.279),
	('argentina', 's2-factory-19', 'santa-fe', 'factory', 'کارخانه سانتافه', 100, -26.581, -53.864),
	('argentina', 's2-factory-20', 'tucuman', 'factory', 'کارخانه توکومان', 100, -26.289, -64.226),
	('argentina', 's2-dam-21', 'buenos-aires', 'dam', 'سد بوئنوس آیرس', 100, -33.476, -61.427),
	('argentina', 's2-rail-22', 'cordoba', 'rail', 'ایستگاه راه‌آهن کوردوبا', 100, -35.287, -58.529),
	('argentina', 's2-barracks-23', 'mendoza', 'barracks', 'پادگان مندوزا', 100, -34.657, -68.902),
	('argentina', 's2-barracks-24', 'patagonia', 'barracks', 'پادگان پاتاگونیا', 100, -36.330, -58.459),
	('argentina', 's2-barracks-25', 'santa-fe', 'barracks', 'پادگان سانتافه', 100, -26.634, -54.035),
	('argentina', 's2-barracks-26', 'tucuman', 'barracks', 'پادگان توکومان', 100, -26.303, -64.160),
	('australia', 's2-airport-1', 'canberra', 'airport', 'فرودگاه قلمرو پایتخت', 100, -36.941, 149.090),
	('australia', 's2-airport-2', 'new-south-wales', 'airport', 'فرودگاه نیو ساوت ولز', 100, -31.738, 145.268),
	('australia', 's2-airport-3', 'queensland', 'airport', 'فرودگاه کوئینزلند', 100, -22.669, 144.360),
	('australia', 's2-power-plant-4', 'victoria', 'power-plant', 'نیروگاه ویکتوریا', 100, -32.899, 148.736),
	('australia', 's2-power-plant-5', 'western-australia', 'power-plant', 'نیروگاه استرالیای غربی', 100, -25.838, 126.056),
	('australia', 's2-power-plant-6', 'canberra', 'power-plant', 'نیروگاه قلمرو پایتخت', 100, -37.212, 148.997),
	('australia', 's2-refinery-7', 'new-south-wales', 'refinery', 'پالایشگاه نیو ساوت ولز', 100, -31.796, 145.549),
	('australia', 's2-refinery-8', 'queensland', 'refinery', 'پالایشگاه کوئینزلند', 100, -22.384, 144.381),
	('australia', 's2-port-9', 'canberra', 'port', 'بندر قلمرو پایتخت', 100, -34.851, 149.455),
	('australia', 's2-port-10', 'canberra', 'port', 'بندر قلمرو پایتخت', 100, -36.704, 149.861),
	('australia', 's2-water-11', 'victoria', 'water', 'تصفیه‌خانه آب ویکتوریا', 100, -33.002, 148.755),
	('australia', 's2-water-12', 'western-australia', 'water', 'تصفیه‌خانه آب استرالیای غربی', 100, -25.806, 126.156),
	('australia', 's2-telecom-13', 'canberra', 'telecom', 'مرکز مخابرات قلمرو پایتخت', 100, -37.117, 148.952),
	('australia', 's2-telecom-14', 'new-south-wales', 'telecom', 'مرکز مخابرات نیو ساوت ولز', 100, -31.852, 145.460),
	('australia', 's2-hospital-15', 'queensland', 'hospital', 'بیمارستان کوئینزلند', 100, -22.464, 144.449),
	('australia', 's2-hospital-16', 'victoria', 'hospital', 'بیمارستان ویکتوریا', 100, -32.837, 148.520),
	('australia', 's2-university-17', 'western-australia', 'university', 'دانشگاه استرالیای غربی', 100, -26.060, 126.023),
	('australia', 's2-university-18', 'canberra', 'university', 'دانشگاه قلمرو پایتخت', 100, -37.217, 149.221),
	('australia', 's2-factory-19', 'new-south-wales', 'factory', 'کارخانه نیو ساوت ولز', 100, -31.573, 145.524),
	('australia', 's2-factory-20', 'queensland', 'factory', 'کارخانه کوئینزلند', 100, -22.436, 144.164),
	('australia', 's2-dam-21', 'victoria', 'dam', 'سد ویکتوریا', 100, -33.124, 148.530),
	('australia', 's2-rail-22', 'western-australia', 'rail', 'ایستگاه راه‌آهن استرالیای غربی', 100, -26.013, 126.306),
	('australia', 's2-barracks-23', 'canberra', 'barracks', 'پادگان قلمرو پایتخت', 100, -37.030, 149.041),
	('australia', 's2-barracks-24', 'new-south-wales', 'barracks', 'پادگان نیو ساوت ولز', 100, -31.627, 145.353),
	('australia', 's2-barracks-25', 'queensland', 'barracks', 'پادگان کوئینزلند', 100, -22.451, 144.229),
	('australia', 's2-barracks-26', 'victoria', 'barracks', 'پادگان ویکتوریا', 100, -32.908, 148.526),
	('australia', 's2-barracks-27', 'western-australia', 'barracks', 'پادگان استرالیای غربی', 100, -25.896, 126.083),
	('azerbaijan', 's2-airport-1', 'baku', 'airport', 'فرودگاه باکو', 100, 40.803, 48.656);
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES
	('azerbaijan', 's2-airport-2', 'ganja', 'airport', 'فرودگاه گنجه', 100, 39.514, 48.330),
	('azerbaijan', 's2-airport-3', 'lankaran', 'airport', 'فرودگاه لنکران', 100, 41.521, 46.649),
	('azerbaijan', 's2-power-plant-4', 'nakhchivan', 'power-plant', 'نیروگاه نخجوان', 100, 40.546, 49.335),
	('azerbaijan', 's2-power-plant-5', 'sheki', 'power-plant', 'نیروگاه شکی', 100, 41.251, 47.028),
	('azerbaijan', 's2-power-plant-6', 'baku', 'power-plant', 'نیروگاه باکو', 100, 40.533, 48.562),
	('azerbaijan', 's2-refinery-7', 'ganja', 'refinery', 'پالایشگاه گنجه', 100, 39.456, 48.611),
	('azerbaijan', 's2-refinery-8', 'lankaran', 'refinery', 'پالایشگاه لنکران', 100, 41.807, 46.671),
	('azerbaijan', 's2-port-9', 'baku', 'port', 'بندر باکو', 100, 40.302, 48.977),
	('azerbaijan', 's2-port-10', 'baku', 'port', 'بندر باکو', 100, 40.476, 46.573),
	('azerbaijan', 's2-water-11', 'nakhchivan', 'water', 'تصفیه‌خانه آب نخجوان', 100, 40.443, 49.354),
	('azerbaijan', 's2-water-12', 'sheki', 'water', 'تصفیه‌خانه آب شکی', 100, 41.283, 47.127),
	('azerbaijan', 's2-telecom-13', 'baku', 'telecom', 'مرکز مخابرات باکو', 100, 40.627, 48.518),
	('azerbaijan', 's2-telecom-14', 'ganja', 'telecom', 'مرکز مخابرات گنجه', 100, 39.400, 48.523),
	('azerbaijan', 's2-hospital-15', 'lankaran', 'hospital', 'بیمارستان لنکران', 100, 41.727, 46.738),
	('azerbaijan', 's2-hospital-16', 'nakhchivan', 'hospital', 'بیمارستان نخجوان', 100, 40.607, 49.119),
	('azerbaijan', 's2-university-17', 'sheki', 'university', 'دانشگاه شکی', 100, 41.030, 46.994),
	('azerbaijan', 's2-university-18', 'baku', 'university', 'دانشگاه باکو', 100, 40.528, 48.786),
	('azerbaijan', 's2-factory-19', 'ganja', 'factory', 'کارخانه گنجه', 100, 39.679, 48.586),
	('azerbaijan', 's2-factory-20', 'lankaran', 'factory', 'کارخانه لنکران', 100, 41.754, 46.453),
	('azerbaijan', 's2-dam-21', 'nakhchivan', 'dam', 'سد نخجوان', 100, 40.321, 49.129),
	('azerbaijan', 's2-rail-22', 'sheki', 'rail', 'ایستگاه راه‌آهن شکی', 100, 41.076, 47.277),
	('azerbaijan', 's2-barracks-23', 'baku', 'barracks', 'پادگان باکو', 100, 40.715, 48.607),
	('azerbaijan', 's2-barracks-24', 'ganja', 'barracks', 'پادگان گنجه', 100, 39.625, 48.415),
	('azerbaijan', 's2-barracks-25', 'lankaran', 'barracks', 'پادگان لنکران', 100, 41.739, 46.519),
	('azerbaijan', 's2-barracks-26', 'nakhchivan', 'barracks', 'پادگان نخجوان', 100, 40.537, 49.126),
	('azerbaijan', 's2-barracks-27', 'sheki', 'barracks', 'پادگان شکی', 100, 41.193, 47.054),
	('brazil', 's2-airport-1', 'amazonas', 'airport', 'فرودگاه آمازوناس', 100, -4.037, -64.793),
	('brazil', 's2-airport-2', 'bahia', 'airport', 'فرودگاه باهیا', 100, -12.518, -41.862),
	('brazil', 's2-airport-3', 'brasilia', 'airport', 'فرودگاه برازیلیا', 100, -15.845, -47.903),
	('brazil', 's2-power-plant-4', 'minas-gerais', 'power-plant', 'نیروگاه میناس ژرایس', 100, -18.357, -44.519),
	('brazil', 's2-power-plant-5', 'rio-de-janeiro', 'power-plant', 'نیروگاه ریودوژانیرو', 100, -21.455, -41.598),
	('brazil', 's2-power-plant-6', 'sao-paulo', 'power-plant', 'نیروگاه سائوپائولو', 100, -22.131, -48.177),
	('brazil', 's2-refinery-7', 'amazonas', 'refinery', 'پالایشگاه آمازوناس', 100, -4.295, -64.647),
	('brazil', 's2-refinery-8', 'bahia', 'refinery', 'پالایشگاه باهیا', 100, -12.339, -41.626),
	('brazil', 's2-port-9', 'amazonas', 'port', 'بندر آمازوناس', 100, -15.351, -47.605),
	('brazil', 's2-port-10', 'amazonas', 'port', 'بندر آمازوناس', 100, -17.204, -47.268),
	('brazil', 's2-water-11', 'brasilia', 'water', 'تصفیه‌خانه آب برازیلیا', 100, -15.720, -47.805),
	('brazil', 's2-water-12', 'minas-gerais', 'water', 'تصفیه‌خانه آب میناس ژرایس', 100, -18.277, -44.655),
	('brazil', 's2-telecom-13', 'rio-de-janeiro', 'telecom', 'مرکز مخابرات ریودوژانیرو', 100, -21.600, -41.661),
	('brazil', 's2-telecom-14', 'sao-paulo', 'telecom', 'مرکز مخابرات سائوپائولو', 100, -22.175, -48.025),
	('brazil', 's2-hospital-15', 'amazonas', 'hospital', 'بیمارستان آمازوناس', 100, -4.138, -64.623),
	('brazil', 's2-hospital-16', 'bahia', 'hospital', 'بیمارستان باهیا', 100, -12.336, -41.784),
	('brazil', 's2-university-17', 'brasilia', 'university', 'دانشگاه برازیلیا', 100, -15.790, -48.093),
	('brazil', 's2-university-18', 'minas-gerais', 'university', 'دانشگاه میناس ژرایس', 100, -18.553, -44.548),
	('brazil', 's2-factory-19', 'rio-de-janeiro', 'factory', 'کارخانه ریودوژانیرو', 100, -21.459, -41.400),
	('brazil', 's2-factory-20', 'sao-paulo', 'factory', 'کارخانه سائوپائولو', 100, -21.935, -48.199),
	('brazil', 's2-dam-21', 'amazonas', 'dam', 'سد آمازوناس', 100, -4.341, -64.839),
	('brazil', 's2-rail-22', 'bahia', 'rail', 'ایستگاه راه‌آهن باهیا', 100, -12.524, -41.555),
	('brazil', 's2-barracks-23', 'brasilia', 'barracks', 'پادگان برازیلیا', 100, -15.626, -48.033),
	('brazil', 's2-barracks-24', 'minas-gerais', 'barracks', 'پادگان میناس ژرایس', 100, -18.366, -44.728),
	('brazil', 's2-barracks-25', 'rio-de-janeiro', 'barracks', 'پادگان ریودوژانیرو', 100, -21.512, -41.572),
	('brazil', 's2-barracks-26', 'sao-paulo', 'barracks', 'پادگان سائوپائولو', 100, -21.949, -48.133),
	('canada', 's2-airport-1', 'alberta', 'airport', 'فرودگاه آلبرتا', 100, 55.325, -114.530),
	('canada', 's2-airport-2', 'british-columbia', 'airport', 'فرودگاه بریتیش کلمبیا', 100, 54.510, -123.846),
	('canada', 's2-airport-3', 'ontario', 'airport', 'فرودگاه انتاریو', 100, 49.841, -85.664),
	('canada', 's2-power-plant-4', 'prairies', 'power-plant', 'نیروگاه پریری', 100, 45.535, -73.995),
	('canada', 's2-power-plant-5', 'quebec', 'power-plant', 'نیروگاه کبک', 100, 53.993, -72.187),
	('canada', 's2-power-plant-6', 'alberta', 'power-plant', 'نیروگاه آلبرتا', 100, 55.055, -114.624),
	('canada', 's2-refinery-7', 'british-columbia', 'refinery', 'پالایشگاه بریتیش کلمبیا', 100, 54.452, -123.566),
	('canada', 's2-refinery-8', 'ontario', 'refinery', 'پالایشگاه انتاریو', 100, 50.127, -85.643),
	('canada', 's2-port-9', 'alberta', 'port', 'بندر آلبرتا', 100, 45.849, -75.274),
	('canada', 's2-port-10', 'alberta', 'port', 'بندر آلبرتا', 100, 46.957, -75.014),
	('canada', 's2-water-11', 'prairies', 'water', 'تصفیه‌خانه آب پریری', 100, 45.432, -73.976),
	('canada', 's2-water-12', 'quebec', 'water', 'تصفیه‌خانه آب کبک', 100, 54.025, -72.087),
	('canada', 's2-telecom-13', 'alberta', 'telecom', 'مرکز مخابرات آلبرتا', 100, 55.149, -114.669),
	('canada', 's2-telecom-14', 'british-columbia', 'telecom', 'مرکز مخابرات بریتیش کلمبیا', 100, 54.396, -123.654),
	('canada', 's2-hospital-15', 'ontario', 'hospital', 'بیمارستان انتاریو', 100, 50.047, -85.575),
	('canada', 's2-hospital-16', 'prairies', 'hospital', 'بیمارستان پریری', 100, 45.597, -74.210),
	('canada', 's2-university-17', 'quebec', 'university', 'دانشگاه کبک', 100, 53.771, -72.220),
	('canada', 's2-university-18', 'alberta', 'university', 'دانشگاه آلبرتا', 100, 55.050, -114.400),
	('canada', 's2-factory-19', 'british-columbia', 'factory', 'کارخانه بریتیش کلمبیا', 100, 54.675, -123.590),
	('canada', 's2-factory-20', 'ontario', 'factory', 'کارخانه انتاریو', 100, 50.074, -85.860),
	('canada', 's2-dam-21', 'prairies', 'dam', 'سد پریری', 100, 45.311, -74.200),
	('canada', 's2-rail-22', 'quebec', 'rail', 'ایستگاه راه‌آهن کبک', 100, 53.818, -71.938),
	('canada', 's2-barracks-23', 'alberta', 'barracks', 'پادگان آلبرتا', 100, 55.237, -114.579),
	('canada', 's2-barracks-24', 'british-columbia', 'barracks', 'پادگان بریتیش کلمبیا', 100, 54.621, -123.761),
	('canada', 's2-barracks-25', 'ontario', 'barracks', 'پادگان انتاریو', 100, 50.059, -85.794),
	('canada', 's2-barracks-26', 'prairies', 'barracks', 'پادگان پریری', 100, 45.526, -74.204),
	('canada', 's2-barracks-27', 'quebec', 'barracks', 'پادگان کبک', 100, 53.935, -72.161),
	('china', 's2-airport-1', 'beijing', 'airport', 'فرودگاه پکن', 100, 39.375, 115.510);
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES
	('china', 's2-airport-2', 'guangdong', 'airport', 'فرودگاه گوانگدونگ', 100, 23.206, 112.736),
	('china', 's2-airport-3', 'henan', 'airport', 'فرودگاه هنان', 100, 33.507, 112.779),
	('china', 's2-power-plant-4', 'hunan', 'power-plant', 'نیروگاه هونان', 100, 27.230, 109.749),
	('china', 's2-power-plant-5', 'manchuria', 'power-plant', 'نیروگاه منچوری', 100, 40.816, 113.370),
	('china', 's2-power-plant-6', 'shanghai', 'power-plant', 'نیروگاه شانگهای', 100, 37.896, 115.190),
	('china', 's2-refinery-7', 'sichuan', 'refinery', 'پالایشگاه سیچوان', 100, 30.652, 103.305),
	('china', 's2-refinery-8', 'xinjiang', 'refinery', 'پالایشگاه سینکیانگ', 100, 41.222, 85.246),
	('china', 's2-port-9', 'beijing', 'port', 'بندر پکن', 100, 40.349, 116.785),
	('china', 's2-port-10', 'beijing', 'port', 'بندر پکن', 100, 38.496, 117.182),
	('china', 's2-water-11', 'beijing', 'water', 'تصفیه‌خانه آب پکن', 100, 39.192, 115.688),
	('china', 's2-water-12', 'guangdong', 'water', 'تصفیه‌خانه آب گوانگدونگ', 100, 23.407, 112.894),
	('china', 's2-telecom-13', 'henan', 'telecom', 'مرکز مخابرات هنان', 100, 33.638, 112.560),
	('china', 's2-telecom-14', 'hunan', 'telecom', 'مرکز مخابرات هونان', 100, 26.995, 109.648),
	('china', 's2-hospital-15', 'manchuria', 'hospital', 'بیمارستان منچوری', 100, 40.745, 113.616),
	('china', 's2-hospital-16', 'shanghai', 'hospital', 'بیمارستان شانگهای', 100, 38.148, 115.228),
	('china', 's2-university-17', 'sichuan', 'university', 'دانشگاه سیچوان', 100, 30.657, 103.049),
	('china', 's2-university-18', 'xinjiang', 'university', 'دانشگاه سینکیانگ', 100, 40.968, 85.274),
	('china', 's2-factory-19', 'beijing', 'factory', 'کارخانه پکن', 100, 39.340, 115.632),
	('china', 's2-factory-20', 'guangdong', 'factory', 'کارخانه گوانگدونگ', 100, 23.332, 112.755),
	('china', 's2-dam-21', 'henan', 'dam', 'سد هنان', 100, 33.510, 112.652),
	('china', 's2-rail-22', 'hunan', 'rail', 'ایستگاه راه‌آهن هونان', 100, 27.104, 109.763),
	('china', 's2-barracks-23', 'manchuria', 'barracks', 'پادگان منچوری', 100, 40.758, 113.396),
	('china', 's2-barracks-24', 'shanghai', 'barracks', 'پادگان شانگهای', 100, 38.078, 115.234),
	('egypt', 's2-airport-1', 'alexandria', 'airport', 'فرودگاه اسکندریه', 100, 30.982, 29.768),
	('egypt', 's2-airport-2', 'cairo', 'airport', 'فرودگاه قاهره', 100, 28.592, 31.263),
	('egypt', 's2-airport-3', 'delta', 'airport', 'فرودگاه دلتا', 100, 29.480, 29.399),
	('egypt', 's2-power-plant-4', 'giza', 'power-plant', 'نیروگاه جیزه', 100, 30.869, 30.226),
	('egypt', 's2-power-plant-5', 'sinai', 'power-plant', 'نیروگاه سینا', 100, 28.235, 30.125),
	('egypt', 's2-power-plant-6', 'upper-egypt', 'power-plant', 'نیروگاه صعید', 100, 30.869, 31.666),
	('egypt', 's2-refinery-7', 'alexandria', 'refinery', 'پالایشگاه اسکندریه', 100, 30.725, 29.914),
	('egypt', 's2-refinery-8', 'cairo', 'refinery', 'پالایشگاه قاهره', 100, 28.771, 31.499),
	('egypt', 's2-port-9', 'alexandria', 'port', 'بندر اسکندریه', 100, 30.449, 31.535),
	('egypt', 's2-port-10', 'alexandria', 'port', 'بندر اسکندریه', 100, 28.596, 31.892),
	('egypt', 's2-water-11', 'delta', 'water', 'تصفیه‌خانه آب دلتا', 100, 29.604, 29.497),
	('egypt', 's2-water-12', 'giza', 'water', 'تصفیه‌خانه آب جیزه', 100, 30.950, 30.091),
	('egypt', 's2-telecom-13', 'sinai', 'telecom', 'مرکز مخابرات سینا', 100, 28.090, 30.062),
	('egypt', 's2-telecom-14', 'upper-egypt', 'telecom', 'مرکز مخابرات صعید', 100, 30.826, 31.818),
	('egypt', 's2-hospital-15', 'alexandria', 'hospital', 'بیمارستان اسکندریه', 100, 30.881, 29.938),
	('egypt', 's2-hospital-16', 'cairo', 'hospital', 'بیمارستان قاهره', 100, 28.774, 31.341),
	('egypt', 's2-university-17', 'delta', 'university', 'دانشگاه دلتا', 100, 29.534, 29.209),
	('egypt', 's2-university-18', 'giza', 'university', 'دانشگاه جیزه', 100, 30.673, 30.197),
	('egypt', 's2-factory-19', 'sinai', 'factory', 'کارخانه سینا', 100, 28.231, 30.323),
	('egypt', 's2-factory-20', 'upper-egypt', 'factory', 'کارخانه صعید', 100, 31.066, 31.644),
	('egypt', 's2-dam-21', 'alexandria', 'dam', 'سد اسکندریه', 100, 30.678, 29.722),
	('egypt', 's2-rail-22', 'cairo', 'rail', 'ایستگاه راه‌آهن قاهره', 100, 28.586, 31.570),
	('egypt', 's2-barracks-23', 'delta', 'barracks', 'پادگان دلتا', 100, 29.698, 29.269),
	('egypt', 's2-barracks-24', 'giza', 'barracks', 'پادگان جیزه', 100, 30.860, 30.017),
	('egypt', 's2-barracks-25', 'sinai', 'barracks', 'پادگان سینا', 100, 28.178, 30.151),
	('egypt', 's2-barracks-26', 'upper-egypt', 'barracks', 'پادگان صعید', 100, 31.051, 31.710),
	('france', 's2-airport-1', 'alsace', 'airport', 'فرودگاه آلزاس', 100, 46.851, 4.091),
	('france', 's2-airport-2', 'auvergne-rhone-alpes', 'airport', 'فرودگاه اوورنی-رون-آلپ', 100, 50.659, 2.204),
	('france', 's2-airport-3', 'brittany', 'airport', 'فرودگاه برتانی', 100, 48.578, 2.754),
	('france', 's2-power-plant-4', 'ile-de-france', 'power-plant', 'نیروگاه ایل-دو-فرانس', 100, 48.900, 6.334),
	('france', 's2-power-plant-5', 'normandy', 'power-plant', 'نیروگاه نرماندی', 100, 48.596, 1.814),
	('france', 's2-power-plant-6', 'nouvelle-aquitaine', 'power-plant', 'نیروگاه نوول-آکیتن', 100, 48.899, -0.025),
	('france', 's2-refinery-7', 'occitanie', 'refinery', 'پالایشگاه اکسیتانی', 100, 48.364, 0.776),
	('france', 's2-refinery-8', 'provence', 'refinery', 'پالایشگاه پروانس', 100, 48.113, 2.868),
	('france', 's2-port-9', 'alsace', 'port', 'بندر آلزاس', 100, 49.349, 2.859),
	('france', 's2-port-10', 'alsace', 'port', 'بندر آلزاس', 100, 47.496, 3.312),
	('france', 's2-water-11', 'alsace', 'water', 'تصفیه‌خانه آب آلزاس', 100, 46.669, 4.270),
	('france', 's2-water-12', 'auvergne-rhone-alpes', 'water', 'تصفیه‌خانه آب اوورنی-رون-آلپ', 100, 50.860, 2.362),
	('france', 's2-telecom-13', 'brittany', 'telecom', 'مرکز مخابرات برتانی', 100, 48.709, 2.534),
	('france', 's2-telecom-14', 'ile-de-france', 'telecom', 'مرکز مخابرات ایل-دو-فرانس', 100, 48.666, 6.233),
	('france', 's2-hospital-15', 'normandy', 'hospital', 'بیمارستان نرماندی', 100, 48.526, 2.060),
	('france', 's2-hospital-16', 'nouvelle-aquitaine', 'hospital', 'بیمارستان نوول-آکیتن', 100, 49.151, 0.013),
	('france', 's2-university-17', 'occitanie', 'university', 'دانشگاه اکسیتانی', 100, 48.370, 0.520),
	('france', 's2-university-18', 'provence', 'university', 'دانشگاه پروانس', 100, 47.859, 2.895),
	('france', 's2-factory-19', 'alsace', 'factory', 'کارخانه آلزاس', 100, 46.816, 4.213),
	('france', 's2-factory-20', 'auvergne-rhone-alpes', 'factory', 'کارخانه اوورنی-رون-آلپ', 100, 50.784, 2.223),
	('france', 's2-dam-21', 'brittany', 'dam', 'سد برتانی', 100, 48.581, 2.627),
	('france', 's2-rail-22', 'ile-de-france', 'rail', 'ایستگاه راه‌آهن ایل-دو-فرانس', 100, 48.774, 6.348),
	('france', 's2-barracks-23', 'normandy', 'barracks', 'پادگان نرماندی', 100, 48.538, 1.841),
	('france', 's2-barracks-24', 'nouvelle-aquitaine', 'barracks', 'پادگان نوول-آکیتن', 100, 49.081, 0.019),
	('germany', 's2-airport-1', 'baden-wurttemberg', 'airport', 'فرودگاه بادن-وورتمبرگ', 100, 48.695, 9.029),
	('germany', 's2-airport-2', 'bavaria', 'airport', 'فرودگاه بایرن', 100, 48.900, 11.257),
	('germany', 's2-airport-3', 'berlin', 'airport', 'فرودگاه برلین', 100, 52.351, 13.468),
	('germany', 's2-power-plant-4', 'hamburg', 'power-plant', 'نیروگاه هامبورگ', 100, 47.924, 9.039),
	('germany', 's2-power-plant-5', 'hesse', 'power-plant', 'نیروگاه هسن', 100, 53.026, 13.239),
	('germany', 's2-power-plant-6', 'lower-saxony', 'power-plant', 'نیروگاه نیدرزاکسن', 100, 53.207, 9.196),
	('germany', 's2-refinery-7', 'nrw', 'refinery', 'پالایشگاه نوردراین-وستفالن', 100, 52.400, 13.329);
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES
	('germany', 's2-refinery-8', 'saxony', 'refinery', 'پالایشگاه زاکسن', 100, 52.201, 11.594),
	('germany', 's2-port-9', 'baden-wurttemberg', 'port', 'بندر بادن-وورتمبرگ', 100, 52.949, 13.899),
	('germany', 's2-port-10', 'baden-wurttemberg', 'port', 'بندر بادن-وورتمبرگ', 100, 51.096, 14.384),
	('germany', 's2-water-11', 'baden-wurttemberg', 'water', 'تصفیه‌خانه آب بادن-وورتمبرگ', 100, 48.512, 9.208),
	('germany', 's2-water-12', 'bavaria', 'water', 'تصفیه‌خانه آب بایرن', 100, 49.100, 11.415),
	('germany', 's2-telecom-13', 'berlin', 'telecom', 'مرکز مخابرات برلین', 100, 52.481, 13.248),
	('germany', 's2-telecom-14', 'hamburg', 'telecom', 'مرکز مخابرات هامبورگ', 100, 47.689, 8.937),
	('germany', 's2-hospital-15', 'hesse', 'hospital', 'بیمارستان هسن', 100, 52.956, 13.485),
	('germany', 's2-hospital-16', 'lower-saxony', 'hospital', 'بیمارستان نیدرزاکسن', 100, 53.459, 9.234),
	('germany', 's2-university-17', 'nrw', 'university', 'دانشگاه نوردراین-وستفالن', 100, 52.405, 13.073),
	('germany', 's2-university-18', 'saxony', 'university', 'دانشگاه زاکسن', 100, 51.947, 11.622),
	('germany', 's2-factory-19', 'baden-wurttemberg', 'factory', 'کارخانه بادن-وورتمبرگ', 100, 48.660, 9.151),
	('germany', 's2-factory-20', 'bavaria', 'factory', 'کارخانه بایرن', 100, 49.025, 11.276),
	('germany', 's2-dam-21', 'berlin', 'dam', 'سد برلین', 100, 52.353, 13.341),
	('germany', 's2-rail-22', 'hamburg', 'rail', 'ایستگاه راه‌آهن هامبورگ', 100, 47.797, 9.053),
	('germany', 's2-barracks-23', 'hesse', 'barracks', 'پادگان هسن', 100, 52.968, 13.266),
	('germany', 's2-barracks-24', 'lower-saxony', 'barracks', 'پادگان نیدرزاکسن', 100, 53.389, 9.240),
	('greece', 's2-airport-1', 'aegean', 'airport', 'فرودگاه جزایر اژه', 100, 39.529, 22.829),
	('greece', 's2-airport-2', 'attica', 'airport', 'فرودگاه آتیک', 100, 39.329, 22.695),
	('greece', 's2-airport-3', 'crete', 'airport', 'فرودگاه کرت', 100, 37.415, 22.296),
	('greece', 's2-power-plant-4', 'epirus', 'power-plant', 'نیروگاه اپیروس', 100, 38.477, 21.416),
	('greece', 's2-power-plant-5', 'macedonia', 'power-plant', 'نیروگاه مقدونیه', 100, 38.292, 23.140),
	('greece', 's2-power-plant-6', 'peloponnese', 'power-plant', 'نیروگاه پلوپونز', 100, 37.224, 22.337),
	('greece', 's2-refinery-7', 'thessaly', 'refinery', 'پالایشگاه تسالی', 100, 38.065, 23.362),
	('greece', 's2-refinery-8', 'aegean', 'refinery', 'پالایشگاه جزایر اژه', 100, 39.508, 22.931),
	('greece', 's2-port-9', 'aegean', 'port', 'بندر جزایر اژه', 100, 38.449, 24.074),
	('greece', 's2-port-10', 'aegean', 'port', 'بندر جزایر اژه', 100, 37.070, 21.705),
	('greece', 's2-water-11', 'attica', 'water', 'تصفیه‌خانه آب آتیک', 100, 39.347, 23.008),
	('greece', 's2-water-12', 'crete', 'water', 'تصفیه‌خانه آب کرت', 100, 37.723, 22.239),
	('greece', 's2-telecom-13', 'epirus', 'telecom', 'مرکز مخابرات اپیروس', 100, 38.381, 21.118),
	('greece', 's2-telecom-14', 'macedonia', 'telecom', 'مرکز مخابرات مقدونیه', 100, 38.009, 23.274),
	('greece', 's2-hospital-15', 'peloponnese', 'hospital', 'بیمارستان پلوپونز', 100, 37.394, 22.600),
	('greece', 's2-hospital-16', 'thessaly', 'hospital', 'بیمارستان تسالی', 100, 38.305, 23.160),
	('greece', 's2-university-17', 'aegean', 'university', 'دانشگاه جزایر اژه', 100, 39.277, 22.720),
	('greece', 's2-university-18', 'attica', 'university', 'دانشگاه آتیک', 100, 39.254, 22.959),
	('greece', 's2-factory-19', 'crete', 'factory', 'کارخانه کرت', 100, 37.687, 22.337),
	('greece', 's2-factory-20', 'epirus', 'factory', 'کارخانه اپیروس', 100, 38.483, 21.142),
	('greece', 's2-dam-21', 'macedonia', 'dam', 'سد مقدونیه', 100, 38.019, 23.170),
	('greece', 's2-rail-22', 'peloponnese', 'rail', 'ایستگاه راه‌آهن پلوپونز', 100, 37.289, 22.604),
	('greece', 's2-barracks-23', 'thessaly', 'barracks', 'پادگان تسالی', 100, 38.234, 23.166),
	('greece', 's2-barracks-24', 'aegean', 'barracks', 'پادگان جزایر اژه', 100, 39.440, 22.779),
	('greece', 's2-barracks-25', 'attica', 'barracks', 'پادگان آتیک', 100, 39.440, 22.779),
	('india', 's2-airport-1', 'delhi', 'airport', 'فرودگاه دهلی', 100, 29.157, 75.009),
	('india', 's2-airport-2', 'gujarat', 'airport', 'فرودگاه گجرات', 100, 22.783, 71.771),
	('india', 's2-airport-3', 'karnataka', 'airport', 'فرودگاه کارناتاکا', 100, 14.597, 76.308),
	('india', 's2-power-plant-4', 'maharashtra', 'power-plant', 'نیروگاه ماهاراشترا', 100, 19.615, 76.467),
	('india', 's2-power-plant-5', 'rajasthan', 'power-plant', 'نیروگاه راجستان', 100, 27.124, 75.037),
	('india', 's2-power-plant-6', 'tamil-nadu', 'power-plant', 'نیروگاه تامیل نادو', 100, 10.918, 78.418),
	('india', 's2-refinery-7', 'uttar-pradesh', 'refinery', 'پالایشگاه اوتار پرادش', 100, 26.946, 80.989),
	('india', 's2-refinery-8', 'west-bengal', 'refinery', 'پالایشگاه بنگال غربی', 100, 23.939, 88.044),
	('india', 's2-port-9', 'delhi', 'port', 'بندر دهلی', 100, 29.049, 77.530),
	('india', 's2-port-10', 'delhi', 'port', 'بندر دهلی', 100, 27.196, 77.883),
	('india', 's2-water-11', 'delhi', 'water', 'تصفیه‌خانه آب دهلی', 100, 28.974, 75.187),
	('india', 's2-water-12', 'gujarat', 'water', 'تصفیه‌خانه آب گجرات', 100, 22.984, 71.929),
	('india', 's2-telecom-13', 'karnataka', 'telecom', 'مرکز مخابرات کارناتاکا', 100, 14.727, 76.088),
	('india', 's2-telecom-14', 'maharashtra', 'telecom', 'مرکز مخابرات ماهاراشترا', 100, 19.381, 76.366),
	('india', 's2-hospital-15', 'rajasthan', 'hospital', 'بیمارستان راجستان', 100, 27.054, 75.282),
	('india', 's2-hospital-16', 'tamil-nadu', 'hospital', 'بیمارستان تامیل نادو', 100, 11.170, 78.456),
	('india', 's2-university-17', 'uttar-pradesh', 'university', 'دانشگاه اوتار پرادش', 100, 26.952, 80.734),
	('india', 's2-university-18', 'west-bengal', 'university', 'دانشگاه بنگال غربی', 100, 23.685, 88.072),
	('india', 's2-factory-19', 'delhi', 'factory', 'کارخانه دهلی', 100, 29.122, 75.131),
	('india', 's2-factory-20', 'gujarat', 'factory', 'کارخانه گجرات', 100, 22.908, 71.790),
	('india', 's2-dam-21', 'karnataka', 'dam', 'سد کارناتاکا', 100, 14.599, 76.181),
	('india', 's2-rail-22', 'maharashtra', 'rail', 'ایستگاه راه‌آهن ماهاراشترا', 100, 19.489, 76.481),
	('india', 's2-barracks-23', 'rajasthan', 'barracks', 'پادگان راجستان', 100, 27.066, 75.063),
	('india', 's2-barracks-24', 'tamil-nadu', 'barracks', 'پادگان تامیل نادو', 100, 11.100, 78.462),
	('indonesia', 's2-airport-1', 'bali', 'airport', 'فرودگاه بالی', 100, -4.197, 104.885),
	('indonesia', 's2-airport-2', 'java', 'airport', 'فرودگاه جاوه', 100, -6.346, 106.586),
	('indonesia', 's2-airport-3', 'kalimantan', 'airport', 'فرودگاه کالیمانتان', 100, -5.023, 105.073),
	('indonesia', 's2-power-plant-4', 'papua', 'power-plant', 'نیروگاه پاپوآ', 100, -4.487, 138.854),
	('indonesia', 's2-power-plant-5', 'sulawesi', 'power-plant', 'نیروگاه سولاوسی', 100, -7.280, 107.852),
	('indonesia', 's2-power-plant-6', 'sumatra', 'power-plant', 'نیروگاه سوماترا', 100, -7.519, 107.834),
	('indonesia', 's2-refinery-7', 'bali', 'refinery', 'پالایشگاه بالی', 100, -4.455, 105.031),
	('indonesia', 's2-refinery-8', 'java', 'refinery', 'پالایشگاه جاوه', 100, -6.167, 106.823),
	('indonesia', 's2-port-9', 'bali', 'port', 'بندر بالی', 100, -6.298, 106.081),
	('indonesia', 's2-port-10', 'bali', 'port', 'بندر بالی', 100, -4.526, 105.558),
	('indonesia', 's2-water-11', 'kalimantan', 'water', 'تصفیه‌خانه آب کالیمانتان', 100, -4.899, 105.170),
	('indonesia', 's2-water-12', 'papua', 'water', 'تصفیه‌خانه آب پاپوآ', 100, -4.406, 138.718),
	('indonesia', 's2-telecom-13', 'sulawesi', 'telecom', 'مرکز مخابرات سولاوسی', 100, -7.425, 107.790),
	('indonesia', 's2-telecom-14', 'sumatra', 'telecom', 'مرکز مخابرات سوماترا', 100, -7.563, 107.986);
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES
	('indonesia', 's2-hospital-15', 'bali', 'hospital', 'بیمارستان بالی', 100, -4.299, 105.055),
	('indonesia', 's2-hospital-16', 'java', 'hospital', 'بیمارستان جاوه', 100, -6.164, 106.665),
	('indonesia', 's2-university-17', 'kalimantan', 'university', 'دانشگاه کالیمانتان', 100, -4.969, 104.883),
	('indonesia', 's2-university-18', 'papua', 'university', 'دانشگاه پاپوآ', 100, -4.682, 138.824),
	('indonesia', 's2-factory-19', 'sulawesi', 'factory', 'کارخانه سولاوسی', 100, -7.284, 108.050),
	('indonesia', 's2-factory-20', 'sumatra', 'factory', 'کارخانه سوماترا', 100, -7.323, 107.813),
	('indonesia', 's2-dam-21', 'bali', 'dam', 'سد بالی', 100, -4.502, 104.839),
	('indonesia', 's2-rail-22', 'java', 'rail', 'ایستگاه راه‌آهن جاوه', 100, -6.352, 106.894),
	('indonesia', 's2-barracks-23', 'kalimantan', 'barracks', 'پادگان کالیمانتان', 100, -4.805, 104.942),
	('indonesia', 's2-barracks-24', 'papua', 'barracks', 'پادگان پاپوآ', 100, -4.496, 138.644),
	('indonesia', 's2-barracks-25', 'sulawesi', 'barracks', 'پادگان سولاوسی', 100, -7.338, 107.879),
	('indonesia', 's2-barracks-26', 'sumatra', 'barracks', 'پادگان سوماترا', 100, -7.338, 107.879),
	('iran', 's2-airport-1', 'azerbaijan', 'airport', 'فرودگاه آذربایجان', 100, 35.136, 48.280),
	('iran', 's2-airport-2', 'fars', 'airport', 'فرودگاه فارس', 100, 29.616, 53.843),
	('iran', 's2-airport-3', 'gilan', 'airport', 'فرودگاه گیلان', 100, 35.163, 50.576),
	('iran', 's2-power-plant-4', 'isfahan', 'power-plant', 'نیروگاه اصفهان', 100, 32.611, 51.456),
	('iran', 's2-power-plant-5', 'kerman', 'power-plant', 'نیروگاه کرمان', 100, 29.043, 55.863),
	('iran', 's2-power-plant-6', 'khorasan', 'power-plant', 'نیروگاه خراسان', 100, 34.865, 48.187),
	('iran', 's2-refinery-7', 'khuzestan', 'refinery', 'پالایشگاه خوزستان', 100, 30.854, 48.284),
	('iran', 's2-refinery-8', 'sistan', 'refinery', 'پالایشگاه سیستان', 100, 34.388, 49.922),
	('iran', 's2-port-9', 'azerbaijan', 'port', 'بندر آذربایجان', 100, 36.149, 51.761),
	('iran', 's2-port-10', 'azerbaijan', 'port', 'بندر آذربایجان', 100, 34.296, 52.138),
	('iran', 's2-water-11', 'tehran', 'water', 'تصفیه‌خانه آب تهران', 100, 35.548, 51.978),
	('iran', 's2-water-12', 'azerbaijan', 'water', 'تصفیه‌خانه آب آذربایجان', 100, 35.137, 48.304),
	('iran', 's2-telecom-13', 'fars', 'telecom', 'مرکز مخابرات فارس', 100, 29.639, 53.839),
	('iran', 's2-telecom-14', 'gilan', 'telecom', 'مرکز مخابرات گیلان', 100, 35.156, 50.553),
	('iran', 's2-hospital-15', 'isfahan', 'hospital', 'بیمارستان اصفهان', 100, 32.589, 51.466),
	('iran', 's2-hospital-16', 'kerman', 'hospital', 'بیمارستان کرمان', 100, 29.056, 55.883),
	('iran', 's2-university-17', 'khorasan', 'university', 'دانشگاه خراسان', 100, 34.884, 48.171),
	('iran', 's2-university-18', 'khuzestan', 'university', 'دانشگاه خوزستان', 100, 30.837, 48.268),
	('iran', 's2-factory-19', 'sistan', 'factory', 'کارخانه سیستان', 100, 34.374, 49.942),
	('iran', 's2-factory-20', 'tehran', 'factory', 'کارخانه تهران', 100, 35.656, 51.684),
	('iran', 's2-dam-21', 'azerbaijan', 'dam', 'سد آذربایجان', 100, 34.832, 48.235),
	('iran', 's2-rail-22', 'fars', 'rail', 'ایستگاه راه‌آهن فارس', 100, 29.609, 54.151),
	('iran', 's2-barracks-23', 'gilan', 'barracks', 'پادگان گیلان', 100, 35.381, 50.445),
	('iraq', 's2-airport-1', 'baghdad', 'airport', 'فرودگاه بغداد', 100, 32.736, 41.366),
	('iraq', 's2-airport-2', 'basra', 'airport', 'فرودگاه بصره', 100, 31.810, 42.727),
	('iraq', 's2-airport-3', 'dhi-qar', 'airport', 'فرودگاه ذیقار', 100, 35.880, 43.172),
	('iraq', 's2-power-plant-4', 'erbil', 'power-plant', 'نیروگاه اربیل', 100, 36.171, 44.020),
	('iraq', 's2-power-plant-5', 'karbala', 'power-plant', 'نیروگاه کربلا', 100, 33.325, 44.377),
	('iraq', 's2-power-plant-6', 'nineveh', 'power-plant', 'نیروگاه نینوا', 100, 35.904, 42.347),
	('iraq', 's2-refinery-7', 'baghdad', 'refinery', 'پالایشگاه بغداد', 100, 32.479, 41.512),
	('iraq', 's2-refinery-8', 'basra', 'refinery', 'پالایشگاه بصره', 100, 31.988, 42.964),
	('iraq', 's2-port-9', 'baghdad', 'port', 'بندر بغداد', 100, 33.749, 44.749),
	('iraq', 's2-port-10', 'baghdad', 'port', 'بندر بغداد', 100, 31.896, 45.117),
	('iraq', 's2-water-11', 'dhi-qar', 'water', 'تصفیه‌خانه آب ذیقار', 100, 36.004, 43.270),
	('iraq', 's2-water-12', 'erbil', 'water', 'تصفیه‌خانه آب اربیل', 100, 36.252, 43.884),
	('iraq', 's2-telecom-13', 'karbala', 'telecom', 'مرکز مخابرات کربلا', 100, 33.180, 44.315),
	('iraq', 's2-telecom-14', 'nineveh', 'telecom', 'مرکز مخابرات نینوا', 100, 35.860, 42.499),
	('iraq', 's2-hospital-15', 'baghdad', 'hospital', 'بیمارستان بغداد', 100, 32.635, 41.536),
	('iraq', 's2-hospital-16', 'basra', 'hospital', 'بیمارستان بصره', 100, 31.991, 42.806),
	('iraq', 's2-university-17', 'dhi-qar', 'university', 'دانشگاه ذیقار', 100, 35.934, 42.982),
	('iraq', 's2-university-18', 'erbil', 'university', 'دانشگاه اربیل', 100, 35.975, 43.991),
	('iraq', 's2-factory-19', 'karbala', 'factory', 'کارخانه کربلا', 100, 33.321, 44.575),
	('iraq', 's2-factory-20', 'nineveh', 'factory', 'کارخانه نینوا', 100, 36.101, 42.326),
	('iraq', 's2-dam-21', 'baghdad', 'dam', 'سد بغداد', 100, 32.432, 41.320),
	('iraq', 's2-rail-22', 'basra', 'rail', 'ایستگاه راه‌آهن بصره', 100, 31.803, 43.035),
	('iraq', 's2-barracks-23', 'dhi-qar', 'barracks', 'پادگان ذیقار', 100, 36.098, 43.042),
	('iraq', 's2-barracks-24', 'erbil', 'barracks', 'پادگان اربیل', 100, 36.162, 43.811),
	('iraq', 's2-barracks-25', 'karbala', 'barracks', 'پادگان کربلا', 100, 33.267, 44.404),
	('iraq', 's2-barracks-26', 'nineveh', 'barracks', 'پادگان نینوا', 100, 36.086, 42.391),
	('israel', 's2-airport-1', 'galilee', 'airport', 'فرودگاه جلیل', 100, 31.724, 34.799),
	('israel', 's2-airport-2', 'haifa', 'airport', 'فرودگاه حیفا', 100, 31.524, 34.665),
	('israel', 's2-airport-3', 'jerusalem', 'airport', 'فرودگاه اورشلیم', 100, 31.824, 35.030),
	('israel', 's2-power-plant-4', 'negev', 'power-plant', 'نیروگاه نگب', 100, 31.644, 34.959),
	('israel', 's2-power-plant-5', 'tel-aviv', 'power-plant', 'نیروگاه تل‌آویو', 100, 32.198, 34.727),
	('israel', 's2-power-plant-6', 'galilee', 'power-plant', 'نیروگاه جلیل', 100, 31.453, 34.706),
	('israel', 's2-refinery-7', 'haifa', 'refinery', 'پالایشگاه حیفا', 100, 31.466, 34.946),
	('israel', 's2-refinery-8', 'jerusalem', 'refinery', 'پالایشگاه اورشلیم', 100, 32.109, 35.052),
	('israel', 's2-port-9', 'galilee', 'port', 'بندر جلیل', 100, 30.844, 34.564),
	('israel', 's2-port-10', 'galilee', 'port', 'بندر جلیل', 100, 33.357, 35.753),
	('israel', 's2-water-11', 'negev', 'water', 'تصفیه‌خانه آب نگب', 100, 31.541, 34.978),
	('israel', 's2-water-12', 'tel-aviv', 'water', 'تصفیه‌خانه آب تل‌آویو', 100, 32.230, 34.827),
	('israel', 's2-telecom-13', 'galilee', 'telecom', 'مرکز مخابرات جلیل', 100, 31.548, 34.661),
	('israel', 's2-telecom-14', 'haifa', 'telecom', 'مرکز مخابرات حیفا', 100, 31.410, 34.858),
	('israel', 's2-hospital-15', 'jerusalem', 'hospital', 'بیمارستان اورشلیم', 100, 32.029, 35.119),
	('israel', 's2-hospital-16', 'negev', 'hospital', 'بیمارستان نگب', 100, 31.706, 34.744),
	('israel', 's2-university-17', 'tel-aviv', 'university', 'دانشگاه تل‌آویو', 100, 31.976, 34.694),
	('israel', 's2-university-18', 'galilee', 'university', 'دانشگاه جلیل', 100, 31.449, 34.930),
	('israel', 's2-factory-19', 'haifa', 'factory', 'کارخانه حیفا', 100, 31.689, 34.921);
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES
	('israel', 's2-factory-20', 'jerusalem', 'factory', 'کارخانه اورشلیم', 100, 32.057, 34.834),
	('israel', 's2-dam-21', 'negev', 'dam', 'سد نگب', 100, 31.420, 34.753),
	('israel', 's2-rail-22', 'tel-aviv', 'rail', 'ایستگاه راه‌آهن تل‌آویو', 100, 32.023, 34.976),
	('israel', 's2-barracks-23', 'galilee', 'barracks', 'پادگان جلیل', 100, 31.635, 34.750),
	('israel', 's2-barracks-24', 'haifa', 'barracks', 'پادگان حیفا', 100, 31.635, 34.750),
	('israel', 's2-barracks-25', 'jerusalem', 'barracks', 'پادگان اورشلیم', 100, 32.042, 34.900),
	('israel', 's2-barracks-26', 'negev', 'barracks', 'پادگان نگب', 100, 31.635, 34.750),
	('israel', 's2-barracks-27', 'tel-aviv', 'barracks', 'پادگان تل‌آویو', 100, 32.140, 34.753),
	('italy', 's2-airport-1', 'campania', 'airport', 'فرودگاه کامپانیا', 100, 43.424, 12.199),
	('italy', 's2-airport-2', 'emilia-romagna', 'airport', 'فرودگاه امیلیا-رومانیا', 100, 42.294, 12.778),
	('italy', 's2-airport-3', 'lazio', 'airport', 'فرودگاه لاتزیو', 100, 42.007, 12.631),
	('italy', 's2-power-plant-4', 'lombardy', 'power-plant', 'نیروگاه لومباردی', 100, 41.213, 15.603),
	('italy', 's2-power-plant-5', 'piedmont', 'power-plant', 'نیروگاه پیمونته', 100, 41.262, 15.367),
	('italy', 's2-power-plant-6', 'sicily', 'power-plant', 'نیروگاه سیسیل', 100, 43.153, 12.106),
	('italy', 's2-refinery-7', 'tuscany', 'refinery', 'پالایشگاه توسکانی', 100, 41.035, 15.589),
	('italy', 's2-refinery-8', 'veneto', 'refinery', 'پالایشگاه ونتو', 100, 43.402, 12.302),
	('italy', 's2-port-9', 'campania', 'port', 'بندر کامپانیا', 100, 42.349, 12.899),
	('italy', 's2-port-10', 'campania', 'port', 'بندر کامپانیا', 100, 43.457, 13.143),
	('italy', 's2-water-11', 'campania', 'water', 'تصفیه‌خانه آب کامپانیا', 100, 43.241, 12.378),
	('italy', 's2-water-12', 'emilia-romagna', 'water', 'تصفیه‌خانه آب امیلیا-رومانیا', 100, 42.495, 12.936),
	('italy', 's2-telecom-13', 'lazio', 'telecom', 'مرکز مخابرات لاتزیو', 100, 42.137, 12.411),
	('italy', 's2-telecom-14', 'lombardy', 'telecom', 'مرکز مخابرات لومباردی', 100, 40.978, 15.501),
	('italy', 's2-hospital-15', 'piedmont', 'hospital', 'بیمارستان پیمونته', 100, 41.191, 15.613),
	('italy', 's2-hospital-16', 'sicily', 'hospital', 'بیمارستان سیسیل', 100, 43.406, 12.144),
	('italy', 's2-university-17', 'tuscany', 'university', 'دانشگاه توسکانی', 100, 41.040, 15.334),
	('italy', 's2-university-18', 'veneto', 'university', 'دانشگاه ونتو', 100, 43.148, 12.330),
	('italy', 's2-factory-19', 'campania', 'factory', 'کارخانه کامپانیا', 100, 43.389, 12.321),
	('italy', 's2-factory-20', 'emilia-romagna', 'factory', 'کارخانه امیلیا-رومانیا', 100, 42.420, 12.797),
	('italy', 's2-dam-21', 'lazio', 'dam', 'سد لاتزیو', 100, 42.009, 12.504),
	('italy', 's2-rail-22', 'lombardy', 'rail', 'ایستگاه راه‌آهن لومباردی', 100, 41.087, 15.617),
	('italy', 's2-barracks-23', 'piedmont', 'barracks', 'پادگان پیمونته', 100, 41.204, 15.394),
	('italy', 's2-barracks-24', 'sicily', 'barracks', 'پادگان سیسیل', 100, 43.335, 12.150),
	('japan', 's2-airport-1', 'aichi', 'airport', 'فرودگاه آیچی', 100, 35.792, 138.328),
	('japan', 's2-airport-2', 'hokkaido', 'airport', 'فرودگاه هوکایدو', 100, 43.697, 143.568),
	('japan', 's2-airport-3', 'kansai', 'airport', 'فرودگاه کانسای', 100, 36.424, 137.800),
	('japan', 's2-power-plant-4', 'kanto', 'power-plant', 'نیروگاه کانتو', 100, 36.651, 137.878),
	('japan', 's2-power-plant-5', 'kyushu', 'power-plant', 'نیروگاه کیوشو', 100, 37.729, 140.670),
	('japan', 's2-power-plant-6', 'osaka', 'power-plant', 'نیروگاه اوساکا', 100, 36.460, 137.625),
	('japan', 's2-refinery-7', 'tohoku', 'refinery', 'پالایشگاه توهوکو', 100, 36.054, 136.253),
	('japan', 's2-refinery-8', 'tokyo', 'refinery', 'پالایشگاه توکیو', 100, 37.738, 140.848),
	('japan', 's2-port-9', 'aichi', 'port', 'بندر آیچی', 100, 36.149, 140.061),
	('japan', 's2-port-10', 'aichi', 'port', 'بندر آیچی', 100, 37.257, 140.282),
	('japan', 's2-water-11', 'aichi', 'water', 'تصفیه‌خانه آب آیچی', 100, 35.609, 138.507),
	('japan', 's2-water-12', 'hokkaido', 'water', 'تصفیه‌خانه آب هوکایدو', 100, 43.898, 143.726),
	('japan', 's2-telecom-13', 'kansai', 'telecom', 'مرکز مخابرات کانسای', 100, 36.555, 137.580),
	('japan', 's2-telecom-14', 'kanto', 'telecom', 'مرکز مخابرات کانتو', 100, 36.417, 137.777),
	('japan', 's2-hospital-15', 'kyushu', 'hospital', 'بیمارستان کیوشو', 100, 37.658, 140.916),
	('japan', 's2-hospital-16', 'osaka', 'hospital', 'بیمارستان اوساکا', 100, 36.713, 137.663),
	('japan', 's2-university-17', 'tohoku', 'university', 'دانشگاه توهوکو', 100, 36.059, 135.998),
	('japan', 's2-university-18', 'tokyo', 'university', 'دانشگاه توکیو', 100, 37.484, 140.876),
	('japan', 's2-factory-19', 'aichi', 'factory', 'کارخانه آیچی', 100, 35.757, 138.451),
	('japan', 's2-factory-20', 'hokkaido', 'factory', 'کارخانه هوکایدو', 100, 43.823, 143.587),
	('japan', 's2-dam-21', 'kansai', 'dam', 'سد کانسای', 100, 36.426, 137.673),
	('japan', 's2-rail-22', 'kanto', 'rail', 'ایستگاه راه‌آهن کانتو', 100, 36.525, 137.892),
	('japan', 's2-barracks-23', 'kyushu', 'barracks', 'پادگان کیوشو', 100, 37.671, 140.696),
	('japan', 's2-barracks-24', 'osaka', 'barracks', 'پادگان اوساکا', 100, 36.642, 137.669),
	('kuwait', 's2-airport-1', 'ahmadi', 'airport', 'فرودگاه احمدی', 100, 29.731, 47.655),
	('kuwait', 's2-airport-2', 'capital', 'airport', 'فرودگاه العاصمه', 100, 29.531, 47.521),
	('kuwait', 's2-airport-3', 'hawalli', 'airport', 'فرودگاه حولی', 100, 29.424, 47.736),
	('kuwait', 's2-power-plant-4', 'ahmadi', 'power-plant', 'نیروگاه احمدی', 100, 29.651, 47.815),
	('kuwait', 's2-power-plant-5', 'capital', 'power-plant', 'نیروگاه العاصمه', 100, 29.700, 47.579),
	('kuwait', 's2-power-plant-6', 'hawalli', 'power-plant', 'نیروگاه حولی', 100, 29.460, 47.561),
	('kuwait', 's2-refinery-7', 'ahmadi', 'refinery', 'پالایشگاه احمدی', 100, 29.473, 47.801),
	('kuwait', 's2-refinery-8', 'capital', 'refinery', 'پالایشگاه العاصمه', 100, 29.709, 47.758),
	('kuwait', 's2-port-9', 'ahmadi', 'port', 'بندر احمدی', 100, 28.601, 47.848),
	('kuwait', 's2-port-10', 'ahmadi', 'port', 'بندر احمدی', 100, 29.254, 47.090),
	('kuwait', 's2-water-11', 'hawalli', 'water', 'تصفیه‌خانه آب حولی', 100, 29.548, 47.834),
	('kuwait', 's2-water-12', 'ahmadi', 'water', 'تصفیه‌خانه آب احمدی', 100, 29.732, 47.679),
	('kuwait', 's2-telecom-13', 'capital', 'telecom', 'مرکز مخابرات العاصمه', 100, 29.554, 47.517),
	('kuwait', 's2-telecom-14', 'hawalli', 'telecom', 'مرکز مخابرات حولی', 100, 29.416, 47.713),
	('kuwait', 's2-hospital-15', 'ahmadi', 'hospital', 'بیمارستان احمدی', 100, 29.629, 47.825),
	('kuwait', 's2-hospital-16', 'capital', 'hospital', 'بیمارستان العاصمه', 100, 29.713, 47.599),
	('kuwait', 's2-university-17', 'hawalli', 'university', 'دانشگاه حولی', 100, 29.478, 47.546),
	('kuwait', 's2-university-18', 'ahmadi', 'university', 'دانشگاه احمدی', 100, 29.455, 47.785),
	('kuwait', 's2-factory-19', 'capital', 'factory', 'کارخانه العاصمه', 100, 29.696, 47.777),
	('kuwait', 's2-factory-20', 'hawalli', 'factory', 'کارخانه حولی', 100, 29.657, 47.540),
	('kuwait', 's2-dam-21', 'ahmadi', 'dam', 'سد احمدی', 100, 29.426, 47.609),
	('kuwait', 's2-rail-22', 'capital', 'rail', 'ایستگاه راه‌آهن العاصمه', 100, 29.525, 47.829),
	('kuwait', 's2-barracks-23', 'hawalli', 'barracks', 'پادگان حولی', 100, 29.642, 47.606),
	('kuwait', 's2-barracks-24', 'ahmadi', 'barracks', 'پادگان احمدی', 100, 29.642, 47.606);
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES
	('kuwait', 's2-barracks-25', 'capital', 'barracks', 'پادگان العاصمه', 100, 29.642, 47.606),
	('kuwait', 's2-barracks-26', 'hawalli', 'barracks', 'پادگان حولی', 100, 29.642, 47.606),
	('kuwait', 's2-barracks-27', 'ahmadi', 'barracks', 'پادگان احمدی', 100, 29.642, 47.606),
	('kuwait', 's2-barracks-28', 'capital', 'barracks', 'پادگان العاصمه', 100, 29.642, 47.606),
	('kuwait', 's2-barracks-29', 'hawalli', 'barracks', 'پادگان حولی', 100, 29.642, 47.606),
	('malaysia', 's2-airport-1', 'johor', 'airport', 'فرودگاه جوهور', 100, 3.261, 101.800),
	('malaysia', 's2-airport-2', 'kuala-lumpur', 'airport', 'فرودگاه کوالالامپور', 100, 3.101, 101.542),
	('malaysia', 's2-airport-3', 'penang', 'airport', 'فرودگاه پنانگ', 100, 5.200, 100.519),
	('malaysia', 's2-power-plant-4', 'sabah', 'power-plant', 'نیروگاه صباح', 100, 3.181, 101.959),
	('malaysia', 's2-power-plant-5', 'sarawak', 'power-plant', 'نیروگاه ساراواک', 100, 2.711, 113.429),
	('malaysia', 's2-power-plant-6', 'selangor', 'power-plant', 'نیروگاه سلانگور', 100, 3.155, 101.409),
	('malaysia', 's2-refinery-7', 'johor', 'refinery', 'پالایشگاه جوهور', 100, 3.003, 101.946),
	('malaysia', 's2-refinery-8', 'kuala-lumpur', 'refinery', 'پالایشگاه کوالالامپور', 100, 3.279, 101.779),
	('malaysia', 's2-port-9', 'johor', 'port', 'بندر جوهور', 100, 3.549, 101.984),
	('malaysia', 's2-port-10', 'johor', 'port', 'بندر جوهور', 100, 4.657, 102.157),
	('malaysia', 's2-water-11', 'penang', 'water', 'تصفیه‌خانه آب پنانگ', 100, 5.325, 100.617),
	('malaysia', 's2-water-12', 'sabah', 'water', 'تصفیه‌خانه آب صباح', 100, 3.262, 101.823),
	('malaysia', 's2-telecom-13', 'sarawak', 'telecom', 'مرکز مخابرات ساراواک', 100, 2.566, 113.366),
	('malaysia', 's2-telecom-14', 'selangor', 'telecom', 'مرکز مخابرات سلانگور', 100, 3.111, 101.561),
	('malaysia', 's2-hospital-15', 'johor', 'hospital', 'بیمارستان جوهور', 100, 3.160, 101.969),
	('malaysia', 's2-hospital-16', 'kuala-lumpur', 'hospital', 'بیمارستان کوالالامپور', 100, 3.282, 101.621),
	('malaysia', 's2-university-17', 'penang', 'university', 'دانشگاه پنانگ', 100, 5.255, 100.329),
	('malaysia', 's2-university-18', 'sabah', 'university', 'دانشگاه صباح', 100, 2.986, 101.930),
	('malaysia', 's2-factory-19', 'sarawak', 'factory', 'کارخانه ساراواک', 100, 2.707, 113.627),
	('malaysia', 's2-factory-20', 'selangor', 'factory', 'کارخانه سلانگور', 100, 3.352, 101.387),
	('malaysia', 's2-dam-21', 'johor', 'dam', 'سد جوهور', 100, 2.957, 101.754),
	('malaysia', 's2-rail-22', 'kuala-lumpur', 'rail', 'ایستگاه راه‌آهن کوالالامپور', 100, 3.095, 101.850),
	('malaysia', 's2-barracks-23', 'penang', 'barracks', 'پادگان پنانگ', 100, 5.418, 100.388),
	('malaysia', 's2-barracks-24', 'sabah', 'barracks', 'پادگان صباح', 100, 3.172, 101.750),
	('malaysia', 's2-barracks-25', 'sarawak', 'barracks', 'پادگان ساراواک', 100, 2.654, 113.455),
	('malaysia', 's2-barracks-26', 'selangor', 'barracks', 'پادگان سلانگور', 100, 3.337, 101.453),
	('mexico', 's2-airport-1', 'baja-california', 'airport', 'فرودگاه باخا کالیفرنیا', 100, 19.785, -100.111),
	('mexico', 's2-airport-2', 'jalisco', 'airport', 'فرودگاه خالیسکو', 100, 19.534, -99.314),
	('mexico', 's2-airport-3', 'mexico-city', 'airport', 'فرودگاه مکزیکوسیتی', 100, 21.028, -101.894),
	('mexico', 's2-power-plant-4', 'nuevo-leon', 'power-plant', 'نیروگاه نوئوو لئون', 100, 25.647, -99.824),
	('mexico', 's2-power-plant-5', 'puebla', 'power-plant', 'نیروگاه پوئبلا', 100, 20.382, -104.362),
	('mexico', 's2-power-plant-6', 'veracruz', 'power-plant', 'نیروگاه وراکروز', 100, 19.344, -97.088),
	('mexico', 's2-refinery-7', 'yucatan', 'refinery', 'پالایشگاه یوکاتان', 100, 23.208, -99.236),
	('mexico', 's2-refinery-8', 'baja-california', 'refinery', 'پالایشگاه باخا کالیفرنیا', 100, 19.764, -100.009),
	('mexico', 's2-port-9', 'baja-california', 'port', 'بندر باخا کالیفرنیا', 100, 19.849, -98.796),
	('mexico', 's2-port-10', 'baja-california', 'port', 'بندر باخا کالیفرنیا', 100, 17.996, -98.464),
	('mexico', 's2-water-11', 'jalisco', 'water', 'تصفیه‌خانه آب خالیسکو', 100, 19.551, -99.002),
	('mexico', 's2-water-12', 'mexico-city', 'water', 'تصفیه‌خانه آب مکزیکوسیتی', 100, 21.336, -101.951),
	('mexico', 's2-telecom-13', 'nuevo-leon', 'telecom', 'مرکز مخابرات نوئوو لئون', 100, 25.550, -100.122),
	('mexico', 's2-telecom-14', 'puebla', 'telecom', 'مرکز مخابرات پوئبلا', 100, 20.098, -104.228),
	('mexico', 's2-hospital-15', 'veracruz', 'hospital', 'بیمارستان وراکروز', 100, 19.514, -96.824),
	('mexico', 's2-hospital-16', 'yucatan', 'hospital', 'بیمارستان یوکاتان', 100, 23.448, -99.438),
	('mexico', 's2-university-17', 'baja-california', 'university', 'دانشگاه باخا کالیفرنیا', 100, 19.533, -100.220),
	('mexico', 's2-university-18', 'jalisco', 'university', 'دانشگاه خالیسکو', 100, 19.458, -99.050),
	('mexico', 's2-factory-19', 'mexico-city', 'factory', 'کارخانه مکزیکوسیتی', 100, 21.300, -101.853),
	('mexico', 's2-factory-20', 'nuevo-leon', 'factory', 'کارخانه نوئوو لئون', 100, 25.652, -100.098),
	('mexico', 's2-dam-21', 'puebla', 'dam', 'سد پوئبلا', 100, 20.108, -104.332),
	('mexico', 's2-rail-22', 'veracruz', 'rail', 'ایستگاه راه‌آهن وراکروز', 100, 19.409, -96.821),
	('mexico', 's2-barracks-23', 'yucatan', 'barracks', 'پادگان یوکاتان', 100, 23.377, -99.431),
	('mexico', 's2-barracks-24', 'baja-california', 'barracks', 'پادگان باخا کالیفرنیا', 100, 19.697, -100.160),
	('mexico', 's2-barracks-25', 'jalisco', 'barracks', 'پادگان خالیسکو', 100, 19.645, -99.230),
	('nigeria', 's2-airport-1', 'abuja', 'airport', 'فرودگاه آبوجا', 100, 8.273, 6.987),
	('nigeria', 's2-airport-2', 'kaduna', 'airport', 'فرودگاه کادونا', 100, 10.652, 7.819),
	('nigeria', 's2-airport-3', 'kano', 'airport', 'فرودگاه کانو', 100, 9.874, 7.289),
	('nigeria', 's2-power-plant-4', 'lagos', 'power-plant', 'نیروگاه لاگوس', 100, 7.815, 8.316),
	('nigeria', 's2-power-plant-5', 'rivers', 'power-plant', 'نیروگاه ریورز', 100, 10.906, 6.152),
	('nigeria', 's2-power-plant-6', 'abuja', 'power-plant', 'نیروگاه آبوجا', 100, 8.002, 6.893),
	('nigeria', 's2-refinery-7', 'kaduna', 'refinery', 'پالایشگاه کادونا', 100, 10.594, 8.100),
	('nigeria', 's2-refinery-8', 'kano', 'refinery', 'پالایشگاه کانو', 100, 10.160, 7.311),
	('nigeria', 's2-port-9', 'abuja', 'port', 'بندر آبوجا', 100, 9.549, 7.788),
	('nigeria', 's2-port-10', 'abuja', 'port', 'بندر آبوجا', 100, 7.696, 8.108),
	('nigeria', 's2-water-11', 'lagos', 'water', 'تصفیه‌خانه آب لاگوس', 100, 7.712, 8.335),
	('nigeria', 's2-water-12', 'rivers', 'water', 'تصفیه‌خانه آب ریورز', 100, 10.938, 6.252),
	('nigeria', 's2-telecom-13', 'abuja', 'telecom', 'مرکز مخابرات آبوجا', 100, 8.097, 6.848),
	('nigeria', 's2-telecom-14', 'kaduna', 'telecom', 'مرکز مخابرات کادونا', 100, 10.538, 8.012),
	('nigeria', 's2-hospital-15', 'kano', 'hospital', 'بیمارستان کانو', 100, 10.080, 7.378),
	('nigeria', 's2-hospital-16', 'lagos', 'hospital', 'بیمارستان لاگوس', 100, 7.877, 8.101),
	('nigeria', 's2-university-17', 'rivers', 'university', 'دانشگاه ریورز', 100, 10.684, 6.119),
	('nigeria', 's2-university-18', 'abuja', 'university', 'دانشگاه آبوجا', 100, 7.998, 7.117),
	('nigeria', 's2-factory-19', 'kaduna', 'factory', 'کارخانه کادونا', 100, 10.817, 8.076),
	('nigeria', 's2-factory-20', 'kano', 'factory', 'کارخانه کانو', 100, 10.107, 7.093),
	('nigeria', 's2-dam-21', 'lagos', 'dam', 'سد لاگوس', 100, 7.591, 8.111),
	('nigeria', 's2-rail-22', 'rivers', 'rail', 'ایستگاه راه‌آهن ریورز', 100, 10.731, 6.402),
	('nigeria', 's2-barracks-23', 'abuja', 'barracks', 'پادگان آبوجا', 100, 8.184, 6.937),
	('nigeria', 's2-barracks-24', 'kaduna', 'barracks', 'پادگان کادونا', 100, 10.763, 7.904);
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES
	('nigeria', 's2-barracks-25', 'kano', 'barracks', 'پادگان کانو', 100, 10.092, 7.159),
	('nigeria', 's2-barracks-26', 'lagos', 'barracks', 'پادگان لاگوس', 100, 7.806, 8.107),
	('nigeria', 's2-barracks-27', 'rivers', 'barracks', 'پادگان ریورز', 100, 10.848, 6.179),
	('north-korea', 's2-airport-1', 'hamgyong', 'airport', 'فرودگاه هامگیونگ', 100, 39.264, 125.854),
	('north-korea', 's2-airport-2', 'hwanghae', 'airport', 'فرودگاه هوانگهه', 100, 39.064, 125.720),
	('north-korea', 's2-airport-3', 'pyongan', 'airport', 'فرودگاه پیونگان', 100, 38.957, 125.935),
	('north-korea', 's2-power-plant-4', 'pyongyang', 'power-plant', 'نیروگاه پیونگ‌یانگ', 100, 39.078, 126.069),
	('north-korea', 's2-power-plant-5', 'hamgyong', 'power-plant', 'نیروگاه هامگیونگ', 100, 39.233, 125.778),
	('north-korea', 's2-power-plant-6', 'hwanghae', 'power-plant', 'نیروگاه هوانگهه', 100, 38.993, 125.760),
	('north-korea', 's2-refinery-7', 'pyongan', 'refinery', 'پالایشگاه پیونگان', 100, 39.006, 126.000),
	('north-korea', 's2-refinery-8', 'pyongyang', 'refinery', 'پالایشگاه پیونگ‌یانگ', 100, 39.136, 126.011),
	('north-korea', 's2-port-9', 'hamgyong', 'port', 'بندر هامگیونگ', 100, 39.449, 126.180),
	('north-korea', 's2-port-10', 'hamgyong', 'port', 'بندر هامگیونگ', 100, 40.557, 126.412),
	('north-korea', 's2-water-11', 'hamgyong', 'water', 'تصفیه‌خانه آب هامگیونگ', 100, 39.081, 126.032),
	('north-korea', 's2-water-12', 'hwanghae', 'water', 'تصفیه‌خانه آب هوانگهه', 100, 39.265, 125.878),
	('north-korea', 's2-telecom-13', 'pyongan', 'telecom', 'مرکز مخابرات پیونگان', 100, 39.088, 125.715),
	('north-korea', 's2-telecom-14', 'pyongyang', 'telecom', 'مرکز مخابرات پیونگ‌یانگ', 100, 38.843, 125.967),
	('north-korea', 's2-hospital-15', 'hamgyong', 'hospital', 'بیمارستان هامگیونگ', 100, 39.163, 126.024),
	('north-korea', 's2-hospital-16', 'hwanghae', 'hospital', 'بیمارستان هوانگهه', 100, 39.246, 125.798),
	('north-korea', 's2-university-17', 'pyongan', 'university', 'دانشگاه پیونگان', 100, 39.012, 125.745),
	('north-korea', 's2-university-18', 'pyongyang', 'university', 'دانشگاه پیونگ‌یانگ', 100, 38.882, 126.039),
	('north-korea', 's2-factory-19', 'hamgyong', 'factory', 'کارخانه هامگیونگ', 100, 39.229, 125.976),
	('north-korea', 's2-factory-20', 'hwanghae', 'factory', 'کارخانه هوانگهه', 100, 39.190, 125.738),
	('north-korea', 's2-dam-21', 'pyongan', 'dam', 'سد پیونگان', 100, 38.960, 125.808),
	('north-korea', 's2-rail-22', 'pyongyang', 'rail', 'ایستگاه راه‌آهن پیونگ‌یانگ', 100, 38.951, 126.083),
	('north-korea', 's2-barracks-23', 'hamgyong', 'barracks', 'پادگان هامگیونگ', 100, 39.175, 125.804),
	('north-korea', 's2-barracks-24', 'hwanghae', 'barracks', 'پادگان هوانگهه', 100, 39.175, 125.804),
	('north-korea', 's2-barracks-25', 'pyongan', 'barracks', 'پادگان پیونگان', 100, 39.175, 125.804),
	('north-korea', 's2-barracks-26', 'pyongyang', 'barracks', 'پادگان پیونگ‌یانگ', 100, 39.069, 125.860),
	('north-korea', 's2-barracks-27', 'hamgyong', 'barracks', 'پادگان هامگیونگ', 100, 39.175, 125.804),
	('north-korea', 's2-barracks-28', 'hwanghae', 'barracks', 'پادگان هوانگهه', 100, 39.175, 125.804),
	('oman', 's2-airport-1', 'dhofar', 'airport', 'فرودگاه ظفار', 100, 21.481, 56.518),
	('oman', 's2-airport-2', 'muscat', 'airport', 'فرودگاه مسقط', 100, 21.281, 56.384),
	('oman', 's2-airport-3', 'nizwa', 'airport', 'فرودگاه نزوی', 100, 21.174, 56.599),
	('oman', 's2-power-plant-4', 'sohar', 'power-plant', 'نیروگاه صحار', 100, 21.401, 56.678),
	('oman', 's2-power-plant-5', 'dhofar', 'power-plant', 'نیروگاه ظفار', 100, 21.450, 56.443),
	('oman', 's2-power-plant-6', 'muscat', 'power-plant', 'نیروگاه مسقط', 100, 21.210, 56.425),
	('oman', 's2-refinery-7', 'nizwa', 'refinery', 'پالایشگاه نزوی', 100, 21.223, 56.665),
	('oman', 's2-refinery-8', 'sohar', 'refinery', 'پالایشگاه صحار', 100, 21.460, 56.621),
	('oman', 's2-port-9', 'dhofar', 'port', 'بندر ظفار', 100, 23.502, 57.724),
	('oman', 's2-port-10', 'dhofar', 'port', 'بندر ظفار', 100, 22.196, 59.154),
	('oman', 's2-water-11', 'dhofar', 'water', 'تصفیه‌خانه آب ظفار', 100, 21.298, 56.697),
	('oman', 's2-water-12', 'muscat', 'water', 'تصفیه‌خانه آب مسقط', 100, 21.482, 56.542),
	('oman', 's2-telecom-13', 'nizwa', 'telecom', 'مرکز مخابرات نزوی', 100, 21.305, 56.380),
	('oman', 's2-telecom-14', 'sohar', 'telecom', 'مرکز مخابرات صحار', 100, 21.167, 56.577),
	('oman', 's2-hospital-15', 'dhofar', 'hospital', 'بیمارستان ظفار', 100, 21.380, 56.688),
	('oman', 's2-hospital-16', 'muscat', 'hospital', 'بیمارستان مسقط', 100, 21.463, 56.463),
	('oman', 's2-university-17', 'nizwa', 'university', 'دانشگاه نزوی', 100, 21.228, 56.409),
	('oman', 's2-university-18', 'sohar', 'university', 'دانشگاه صحار', 100, 21.206, 56.649),
	('oman', 's2-factory-19', 'dhofar', 'factory', 'کارخانه ظفار', 100, 21.446, 56.640),
	('oman', 's2-factory-20', 'muscat', 'factory', 'کارخانه مسقط', 100, 21.407, 56.403),
	('oman', 's2-dam-21', 'nizwa', 'dam', 'سد نزوی', 100, 21.177, 56.472),
	('oman', 's2-rail-22', 'sohar', 'rail', 'ایستگاه راه‌آهن صحار', 100, 21.275, 56.692),
	('oman', 's2-barracks-23', 'dhofar', 'barracks', 'پادگان ظفار', 100, 21.392, 56.469),
	('oman', 's2-barracks-24', 'muscat', 'barracks', 'پادگان مسقط', 100, 21.392, 56.469),
	('oman', 's2-barracks-25', 'nizwa', 'barracks', 'پادگان نزوی', 100, 21.392, 56.469),
	('oman', 's2-barracks-26', 'sohar', 'barracks', 'پادگان صحار', 100, 21.392, 56.469),
	('oman', 's2-barracks-27', 'dhofar', 'barracks', 'پادگان ظفار', 100, 21.392, 56.469),
	('oman', 's2-barracks-28', 'muscat', 'barracks', 'پادگان مسقط', 100, 21.392, 56.469),
	('pakistan', 's2-airport-1', 'balochistan', 'airport', 'فرودگاه بلوچستان', 100, 28.618, 66.252),
	('pakistan', 's2-airport-2', 'gilgit', 'airport', 'فرودگاه گلگت-بلتستان', 100, 33.764, 73.015),
	('pakistan', 's2-airport-3', 'islamabad', 'airport', 'فرودگاه اسلام‌آباد', 100, 34.748, 71.757),
	('pakistan', 's2-power-plant-4', 'khyber', 'power-plant', 'نیروگاه خیبر پختونخوا', 100, 33.618, 73.679),
	('pakistan', 's2-power-plant-5', 'punjab', 'power-plant', 'نیروگاه پنجاب', 100, 34.322, 72.740),
	('pakistan', 's2-power-plant-6', 'sindh', 'power-plant', 'نیروگاه سند', 100, 25.912, 68.653),
	('pakistan', 's2-refinery-7', 'balochistan', 'refinery', 'پالایشگاه بلوچستان', 100, 28.360, 66.398),
	('pakistan', 's2-refinery-8', 'gilgit', 'refinery', 'پالایشگاه گلگت-بلتستان', 100, 33.943, 73.251),
	('pakistan', 's2-port-9', 'balochistan', 'port', 'بندر بلوچستان', 100, 34.149, 73.451),
	('pakistan', 's2-port-10', 'balochistan', 'port', 'بندر بلوچستان', 100, 32.296, 73.820),
	('pakistan', 's2-water-11', 'islamabad', 'water', 'تصفیه‌خانه آب اسلام‌آباد', 100, 34.873, 71.855),
	('pakistan', 's2-water-12', 'khyber', 'water', 'تصفیه‌خانه آب خیبر پختونخوا', 100, 33.699, 73.543),
	('pakistan', 's2-telecom-13', 'punjab', 'telecom', 'مرکز مخابرات پنجاب', 100, 34.177, 72.677),
	('pakistan', 's2-telecom-14', 'sindh', 'telecom', 'مرکز مخابرات سند', 100, 25.868, 68.805),
	('pakistan', 's2-hospital-15', 'balochistan', 'hospital', 'بیمارستان بلوچستان', 100, 28.517, 66.422),
	('pakistan', 's2-hospital-16', 'gilgit', 'hospital', 'بیمارستان گلگت-بلتستان', 100, 33.946, 73.093),
	('pakistan', 's2-university-17', 'islamabad', 'university', 'دانشگاه اسلام‌آباد', 100, 34.803, 71.567),
	('pakistan', 's2-university-18', 'khyber', 'university', 'دانشگاه خیبر پختونخوا', 100, 33.423, 73.649),
	('pakistan', 's2-factory-19', 'punjab', 'factory', 'کارخانه پنجاب', 100, 34.318, 72.938),
	('pakistan', 's2-factory-20', 'sindh', 'factory', 'کارخانه سند', 100, 26.108, 68.632),
	('pakistan', 's2-dam-21', 'balochistan', 'dam', 'سد بلوچستان', 100, 28.314, 66.206);
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES
	('pakistan', 's2-rail-22', 'gilgit', 'rail', 'ایستگاه راه‌آهن گلگت-بلتستان', 100, 33.758, 73.322),
	('pakistan', 's2-barracks-23', 'islamabad', 'barracks', 'پادگان اسلام‌آباد', 100, 34.966, 71.627),
	('pakistan', 's2-barracks-24', 'khyber', 'barracks', 'پادگان خیبر پختونخوا', 100, 33.609, 73.469),
	('pakistan', 's2-barracks-25', 'punjab', 'barracks', 'پادگان پنجاب', 100, 34.264, 72.766),
	('pakistan', 's2-barracks-26', 'sindh', 'barracks', 'پادگان سند', 100, 26.094, 68.697),
	('poland', 's2-airport-1', 'greater-poland', 'airport', 'فرودگاه لهستان بزرگ', 100, 53.179, 21.003),
	('poland', 's2-airport-2', 'lesser-poland', 'airport', 'فرودگاه لهستان کوچک', 100, 52.215, 19.968),
	('poland', 's2-airport-3', 'lodz', 'airport', 'فرودگاه لودز', 100, 51.968, 20.660),
	('poland', 's2-power-plant-4', 'lublin', 'power-plant', 'نیروگاه لوبلین', 100, 53.505, 21.452),
	('poland', 's2-power-plant-5', 'mazovia', 'power-plant', 'نیروگاه مازوویه', 100, 50.528, 20.972),
	('poland', 's2-power-plant-6', 'pomerania', 'power-plant', 'نیروگاه پومرانیا', 100, 53.309, 16.695),
	('poland', 's2-refinery-7', 'silesia', 'refinery', 'پالایشگاه سیلزی', 100, 51.869, 17.771),
	('poland', 's2-refinery-8', 'greater-poland', 'refinery', 'پالایشگاه لهستان بزرگ', 100, 53.157, 21.105),
	('poland', 's2-port-9', 'greater-poland', 'port', 'بندر لهستان بزرگ', 100, 52.649, 21.496),
	('poland', 's2-port-10', 'greater-poland', 'port', 'بندر لهستان بزرگ', 100, 50.796, 21.978),
	('poland', 's2-water-11', 'lesser-poland', 'water', 'تصفیه‌خانه آب لهستان کوچک', 100, 52.232, 20.281),
	('poland', 's2-water-12', 'lodz', 'water', 'تصفیه‌خانه آب لودز', 100, 52.276, 20.602),
	('poland', 's2-telecom-13', 'lublin', 'telecom', 'مرکز مخابرات لوبلین', 100, 53.409, 21.153),
	('poland', 's2-telecom-14', 'mazovia', 'telecom', 'مرکز مخابرات مازوویه', 100, 50.245, 21.106),
	('poland', 's2-hospital-15', 'pomerania', 'hospital', 'بیمارستان پومرانیا', 100, 53.478, 16.958),
	('poland', 's2-hospital-16', 'silesia', 'hospital', 'بیمارستان سیلزی', 100, 52.108, 17.569),
	('poland', 's2-university-17', 'greater-poland', 'university', 'دانشگاه لهستان بزرگ', 100, 52.926, 20.893),
	('poland', 's2-university-18', 'lesser-poland', 'university', 'دانشگاه لهستان کوچک', 100, 52.140, 20.232),
	('poland', 's2-factory-19', 'lodz', 'factory', 'کارخانه لودز', 100, 52.240, 20.701),
	('poland', 's2-factory-20', 'lublin', 'factory', 'کارخانه لوبلین', 100, 53.511, 21.177),
	('poland', 's2-dam-21', 'mazovia', 'dam', 'سد مازوویه', 100, 50.255, 21.002),
	('poland', 's2-rail-22', 'pomerania', 'rail', 'ایستگاه راه‌آهن پومرانیا', 100, 53.374, 16.962),
	('poland', 's2-barracks-23', 'silesia', 'barracks', 'پادگان سیلزی', 100, 52.038, 17.575),
	('poland', 's2-barracks-24', 'greater-poland', 'barracks', 'پادگان لهستان بزرگ', 100, 53.090, 20.953),
	('poland', 's2-barracks-25', 'lesser-poland', 'barracks', 'پادگان لهستان کوچک', 100, 52.326, 20.053),
	('qatar', 's2-airport-1', 'al-khor', 'airport', 'فرودگاه الخور', 100, 25.921, 51.320),
	('qatar', 's2-airport-2', 'al-rayyan', 'airport', 'فرودگاه الریان', 100, 25.361, 51.276),
	('qatar', 's2-airport-3', 'doha', 'airport', 'فرودگاه دوحه', 100, 25.254, 51.491),
	('qatar', 's2-power-plant-4', 'al-khor', 'power-plant', 'نیروگاه الخور', 100, 25.842, 51.480),
	('qatar', 's2-power-plant-5', 'al-rayyan', 'power-plant', 'نیروگاه الریان', 100, 25.530, 51.334),
	('qatar', 's2-power-plant-6', 'doha', 'power-plant', 'نیروگاه دوحه', 100, 25.290, 51.316),
	('qatar', 's2-refinery-7', 'al-khor', 'refinery', 'پالایشگاه الخور', 100, 25.664, 51.467),
	('qatar', 's2-refinery-8', 'al-rayyan', 'refinery', 'پالایشگاه الریان', 100, 25.540, 51.512),
	('qatar', 's2-port-9', 'al-khor', 'port', 'بندر الخور', 100, 25.242, 51.181),
	('qatar', 's2-port-10', 'al-khor', 'port', 'بندر الخور', 100, 26.077, 51.279),
	('qatar', 's2-water-11', 'doha', 'water', 'تصفیه‌خانه آب دوحه', 100, 25.378, 51.589),
	('qatar', 's2-water-12', 'al-khor', 'water', 'تصفیه‌خانه آب الخور', 100, 25.922, 51.344),
	('qatar', 's2-telecom-13', 'al-rayyan', 'telecom', 'مرکز مخابرات الریان', 100, 25.385, 51.272),
	('qatar', 's2-telecom-14', 'doha', 'telecom', 'مرکز مخابرات دوحه', 100, 25.247, 51.468),
	('qatar', 's2-hospital-15', 'al-khor', 'hospital', 'بیمارستان الخور', 100, 25.820, 51.490),
	('qatar', 's2-hospital-16', 'al-rayyan', 'hospital', 'بیمارستان الریان', 100, 25.543, 51.354),
	('qatar', 's2-university-17', 'doha', 'university', 'دانشگاه دوحه', 100, 25.309, 51.301),
	('qatar', 's2-university-18', 'al-khor', 'university', 'دانشگاه الخور', 100, 25.646, 51.450),
	('qatar', 's2-factory-19', 'al-rayyan', 'factory', 'کارخانه الریان', 100, 25.526, 51.532),
	('qatar', 's2-factory-20', 'doha', 'factory', 'کارخانه دوحه', 100, 25.487, 51.295),
	('qatar', 's2-dam-21', 'al-khor', 'dam', 'سد الخور', 100, 25.617, 51.274),
	('qatar', 's2-rail-22', 'al-rayyan', 'rail', 'ایستگاه راه‌آهن الریان', 100, 25.355, 51.584),
	('qatar', 's2-barracks-23', 'doha', 'barracks', 'پادگان دوحه', 100, 25.472, 51.361),
	('qatar', 's2-barracks-24', 'al-khor', 'barracks', 'پادگان الخور', 100, 25.833, 51.271),
	('qatar', 's2-barracks-25', 'al-rayyan', 'barracks', 'پادگان الریان', 100, 25.472, 51.361),
	('qatar', 's2-barracks-26', 'doha', 'barracks', 'پادگان دوحه', 100, 25.472, 51.361),
	('qatar', 's2-barracks-27', 'al-khor', 'barracks', 'پادگان الخور', 100, 25.833, 51.271),
	('qatar', 's2-barracks-28', 'al-rayyan', 'barracks', 'پادگان الریان', 100, 25.472, 51.361),
	('qatar', 's2-barracks-29', 'doha', 'barracks', 'پادگان دوحه', 100, 25.472, 51.361),
	('russia', 's2-airport-1', 'central', 'airport', 'فرودگاه ناحیه مرکزی', 100, 56.706, 42.173),
	('russia', 's2-airport-2', 'far-east', 'airport', 'فرودگاه خاور دور', 100, 54.333, 32.528),
	('russia', 's2-airport-3', 'moscow', 'airport', 'فرودگاه مسکو', 100, 53.510, 35.484),
	('russia', 's2-power-plant-4', 'north-caucasus', 'power-plant', 'نیروگاه قفقاز شمالی', 100, 58.447, 38.903),
	('russia', 's2-power-plant-5', 'siberia', 'power-plant', 'نیروگاه سیبری', 100, 54.501, 32.586),
	('russia', 's2-power-plant-6', 'spb', 'power-plant', 'نیروگاه سن‌پترزبورگ', 100, 56.884, 35.373),
	('russia', 's2-refinery-7', 'tatarstan', 'refinery', 'پالایشگاه تاتارستان', 100, 55.004, 36.571),
	('russia', 's2-refinery-8', 'urals', 'refinery', 'پالایشگاه اورال', 100, 57.158, 33.094),
	('russia', 's2-port-9', 'central', 'port', 'بندر ناحیه مرکزی', 100, 56.249, 38.145),
	('russia', 's2-port-10', 'central', 'port', 'بندر ناحیه مرکزی', 100, 54.396, 38.665),
	('russia', 's2-water-11', 'central', 'water', 'تصفیه‌خانه آب ناحیه مرکزی', 100, 56.523, 42.351),
	('russia', 's2-water-12', 'far-east', 'water', 'تصفیه‌خانه آب خاور دور', 100, 54.534, 32.686),
	('russia', 's2-telecom-13', 'moscow', 'telecom', 'مرکز مخابرات مسکو', 100, 53.641, 35.264),
	('russia', 's2-telecom-14', 'north-caucasus', 'telecom', 'مرکز مخابرات قفقاز شمالی', 100, 58.213, 38.802),
	('russia', 's2-hospital-15', 'siberia', 'hospital', 'بیمارستان سیبری', 100, 54.431, 32.832),
	('russia', 's2-hospital-16', 'spb', 'hospital', 'بیمارستان سن‌پترزبورگ', 100, 57.137, 35.411),
	('russia', 's2-university-17', 'tatarstan', 'university', 'دانشگاه تاتارستان', 100, 55.010, 36.316),
	('russia', 's2-university-18', 'urals', 'university', 'دانشگاه اورال', 100, 56.904, 33.121),
	('russia', 's2-factory-19', 'central', 'factory', 'کارخانه ناحیه مرکزی', 100, 56.671, 42.295),
	('russia', 's2-factory-20', 'far-east', 'factory', 'کارخانه خاور دور', 100, 54.458, 32.547),
	('russia', 's2-dam-21', 'moscow', 'dam', 'سد مسکو', 100, 53.513, 35.357);
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES
	('russia', 's2-rail-22', 'north-caucasus', 'rail', 'ایستگاه راه‌آهن قفقاز شمالی', 100, 58.321, 38.917),
	('russia', 's2-barracks-23', 'siberia', 'barracks', 'پادگان سیبری', 100, 54.444, 32.612),
	('russia', 's2-barracks-24', 'spb', 'barracks', 'پادگان سن‌پترزبورگ', 100, 57.066, 35.417),
	('saudi-arabia', 's2-airport-1', 'asir', 'airport', 'فرودگاه عسیر', 100, 20.264, 44.484),
	('saudi-arabia', 's2-airport-2', 'eastern', 'airport', 'فرودگاه شرقیه', 100, 22.843, 49.895),
	('saudi-arabia', 's2-airport-3', 'mecca', 'airport', 'فرودگاه مکه', 100, 23.125, 43.642),
	('saudi-arabia', 's2-power-plant-4', 'medina', 'power-plant', 'نیروگاه مدینه', 100, 25.017, 47.194),
	('saudi-arabia', 's2-power-plant-5', 'qassim', 'power-plant', 'نیروگاه قصیم', 100, 24.884, 46.012),
	('saudi-arabia', 's2-power-plant-6', 'riyadh', 'power-plant', 'نیروگاه ریاض', 100, 23.233, 46.118),
	('saudi-arabia', 's2-refinery-7', 'asir', 'refinery', 'پالایشگاه عسیر', 100, 20.006, 44.631),
	('saudi-arabia', 's2-refinery-8', 'eastern', 'refinery', 'پالایشگاه شرقیه', 100, 23.021, 50.131),
	('saudi-arabia', 's2-port-9', 'asir', 'port', 'بندر عسیر', 100, 25.149, 47.017),
	('saudi-arabia', 's2-port-10', 'asir', 'port', 'بندر عسیر', 100, 24.776, 43.906),
	('saudi-arabia', 's2-water-11', 'mecca', 'water', 'تصفیه‌خانه آب مکه', 100, 23.250, 43.740),
	('saudi-arabia', 's2-water-12', 'medina', 'water', 'تصفیه‌خانه آب مدینه', 100, 25.098, 47.058),
	('saudi-arabia', 's2-telecom-13', 'qassim', 'telecom', 'مرکز مخابرات قصیم', 100, 24.739, 45.950),
	('saudi-arabia', 's2-telecom-14', 'riyadh', 'telecom', 'مرکز مخابرات ریاض', 100, 23.190, 46.270),
	('saudi-arabia', 's2-hospital-15', 'asir', 'hospital', 'بیمارستان عسیر', 100, 20.163, 44.654),
	('saudi-arabia', 's2-hospital-16', 'eastern', 'hospital', 'بیمارستان شرقیه', 100, 23.024, 49.973),
	('saudi-arabia', 's2-university-17', 'mecca', 'university', 'دانشگاه مکه', 100, 23.180, 43.452),
	('saudi-arabia', 's2-university-18', 'medina', 'university', 'دانشگاه مدینه', 100, 24.821, 47.164),
	('saudi-arabia', 's2-factory-19', 'qassim', 'factory', 'کارخانه قصیم', 100, 24.880, 46.210),
	('saudi-arabia', 's2-factory-20', 'riyadh', 'factory', 'کارخانه ریاض', 100, 23.430, 46.096),
	('saudi-arabia', 's2-dam-21', 'asir', 'dam', 'سد عسیر', 100, 19.960, 44.438),
	('saudi-arabia', 's2-rail-22', 'eastern', 'rail', 'ایستگاه راه‌آهن شرقیه', 100, 22.837, 50.202),
	('saudi-arabia', 's2-barracks-23', 'mecca', 'barracks', 'پادگان مکه', 100, 23.344, 43.512),
	('saudi-arabia', 's2-barracks-24', 'medina', 'barracks', 'پادگان مدینه', 100, 25.008, 46.985),
	('saudi-arabia', 's2-barracks-25', 'qassim', 'barracks', 'پادگان قصیم', 100, 24.826, 46.039),
	('saudi-arabia', 's2-barracks-26', 'riyadh', 'barracks', 'پادگان ریاض', 100, 23.415, 46.162),
	('singapore', 's2-airport-1', 'central', 'airport', 'فرودگاه مرکز', 100, 1.505, 103.659),
	('singapore', 's2-airport-2', 'jurong', 'airport', 'فرودگاه جورونگ', 100, 1.306, 103.525),
	('singapore', 's2-airport-3', 'woodlands', 'airport', 'فرودگاه وودلندز', 100, 1.198, 103.740),
	('singapore', 's2-power-plant-4', 'central', 'power-plant', 'نیروگاه مرکز', 100, 1.426, 103.819),
	('singapore', 's2-power-plant-5', 'jurong', 'power-plant', 'نیروگاه جورونگ', 100, 1.474, 103.584),
	('singapore', 's2-power-plant-6', 'woodlands', 'power-plant', 'نیروگاه وودلندز', 100, 1.235, 103.566),
	('singapore', 's2-refinery-7', 'central', 'refinery', 'پالایشگاه مرکز', 100, 1.248, 103.806),
	('singapore', 's2-refinery-8', 'jurong', 'refinery', 'پالایشگاه جورونگ', 100, 1.484, 103.762),
	('singapore', 's2-port-9', 'central', 'port', 'بندر مرکز', 100, 1.369, 103.634),
	('singapore', 's2-port-10', 'central', 'port', 'بندر مرکز', 100, 1.322, 103.638),
	('singapore', 's2-water-11', 'woodlands', 'water', 'تصفیه‌خانه آب وودلندز', 100, 1.323, 103.838),
	('singapore', 's2-water-12', 'central', 'water', 'تصفیه‌خانه آب مرکز', 100, 1.506, 103.683),
	('singapore', 's2-telecom-13', 'jurong', 'telecom', 'مرکز مخابرات جورونگ', 100, 1.329, 103.521),
	('singapore', 's2-telecom-14', 'woodlands', 'telecom', 'مرکز مخابرات وودلندز', 100, 1.191, 103.718),
	('singapore', 's2-hospital-15', 'central', 'hospital', 'بیمارستان مرکز', 100, 1.404, 103.829),
	('singapore', 's2-hospital-16', 'jurong', 'hospital', 'بیمارستان جورونگ', 100, 1.487, 103.604),
	('singapore', 's2-university-17', 'woodlands', 'university', 'دانشگاه وودلندز', 100, 1.253, 103.550),
	('singapore', 's2-university-18', 'central', 'university', 'دانشگاه مرکز', 100, 1.230, 103.790),
	('singapore', 's2-factory-19', 'jurong', 'factory', 'کارخانه جورونگ', 100, 1.470, 103.781),
	('singapore', 's2-factory-20', 'woodlands', 'factory', 'کارخانه وودلندز', 100, 1.431, 103.544),
	('singapore', 's2-dam-21', 'central', 'dam', 'سد مرکز', 100, 1.201, 103.614),
	('singapore', 's2-rail-22', 'jurong', 'rail', 'ایستگاه راه‌آهن جورونگ', 100, 1.299, 103.833),
	('singapore', 's2-barracks-23', 'woodlands', 'barracks', 'پادگان وودلندز', 100, 1.416, 103.610),
	('singapore', 's2-barracks-24', 'central', 'barracks', 'پادگان مرکز', 100, 1.416, 103.610),
	('singapore', 's2-barracks-25', 'jurong', 'barracks', 'پادگان جورونگ', 100, 1.416, 103.610),
	('singapore', 's2-barracks-26', 'woodlands', 'barracks', 'پادگان وودلندز', 100, 1.416, 103.610),
	('singapore', 's2-barracks-27', 'central', 'barracks', 'پادگان مرکز', 100, 1.416, 103.610),
	('singapore', 's2-barracks-28', 'jurong', 'barracks', 'پادگان جورونگ', 100, 1.416, 103.610),
	('singapore', 's2-barracks-29', 'woodlands', 'barracks', 'پادگان وودلندز', 100, 1.416, 103.610),
	('south-africa', 's2-airport-1', 'eastern-cape', 'airport', 'فرودگاه کیپ شرقی', 100, -31.668, 26.210),
	('south-africa', 's2-airport-2', 'gauteng', 'airport', 'فرودگاه خائوتنگ', 100, -27.723, 29.840),
	('south-africa', 's2-airport-3', 'kwazulu-natal', 'airport', 'فرودگاه کوازولو-ناتال', 100, -29.184, 31.177),
	('south-africa', 's2-power-plant-4', 'limpopo', 'power-plant', 'نیروگاه لیمپوپو', 100, -23.443, 29.142),
	('south-africa', 's2-power-plant-5', 'western-cape', 'power-plant', 'نیروگاه کیپ غربی', 100, -32.880, 20.502),
	('south-africa', 's2-power-plant-6', 'eastern-cape', 'power-plant', 'نیروگاه کیپ شرقی', 100, -31.939, 26.117),
	('south-africa', 's2-refinery-7', 'gauteng', 'refinery', 'پالایشگاه خائوتنگ', 100, -27.781, 30.120),
	('south-africa', 's2-refinery-8', 'kwazulu-natal', 'refinery', 'پالایشگاه کوازولو-ناتال', 100, -28.899, 31.199),
	('south-africa', 's2-water-11', 'limpopo', 'water', 'تصفیه‌خانه آب لیمپوپو', 100, -23.546, 29.161),
	('south-africa', 's2-water-12', 'western-cape', 'water', 'تصفیه‌خانه آب کیپ غربی', 100, -32.848, 20.602),
	('south-africa', 's2-telecom-13', 'eastern-cape', 'telecom', 'مرکز مخابرات کیپ شرقی', 100, -31.844, 26.072),
	('south-africa', 's2-telecom-14', 'gauteng', 'telecom', 'مرکز مخابرات خائوتنگ', 100, -27.838, 30.032),
	('south-africa', 's2-hospital-15', 'kwazulu-natal', 'hospital', 'بیمارستان کوازولو-ناتال', 100, -28.979, 31.266),
	('south-africa', 's2-hospital-16', 'limpopo', 'hospital', 'بیمارستان لیمپوپو', 100, -23.381, 28.927),
	('south-africa', 's2-university-17', 'western-cape', 'university', 'دانشگاه کیپ غربی', 100, -33.102, 20.469),
	('south-africa', 's2-university-18', 'eastern-cape', 'university', 'دانشگاه کیپ شرقی', 100, -31.943, 26.341),
	('south-africa', 's2-factory-19', 'gauteng', 'factory', 'کارخانه خائوتنگ', 100, -27.559, 30.096),
	('south-africa', 's2-factory-20', 'kwazulu-natal', 'factory', 'کارخانه کوازولو-ناتال', 100, -28.951, 30.981),
	('south-africa', 's2-dam-21', 'limpopo', 'dam', 'سد لیمپوپو', 100, -23.667, 28.936),
	('south-africa', 's2-rail-22', 'western-cape', 'rail', 'ایستگاه راه‌آهن کیپ غربی', 100, -33.055, 20.752),
	('south-africa', 's2-barracks-23', 'eastern-cape', 'barracks', 'پادگان کیپ شرقی', 100, -31.757, 26.161),
	('south-africa', 's2-barracks-24', 'gauteng', 'barracks', 'پادگان خائوتنگ', 100, -27.612, 29.924);
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES
	('south-africa', 's2-barracks-25', 'kwazulu-natal', 'barracks', 'پادگان کوازولو-ناتال', 100, -28.966, 31.047),
	('south-africa', 's2-barracks-26', 'limpopo', 'barracks', 'پادگان لیمپوپو', 100, -23.452, 28.933),
	('south-africa', 's2-barracks-27', 'western-cape', 'barracks', 'پادگان کیپ غربی', 100, -32.938, 20.529),
	('south-korea', 's2-airport-1', 'busan', 'airport', 'فرودگاه بوسان', 100, 36.902, 128.955),
	('south-korea', 's2-airport-2', 'chungcheong', 'airport', 'فرودگاه چونگ‌چئونگ', 100, 36.640, 127.190),
	('south-korea', 's2-airport-3', 'gangwon', 'airport', 'فرودگاه گانگوان', 100, 37.448, 126.909),
	('south-korea', 's2-power-plant-4', 'gyeongsang', 'power-plant', 'نیروگاه گیونگ‌سانگ', 100, 37.817, 127.981),
	('south-korea', 's2-power-plant-5', 'incheon', 'power-plant', 'نیروگاه اینچئون', 100, 37.724, 126.752),
	('south-korea', 's2-power-plant-6', 'jeolla', 'power-plant', 'نیروگاه جئولا', 100, 37.485, 126.734),
	('south-korea', 's2-refinery-7', 'seoul', 'refinery', 'پالایشگاه سئول', 100, 35.317, 128.619),
	('south-korea', 's2-refinery-8', 'busan', 'refinery', 'پالایشگاه بوسان', 100, 36.881, 129.057),
	('south-korea', 's2-port-9', 'busan', 'port', 'بندر بوسان', 100, 38.049, 127.372),
	('south-korea', 's2-port-10', 'busan', 'port', 'بندر بوسان', 100, 36.196, 127.757),
	('south-korea', 's2-water-11', 'chungcheong', 'water', 'تصفیه‌خانه آب چونگ‌چئونگ', 100, 36.657, 127.503),
	('south-korea', 's2-water-12', 'gangwon', 'water', 'تصفیه‌خانه آب گانگوان', 100, 37.756, 126.852),
	('south-korea', 's2-telecom-13', 'gyeongsang', 'telecom', 'مرکز مخابرات گیونگ‌سانگ', 100, 37.721, 127.683),
	('south-korea', 's2-telecom-14', 'incheon', 'telecom', 'مرکز مخابرات اینچئون', 100, 37.441, 126.886),
	('south-korea', 's2-hospital-15', 'jeolla', 'hospital', 'بیمارستان جئولا', 100, 37.654, 126.998),
	('south-korea', 's2-hospital-16', 'seoul', 'hospital', 'بیمارستان سئول', 100, 35.557, 128.417),
	('south-korea', 's2-university-17', 'busan', 'university', 'دانشگاه بوسان', 100, 36.650, 128.846),
	('south-korea', 's2-university-18', 'chungcheong', 'university', 'دانشگاه چونگ‌چئونگ', 100, 36.564, 127.454),
	('south-korea', 's2-factory-19', 'gangwon', 'factory', 'کارخانه گانگوان', 100, 37.720, 126.950),
	('south-korea', 's2-factory-20', 'gyeongsang', 'factory', 'کارخانه گیونگ‌سانگ', 100, 37.823, 127.706),
	('south-korea', 's2-dam-21', 'incheon', 'dam', 'سد اینچئون', 100, 37.451, 126.782),
	('south-korea', 's2-rail-22', 'jeolla', 'rail', 'ایستگاه راه‌آهن جئولا', 100, 37.549, 127.002),
	('south-korea', 's2-barracks-23', 'seoul', 'barracks', 'پادگان سئول', 100, 35.486, 128.423),
	('south-korea', 's2-barracks-24', 'busan', 'barracks', 'پادگان بوسان', 100, 36.813, 128.906),
	('south-korea', 's2-barracks-25', 'chungcheong', 'barracks', 'پادگان چونگ‌چئونگ', 100, 36.751, 127.274),
	('spain', 's2-airport-1', 'andalusia', 'airport', 'فرودگاه اندلس', 100, 40.978, -4.651),
	('spain', 's2-airport-2', 'basque', 'airport', 'فرودگاه باسک', 100, 42.732, -6.487),
	('spain', 's2-airport-3', 'canary', 'airport', 'فرودگاه قناری', 100, 37.057, -3.874),
	('spain', 's2-power-plant-4', 'castile', 'power-plant', 'نیروگاه کاستیا', 100, 40.876, -3.622),
	('spain', 's2-power-plant-5', 'catalonia', 'power-plant', 'نیروگاه کاتالونیا', 100, 40.039, -2.114),
	('spain', 's2-power-plant-6', 'galicia', 'power-plant', 'نیروگاه گالیسیا', 100, 40.426, -2.938),
	('spain', 's2-refinery-7', 'madrid', 'refinery', 'پالایشگاه مادرید', 100, 40.698, -3.636),
	('spain', 's2-refinery-8', 'valencia', 'refinery', 'پالایشگاه والنسیا', 100, 40.048, -1.936),
	('spain', 's2-port-9', 'andalusia', 'port', 'بندر اندلس', 100, 40.849, -3.311),
	('spain', 's2-port-10', 'andalusia', 'port', 'بندر اندلس', 100, 38.996, -2.913),
	('spain', 's2-water-11', 'andalusia', 'water', 'تصفیه‌خانه آب اندلس', 100, 40.796, -4.473),
	('spain', 's2-water-12', 'basque', 'water', 'تصفیه‌خانه آب باسک', 100, 42.933, -6.329),
	('spain', 's2-telecom-13', 'canary', 'telecom', 'مرکز مخابرات قناری', 100, 37.188, -4.093),
	('spain', 's2-telecom-14', 'castile', 'telecom', 'مرکز مخابرات کاستیا', 100, 40.642, -3.724),
	('spain', 's2-hospital-15', 'catalonia', 'hospital', 'بیمارستان کاتالونیا', 100, 39.968, -1.868),
	('spain', 's2-hospital-16', 'galicia', 'hospital', 'بیمارستان گالیسیا', 100, 40.679, -2.900),
	('spain', 's2-university-17', 'madrid', 'university', 'دانشگاه مادرید', 100, 40.704, -3.891),
	('spain', 's2-university-18', 'valencia', 'university', 'دانشگاه والنسیا', 100, 39.794, -1.908),
	('spain', 's2-factory-19', 'andalusia', 'factory', 'کارخانه اندلس', 100, 40.943, -4.529),
	('spain', 's2-factory-20', 'basque', 'factory', 'کارخانه باسک', 100, 42.858, -6.468),
	('spain', 's2-dam-21', 'canary', 'dam', 'سد قناری', 100, 37.060, -4.001),
	('spain', 's2-rail-22', 'castile', 'rail', 'ایستگاه راه‌آهن کاستیا', 100, 40.750, -3.609),
	('spain', 's2-barracks-23', 'catalonia', 'barracks', 'پادگان کاتالونیا', 100, 39.981, -2.088),
	('spain', 's2-barracks-24', 'galicia', 'barracks', 'پادگان گالیسیا', 100, 40.608, -2.894),
	('thailand', 's2-airport-1', 'bangkok', 'airport', 'فرودگاه بانکوک', 100, 14.949, 100.974),
	('thailand', 's2-airport-2', 'chiang-mai', 'airport', 'فرودگاه چیانگ مای', 100, 16.055, 102.224),
	('thailand', 's2-airport-3', 'khon-kaen', 'airport', 'فرودگاه کون‌کائن', 100, 15.861, 100.790),
	('thailand', 's2-power-plant-4', 'phuket', 'power-plant', 'نیروگاه فوکت', 100, 14.870, 101.134),
	('thailand', 's2-power-plant-5', 'songkhla', 'power-plant', 'نیروگاه سونگخلا', 100, 6.941, 100.496),
	('thailand', 's2-power-plant-6', 'bangkok', 'power-plant', 'نیروگاه بانکوک', 100, 14.679, 100.880),
	('thailand', 's2-refinery-7', 'chiang-mai', 'refinery', 'پالایشگاه چیانگ مای', 100, 15.997, 102.504),
	('thailand', 's2-refinery-8', 'khon-kaen', 'refinery', 'پالایشگاه کون‌کائن', 100, 16.146, 100.812),
	('thailand', 's2-port-9', 'bangkok', 'port', 'بندر بانکوک', 100, 14.249, 100.793),
	('thailand', 's2-port-10', 'bangkok', 'port', 'بندر بانکوک', 100, 15.357, 100.973),
	('thailand', 's2-water-11', 'phuket', 'water', 'تصفیه‌خانه آب فوکت', 100, 14.767, 101.153),
	('thailand', 's2-water-12', 'songkhla', 'water', 'تصفیه‌خانه آب سونگخلا', 100, 6.973, 100.596),
	('thailand', 's2-telecom-13', 'bangkok', 'telecom', 'مرکز مخابرات بانکوک', 100, 14.773, 100.836),
	('thailand', 's2-telecom-14', 'chiang-mai', 'telecom', 'مرکز مخابرات چیانگ مای', 100, 15.940, 102.416),
	('thailand', 's2-hospital-15', 'khon-kaen', 'hospital', 'بیمارستان کون‌کائن', 100, 16.066, 100.879),
	('thailand', 's2-hospital-16', 'phuket', 'hospital', 'بیمارستان فوکت', 100, 14.931, 100.918),
	('thailand', 's2-university-17', 'songkhla', 'university', 'دانشگاه سونگخلا', 100, 6.719, 100.463),
	('thailand', 's2-university-18', 'bangkok', 'university', 'دانشگاه بانکوک', 100, 14.674, 101.104),
	('thailand', 's2-factory-19', 'chiang-mai', 'factory', 'کارخانه چیانگ مای', 100, 16.219, 102.480),
	('thailand', 's2-factory-20', 'khon-kaen', 'factory', 'کارخانه کون‌کائن', 100, 16.094, 100.594),
	('thailand', 's2-dam-21', 'phuket', 'dam', 'سد فوکت', 100, 14.645, 100.928),
	('thailand', 's2-rail-22', 'songkhla', 'rail', 'ایستگاه راه‌آهن سونگخلا', 100, 6.766, 100.746),
	('thailand', 's2-barracks-23', 'bangkok', 'barracks', 'پادگان بانکوک', 100, 14.861, 100.925),
	('thailand', 's2-barracks-24', 'chiang-mai', 'barracks', 'پادگان چیانگ مای', 100, 16.166, 102.308),
	('thailand', 's2-barracks-25', 'khon-kaen', 'barracks', 'پادگان کون‌کائن', 100, 16.079, 100.660),
	('thailand', 's2-barracks-26', 'phuket', 'barracks', 'پادگان فوکت', 100, 14.861, 100.925),
	('thailand', 's2-barracks-27', 'songkhla', 'barracks', 'پادگان سونگخلا', 100, 6.883, 100.523),
	('turkey', 's2-airport-1', 'ankara', 'airport', 'فرودگاه آنکارا', 100, 39.570, 34.550);
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES
	('turkey', 's2-airport-2', 'antalya', 'airport', 'فرودگاه آنتالیا', 100, 40.220, 30.247),
	('turkey', 's2-airport-3', 'diyarbakir', 'airport', 'فرودگاه دیاربکر', 100, 39.646, 32.887),
	('turkey', 's2-power-plant-4', 'gaziantep', 'power-plant', 'نیروگاه غازیانتپ', 100, 37.165, 37.523),
	('turkey', 's2-power-plant-5', 'istanbul', 'power-plant', 'نیروگاه استانبول', 100, 41.342, 28.482),
	('turkey', 's2-power-plant-6', 'izmir', 'power-plant', 'نیروگاه ازمیر', 100, 38.371, 27.193),
	('turkey', 's2-refinery-7', 'konya', 'refinery', 'پالایشگاه قونیه', 100, 40.749, 35.049),
	('turkey', 's2-refinery-8', 'trabzon', 'refinery', 'پالایشگاه طرابزون', 100, 37.265, 33.245),
	('turkey', 's2-port-9', 'ankara', 'port', 'بندر آنکارا', 100, 40.349, 33.285),
	('turkey', 's2-port-10', 'ankara', 'port', 'بندر آنکارا', 100, 38.496, 33.682),
	('turkey', 's2-water-11', 'ankara', 'water', 'تصفیه‌خانه آب آنکارا', 100, 39.387, 34.728),
	('turkey', 's2-water-12', 'antalya', 'water', 'تصفیه‌خانه آب آنتالیا', 100, 40.421, 30.405),
	('turkey', 's2-telecom-13', 'diyarbakir', 'telecom', 'مرکز مخابرات دیاربکر', 100, 39.777, 32.667),
	('turkey', 's2-telecom-14', 'gaziantep', 'telecom', 'مرکز مخابرات غازیانتپ', 100, 36.931, 37.422),
	('turkey', 's2-hospital-15', 'istanbul', 'hospital', 'بیمارستان استانبول', 100, 41.271, 28.728),
	('turkey', 's2-hospital-16', 'izmir', 'hospital', 'بیمارستان ازمیر', 100, 38.623, 27.231),
	('turkey', 's2-university-17', 'konya', 'university', 'دانشگاه قونیه', 100, 40.754, 34.793),
	('turkey', 's2-university-18', 'trabzon', 'university', 'دانشگاه طرابزون', 100, 37.011, 33.272),
	('turkey', 's2-factory-19', 'ankara', 'factory', 'کارخانه آنکارا', 100, 39.535, 34.672),
	('turkey', 's2-factory-20', 'antalya', 'factory', 'کارخانه آنتالیا', 100, 40.346, 30.266),
	('turkey', 's2-dam-21', 'diyarbakir', 'dam', 'سد دیاربکر', 100, 39.649, 32.760),
	('turkey', 's2-rail-22', 'gaziantep', 'rail', 'ایستگاه راه‌آهن غازیانتپ', 100, 37.039, 37.537),
	('turkey', 's2-barracks-23', 'istanbul', 'barracks', 'پادگان استانبول', 100, 41.284, 28.509),
	('turkey', 's2-barracks-24', 'izmir', 'barracks', 'پادگان ازمیر', 100, 38.553, 27.237),
	('uae', 's2-airport-1', 'abu-dhabi', 'airport', 'فرودگاه ابوظبی', 100, 24.167, 54.623),
	('uae', 's2-airport-2', 'al-ain', 'airport', 'فرودگاه العین', 100, 24.545, 54.515),
	('uae', 's2-airport-3', 'dubai', 'airport', 'فرودگاه دبی', 100, 24.438, 54.730),
	('uae', 's2-power-plant-4', 'sharjah', 'power-plant', 'نیروگاه شارجه', 100, 24.665, 54.809),
	('uae', 's2-power-plant-5', 'abu-dhabi', 'power-plant', 'نیروگاه ابوظبی', 100, 24.136, 54.548),
	('uae', 's2-power-plant-6', 'al-ain', 'power-plant', 'نیروگاه العین', 100, 24.474, 54.555),
	('uae', 's2-refinery-7', 'dubai', 'refinery', 'پالایشگاه دبی', 100, 24.487, 54.796),
	('uae', 's2-refinery-8', 'sharjah', 'refinery', 'پالایشگاه شارجه', 100, 24.724, 54.752),
	('uae', 's2-port-9', 'abu-dhabi', 'port', 'بندر ابوظبی', 100, 24.080, 55.112),
	('uae', 's2-port-10', 'abu-dhabi', 'port', 'بندر ابوظبی', 100, 23.096, 55.059),
	('uae', 's2-water-11', 'abu-dhabi', 'water', 'تصفیه‌خانه آب ابوظبی', 100, 23.984, 54.802),
	('uae', 's2-water-12', 'al-ain', 'water', 'تصفیه‌خانه آب العین', 100, 24.746, 54.673),
	('uae', 's2-telecom-13', 'dubai', 'telecom', 'مرکز مخابرات دبی', 100, 24.569, 54.511),
	('uae', 's2-telecom-14', 'sharjah', 'telecom', 'مرکز مخابرات شارجه', 100, 24.431, 54.707),
	('uae', 's2-hospital-15', 'abu-dhabi', 'hospital', 'بیمارستان ابوظبی', 100, 24.066, 54.793),
	('uae', 's2-hospital-16', 'al-ain', 'hospital', 'بیمارستان العین', 100, 24.727, 54.594),
	('uae', 's2-university-17', 'dubai', 'university', 'دانشگاه دبی', 100, 24.493, 54.540),
	('uae', 's2-university-18', 'sharjah', 'university', 'دانشگاه شارجه', 100, 24.470, 54.779),
	('uae', 's2-factory-19', 'abu-dhabi', 'factory', 'کارخانه ابوظبی', 100, 24.132, 54.745),
	('uae', 's2-factory-20', 'al-ain', 'factory', 'کارخانه العین', 100, 24.671, 54.534),
	('uae', 's2-dam-21', 'dubai', 'dam', 'سد دبی', 100, 24.441, 54.603),
	('uae', 's2-rail-22', 'sharjah', 'rail', 'ایستگاه راه‌آهن شارجه', 100, 24.539, 54.823),
	('uae', 's2-barracks-23', 'abu-dhabi', 'barracks', 'پادگان ابوظبی', 100, 24.078, 54.574),
	('uae', 's2-barracks-24', 'al-ain', 'barracks', 'پادگان العین', 100, 24.656, 54.600),
	('uae', 's2-barracks-25', 'dubai', 'barracks', 'پادگان دبی', 100, 24.656, 54.600),
	('uae', 's2-barracks-26', 'sharjah', 'barracks', 'پادگان شارجه', 100, 24.656, 54.600),
	('uae', 's2-barracks-27', 'abu-dhabi', 'barracks', 'پادگان ابوظبی', 100, 24.078, 54.574),
	('uae', 's2-barracks-28', 'al-ain', 'barracks', 'پادگان العین', 100, 24.656, 54.600),
	('ukraine', 's2-airport-1', 'dnipro', 'airport', 'فرودگاه دنیپرو', 100, 50.062, 25.791),
	('ukraine', 's2-airport-2', 'donetsk', 'airport', 'فرودگاه دونتسک', 100, 47.994, 37.513),
	('ukraine', 's2-airport-3', 'kharkiv', 'airport', 'فرودگاه خارکف', 100, 50.409, 29.981),
	('ukraine', 's2-power-plant-4', 'kyiv', 'power-plant', 'نیروگاه کیف', 100, 47.707, 30.950),
	('ukraine', 's2-power-plant-5', 'lviv', 'power-plant', 'نیروگاه لویو', 100, 49.839, 23.810),
	('ukraine', 's2-power-plant-6', 'odesa', 'power-plant', 'نیروگاه اودسا', 100, 50.182, 30.297),
	('ukraine', 's2-refinery-7', 'zaporizhzhia', 'refinery', 'پالایشگاه زاپوریژیا', 100, 51.192, 25.478),
	('ukraine', 's2-refinery-8', 'dnipro', 'refinery', 'پالایشگاه دنیپرو', 100, 50.041, 25.894),
	('ukraine', 's2-port-9', 'dnipro', 'port', 'بندر دنیپرو', 100, 50.849, 30.975),
	('ukraine', 's2-port-10', 'dnipro', 'port', 'بندر دنیپرو', 100, 48.996, 31.440),
	('ukraine', 's2-water-11', 'donetsk', 'water', 'تصفیه‌خانه آب دونتسک', 100, 48.011, 37.826),
	('ukraine', 's2-water-12', 'kharkiv', 'water', 'تصفیه‌خانه آب خارکف', 100, 50.717, 29.924),
	('ukraine', 's2-telecom-13', 'kyiv', 'telecom', 'مرکز مخابرات کیف', 100, 47.611, 30.652),
	('ukraine', 's2-telecom-14', 'lviv', 'telecom', 'مرکز مخابرات لویو', 100, 49.556, 23.944),
	('ukraine', 's2-hospital-15', 'odesa', 'hospital', 'بیمارستان اودسا', 100, 50.352, 30.561),
	('ukraine', 's2-hospital-16', 'zaporizhzhia', 'hospital', 'بیمارستان زاپوریژیا', 100, 51.431, 25.276),
	('ukraine', 's2-university-17', 'dnipro', 'university', 'دانشگاه دنیپرو', 100, 49.810, 25.682),
	('ukraine', 's2-university-18', 'donetsk', 'university', 'دانشگاه دونتسک', 100, 47.918, 37.777),
	('ukraine', 's2-factory-19', 'kharkiv', 'factory', 'کارخانه خارکف', 100, 50.681, 30.022),
	('ukraine', 's2-factory-20', 'kyiv', 'factory', 'کارخانه کیف', 100, 47.713, 30.675),
	('ukraine', 's2-dam-21', 'lviv', 'dam', 'سد لویو', 100, 49.566, 23.840),
	('ukraine', 's2-rail-22', 'odesa', 'rail', 'ایستگاه راه‌آهن اودسا', 100, 50.247, 30.564),
	('ukraine', 's2-barracks-23', 'zaporizhzhia', 'barracks', 'پادگان زاپوریژیا', 100, 51.360, 25.282),
	('ukraine', 's2-barracks-24', 'dnipro', 'barracks', 'پادگان دنیپرو', 100, 49.974, 25.742),
	('ukraine', 's2-barracks-25', 'donetsk', 'barracks', 'پادگان دونتسک', 100, 48.105, 37.597),
	('united-kingdom', 's2-airport-1', 'england', 'airport', 'فرودگاه انگلستان', 100, 52.566, -1.140),
	('united-kingdom', 's2-airport-2', 'london', 'airport', 'فرودگاه لندن', 100, 51.057, -1.392),
	('united-kingdom', 's2-airport-3', 'northern-ireland', 'airport', 'فرودگاه ایرلند شمالی', 100, 51.748, -4.728),
	('united-kingdom', 's2-power-plant-4', 'scotland', 'power-plant', 'نیروگاه اسکاتلند', 100, 52.869, -2.949);
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health, lat, lon) VALUES
	('united-kingdom', 's2-power-plant-5', 'wales', 'power-plant', 'نیروگاه ولز', 100, 51.225, -1.334),
	('united-kingdom', 's2-power-plant-6', 'england', 'power-plant', 'نیروگاه انگلستان', 100, 52.295, -1.233),
	('united-kingdom', 's2-refinery-7', 'london', 'refinery', 'پالایشگاه لندن', 100, 50.999, -1.112),
	('united-kingdom', 's2-refinery-8', 'northern-ireland', 'refinery', 'پالایشگاه ایرلند شمالی', 100, 52.034, -4.706),
	('united-kingdom', 's2-port-9', 'england', 'port', 'بندر انگلستان', 100, 51.949, 0.387),
	('united-kingdom', 's2-port-10', 'england', 'port', 'بندر انگلستان', 100, 50.570, -2.595),
	('united-kingdom', 's2-water-11', 'scotland', 'water', 'تصفیه‌خانه آب اسکاتلند', 100, 52.766, -2.930),
	('united-kingdom', 's2-water-12', 'wales', 'water', 'تصفیه‌خانه آب ولز', 100, 51.257, -1.234),
	('united-kingdom', 's2-telecom-13', 'england', 'telecom', 'مرکز مخابرات انگلستان', 100, 52.390, -1.278),
	('united-kingdom', 's2-telecom-14', 'london', 'telecom', 'مرکز مخابرات لندن', 100, 50.942, -1.200),
	('united-kingdom', 's2-hospital-15', 'northern-ireland', 'hospital', 'بیمارستان ایرلند شمالی', 100, 51.954, -4.639),
	('united-kingdom', 's2-hospital-16', 'scotland', 'hospital', 'بیمارستان اسکاتلند', 100, 52.931, -3.164),
	('united-kingdom', 's2-university-17', 'wales', 'university', 'دانشگاه ولز', 100, 51.004, -1.367),
	('united-kingdom', 's2-university-18', 'england', 'university', 'دانشگاه انگلستان', 100, 52.291, -1.009),
	('united-kingdom', 's2-factory-19', 'london', 'factory', 'کارخانه لندن', 100, 51.221, -1.136),
	('united-kingdom', 's2-factory-20', 'northern-ireland', 'factory', 'کارخانه ایرلند شمالی', 100, 51.981, -4.924),
	('united-kingdom', 's2-dam-21', 'scotland', 'dam', 'سد اسکاتلند', 100, 52.644, -3.154),
	('united-kingdom', 's2-rail-22', 'wales', 'rail', 'ایستگاه راه‌آهن ولز', 100, 51.050, -1.085),
	('united-kingdom', 's2-barracks-23', 'england', 'barracks', 'پادگان انگلستان', 100, 52.477, -1.189),
	('united-kingdom', 's2-barracks-24', 'london', 'barracks', 'پادگان لندن', 100, 51.167, -1.308),
	('united-kingdom', 's2-barracks-25', 'northern-ireland', 'barracks', 'پادگان ایرلند شمالی', 100, 51.966, -4.858),
	('united-kingdom', 's2-barracks-26', 'scotland', 'barracks', 'پادگان اسکاتلند', 100, 52.860, -3.158),
	('united-kingdom', 's2-barracks-27', 'wales', 'barracks', 'پادگان ولز', 100, 51.167, -1.308),
	('united-states', 's2-airport-1', 'california', 'airport', 'فرودگاه کالیفرنیا', 100, 37.199, -119.049),
	('united-states', 's2-airport-2', 'florida', 'airport', 'فرودگاه فلوریدا', 100, 37.385, -78.742),
	('united-states', 's2-airport-3', 'georgia', 'airport', 'فرودگاه جورجیا', 100, 32.513, -83.398),
	('united-states', 's2-power-plant-4', 'illinois', 'power-plant', 'نیروگاه ایلینوی', 100, 39.039, -86.632),
	('united-states', 's2-power-plant-5', 'new-york', 'power-plant', 'نیروگاه نیویورک', 100, 41.735, -78.560),
	('united-states', 's2-power-plant-6', 'ohio', 'power-plant', 'نیروگاه اوهایو', 100, 37.560, -77.334),
	('united-states', 's2-refinery-7', 'pennsylvania', 'refinery', 'پالایشگاه پنسیلوانیا', 100, 46.647, -88.821),
	('united-states', 's2-refinery-8', 'texas', 'refinery', 'پالایشگاه تگزاس', 100, 31.542, -99.004),
	('united-states', 's2-port-9', 'california', 'port', 'بندر کالیفرنیا', 100, 39.349, -76.621),
	('united-states', 's2-port-10', 'california', 'port', 'بندر کالیفرنیا', 100, 40.457, -76.389),
	('united-states', 's2-water-11', 'washington', 'water', 'تصفیه‌خانه آب واشینگتن', 100, 38.878, -76.861),
	('united-states', 's2-water-12', 'california', 'water', 'تصفیه‌خانه آب کالیفرنیا', 100, 37.200, -119.026),
	('united-states', 's2-telecom-13', 'florida', 'telecom', 'مرکز مخابرات فلوریدا', 100, 37.408, -78.747),
	('united-states', 's2-telecom-14', 'georgia', 'telecom', 'مرکز مخابرات جورجیا', 100, 32.505, -83.421),
	('united-states', 's2-hospital-15', 'illinois', 'hospital', 'بیمارستان ایلینوی', 100, 39.017, -86.621),
	('united-states', 's2-hospital-16', 'new-york', 'hospital', 'بیمارستان نیویورک', 100, 41.748, -78.540),
	('united-states', 's2-university-17', 'ohio', 'university', 'دانشگاه اوهایو', 100, 37.579, -77.350),
	('united-states', 's2-university-18', 'pennsylvania', 'university', 'دانشگاه پنسیلوانیا', 100, 46.630, -88.837),
	('united-states', 's2-factory-19', 'texas', 'factory', 'کارخانه تگزاس', 100, 31.528, -98.985),
	('united-states', 's2-factory-20', 'washington', 'factory', 'کارخانه واشینگتن', 100, 38.987, -77.155),
	('united-states', 's2-dam-21', 'california', 'dam', 'سد کالیفرنیا', 100, 36.894, -119.095),
	('united-states', 's2-rail-22', 'florida', 'rail', 'ایستگاه راه‌آهن فلوریدا', 100, 37.379, -78.435),
	('united-states', 's2-barracks-23', 'georgia', 'barracks', 'پادگان جورجیا', 100, 32.731, -83.528),
	('vietnam', 's2-airport-1', 'can-tho', 'airport', 'فرودگاه کانتو', 100, 21.057, 105.848),
	('vietnam', 's2-airport-2', 'da-nang', 'airport', 'فرودگاه دانانگ', 100, 16.065, 107.945),
	('vietnam', 's2-airport-3', 'haiphong', 'airport', 'فرودگاه هایفونگ', 100, 20.611, 105.519),
	('vietnam', 's2-power-plant-4', 'hanoi', 'power-plant', 'نیروگاه هانوی', 100, 20.977, 106.007),
	('vietnam', 's2-power-plant-5', 'ho-chi-minh', 'power-plant', 'نیروگاه هوشی‌مین', 100, 18.554, 105.087),
	('vietnam', 's2-power-plant-6', 'can-tho', 'power-plant', 'نیروگاه کانتو', 100, 20.786, 105.754),
	('vietnam', 's2-refinery-7', 'da-nang', 'refinery', 'پالایشگاه دانانگ', 100, 16.007, 108.225),
	('vietnam', 's2-refinery-8', 'haiphong', 'refinery', 'پالایشگاه هایفونگ', 100, 20.896, 105.541),
	('vietnam', 's2-port-9', 'can-tho', 'port', 'بندر کانتو', 100, 21.449, 106.107),
	('vietnam', 's2-port-10', 'can-tho', 'port', 'بندر کانتو', 100, 22.557, 106.296),
	('vietnam', 's2-water-11', 'hanoi', 'water', 'تصفیه‌خانه آب هانوی', 100, 20.874, 106.026),
	('vietnam', 's2-water-12', 'ho-chi-minh', 'water', 'تصفیه‌خانه آب هوشی‌مین', 100, 18.586, 105.186),
	('vietnam', 's2-telecom-13', 'can-tho', 'telecom', 'مرکز مخابرات کانتو', 100, 20.881, 105.709),
	('vietnam', 's2-telecom-14', 'da-nang', 'telecom', 'مرکز مخابرات دانانگ', 100, 15.951, 108.137),
	('vietnam', 's2-hospital-15', 'haiphong', 'hospital', 'بیمارستان هایفونگ', 100, 20.816, 105.608),
	('vietnam', 's2-hospital-16', 'hanoi', 'hospital', 'بیمارستان هانوی', 100, 21.039, 105.792),
	('vietnam', 's2-university-17', 'ho-chi-minh', 'university', 'دانشگاه هوشی‌مین', 100, 18.332, 105.053),
	('vietnam', 's2-university-18', 'can-tho', 'university', 'دانشگاه کانتو', 100, 20.782, 105.978),
	('vietnam', 's2-factory-19', 'da-nang', 'factory', 'کارخانه دانانگ', 100, 16.230, 108.201),
	('vietnam', 's2-factory-20', 'haiphong', 'factory', 'کارخانه هایفونگ', 100, 20.844, 105.323),
	('vietnam', 's2-dam-21', 'hanoi', 'dam', 'سد هانوی', 100, 20.753, 105.802),
	('vietnam', 's2-rail-22', 'ho-chi-minh', 'rail', 'ایستگاه راه‌آهن هوشی‌مین', 100, 18.379, 105.336),
	('vietnam', 's2-barracks-23', 'can-tho', 'barracks', 'پادگان کانتو', 100, 20.968, 105.798),
	('vietnam', 's2-barracks-24', 'da-nang', 'barracks', 'پادگان دانانگ', 100, 16.176, 108.029),
	('vietnam', 's2-barracks-25', 'haiphong', 'barracks', 'پادگان هایفونگ', 100, 20.829, 105.389),
	('vietnam', 's2-barracks-26', 'hanoi', 'barracks', 'پادگان هانوی', 100, 20.968, 105.798),
	('vietnam', 's2-barracks-27', 'ho-chi-minh', 'barracks', 'پادگان هوشی‌مین', 100, 18.496, 105.113);

-- The assets seeded with the provinces take their province point.
UPDATE country_assets SET lat = (SELECT p.lat FROM country_provinces p WHERE p.country_id = country_assets.country_id AND p.id = country_assets.province_id),
  lon = (SELECT p.lon FROM country_provinces p WHERE p.country_id = country_assets.country_id AND p.id = country_assets.province_id)
WHERE lat IS NULL;
