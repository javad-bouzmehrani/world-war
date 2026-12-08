-- Real war: every country is a set of provinces, the provinces hold the
-- infrastructure a war aims at, and only ground troops can occupy them.

-- Provinces. Populations are stored as basis points of the country's live
-- population (share_bp sums to 10000 per country), so casualties at the
-- national level reach every province without a second source of truth.
CREATE TABLE IF NOT EXISTS country_provinces (
	country_id TEXT NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
	id TEXT NOT NULL,
	name_fa TEXT NOT NULL,
	share_bp INTEGER NOT NULL DEFAULT 0,
	weight INTEGER NOT NULL DEFAULT 1,
	is_capital INTEGER NOT NULL DEFAULT 0,
	occupied_by TEXT REFERENCES players(id) ON DELETE SET NULL,
	occupied_at INTEGER,
	PRIMARY KEY (country_id, id)
);

CREATE INDEX IF NOT EXISTS idx_provinces_country ON country_provinces (country_id);
CREATE INDEX IF NOT EXISTS idx_provinces_occupier ON country_provinces (occupied_by);

-- Infrastructure: refineries, power plants, ports, airports, barracks and the
-- seat of government. Health runs 100..0; a hit stays until it is paid for.
CREATE TABLE IF NOT EXISTS country_assets (
	country_id TEXT NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
	id TEXT NOT NULL,
	province_id TEXT NOT NULL,
	kind TEXT NOT NULL CHECK (kind IN ('refinery', 'power-plant', 'port', 'airport', 'barracks', 'capital')),
	name_fa TEXT NOT NULL,
	health INTEGER NOT NULL DEFAULT 100,
	hits INTEGER NOT NULL DEFAULT 0,
	destroyed_at INTEGER,
	repaired_at INTEGER,
	PRIMARY KEY (country_id, id)
);

CREATE INDEX IF NOT EXISTS idx_assets_country ON country_assets (country_id, kind);

