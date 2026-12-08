-- The living sheet of every country: the real size of its land, its people,
-- its climate and its government, plus the two national traits that give it a
-- character in the game.
--
-- Figures: population is the UN World Population Prospects 2024 estimate, land
-- area is the standard country area in km², GDP per head is World Bank 2023 in
-- current US$. They are stored once here and read by the backend, so refreshing
-- them later is one migration, not a code change.
--
-- Traits live in src/country-traits.ts (id -> name, description and effects);
-- this table only references their ids, so the numbers stay in one place.

CREATE TABLE IF NOT EXISTS country_profiles (
	country_id TEXT PRIMARY KEY REFERENCES countries (id) ON DELETE CASCADE,
	area_km2 INTEGER NOT NULL,
	population INTEGER NOT NULL,
	climate TEXT NOT NULL,
	regime TEXT NOT NULL,
	gdp_per_capita INTEGER NOT NULL,
	region TEXT NOT NULL,
	traits TEXT NOT NULL
);

INSERT INTO country_profiles (country_id, area_km2, population, climate, regime, gdp_per_capita, region, traits) VALUES
	('iran', 1648195, 91567738, 'arid', 'theocracy', 4503, 'middle-east', '["persian-missiles","strait-control"]'),
	('iraq', 438317, 46042015, 'arid', 'federal-democracy', 5619, 'middle-east', '["mesopotamia-oil","two-rivers"]'),
	('turkey', 783562, 87473805, 'temperate', 'republic', 12986, 'middle-east', '["nato-umbrella","east-west-bridge"]'),
	('saudi-arabia', 2149690, 33962757, 'desert', 'absolute-monarchy', 28895, 'middle-east', '["largest-oil","arms-market"]'),
	('uae', 83600, 11027129, 'desert', 'federal-monarchy', 49451, 'middle-east', '["gulf-hub","layered-defense"]'),
	('qatar', 11586, 2857822, 'desert', 'absolute-monarchy', 80196, 'middle-east', '["gas-giant","sovereign-fund"]'),
	('oman', 309500, 5281301, 'desert', 'absolute-monarchy', 23295, 'middle-east', '["navy-patrol","free-ports"]'),
	('kuwait', 17818, 4934507, 'desert', 'constitutional-monarchy', 32215, 'middle-east', '["oil-reserves","heavy-armor"]'),
	('egypt', 1001450, 116538258, 'desert', 'republic', 3512, 'middle-east', '["suez-tolls","population-mobilization"]'),
	('russia', 17098242, 144820423, 'cold', 'federal-republic', 13817, 'eurasia', '["nuclear-deterrence","strategic-depth"]'),
	('germany', 357022, 84552242, 'temperate', 'federal-democracy', 52746, 'europe', '["panzer-engineering","export-machine"]'),
	('france', 551695, 66548530, 'temperate', 'republic', 44461, 'europe', '["force-de-frappe","diplomatic-influence"]'),
	('italy', 301340, 59342867, 'mediterranean', 'republic', 38373, 'europe', '["mediterranean-trade","coastal-defense"]'),
	('united-kingdom', 243610, 69138192, 'temperate', 'constitutional-monarchy', 48867, 'europe', '["intelligence-service","london-finance"]'),
	('spain', 505990, 47910526, 'mediterranean', 'constitutional-monarchy', 33090, 'europe', '["tourism-economy","naval-tradition"]'),
	('greece', 131957, 10047817, 'mediterranean', 'republic', 22990, 'europe', '["aegean-shield","merchant-fleet"]'),
	('poland', 312696, 38539201, 'temperate', 'republic', 22393, 'europe', '["eastern-fortress","rapid-mobilization"]'),
	('ukraine', 603500, 37860221, 'temperate', 'republic', 5181, 'europe', '["grain-belt","resilient-reconstruction"]'),
	('united-states', 9833517, 340110988, 'temperate', 'federal-democracy', 81695, 'north-america', '["power-projection","tech-economy"]'),
	('canada', 9984670, 41288599, 'cold', 'federal-democracy', 53372, 'north-america', '["resource-wealth","vast-frontier"]'),
	('mexico', 1964375, 130861007, 'subtropical', 'federal-democracy', 13811, 'north-america', '["manufacturing-base","remittances"]'),
	('brazil', 8515767, 211998573, 'tropical', 'federal-democracy', 10295, 'south-america', '["agro-export","amazon-depth"]'),
	('argentina', 2780400, 45696159, 'temperate', 'federal-democracy', 13651, 'south-america', '["pampas-farming","cavalry-corps"]'),
	('china', 9596960, 1408975000, 'temperate', 'one-party', 12614, 'asia', '["industrial-scale","mass-mobilization"]'),
	('japan', 377975, 123753041, 'temperate', 'constitutional-monarchy', 33834, 'asia', '["precision-missiles","island-defense"]'),
	('south-korea', 100210, 51717590, 'temperate', 'republic', 33121, 'asia', '["electronics-export","citizen-army"]'),
	('north-korea', 120538, 26498823, 'temperate', 'one-party', 1300, 'asia', '["artillery-doctrine","siege-economy"]'),
	('india', 3287263, 1450935791, 'monsoon', 'federal-democracy', 2485, 'asia', '["it-services","strategic-autonomy"]'),
	('pakistan', 881913, 251269164, 'arid', 'federal-democracy', 1588, 'asia', '["missile-program","irrigation-network"]'),
	('afghanistan', 652230, 42647492, 'arid', 'theocracy', 414, 'asia', '["mountain-guerilla","border-trade"]'),
	('australia', 7692024, 26713205, 'arid', 'federal-democracy', 64821, 'oceania', '["mineral-exports","continental-distance"]'),
	('indonesia', 1904569, 283487931, 'tropical', 'republic', 4940, 'asia', '["archipelago-navy","island-resources"]'),
	('malaysia', 330803, 35557673, 'tropical', 'federal-monarchy', 11648, 'asia', '["malacca-strait","palm-oil"]'),
	('vietnam', 331212, 100987686, 'tropical', 'one-party', 4347, 'asia', '["jungle-warfare","export-manufacturing"]'),
	('thailand', 513120, 71668011, 'tropical', 'constitutional-monarchy', 7172, 'asia', '["tourism-hub","border-defense"]'),
	('singapore', 728, 5832387, 'tropical', 'republic', 84734, 'asia', '["financial-center","smart-defense"]'),
	('south-africa', 1221037, 63212384, 'subtropical', 'federal-democracy', 6023, 'africa', '["mineral-wealth","diverse-industry"]'),
	('nigeria', 923768, 232679478, 'tropical', 'federal-democracy', 2162, 'africa', '["oil-boom","young-population"]'),
	('israel', 22072, 9387021, 'mediterranean', 'democracy', 52200, 'middle-east', '["iron-shield","defense-tech"]'),
	('azerbaijan', 86600, 10336577, 'temperate', 'republic', 7762, 'eurasia', '["energy-pipeline","drone-warfare"]');

-- A player's capital is the country their referral code granted: its traits and
-- its people are what the player commands. Extra countries captured in war do
-- not change it, unless the capital itself falls.
ALTER TABLE players ADD COLUMN capital_country_id TEXT;

UPDATE players
SET capital_country_id = (
	SELECT countries.id FROM countries WHERE countries.owner_id = players.id ORDER BY countries.id LIMIT 1
)
WHERE capital_country_id IS NULL;