-- One ground battle for one province. `won` means the province changed hands
-- that hour; `captured` means it was the last one the defender held.
CREATE TABLE IF NOT EXISTS invasions (
	id TEXT PRIMARY KEY,
	attacker_id TEXT NOT NULL,
	defender_id TEXT,
	country_id TEXT NOT NULL,
	province_id TEXT NOT NULL,
	troops INTEGER NOT NULL,
	tanks INTEGER NOT NULL,
	tanks_lost INTEGER NOT NULL DEFAULT 0,
	garrison INTEGER NOT NULL DEFAULT 0,
	won INTEGER NOT NULL DEFAULT 0,
	attacker_losses INTEGER NOT NULL DEFAULT 0,
	defender_losses INTEGER NOT NULL DEFAULT 0,
	civilian_losses INTEGER NOT NULL DEFAULT 0,
	captured INTEGER NOT NULL DEFAULT 0,
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_invasions_country ON invasions (country_id, created_at);

-- Atrocities the world remembers: a strike or a battle that killed too many
-- civilians in one go.
CREATE TABLE IF NOT EXISTS war_crimes (
	id TEXT PRIMARY KEY,
	attacker_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
	country_id TEXT NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
	kind TEXT NOT NULL CHECK (kind IN ('massacre', 'atrocity')),
	civilian_deaths INTEGER NOT NULL,
	share_bp INTEGER NOT NULL,
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_war_crimes_attacker ON war_crimes (attacker_id, created_at);

-- Which parts of a country a missile strike aimed at, and what it hit.
ALTER TABLE battles ADD COLUMN targets_json TEXT;

-- Iran: the provinces that carry its people and its industry.
INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('iran', 'tehran', 'تهران', 1800, 9, 1),
	('iran', 'khuzestan', 'خوزستان', 1400, 9, 0),
	('iran', 'isfahan', 'اصفهان', 1000, 6, 0),
	('iran', 'khorasan', 'خراسان', 1200, 5, 0),
	('iran', 'fars', 'فارس', 900, 5, 0),
	('iran', 'azerbaijan', 'آذربایجان', 1300, 6, 0),
	('iran', 'kerman', 'کرمان', 800, 4, 0),
	('iran', 'sistan', 'سیستان', 900, 2, 0),
	('iran', 'gilan', 'گیلان', 700, 4, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('iraq', 'baghdad', 'بغداد', 2800, 8, 1),
	('iraq', 'basra', 'بصره', 1800, 9, 0),
	('iraq', 'nineveh', 'نینوا', 1600, 4, 0),
	('iraq', 'erbil', 'اربیل', 1300, 5, 0),
	('iraq', 'karbala', 'کربلا', 1200, 3, 0),
	('iraq', 'dhi-qar', 'ذیقار', 1300, 7, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('turkey', 'istanbul', 'استانبول', 2600, 9, 0),
	('turkey', 'ankara', 'آنکارا', 1600, 7, 1),
	('turkey', 'izmir', 'ازمیر', 1300, 6, 0),
	('turkey', 'antalya', 'آنتالیا', 1000, 5, 0),
	('turkey', 'diyarbakir', 'دیاربکر', 1100, 3, 0),
	('turkey', 'trabzon', 'طرابزون', 900, 3, 0),
	('turkey', 'konya', 'قونیه', 800, 3, 0),
	('turkey', 'gaziantep', 'غازیانتپ', 700, 4, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('saudi-arabia', 'riyadh', 'ریاض', 2800, 8, 1),
	('saudi-arabia', 'mecca', 'مکه', 2400, 6, 0),
	('saudi-arabia', 'eastern', 'شرقیه', 1600, 10, 0),
	('saudi-arabia', 'medina', 'مدینه', 1200, 4, 0),
	('saudi-arabia', 'asir', 'عسیر', 1000, 3, 0),
	('saudi-arabia', 'qassim', 'قصیم', 1000, 3, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('uae', 'abu-dhabi', 'ابوظبی', 4000, 9, 1),
	('uae', 'dubai', 'دبی', 3500, 10, 0),
	('uae', 'sharjah', 'شارجه', 1700, 5, 0),
	('uae', 'al-ain', 'العین', 800, 4, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('qatar', 'doha', 'دوحه', 6000, 10, 1),
	('qatar', 'al-rayyan', 'الریان', 2500, 5, 0),
	('qatar', 'al-khor', 'الخور', 1500, 6, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('oman', 'muscat', 'مسقط', 4500, 8, 1),
	('oman', 'dhofar', 'ظفار', 1800, 5, 0),
	('oman', 'sohar', 'صحار', 2500, 6, 0),
	('oman', 'nizwa', 'نزوی', 1200, 3, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('kuwait', 'capital', 'العاصمه', 5800, 9, 1),
	('kuwait', 'hawalli', 'حولی', 2500, 5, 0),
	('kuwait', 'ahmadi', 'احمدی', 1700, 10, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('egypt', 'cairo', 'قاهره', 3000, 9, 1),
	('egypt', 'alexandria', 'اسکندریه', 1600, 7, 0),
	('egypt', 'giza', 'جیزه', 1700, 6, 0),
	('egypt', 'delta', 'دلتا', 1700, 7, 0),
	('egypt', 'upper-egypt', 'صعید', 1500, 4, 0),
	('egypt', 'sinai', 'سینا', 500, 3, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('russia', 'moscow', 'مسکو', 1400, 10, 1),
	('russia', 'spb', 'سن‌پترزبورگ', 900, 8, 0),
	('russia', 'siberia', 'سیبری', 1200, 9, 0),
	('russia', 'urals', 'اورال', 1300, 8, 0),
	('russia', 'tatarstan', 'تاتارستان', 1000, 6, 0),
	('russia', 'central', 'ناحیه مرکزی', 1500, 7, 0),
	('russia', 'north-caucasus', 'قفقاز شمالی', 1200, 4, 0),
	('russia', 'far-east', 'خاور دور', 1500, 7, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('germany', 'nrw', 'نوردراین-وستفالن', 2100, 9, 0),
	('germany', 'bavaria', 'بایرن', 1600, 8, 0),
	('germany', 'baden-wurttemberg', 'بادن-وورتمبرگ', 1300, 8, 0),
	('germany', 'berlin', 'برلین', 900, 7, 1),
	('germany', 'saxony', 'زاکسن', 1000, 5, 0),
	('germany', 'hesse', 'هسن', 1200, 7, 0),
	('germany', 'hamburg', 'هامبورگ', 900, 6, 0),
	('germany', 'lower-saxony', 'نیدرزاکسن', 1000, 5, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('france', 'ile-de-france', 'ایل-دو-فرانس', 2200, 10, 1),
	('france', 'auvergne-rhone-alpes', 'اوورنی-رون-آلپ', 1400, 8, 0),
	('france', 'nouvelle-aquitaine', 'نوول-آکیتن', 1500, 6, 0),
	('france', 'occitanie', 'اکسیتانی', 1200, 5, 0),
	('france', 'provence', 'پروانس', 1200, 7, 0),
	('france', 'normandy', 'نرماندی', 1000, 5, 0),
	('france', 'brittany', 'برتانی', 800, 4, 0),
	('france', 'alsace', 'آلزاس', 700, 6, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('italy', 'lombardy', 'لومباردی', 1900, 10, 0),
	('italy', 'lazio', 'لاتزیو', 1300, 8, 1),
	('italy', 'campania', 'کامپانیا', 1300, 5, 0),
	('italy', 'veneto', 'ونتو', 1200, 7, 0),
	('italy', 'piedmont', 'پیمونته', 1000, 7, 0),
	('italy', 'tuscany', 'توسکانی', 900, 5, 0),
	('italy', 'emilia-romagna', 'امیلیا-رومانیا', 1200, 8, 0),
	('italy', 'sicily', 'سیسیل', 1200, 4, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('united-kingdom', 'england', 'انگلستان', 5200, 9, 0),
	('united-kingdom', 'scotland', 'اسکاتلند', 1700, 7, 0),
	('united-kingdom', 'wales', 'ولز', 1000, 4, 0),
	('united-kingdom', 'northern-ireland', 'ایرلند شمالی', 800, 3, 0),
	('united-kingdom', 'london', 'لندن', 1300, 10, 1);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('spain', 'andalusia', 'اندلس', 1800, 5, 0),
	('spain', 'catalonia', 'کاتالونیا', 1700, 9, 0),
	('spain', 'madrid', 'مادرید', 1500, 10, 1),
	('spain', 'valencia', 'والنسیا', 1300, 6, 0),
	('spain', 'castile', 'کاستیا', 1400, 4, 0),
	('spain', 'basque', 'باسک', 800, 7, 0),
	('spain', 'galicia', 'گالیسیا', 700, 4, 0),
	('spain', 'canary', 'قناری', 800, 3, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('greece', 'attica', 'آتیک', 3200, 9, 1),
	('greece', 'macedonia', 'مقدونیه', 1700, 6, 0),
	('greece', 'peloponnese', 'پلوپونز', 1200, 4, 0),
	('greece', 'crete', 'کرت', 1000, 4, 0),
	('greece', 'thessaly', 'تسالی', 1000, 3, 0),
	('greece', 'aegean', 'جزایر اژه', 1000, 4, 0),
	('greece', 'epirus', 'اپیروس', 900, 3, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('poland', 'mazovia', 'مازوویه', 2200, 9, 1),
	('poland', 'silesia', 'سیلزی', 1800, 8, 0),
	('poland', 'greater-poland', 'لهستان بزرگ', 1500, 6, 0),
	('poland', 'lesser-poland', 'لهستان کوچک', 1400, 6, 0),
	('poland', 'pomerania', 'پومرانیا', 1100, 5, 0),
	('poland', 'lodz', 'لودز', 1100, 4, 0),
	('poland', 'lublin', 'لوبلین', 900, 3, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('ukraine', 'kyiv', 'کیف', 2000, 8, 1),
	('ukraine', 'donetsk', 'دونتسک', 1700, 9, 0),
	('ukraine', 'kharkiv', 'خارکف', 1400, 7, 0),
	('ukraine', 'dnipro', 'دنیپرو', 1400, 7, 0),
	('ukraine', 'lviv', 'لویو', 1200, 6, 0),
	('ukraine', 'odesa', 'اودسا', 1300, 6, 0),
	('ukraine', 'zaporizhzhia', 'زاپوریژیا', 1000, 6, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('united-states', 'california', 'کالیفرنیا', 1600, 10, 0),
	('united-states', 'texas', 'تگزاس', 1400, 10, 0),
	('united-states', 'florida', 'فلوریدا', 1100, 7, 0),
	('united-states', 'new-york', 'نیویورک', 1300, 9, 0),
	('united-states', 'pennsylvania', 'پنسیلوانیا', 1000, 6, 0),
	('united-states', 'illinois', 'ایلینوی', 1000, 6, 0),
	('united-states', 'ohio', 'اوهایو', 1000, 5, 0),
	('united-states', 'georgia', 'جورجیا', 800, 5, 0),
	('united-states', 'washington', 'واشینگتن', 800, 6, 1);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('canada', 'ontario', 'انتاریو', 4000, 9, 1),
	('canada', 'quebec', 'کبک', 2300, 6, 0),
	('canada', 'british-columbia', 'بریتیش کلمبیا', 1300, 6, 0),
	('canada', 'alberta', 'آلبرتا', 1200, 8, 0),
	('canada', 'prairies', 'پریری', 1200, 5, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('mexico', 'mexico-city', 'مکزیکوسیتی', 2400, 9, 1),
	('mexico', 'nuevo-leon', 'نوئوو لئون', 1200, 8, 0),
	('mexico', 'jalisco', 'خالیسکو', 1300, 5, 0),
	('mexico', 'veracruz', 'وراکروز', 1300, 5, 0),
	('mexico', 'puebla', 'پوئبلا', 1200, 4, 0),
	('mexico', 'yucatan', 'یوکاتان', 1100, 4, 0),
	('mexico', 'baja-california', 'باخا کالیفرنیا', 1500, 5, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('brazil', 'sao-paulo', 'سائوپائولو', 2600, 10, 0),
	('brazil', 'rio-de-janeiro', 'ریودوژانیرو', 1700, 7, 0),
	('brazil', 'minas-gerais', 'میناس ژرایس', 1700, 7, 0),
	('brazil', 'bahia', 'باهیا', 1400, 5, 0),
	('brazil', 'amazonas', 'آمازوناس', 1100, 6, 0),
	('brazil', 'brasilia', 'برازیلیا', 1500, 8, 1);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('argentina', 'buenos-aires', 'بوئنوس آیرس', 3500, 10, 1),
	('argentina', 'cordoba', 'کوردوبا', 1500, 6, 0),
	('argentina', 'santa-fe', 'سانتافه', 1300, 6, 0),
	('argentina', 'mendoza', 'مندوزا', 1200, 5, 0),
	('argentina', 'patagonia', 'پاتاگونیا', 900, 7, 0),
	('argentina', 'tucuman', 'توکومان', 1600, 3, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('china', 'guangdong', 'گوانگدونگ', 1600, 10, 0),
	('china', 'shanghai', 'شانگهای', 1300, 10, 0),
	('china', 'beijing', 'پکن', 1100, 9, 1),
	('china', 'henan', 'هنان', 1500, 5, 0),
	('china', 'sichuan', 'سیچوان', 1400, 6, 0),
	('china', 'xinjiang', 'سینکیانگ', 1100, 7, 0),
	('china', 'manchuria', 'منچوری', 1200, 7, 0),
	('china', 'hunan', 'هونان', 800, 4, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('japan', 'tokyo', 'توکیو', 1300, 10, 1),
	('japan', 'osaka', 'اوساکا', 1100, 8, 0),
	('japan', 'aichi', 'آیچی', 1200, 9, 0),
	('japan', 'hokkaido', 'هوکایدو', 900, 5, 0),
	('japan', 'kyushu', 'کیوشو', 1100, 5, 0),
	('japan', 'kanto', 'کانتو', 1600, 8, 0),
	('japan', 'kansai', 'کانسای', 1200, 6, 0),
	('japan', 'tohoku', 'توهوکو', 1600, 4, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('south-korea', 'seoul', 'سئول', 2800, 10, 1),
	('south-korea', 'busan', 'بوسان', 1400, 7, 0),
	('south-korea', 'incheon', 'اینچئون', 1300, 8, 0),
	('south-korea', 'gyeongsang', 'گیونگ‌سانگ', 1300, 7, 0),
	('south-korea', 'jeolla', 'جئولا', 1200, 5, 0),
	('south-korea', 'gangwon', 'گانگوان', 1000, 4, 0),
	('south-korea', 'chungcheong', 'چونگ‌چئونگ', 1000, 5, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('north-korea', 'pyongyang', 'پیونگ‌یانگ', 3500, 8, 1),
	('north-korea', 'hamgyong', 'هامگیونگ', 2000, 5, 0),
	('north-korea', 'pyongan', 'پیونگان', 2500, 4, 0),
	('north-korea', 'hwanghae', 'هوانگهه', 2000, 4, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('india', 'maharashtra', 'ماهاراشترا', 1300, 9, 0),
	('india', 'uttar-pradesh', 'اوتار پرادش', 1600, 4, 0),
	('india', 'delhi', 'دهلی', 1400, 9, 1),
	('india', 'tamil-nadu', 'تامیل نادو', 1200, 7, 0),
	('india', 'gujarat', 'گجرات', 1300, 8, 0),
	('india', 'west-bengal', 'بنگال غربی', 1200, 5, 0),
	('india', 'karnataka', 'کارناتاکا', 1200, 6, 0),
	('india', 'rajasthan', 'راجستان', 800, 4, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('pakistan', 'punjab', 'پنجاب', 3800, 8, 0),
	('pakistan', 'sindh', 'سند', 2400, 6, 0),
	('pakistan', 'khyber', 'خیبر پختونخوا', 1800, 3, 0),
	('pakistan', 'balochistan', 'بلوچستان', 1200, 5, 0),
	('pakistan', 'islamabad', 'اسلام‌آباد', 600, 7, 1),
	('pakistan', 'gilgit', 'گلگت-بلتستان', 200, 2, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('afghanistan', 'kabul', 'کابل', 2000, 5, 1),
	('afghanistan', 'herat', 'هرات', 1800, 3, 0),
	('afghanistan', 'kandahar', 'قندهار', 1700, 3, 0),
	('afghanistan', 'balkh', 'بلخ', 1500, 4, 0),
	('afghanistan', 'nangarhar', 'ننگرهار', 1500, 2, 0),
	('afghanistan', 'badakhshan', 'بدخشان', 1500, 3, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('australia', 'new-south-wales', 'نیو ساوت ولز', 3200, 9, 0),
	('australia', 'victoria', 'ویکتوریا', 2600, 8, 0),
	('australia', 'queensland', 'کوئینزلند', 2100, 8, 0),
	('australia', 'western-australia', 'استرالیای غربی', 1100, 9, 0),
	('australia', 'canberra', 'قلمرو پایتخت', 1000, 6, 1);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('indonesia', 'java', 'جاوه', 3600, 9, 1),
	('indonesia', 'sumatra', 'سوماترا', 2000, 8, 0),
	('indonesia', 'sulawesi', 'سولاوسی', 1500, 6, 0),
	('indonesia', 'kalimantan', 'کالیمانتان', 1200, 7, 0),
	('indonesia', 'papua', 'پاپوآ', 900, 5, 0),
	('indonesia', 'bali', 'بالی', 800, 5, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('malaysia', 'kuala-lumpur', 'کوالالامپور', 2500, 9, 1),
	('malaysia', 'selangor', 'سلانگور', 2200, 8, 0),
	('malaysia', 'johor', 'جوهور', 1800, 7, 0),
	('malaysia', 'penang', 'پنانگ', 1500, 7, 0),
	('malaysia', 'sarawak', 'ساراواک', 1300, 6, 0),
	('malaysia', 'sabah', 'صباح', 700, 5, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('vietnam', 'hanoi', 'هانوی', 2200, 8, 1),
	('vietnam', 'ho-chi-minh', 'هوشی‌مین', 2600, 10, 0),
	('vietnam', 'da-nang', 'دانانگ', 1600, 6, 0),
	('vietnam', 'can-tho', 'کانتو', 1800, 5, 0),
	('vietnam', 'haiphong', 'هایفونگ', 1800, 6, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('thailand', 'bangkok', 'بانکوک', 2600, 10, 1),
	('thailand', 'chiang-mai', 'چیانگ مای', 1600, 5, 0),
	('thailand', 'phuket', 'فوکت', 1400, 6, 0),
	('thailand', 'khon-kaen', 'کون‌کائن', 2200, 4, 0),
	('thailand', 'songkhla', 'سونگخلا', 2200, 5, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('singapore', 'central', 'مرکز', 4500, 10, 1),
	('singapore', 'woodlands', 'وودلندز', 3000, 6, 0),
	('singapore', 'jurong', 'جورونگ', 2500, 8, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('south-africa', 'gauteng', 'خائوتنگ', 2600, 10, 1),
	('south-africa', 'western-cape', 'کیپ غربی', 2000, 7, 0),
	('south-africa', 'kwazulu-natal', 'کوازولو-ناتال', 2200, 5, 0),
	('south-africa', 'eastern-cape', 'کیپ شرقی', 1600, 4, 0),
	('south-africa', 'limpopo', 'لیمپوپو', 1600, 3, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('nigeria', 'lagos', 'لاگوس', 2200, 10, 0),
	('nigeria', 'kano', 'کانو', 2400, 4, 0),
	('nigeria', 'rivers', 'ریورز', 1800, 8, 0),
	('nigeria', 'abuja', 'آبوجا', 1400, 7, 1),
	('nigeria', 'kaduna', 'کادونا', 2200, 4, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('israel', 'tel-aviv', 'تل‌آویو', 2500, 10, 0),
	('israel', 'jerusalem', 'اورشلیم', 2200, 8, 1),
	('israel', 'haifa', 'حیفا', 2000, 8, 0),
	('israel', 'negev', 'نگب', 1800, 6, 0),
	('israel', 'galilee', 'جلیل', 1500, 4, 0);

INSERT OR IGNORE INTO country_provinces (country_id, id, name_fa, share_bp, weight, is_capital) VALUES
	('azerbaijan', 'baku', 'باکو', 2500, 10, 1),
	('azerbaijan', 'ganja', 'گنجه', 2000, 6, 0),
	('azerbaijan', 'lankaran', 'لنکران', 1800, 4, 0),
	('azerbaijan', 'nakhchivan', 'نخجوان', 1200, 3, 0),
	('azerbaijan', 'sheki', 'شکی', 2500, 4, 0);

-- Every province has a garrison barracks and a power plant.
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health)
SELECT country_id, country_id || '-' || id || '-barracks', id, 'barracks', 'پادگان ' || name_fa, 100
FROM country_provinces;

INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health)
SELECT country_id, country_id || '-' || id || '-power', id, 'power-plant', 'نیروگاه ' || name_fa, 100
FROM country_provinces;

-- The capital holds the government and the main airport.
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health)
SELECT country_id, country_id || '-' || id || '-capital', id, 'capital', 'کاخ حکومت ' || name_fa, 100
FROM country_provinces WHERE is_capital = 1;

INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health)
SELECT country_id, country_id || '-' || id || '-airport', id, 'airport', 'فرودگاه بین‌المللی ' || name_fa, 100
FROM country_provinces WHERE is_capital = 1;

-- A port in the richest coastal province, and a refinery where the country
-- actually pumps oil.
INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health)
SELECT p.country_id, p.country_id || '-' || p.id || '-port', p.id, 'port', 'بندر ' || p.name_fa, 100
FROM country_provinces p
WHERE p.country_id <> 'afghanistan'
  AND p.weight = (SELECT MAX(weight) FROM country_provinces q WHERE q.country_id = p.country_id);

INSERT OR IGNORE INTO country_assets (country_id, id, province_id, kind, name_fa, health)
SELECT p.country_id, p.country_id || '-' || p.id || '-refinery', p.id, 'refinery', 'پالایشگاه ' || p.name_fa, 100
FROM country_provinces p
WHERE p.country_id IN ('iran', 'iraq', 'saudi-arabia', 'kuwait', 'uae', 'qatar', 'oman', 'russia',
	'nigeria', 'azerbaijan', 'united-states', 'canada', 'mexico', 'brazil', 'argentina', 'indonesia', 'malaysia')
  AND p.weight = (SELECT MAX(weight) FROM country_provinces q WHERE q.country_id = p.country_id);
